import cron from "node-cron";
import { pool } from "../db/connection.js";
import {
  aggregatePunchForAttendance,
  SQL_ZK_PUNCH_TIMESTAMPTZ,
} from "../lib/attendance-time.js";
import { getWorkHoursSettings, upsertAttendanceFromPunches } from "../lib/attendance-shift.js";

const ZK_IMPORT_MACHINE_CODE = "ZK_IMPORT_SN";

/**
 * Daily cron job to automatically mark absent employees and holidays/weekly-off
 * Runs every day at 1:00 AM
 */
export function startDailyAttendanceJobs() {
  // Mark holidays and weekly-off first (at 1:00 AM)
  cron.schedule("0 1 * * *", async () => {
    try {
      const today = new Date().toISOString().split("T")[0];
      console.log(`[Cron] Running mark_holidays_and_weekly_off for ${today}...`);
      
      const result = await pool.query(
        "SELECT mark_holidays_and_weekly_off($1) as marked_count",
        [today]
      );
      
      const markedCount = result.rows[0].marked_count;
      console.log(`[Cron] Marked ${markedCount} employees as holiday/weekly-off for ${today}`);
    } catch (error: any) {
      console.error("[Cron] Error marking holidays/weekly-off:", error.message);
    }
  });

  // Mark absent employees (at 1:30 AM, after holidays/weekly-off)
  cron.schedule("30 1 * * *", async () => {
    try {
      const today = new Date().toISOString().split("T")[0];
      console.log(`[Cron] Running mark_absent_employees for ${today}...`);
      
      const result = await pool.query(
        "SELECT mark_absent_employees($1) as marked_count",
        [today]
      );
      
      const markedCount = result.rows[0].marked_count;
      console.log(`[Cron] Marked ${markedCount} employees as absent for ${today}`);
    } catch (error: any) {
      console.error("[Cron] Error marking absent employees:", error.message);
    }
  });

  console.log("✅ Daily attendance cron jobs started (runs at 1:00 AM and 1:30 AM daily)");
}

/**
 * Minute-based bridge: import ZKTeco Time.NET punches (att_punches + hr_employee.emp_pin)
 * into our pipeline (biometric_raw_logs) and process into attendance.
 *
 * Safe properties:
 * - Read-only on ZK tables
 * - Idempotent insert into biometric_raw_logs (dedupe by machine_id+user+time)
 * - Processes only unprocessed rows for the import machine
 */
