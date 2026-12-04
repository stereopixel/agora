import { Kysely, PostgresDialect, sql } from "kysely";
import { Pool } from "pg";
import env from "../env";
import { logger } from "../logger";
import type { Database } from "./types";

const SLOW_QUERY_MS = 500;

export const pool = new Pool({
  connectionString: env.DATABASE_URL,
  max: env.DB_POOL_MAX,
  statement_timeout: 30_000,
  idle_in_transaction_session_timeout: 60_000,
});

export const db = new Kysely<Database>({
  dialect: new PostgresDialect({ pool }),
  log(event) {
    if (event.level === "error") {
      logger.error({
        event: "db.query.error",
        durationMs: event.queryDurationMillis,
        sql: event.query.sql.slice(0, 200),
        error: (event.error as Error)?.message ?? String(event.error),
      });
    } else if (event.queryDurationMillis > SLOW_QUERY_MS) {
      logger.warn({ event: "db.query.slow", durationMs: event.queryDurationMillis, sql: event.query.sql.slice(0, 200) });
    }
  },
});

export async function pingDb(): Promise<boolean> {
  try {
    await sql`select 1`.execute(db);
    return true;
  } catch {
    return false;
  }
}
