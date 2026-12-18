import { Pool, type PoolClient } from "pg";
import type { PGlite, Transaction } from "@electric-sql/pglite";

export type DbRow = Record<string, unknown>;
export type QueryExecutor = {
  query<T extends DbRow = DbRow>(text: string, params?: unknown[]): Promise<{ rows: T[]; rowCount: number }>;
  exec(sql: string): Promise<void>;
};

type GlobalDatabase = typeof globalThis & {
  __elmPool?: Pool;
  __elmPGlite?: PGlite;
};

const globalDatabase = globalThis as GlobalDatabase;

export function databaseSchema() {
  const schema = process.env.DB_SCHEMA || "elm";
  if (!/^[a-z_][a-z0-9_]*$/.test(schema)) throw new Error("DB_SCHEMA must be a lowercase PostgreSQL identifier.");
  return schema;
}

export function table(name: string) {
  if (!/^[a-z_][a-z0-9_]*$/.test(name)) throw new Error("Invalid table identifier.");
  return `"${databaseSchema()}"."${name}"`;
}

function connectionString() {
  const value = process.env.DATABASE_URL;
  if (!value) throw new Error("DATABASE_URL is required. Run npm run db:migrate after configuring it.");
  return value;
}

function pool() {
  if (!globalDatabase.__elmPool) {
    globalDatabase.__elmPool = new Pool({
      connectionString: connectionString(),
      enableChannelBinding: true,
      connectionTimeoutMillis: 10_000,
      idleTimeoutMillis: 30_000,
      max: process.env.VERCEL ? 4 : 10,
    });
  }
  return globalDatabase.__elmPool;
}

async function pglite() {
  if (!globalDatabase.__elmPGlite) {
    const { PGlite: Database } = await import("@electric-sql/pglite");
    const value = connectionString();
    const path = value.replace(/^pglite:(?:\/\/)?/, "");
    globalDatabase.__elmPGlite = !path || path === "memory" ? new Database() : new Database(path);
  }
  return globalDatabase.__elmPGlite;
}

export function isPGlite() {
  return connectionString().startsWith("pglite");
}

function wrapPGlite(database: PGlite | Transaction): QueryExecutor {
  return {
    async query<T extends DbRow = DbRow>(text: string, params: unknown[] = []) {
      const result = await database.query<T>(text, params);
      return { rows: result.rows, rowCount: result.rowCount ?? result.affectedRows ?? result.rows.length };
    },
    async exec(sql: string) {
      await database.exec(sql);
    },
  };
}

function wrapPG(client: Pool | PoolClient): QueryExecutor {
  return {
    async query<T extends DbRow = DbRow>(text: string, params: unknown[] = []) {
      const result = await client.query(text, params);
      return { rows: result.rows as T[], rowCount: result.rowCount ?? 0 };
    },
    async exec(sql: string) {
      await client.query(sql);
    },
  };
}

export async function query<T extends DbRow = DbRow>(text: string, params: unknown[] = []) {
  const executor = isPGlite() ? wrapPGlite(await pglite()) : wrapPG(pool());
  return executor.query<T>(text, params);
}

export async function transaction<T>(callback: (executor: QueryExecutor) => Promise<T>): Promise<T> {
  if (isPGlite()) {
    const database = await pglite();
    return database.transaction((tx) => callback(wrapPGlite(tx)));
  }
  const client = await pool().connect();
  try {
    await client.query("BEGIN");
    const result = await callback(wrapPG(client));
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

export async function execSql(sql: string, executor?: QueryExecutor) {
  if (executor) return executor.exec(sql);
  if (isPGlite()) await (await pglite()).exec(sql);
  else await pool().query(sql);
}

export async function closeDatabase() {
  if (globalDatabase.__elmPool) {
    await globalDatabase.__elmPool.end();
    globalDatabase.__elmPool = undefined;
  }
  if (globalDatabase.__elmPGlite) {
    await globalDatabase.__elmPGlite.close();
    globalDatabase.__elmPGlite = undefined;
  }
}