export function startZKImportBridge() {
  const enable = String(process.env.ENABLE_ZK_IMPORT || "").toLowerCase();
  if (enable === "false" || enable === "0" || enable === "no") {
    console.log("⚠️  ZK Import bridge disabled (ENABLE_ZK_IMPORT=false)");
    return;
  }

  // Every minute
  cron.schedule("*/1 * * * *", async () => {
    const client = await pool.connect();
    try {
      // 1) Ensure machine exists and get id
      const mRes = await client.query(
        `INSERT INTO biometric_machines
           (name, machine_code, vendor, integration_type, base_url, logs_endpoint, auth_type, is_active)
         VALUES
           ('ZK Import', $1, 'ZKTeco', 'pull_api', 'http://localhost', '/logs', 'none', true)
         ON CONFLICT (machine_code)
         DO UPDATE SET updated_at = NOW()
         RETURNING id`,
        [ZK_IMPORT_MACHINE_CODE]
      );
      const machineId = mRes.rows[0].id as string;

      // 2) Import recent punches (last 10 minutes) from ZK tables into biometric_raw_logs
      //    Join hr_employee to map integer id -> emp_pin (our machine_user_id).
      await client.query(
        `WITH src AS (
           SELECT
             $1::uuid                         AS machine_id,
             he.emp_pin::text                 AS machine_user_id,
             ${SQL_ZK_PUNCH_TIMESTAMPTZ} AS punch_time,
             NULL::text                       AS punch_type,
             jsonb_build_object('source','att_punches','row_id',ap.id) AS raw_payload
           FROM att_punches ap
           JOIN hr_employee he ON he.id = ap.employee_id
           WHERE ap.punch_time >= (NOW() - INTERVAL '10 minutes')
         )
         INSERT INTO biometric_raw_logs (machine_id, machine_user_id, punch_time, punch_type, external_log_id, raw_payload)
         SELECT s.machine_id, s.machine_user_id, s.punch_time, s.punch_type, NULL, s.raw_payload
         FROM src s
         WHERE NOT EXISTS (
           SELECT 1 FROM biometric_raw_logs r
           WHERE r.machine_id = s.machine_id
             AND r.machine_user_id = s.machine_user_id
             AND r.punch_time = s.punch_time
         )`,
        [machineId]
      );

      // 3) Ensure mappings exist (machine_user_id = employees.employee_id) for active employees
      await client.query(
        `INSERT INTO biometric_employee_mappings (machine_id, employee_id, machine_user_id, machine_user_name, is_active)
         SELECT DISTINCT
           $1::uuid, e.id, e.employee_id, e.full_name, true
         FROM employees e
         LEFT JOIN biometric_employee_mappings m
           ON m.machine_id = $1::uuid AND m.employee_id = e.id
         WHERE m.id IS NULL AND e.employee_id IS NOT NULL AND e.status = 'active'`,
        [machineId]
      );

      // 4) Process unprocessed raw logs for this machine into attendance (same logic as API route)
      await client.query("BEGIN");
      const rawRes = await client.query(
        `SELECT id, machine_user_id, punch_time
         FROM biometric_raw_logs
         WHERE machine_id = $1 AND processed = false
         ORDER BY punch_time ASC
         LIMIT 5000`,
        [machineId]
      );
      const raw = rawRes.rows;
      if (raw.length === 0) {
        await client.query("COMMIT");
        console.log("[ZK Import] No new raw logs to process.");
        return;
      }

      const userIds = Array.from(new Set(raw.map((r: any) => r.machine_user_id)));
      const mapRes = await client.query(
        `SELECT machine_user_id, employee_id
         FROM biometric_employee_mappings
         WHERE machine_id = $1 AND is_active = true AND machine_user_id = ANY($2::text[])`,
        [machineId, userIds]
      );
      const idMap = new Map<string, string>();
      for (const m of mapRes.rows) idMap.set(String(m.machine_user_id), String(m.employee_id));

      type Agg = { employee_id: string; date: string; min: string; max: string };
      const aggregates = new Map<string, Agg>();
      for (const r of raw) {
        const emp = idMap.get(String(r.machine_user_id));
        if (!emp) continue;
        const { date, iso } = aggregatePunchForAttendance(r.punch_time);
        const key = `${emp}|${date}`;
        const cur = aggregates.get(key) || { employee_id: emp, date, min: iso, max: iso };
        if (iso < cur.min) cur.min = iso;
        if (iso > cur.max) cur.max = iso;
        aggregates.set(key, cur);
      }

      const workHours = await getWorkHoursSettings(client);
      for (const agg of aggregates.values()) {
        await upsertAttendanceFromPunches(client, agg, workHours);
      }

      const ids = raw.map((r: any) => r.id);
      await client.query(`UPDATE biometric_raw_logs SET processed = true WHERE id = ANY($1::uuid[])`, [ids]);
      await client.query("COMMIT");

      console.log(`[ZK Import] Imported ${raw.length} raw logs; upserted ${aggregates.size} attendance rows.`);
    } catch (error: any) {
      try { await pool.query("ROLLBACK"); } catch {}
      console.error("[ZK Import] Error:", error?.message || error);
    } finally {
      client.release();
    }
  });

  console.log("✅ ZK Import bridge started (runs every minute; set ENABLE_ZK_IMPORT=false to disable)");
}
