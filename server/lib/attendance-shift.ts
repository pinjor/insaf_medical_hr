import type { Pool, PoolClient } from "pg";
import { APP_TIMEZONE } from "./attendance-time.js";

export type Db = Pool | PoolClient;

export type ResolvedShift = {
  shift_id: string | null;
  shift_name: string | null;
  start_time: Date;
  end_time: Date;
  shift_date: string;
};

export type WorkHoursSettings = {
  lateGracePeriod: number;
  earlyLeaveMargin: number;
};

export async function getWorkHoursSettings(db: Db): Promise<WorkHoursSettings> {
  const res = await db.query("SELECT value FROM settings WHERE key = 'work_hours' LIMIT 1");
  const v = res.rows[0]?.value || {};
  return {
    lateGracePeriod: Number(v.lateGracePeriod ?? 15),
    earlyLeaveMargin: Number(v.earlyLeaveMargin ?? 15),
  };
}

/** Build shift start/end instants from calendar date + template TIME (Asia/Dhaka). */
export function shiftBoundsFromTemplate(
  dateStr: string,
  startTime: string,
  endTime: string
): { start: Date; end: Date } {
  const date = String(dateStr).slice(0, 10);
  const start = new Date(`${date}T${String(startTime).slice(0, 8)}+06:00`);
  let end = new Date(`${date}T${String(endTime).slice(0, 8)}+06:00`);
  if (end <= start) {
    end = new Date(end.getTime() + 24 * 60 * 60 * 1000);
  }
  return { start, end };
}

/**
 * Resolve assigned shift for an attendance row (by date and optional clock-in).
 */
export async function resolveEmployeeShift(
  db: Db,
  employeeId: string,
  attendanceDate: string,
  clockIn?: Date | string | null
): Promise<ResolvedShift | null> {
  const date = String(attendanceDate).slice(0, 10);
  const clockInDate = clockIn ? new Date(clockIn) : null;
  const clockValid = clockInDate && !Number.isNaN(clockInDate.getTime());

  const assigned = await db.query(
    `SELECT s.id, s.shift_date, s.start_time, s.end_time, st.name AS shift_name
     FROM shifts s
     LEFT JOIN shift_templates st ON st.id = s.shift_template_id
     WHERE s.employee_id = $1
       AND s.status <> 'cancelled'
       AND (
         s.shift_date = $2::date
         OR (
           $3::timestamptz IS NOT NULL
           AND $3::timestamptz >= s.start_time
           AND $3::timestamptz < s.end_time
         )
       )
     ORDER BY
       CASE WHEN s.shift_date = $2::date THEN 0 ELSE 1 END,
       s.start_time ASC
     LIMIT 1`,
    [employeeId, date, clockValid ? clockInDate!.toISOString() : null]
  );

  if (assigned.rows.length > 0) {
    const r = assigned.rows[0];
    return {
      shift_id: r.id,
      shift_name: r.shift_name || null,
      start_time: new Date(r.start_time),
      end_time: new Date(r.end_time),
      shift_date: String(r.shift_date).slice(0, 10),
    };
  }

  const def = await db.query(
    `SELECT st.name, st.start_time, st.end_time
     FROM employees e
     JOIN shift_templates st ON st.id = e.default_shift_template_id
     WHERE e.id = $1`,
    [employeeId]
  );
  if (def.rows.length === 0) return null;

  const t = def.rows[0];
  const { start, end } = shiftBoundsFromTemplate(date, t.start_time, t.end_time);
  return {
    shift_id: null,
    shift_name: t.name || null,
    start_time: start,
    end_time: end,
    shift_date: date,
  };
}

export type StatusInput = {
  shift: ResolvedShift | null;
  clockIn?: Date | string | null;
  clockOut?: Date | string | null;
  currentStatus?: string | null;
  gracePeriodMinutes?: number;
  earlyLeaveMarginMinutes?: number;
};

/**
 * Derive attendance status from shift window vs actual punches.
 * Preserves explicit leave; absent when no punches on a working day.
 */
export function evaluateAttendanceStatus(input: StatusInput): string {
  const { shift, clockIn, clockOut, currentStatus } = input;
  if (currentStatus === "leave") return "leave";

  const cin = clockIn ? new Date(clockIn) : null;
  const cout = clockOut ? new Date(clockOut) : null;
  const hasIn = cin && !Number.isNaN(cin.getTime());
  const hasOut = cout && !Number.isNaN(cout.getTime());

  if (!hasIn && !hasOut) {
    return currentStatus === "absent" ? "absent" : "absent";
  }

  if (!shift) {
    return hasIn ? currentStatus || "present" : "absent";
  }

  const grace = input.gracePeriodMinutes ?? 15;
  const earlyMargin = input.earlyLeaveMarginMinutes ?? 15;
  const shiftStart = new Date(shift.start_time);
  const shiftEnd = new Date(shift.end_time);

  let status = "present";

  if (hasIn) {
    const lateMs = cin!.getTime() - shiftStart.getTime();
    const lateMinutes = lateMs / (1000 * 60);
    if (lateMinutes > grace) {
      status = "late";
    }
  }

  if (hasOut) {
    const earlyThreshold = shiftEnd.getTime() - earlyMargin * 60 * 1000;
    if (cout!.getTime() < earlyThreshold && status !== "late") {
      status = "early-leave";
    }
  }

  return status;
}

