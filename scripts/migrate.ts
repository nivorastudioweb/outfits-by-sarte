/**
 * Brings the database in DATABASE_URL up to date. Each file in db/migrations runs once, in order,
 * and either completes or changes nothing. Safe to run again.
 *
 *   npm run db:migrate
 */
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import postgres, { type Sql } from "postgres";

const dir = path.resolve(import.meta.dirname, "../db/migrations");

export async function migrate(sql: Sql) {
  const [auth] = await sql`select to_regclass('neon_auth."user"') as found`;
  if (!auth.found) throw new Error("Turn on Neon Auth for this database first. The store's tables refer to its users.");
  await sql`create schema if not exists private`;
  await sql`create table if not exists private.migrations (name text primary key, ran_at timestamptz not null default now())`;
  await sql`alter table private.migrations enable row level security`;
  for (const name of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
    const ran = await sql.begin(async (tx) => {
      await tx`select pg_advisory_xact_lock(724001)`;
      const [done] = await tx`select 1 from private.migrations where name = ${name}`;
      if (done) return false;
      await tx.unsafe(readFileSync(path.join(dir, name), "utf8"));
      await tx`insert into private.migrations (name) values (${name})`;
      return true;
    });
    console.log(ran ? `Applied ${name}` : `Already applied ${name}`);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (!process.env.DATABASE_URL) throw new Error("Set DATABASE_URL first. See .env.example.");
  const sql = postgres(process.env.DATABASE_URL, { prepare: false, max: 1, onnotice: () => {} });
  try { await migrate(sql); } finally { await sql.end(); }
}
