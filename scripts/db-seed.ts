import { loadLocalEnv } from "./load-env";

async function main() {
  loadLocalEnv();
  const { closeDatabase, databaseSchema } = await import("@/lib/db");
  const { seedDatabase } = await import("@/lib/seed");
  await seedDatabase();
  console.log(`Non-destructive demo seed complete for schema ${databaseSchema()}. Existing records were not overwritten.`);
  await closeDatabase();
}

main().catch((error) => {
  console.error("Database seed failed:", error instanceof Error ? error.message : "unknown error");
  process.exitCode = 1;
});
