import cron from "node-cron";
import { pool } from "../db/connection.js";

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
