import { formatInTimeZone } from "date-fns-tz";

/** All business dates/times use Bangladesh (matches org default in settings). */
export const APP_TIMEZONE = "Asia/Dhaka";

/** Format a `Date` as a calendar value in Bangladesh (API date params, DB-style `YYYY-MM-DD`). */
export function formatAppDate(date: Date, pattern = "yyyy-MM-dd"): string {
  return formatInTimeZone(date, APP_TIMEZONE, pattern);
}

/** Today's date string in Bangladesh — use instead of `toISOString().split("T")[0]`. */
export function appTodayDateString(): string {
  return formatAppDate(new Date());
}

/** Normalize API/DB date values to YYYY-MM-DD in app timezone (avoids UTC slice bugs). */
export function normalizeAppDateString(
  value: Date | string | null | undefined
): string {
  if (value == null || value === "") return "";
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value.slice(0, 10))) {
    return value.slice(0, 10);
  }
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value).slice(0, 10);
  return formatAppDate(d);
}

/** Clock time for attendance UI (12-hour, Asia/Dhaka). */
export function formatAppTime(dateOrString: Date | string | number | null | undefined): string {
  if (dateOrString == null) return "-";
  const d = new Date(dateOrString);
  if (Number.isNaN(d.getTime())) return "-";
  return new Intl.DateTimeFormat("en-BD", {
    timeZone: APP_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(d);
}
