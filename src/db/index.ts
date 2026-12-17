import { neon } from "@neondatabase/serverless";
import { drizzle as drizzleNeon } from "drizzle-orm/neon-http";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

type DbClient = ReturnType<typeof drizzleNeon<typeof schema>> | ReturnType<typeof drizzlePg<typeof schema>>;

let cachedDb: DbClient | null = null;
let cachedPool: Pool | null = null;

function isLocalPostgres(url: string): boolean {
  return (
    url.includes("localhost") ||
    url.includes("127.0.0.1") ||
    url.includes("@postgres:") ||
    process.env.USE_PG_POOL === "true"
  );
}

export function getDb(): DbClient {
  if (cachedDb) return cachedDb;

  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL environment variable is not set");
  }

  if (isLocalPostgres(url)) {
    cachedPool = new Pool({ connectionString: url });
    cachedDb = drizzlePg(cachedPool, { schema });
  } else {
    const sql = neon(url);
    cachedDb = drizzleNeon(sql, { schema });
  }

  return cachedDb;
}

export async function closeDb(): Promise<void> {
  if (cachedPool) {
    await cachedPool.end();
    cachedPool = null;
  }
  cachedDb = null;
}

export const db = new Proxy({} as DbClient, {
  get(_target, prop) {
    const instance = getDb();
    const value = (instance as unknown as Record<string | symbol, unknown>)[prop];
    return typeof value === "function" ? value.bind(instance) : value;
  },
});

export * from "./schema";
