import { pool } from "./connection.js";

export async function waitForPostgres(maxRetries = 30, delay = 2000): Promise<void> {
  console.log("⏳ Waiting for PostgreSQL to be ready...");
  
  for (let i = 0; i < maxRetries; i++) {
    try {
      await pool.query("SELECT 1");
      console.log("✅ PostgreSQL is ready!");
      return;
    } catch (error: any) {
      if (i < maxRetries - 1) {
        // Only log detailed error on first attempt and every 5th attempt
        if (i === 0 || i % 5 === 0) {
          console.log(`  Attempt ${i + 1}/${maxRetries} failed, retrying in ${delay}ms...`);
          console.log(`  Error: ${error.message || error.code || 'Unknown error'}`);
        } else {
          console.log(`  Attempt ${i + 1}/${maxRetries} failed, retrying in ${delay}ms...`);
        }
        await new Promise((resolve) => setTimeout(resolve, delay));
      } else {
        console.error("❌ Failed to connect to PostgreSQL after all retries");
        console.error("❌ Last error:", error.message || error.code || error);
        console.error("❌ Check your .env file DB_PASSWORD matches your PostgreSQL password");
        throw error;
      }
    }
  }
}
