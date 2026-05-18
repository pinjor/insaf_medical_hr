import { readFileSync, readdirSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { pool } from "./connection.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Create migrations table if it doesn't exist
async function ensureMigrationsTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id SERIAL PRIMARY KEY,
      filename VARCHAR(255) UNIQUE NOT NULL,
      executed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);
}

// Get list of executed migrations
async function getExecutedMigrations(): Promise<string[]> {
  const result = await pool.query("SELECT filename FROM schema_migrations ORDER BY id");
  return result.rows.map((row) => row.filename);
}

// Execute a migration file
async function executeMigration(filename: string, sql: string) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(sql);
    await client.query("INSERT INTO schema_migrations (filename) VALUES ($1)", [filename]);
    await client.query("COMMIT");
    console.log(`  ✓ ${filename}`);
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

// Run all migrations
export async function runMigrations() {
  try {
    await ensureMigrationsTable();

    const migrationsDir = join(__dirname, "../migrations");
    const files = readdirSync(migrationsDir)
      .filter((file) => file.endsWith(".sql"))
      .sort();

    const executed = await getExecutedMigrations();
    const pending = files.filter((file) => !executed.includes(file));

    if (pending.length === 0) {
      console.log("  No pending migrations");
      return;
    }

    console.log(`  Running ${pending.length} migration(s)...`);

    for (const file of pending) {
      const filePath = join(migrationsDir, file);
      const sql = readFileSync(filePath, "utf-8");
      await executeMigration(file, sql);
    }

    console.log("  All migrations completed!");
  } catch (error) {
    console.error("Migration error:", error);
    throw error;
  }
}

const isMain = process.argv[1]?.replace(/\\/g, "/").endsWith("server/db/migrate.ts");
if (isMain) {
  runMigrations()
    .then(async () => {
      await pool.end();
      process.exit(0);
    })
    .catch(async () => {
      try {
        await pool.end();
      } catch {
        /* ignore */
      }
      process.exit(1);
    });
}
