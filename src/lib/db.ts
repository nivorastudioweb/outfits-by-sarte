import "server-only";
import postgres, { type Sql, type TransactionSql } from "postgres";
import { env } from "./env";

/**
 * Three ways to reach the database:
 *   asPublic  visitor rights, row-level security on
 *   asUser    the signed-in person's rights, row-level security on
 *   service   full rights; only for bags, orders, payments and rate limits
 * Prefer the first two. Reach for `service` only when a guest has no account to act as.
 */
const store = globalThis as unknown as { sartePool?: Sql };

export function service(): Sql {
  // The transaction pooler does not support prepared statements.
  return (store.sartePool ??= postgres(env.databaseUrl, { prepare: false, max: 8, idle_timeout: 20, connect_timeout: 10, onnotice: () => {} }));
}

export type Tx = TransactionSql;

export function asPublic<T>(run: (tx: Tx) => Promise<T>): Promise<T> {
  return service().begin(async (tx) => {
    await tx`select set_config('role', 'anon', true)`;
    return run(tx);
  }) as Promise<T>;
}

export function asUser<T>(userId: string, run: (tx: Tx) => Promise<T>): Promise<T> {
  return service().begin(async (tx) => {
    await tx`select set_config('request.jwt.claims', ${JSON.stringify({ sub: userId, role: "authenticated" })}, true), set_config('role', 'authenticated', true)`;
    return run(tx);
  }) as Promise<T>;
}

/** The code raised by our own database functions, e.g. "OUT_OF_STOCK", with any detail after the colon. */
export function dbCode(error: unknown): { code: string; detail: string } {
  const message = error instanceof Error ? error.message : "";
  const [code, ...detail] = message.split(":");
  return { code, detail: detail.join(":").trim() };
}
