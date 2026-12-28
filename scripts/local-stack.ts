/**
 * LOCAL DEVELOPMENT ONLY. Runs a real Postgres plus a minimal stand-in for the
 * Supabase Auth and Storage endpoints this app calls, so the store can be built
 * and tested without a Supabase project. Production always uses Supabase itself.
 *
 *   npm run local            keep existing data
 *   npm run local -- --reset start from a clean database
 *
 * Emails are never sent. Open http://127.0.0.1:54321/mailbox to follow their links.
 */
import { createHmac, randomBytes, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createServer, type IncomingMessage } from "node:http";
import path from "node:path";
import EmbeddedPostgres from "embedded-postgres";
import postgres from "postgres";

const root = path.resolve(import.meta.dirname, "..");
const home = path.join(root, ".local");
const data = path.join(home, "pg");
const media = path.join(home, "media");
const PG_PORT = Number(process.env.LOCAL_PG_PORT ?? 54329);
const API_PORT = Number(process.env.LOCAL_API_PORT ?? 54321);
const JWT_SECRET = "local-only-not-a-secret";

if (process.argv.includes("--reset")) rmSync(home, { recursive: true, force: true });
mkdirSync(media, { recursive: true });

const pg = new EmbeddedPostgres({
  databaseDir: data, user: "postgres", password: "postgres", port: PG_PORT, persistent: true,
  initdbFlags: ["--encoding=UTF8", "--locale=C", "--no-sync"], onLog: () => {}, onError: () => {},
  // Development data only, so trade crash safety for speed.
  postgresFlags: ["-c", "fsync=off", "-c", "full_page_writes=off"],
});
const fresh = !existsSync(path.join(data, "PG_VERSION"));
if (fresh) await pg.initialise();
await pg.start();
const sql = postgres(`postgres://postgres:postgres@127.0.0.1:${PG_PORT}/postgres`, { onnotice: () => {} });
if (fresh) {
  await sql.unsafe(readFileSync(path.join(root, "scripts/local-shim.sql"), "utf8"));
  const dir = path.join(root, "supabase/migrations");
  for (const file of readdirSync(dir).sort()) await sql.unsafe(readFileSync(path.join(dir, file), "utf8"));
}

// Auth -----------------------------------------------------------------------

