/**
 * Run database migrations on startup.
 * Used by Railway to ensure the DB schema is up to date before starting the server.
 */
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function runMigrations() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    console.log("[migrate] No DATABASE_URL set, skipping migrations");
    return;
  }

  console.log("[migrate] Running database migrations...");
  const pool = new Pool({
    connectionString,
    ssl: { rejectUnauthorized: false },
  });

  const db = drizzle(pool);

  try {
    await migrate(db, {
      migrationsFolder: path.resolve(__dirname, "../drizzle/migrations"),
    });
    console.log("[migrate] Migrations completed successfully");
  } catch (error) {
    console.error("[migrate] Migration failed:", error);
    throw error;
  } finally {
    await pool.end();
  }
}

runMigrations().catch((err) => {
  console.error("[migrate] Fatal error:", err);
  process.exit(1);
});
