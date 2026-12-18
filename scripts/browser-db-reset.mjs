import { mkdir, rm } from "node:fs/promises";

const expected = "pglite://.cache/playwright-pglite";
if (process.env.DATABASE_URL !== expected) {
  throw new Error("Refusing to reset anything except the disposable Playwright PGlite database.");
}
await rm(".cache/playwright-pglite", { recursive: true, force: true });
await mkdir(".cache", { recursive: true });
