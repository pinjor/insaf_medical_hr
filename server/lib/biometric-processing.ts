import { aggregatePunchForAttendance } from "./attendance-time.js";
import { Db, getWorkHoursSettings, upsertAttendanceFromPunches } from "./attendance-shift.js";

export type ProcessResult = { processedRaw: number; attendanceUpserts: number; unmapped: number };

/**
 * Create device-user → employee mappings for users whose device PIN equals the
 * employee's numeric `employees.employee_id`. Existing mappings are never changed.
 */
export async function autoMapByEmployeeId(db: Db, machineId: string, machineUserIds: string[]) {
  if (machineUserIds.length === 0) return;
  await db.query(
    `INSERT INTO biometric_employee_mappings (machine_id, employee_id, machine_user_id, machine_user_name, is_active)
     SELECT $1::uuid, e.id, e.employee_id, e.full_name, true
     FROM employees e
     WHERE e.employee_id = ANY($2::text[])
       AND NOT EXISTS (
         SELECT 1 FROM biometric_employee_mappings m
         WHERE m.machine_id = $1::uuid
           AND (m.employee_id = e.id OR m.machine_user_id = e.employee_id)
       )
     ON CONFLICT DO NOTHING`,
    [machineId, machineUserIds]
  );
}

/**
 * Turn unprocessed biometric_raw_logs for one machine into attendance rows.
 * Punches are aggregated per employee/day (earliest = clock in, latest = clock out);
 * the attendance upsert merges with existing rows via LEAST/GREATEST, so this is
 * safe to run repeatedly as new punches arrive.
 *
 * Raw logs from device users that have no mapping are left unprocessed so they are
 * picked up once an admin adds the mapping.
 */
export async function processRawLogsForMachine(
  db: Db,
  machineId: string,
  opts: { autoMap?: boolean; limit?: number } = {}
): Promise<ProcessResult> {
  if (opts.autoMap) {
    const pending = await db.query(
      `SELECT DISTINCT machine_user_id FROM biometric_raw_logs WHERE machine_id = $1 AND processed = false`,
      [machineId]
    );
    await autoMapByEmployeeId(
      db,
      machineId,
      pending.rows.map((r: { machine_user_id: string }) => String(r.machine_user_id))
    );
  }

  // Only pick logs whose device user is mapped; unmapped ones stay queued until mapped.
  const rawRes = await db.query(
    `SELECT r.id, r.punch_time, m.employee_id
     FROM biometric_raw_logs r
     JOIN biometric_employee_mappings m
       ON m.machine_id = r.machine_id AND m.machine_user_id = r.machine_user_id AND m.is_active = true
     WHERE r.machine_id = $1 AND r.processed = false
     ORDER BY r.punch_time ASC
     LIMIT $2`,
    [machineId, opts.limit ?? 5000]
  );
  const unmappedRes = await db.query(
    `SELECT COUNT(*)::int AS n
     FROM biometric_raw_logs r
     WHERE r.machine_id = $1 AND r.processed = false
       AND NOT EXISTS (
         SELECT 1 FROM biometric_employee_mappings m
         WHERE m.machine_id = r.machine_id AND m.machine_user_id = r.machine_user_id AND m.is_active = true
       )`,
    [machineId]
  );
  const unmapped = Number(unmappedRes.rows[0]?.n || 0);
  const raw = rawRes.rows;
  if (raw.length === 0) return { processedRaw: 0, attendanceUpserts: 0, unmapped };

  type Agg = { employee_id: string; date: string; min: string; max: string };
  const aggregates = new Map<string, Agg>();
  const processedIds: string[] = [];
  for (const r of raw) {
    const emp = String(r.employee_id);
    processedIds.push(r.id);
    const { date, iso } = aggregatePunchForAttendance(r.punch_time);
    const key = `${emp}|${date}`;
    const cur = aggregates.get(key) || { employee_id: emp, date, min: iso, max: iso };
    if (iso < cur.min) cur.min = iso;
    if (iso > cur.max) cur.max = iso;
    aggregates.set(key, cur);
  }

  if (aggregates.size > 0) {
    const workHours = await getWorkHoursSettings(db);
    for (const agg of aggregates.values()) {
      await upsertAttendanceFromPunches(db, agg, workHours);
    }
  }

  if (processedIds.length > 0) {
    await db.query(`UPDATE biometric_raw_logs SET processed = true WHERE id = ANY($1::uuid[])`, [
      processedIds,
    ]);
  }

  return { processedRaw: processedIds.length, attendanceUpserts: aggregates.size, unmapped };
}