/** SQL fragments for listing attendance with shift (use alias `a` for attendance). */
export const ATTENDANCE_SHIFT_JOINS_SQL = `
  LEFT JOIN shifts s ON a.shift_id = s.id
  LEFT JOIN LATERAL (
    SELECT s2.id AS shift_row_id, s2.start_time, s2.end_time, s2.shift_template_id, st2.name AS shift_name
    FROM shifts s2
    LEFT JOIN shift_templates st2 ON st2.id = s2.shift_template_id
    WHERE s2.employee_id = a.employee_id
      AND s2.status <> 'cancelled'
      AND (
        s2.shift_date = a.date
        OR (
          a.clock_in IS NOT NULL
          AND a.clock_in >= s2.start_time
          AND a.clock_in < s2.end_time
        )
      )
    ORDER BY
      CASE WHEN s2.shift_date = a.date THEN 0 ELSE 1 END,
      s2.start_time ASC
    LIMIT 1
  ) s_day ON TRUE
  LEFT JOIN shift_templates st ON st.id = COALESCE(s.shift_template_id, s_day.shift_template_id)
  LEFT JOIN shift_templates st_default ON st_default.id = e.default_shift_template_id
`;

export const ATTENDANCE_SHIFT_SELECT_SQL = `
  COALESCE(st.name, s_day.shift_name, st_default.name) AS shift_name,
  COALESCE(
    s.start_time,
    s_day.start_time,
    CASE
      WHEN st_default.start_time IS NOT NULL THEN
        ((a.date::text || ' ' || st_default.start_time::text)::timestamp AT TIME ZONE '${APP_TIMEZONE}')
      ELSE NULL
    END
  ) AS shift_start_time,
  COALESCE(
    s.end_time,
    s_day.end_time,
    CASE
      WHEN st_default.end_time IS NOT NULL THEN
        (
          (a.date::text || ' ' || st_default.end_time::text)::timestamp AT TIME ZONE '${APP_TIMEZONE}'
          + CASE
              WHEN st_default.end_time <= st_default.start_time THEN INTERVAL '1 day'
              ELSE INTERVAL '0'
            END
        )
      ELSE NULL
    END
  ) AS shift_end_time,
  COALESCE(a.shift_id, s_day.shift_row_id) AS resolved_shift_id
`;

/** Upsert attendance from biometric/ZK aggregates with shift link + computed status. */
export async function upsertAttendanceFromPunches(
  db: Db,
  agg: { employee_id: string; date: string; min: string; max: string },
  settings?: WorkHoursSettings
): Promise<void> {
  const cfg = settings ?? (await getWorkHoursSettings(db));
  const shift = await resolveEmployeeShift(db, agg.employee_id, agg.date, agg.min);
  const status = evaluateAttendanceStatus({
    shift,
    clockIn: agg.min,
    clockOut: agg.max,
    gracePeriodMinutes: cfg.lateGracePeriod,
    earlyLeaveMarginMinutes: cfg.earlyLeaveMargin,
  });

  const hoursWorked =
    agg.min && agg.max
      ? (() => {
          const cin = new Date(agg.min).getTime();
          const cout = new Date(agg.max).getTime();
          if (cout > cin) return Math.round(((cout - cin) / 3600000) * 100) / 100;
          return null;
        })()
      : null;

  await db.query(
    `INSERT INTO attendance (employee_id, date, clock_in, clock_out, status, hours_worked, shift_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT (employee_id, date)
     DO UPDATE SET
       clock_in = LEAST(COALESCE(attendance.clock_in, $3), $3),
       clock_out = GREATEST(COALESCE(attendance.clock_out, $4), $4),
       hours_worked = COALESCE($6, CASE
         WHEN GREATEST(COALESCE(attendance.clock_out, $4), $4) > LEAST(COALESCE(attendance.clock_in, $3), $3)
         THEN ROUND((EXTRACT(EPOCH FROM (
           GREATEST(COALESCE(attendance.clock_out, $4), $4) - LEAST(COALESCE(attendance.clock_in, $3), $3)
         )) / 3600.0)::numeric, 2)
         ELSE attendance.hours_worked
       END),
       shift_id = COALESCE($7, attendance.shift_id),
       status = CASE
         WHEN attendance.status = 'leave' THEN attendance.status
         ELSE $5
       END,
       updated_at = NOW()`,
    [agg.employee_id, agg.date, agg.min, agg.max, status, hoursWorked, shift?.shift_id ?? null]
  );
}

export async function enrichAttendanceWithShiftAndStatus(
  db: Db,
  row: Record<string, any>,
  settings?: WorkHoursSettings
): Promise<Record<string, any>> {
  const cfg = settings ?? (await getWorkHoursSettings(db));
  const shift = await resolveEmployeeShift(
    db,
    String(row.employee_id),
    String(row.date).slice(0, 10),
    row.clock_in
  );

  const shift_name =
    row.shift_name || shift?.shift_name || null;
  const shift_start_time = row.shift_start_time || shift?.start_time?.toISOString() || null;
  const shift_end_time = row.shift_end_time || shift?.end_time?.toISOString() || null;

  const resolved: ResolvedShift | null =
    shift ||
    (shift_start_time && shift_end_time
      ? {
          shift_id: row.resolved_shift_id || row.shift_id || null,
          shift_name,
          start_time: new Date(shift_start_time),
          end_time: new Date(shift_end_time),
          shift_date: String(row.date).slice(0, 10),
        }
      : null);

  const status =
    row.status === "leave"
      ? "leave"
      : evaluateAttendanceStatus({
          shift: resolved,
          clockIn: row.clock_in,
          clockOut: row.clock_out,
          currentStatus: row.status,
          gracePeriodMinutes: cfg.lateGracePeriod,
          earlyLeaveMarginMinutes: cfg.earlyLeaveMargin,
        });

  return {
    ...row,
    shift_id: row.shift_id || row.resolved_shift_id || shift?.shift_id || null,
    shift_name,
    shift_start_time,
    shift_end_time,
    status,
  };
}
