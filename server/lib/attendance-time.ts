/** Business timezone — must match org settings / ZKTeco device local time (Bangladesh). */
export const APP_TIMEZONE = "Asia/Dhaka";

/**
 * ZKTeco Time.NET `att_punches.punch_time` is stored without timezone (local wall clock).
 * Interpret as Asia/Dhaka when converting to timestamptz for the HR pipeline.
 */
export const SQL_ZK_PUNCH_TIMESTAMPTZ = "(ap.punch_time AT TIME ZONE 'Asia/Dhaka')";

/** Calendar date for attendance rows in app timezone (YYYY-MM-DD). */
export function attendanceDateInAppTz(punch: Date | string): string {
  const d = new Date(punch);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: APP_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

/** UTC ISO instant for clock_in / clock_out columns. */
export function punchToUtcIso(punch: Date | string): string {
  return new Date(punch).toISOString();
}

export function aggregatePunchForAttendance(punchTime: Date | string): {
  date: string;
  iso: string;
} {
  const d = new Date(punchTime);
  return {
    date: attendanceDateInAppTz(d),
    iso: d.toISOString(),
  };
}

/** Parse ZKTeco device / Time.NET wall-clock strings as Asia/Dhaka (+06:00). */
/** Hours between clock-in and clock-out (null if invalid or same instant). */
export function hoursBetweenClock(
  clockIn: Date | string | null | undefined,
  clockOut: Date | string | null | undefined
): number | null {
  if (!clockIn || !clockOut) return null;
  const cin = new Date(clockIn).getTime();
  const cout = new Date(clockOut).getTime();
  if (Number.isNaN(cin) || Number.isNaN(cout) || cout <= cin) return null;
  const hours = (cout - cin) / (1000 * 60 * 60);
  if (hours <= 0 || hours > 24) return null;
  return Math.round(hours * 100) / 100;
}

/** Normalize PostgreSQL TIME / template string to HH:MM:SS for shift bounds. */
export function normalizeShiftTimeFragment(time: unknown): string {
  const raw = String(time ?? "").trim();
  if (/^\d{1,2}:\d{2}(:\d{2})?$/.test(raw)) {
    const parts = raw.split(":");
    const h = parts[0].padStart(2, "0");
    const m = (parts[1] ?? "00").padStart(2, "0");
    const s = (parts[2] ?? "00").padStart(2, "0");
    return `${h}:${m}:${s}`;
  }
  return raw.slice(0, 8);
}

/** Build shift start/end instants from calendar date + template TIME (Asia/Dhaka). */
export function shiftBoundsFromTemplate(
  dateStr: string,
  startTime: unknown,
  endTime: unknown
): { start: Date; end: Date } {
  const date = String(dateStr).slice(0, 10);
  const start = new Date(`${date}T${normalizeShiftTimeFragment(startTime)}+06:00`);
  let end = new Date(`${date}T${normalizeShiftTimeFragment(endTime)}+06:00`);
  if (end <= start) {
    end = new Date(end.getTime() + 24 * 60 * 60 * 1000);
  }
  return { start, end };
}

export function dhakaWallClockToIso(wallClock: string): string | null {
  const normalized = wallClock.replace("T", " ").trim();
  const m = normalized.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/);
  if (m) {
    const sec = m[6] ?? "00";
    const d = new Date(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${sec}+06:00`);
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
  }
  const d = new Date(normalized);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}