const b64 = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
const sign = (body: string) => createHmac("sha256", JWT_SECRET).update(body).digest("base64url");
const hash = (password: string, salt = randomBytes(16).toString("hex")) => `${salt}:${scryptSync(password, salt, 32).toString("hex")}`;
const matches = (password: string, stored: string) => {
  const [salt, digest] = stored.split(":");
  return timingSafeEqual(Buffer.from(digest, "hex"), scryptSync(password, salt, 32));
};
type User = { id: string; email: string; raw_user_meta_data: object; email_confirmed_at: Date | null; created_at: Date; encrypted_password: string };
const present = (u: User) => ({
  id: u.id, aud: "authenticated", role: "authenticated", email: u.email, email_confirmed_at: u.email_confirmed_at,
  user_metadata: u.raw_user_meta_data, app_metadata: { provider: "email" }, identities: [{ id: u.id }], created_at: u.created_at,
});
async function session(user: User) {
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const body = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: user.id, email: user.email, role: "authenticated", aud: "authenticated", exp })}`;
  const refresh = randomUUID();
  await sql`insert into auth.refresh_tokens values (${refresh}, ${user.id})`;
  return { access_token: `${body}.${sign(body)}`, token_type: "bearer", expires_in: 3600, expires_at: exp, refresh_token: refresh, user: present(user) };
}
function claims(req: IncomingMessage): { sub: string } | null {
  const [head, body, signature] = (req.headers.authorization ?? "").replace("Bearer ", "").split(".");
  if (!signature || sign(`${head}.${body}`) !== signature) return null;
  const value = JSON.parse(Buffer.from(body, "base64url").toString());
  return value.exp * 1000 > Date.now() ? value : null;
}
const mailbox: { to: string; subject: string; link: string; at: string }[] = [];
async function mail(user: User, kind: string, redirect: string | null) {
  const code = randomUUID();
  await sql`insert into auth.one_time values (${code}, ${user.id}, ${kind})`;
  const link = new URL(redirect ?? "http://localhost:3000/");
  link.searchParams.set("code", code);
  mailbox.unshift({ to: user.email, subject: kind, link: link.toString(), at: new Date().toISOString() });
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", `http://127.0.0.1:${API_PORT}`);
  const send = (status: number, body: unknown) => { res.writeHead(status, { "content-type": "application/json" }); res.end(JSON.stringify(body)); };
  const fail = (status: number, code: string, msg: string) => send(status, { code: status, error_code: code, msg });
  try {
    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(chunk as Buffer);
    const raw = Buffer.concat(chunks);
    const json = () => (raw.length ? JSON.parse(raw.toString()) : {});
    const route = `${req.method} ${url.pathname}`;

    if (route === "GET /mailbox") {
      if (url.searchParams.has("json")) return send(200, mailbox);
      const esc = (s: string) => s.replace(/[<>&"]/g, (c) => `&#${c.charCodeAt(0)};`);
      res.writeHead(200, { "content-type": "text/html" });
      return res.end(`<h1>Local mailbox</h1>${mailbox.map((m) => `<p>${esc(m.at)} ${esc(m.to)}: <a href="${esc(m.link)}">${esc(m.subject)}</a></p>`).join("") || "No mail yet."}`);
    }
    if (route === "POST /auth/v1/signup") {
      const { email, password, data: meta } = json();
      const [taken] = await sql`select 1 from auth.users where email = ${email.toLowerCase()}`;
      // Supabase hides whether an address is registered, so this does too.
      if (taken) return send(200, { id: randomUUID(), email, identities: [] });
      const [user] = await sql<User[]>`insert into auth.users (email, encrypted_password, raw_user_meta_data) values (${email.toLowerCase()}, ${hash(password)}, ${sql.json(meta ?? {})}) returning *`;
      await mail(user, "signup", url.searchParams.get("redirect_to"));
      return send(200, present(user));
    }
    if (route === "POST /auth/v1/token") {
      const body = json();
      const grant = url.searchParams.get("grant_type");
      if (grant === "password") {
        const [user] = await sql<User[]>`select * from auth.users where email = ${String(body.email).toLowerCase()}`;
        if (!user || !matches(body.password, user.encrypted_password)) return fail(400, "invalid_credentials", "Invalid login credentials");
        if (!user.email_confirmed_at) return fail(400, "email_not_confirmed", "Email not confirmed");
        return send(200, await session(user));
      }
      if (grant === "refresh_token") {
        const [user] = await sql<User[]>`with t as (delete from auth.refresh_tokens where token = ${body.refresh_token} returning user_id) select u.* from auth.users u join t on t.user_id = u.id`;
        return user ? send(200, await session(user)) : fail(400, "refresh_token_not_found", "Invalid refresh token");
      }
      const [user] = await sql<User[]>`with t as (delete from auth.one_time where token = ${body.auth_code} returning user_id) update auth.users u set email_confirmed_at = coalesce(email_confirmed_at, now()) from t where t.user_id = u.id returning u.*`;
      return user ? send(200, await session(user)) : fail(400, "flow_state_not_found", "Link expired");
    }
    if (route === "POST /auth/v1/recover") {
      const [user] = await sql<User[]>`select * from auth.users where email = ${String(json().email).toLowerCase()}`;
      if (user) await mail(user, "recovery", url.searchParams.get("redirect_to"));
      return send(200, {});
    }
    if (url.pathname === "/auth/v1/user" || route === "POST /auth/v1/logout") {
      const who = claims(req);
      if (!who) return fail(401, "bad_jwt", "Invalid token");
      if (req.method === "POST") { await sql`delete from auth.refresh_tokens where user_id = ${who.sub}`; return send(200, {}); }
      if (req.method === "PUT") { const { password } = json(); if (password) await sql`update auth.users set encrypted_password = ${hash(password)} where id = ${who.sub}`; }
      const [user] = await sql<User[]>`select * from auth.users where id = ${who.sub}`;
      return user ? send(200, present(user)) : fail(403, "user_not_found", "User not found");
    }

    // Storage: access goes through the same row-level policies as Supabase.
    const object = url.pathname.match(/^\/storage\/v1\/object\/(public\/)?media\/([\w-]+\.webp)$/);
    if (object && req.method === "GET") {
      const file = path.join(media, object[2]);
      if (!existsSync(file)) return send(404, { error: "not_found" });
      res.writeHead(200, { "content-type": "image/webp" });
      return res.end(readFileSync(file));
    }
    if (object && req.method === "POST") {
      const who = claims(req);
      if (!who) return send(400, { statusCode: "403", error: "Unauthorized", message: "not signed in" });
      try {
        await sql.begin(async (tx) => {
          await tx`select set_config('request.jwt.claims', ${JSON.stringify(who)}, true), set_config('role', 'authenticated', true)`;
          await tx`insert into storage.objects (bucket_id, name) values ('media', ${object[2]})`;
        });
      } catch { return send(400, { statusCode: "403", error: "Unauthorized", message: "new row violates row-level security policy" }); }
      writeFileSync(path.join(media, object[2]), raw);
      return send(200, { Id: randomUUID(), Key: `media/${object[2]}` });
    }
    return send(404, { error: `Not part of the local stack: ${route}` });
  } catch (error) {
    console.error(error);
    send(500, { error: String(error) });
  }
});
server.listen(API_PORT, "127.0.0.1", () => console.log(`Local stack ready. Postgres ${PG_PORT}, auth and storage ${API_PORT}, mailbox http://127.0.0.1:${API_PORT}/mailbox`));

const stop = async () => { server.close(); await sql.end({ timeout: 2 }); await pg.stop(); process.exit(0); };
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
