import { readFile } from "node:fs/promises";
import { loadLocalEnv } from "./load-env";

async function main() {
  loadLocalEnv();
  const { closeDatabase, databaseSchema, execSql, query, table } = await import("@/lib/db");
  const { seedDatabase } = await import("@/lib/seed");
  const schema = databaseSchema();
  const migration = await readFile(new URL("../db/migrations/001_initial.sql", import.meta.url), "utf8");
  await execSql(`CREATE SCHEMA IF NOT EXISTS "${schema}"`);
  await execSql(migration.replaceAll("__SCHEMA__", `"${schema}"`));
  await seedDatabase();
  const counts = await query<{ table_name: string; records: number }>(`
    SELECT 'users' AS table_name, count(*)::int AS records FROM ${table("users")}
    UNION ALL SELECT 'sellers', count(*)::int FROM ${table("sellers")}
    UNION ALL SELECT 'listings', count(*)::int FROM ${table("listings")}
    UNION ALL SELECT 'photos', count(*)::int FROM ${table("listing_photos")}
    UNION ALL SELECT 'inquiries', count(*)::int FROM ${table("inquiries")}
    ORDER BY table_name
  `);
  console.log(`Migration and non-destructive seed complete for schema ${schema}.`);
  for (const row of counts.rows) console.log(`  ${row.table_name}: ${row.records}`);
}

main().catch((error) => {
  console.error("Database migration failed:", error instanceof Error ? error.message : "unknown error");
  process.exitCode = 1;
}).finally(async () => {
  const { closeDatabase } = await import("@/lib/db");
  await closeDatabase().catch(() => undefined);
});
