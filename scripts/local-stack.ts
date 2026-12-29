/**
 * LOCAL DEVELOPMENT ONLY. Runs a real Postgres plus a minimal stand-in for the
 * Neon Auth and Neon Object Storage endpoints this app calls, so the store can be
 * built and tested offline. Its answers copy what the real services were seen to
 * return. Production always uses Neon itself.
 *
 *   npm run local            keep existing data
 *   npm run local -- --reset start from a clean database
 *
 * Emails are never sent. Open http://127.0.0.1:54321/mailbox to read their codes.
 */
import { randomBytes, randomInt, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer, type IncomingMessage } from "node:http";
import path from "node:path";
import EmbeddedPostgres from "embedded-postgres";
import postgres from "postgres";
import { migrate } from "./migrate";

const root = path.resolve(import.meta.dirname, "..");
const home = path.join(root, ".local");
const data = path.join(home, "pg");
const media = path.join(home, "media");
const PG_PORT = Number(process.env.LOCAL_PG_PORT ?? 54329);
const API_PORT = Number(process.env.LOCAL_API_PORT ?? 54321);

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
if (fresh) await sql.unsafe(readFileSync(path.join(root, "scripts/local-auth.sql"), "utf8"));
await migrate(sql);

// Auth -----------------------------------------------------------------------

const SESSION = "__Secure-neon-auth.session_token";
const hash = (password: string, salt = randomBytes(16).toString("hex")) => `${salt}:${scryptSync(password, salt, 32).toString("hex")}`;
const matches = (password: string, stored: string) => {
  const [salt, digest] = stored.split(":");
  return timingSafeEqual(Buffer.from(digest, "hex"), scryptSync(password, salt, 32));
};
type User = { id: string; name: string; email: string; emailVerified: boolean; password?: string };
const present = ({ id, name, email, emailVerified }: User) => ({ id, name, email, emailVerified, image: null, role: "user", banned: false });
const find = async (email: unknown) => (await sql<User[]>`select u.*, a.password from neon_auth."user" u left join neon_auth.account a on a."userId" = u.id where u.email = ${String(email).toLowerCase()}`)[0];
const cookie = (value: string, age: number) => `${SESSION}=${value}; Max-Age=${age}; Path=/; HttpOnly; Secure; SameSite=None; Partitioned`;
const tokenOf = (req: IncomingMessage) => (req.headers.cookie ?? "").split("; ").find((c) => c.startsWith(`${SESSION}=`))?.slice(SESSION.length + 1) ?? "";
async function open(user: User) {
  const token = randomBytes(24).toString("base64url");
  await sql`insert into neon_auth.session (token, "userId", "expiresAt") values (${token}, ${user.id}, now() + interval '7 days')`;
  return token;
}

const mailbox: { to: string; subject: string; code: string; at: string }[] = [];
async function mail(to: string, kind: "email-verification" | "forget-password") {
  const code = String(randomInt(1_000_000)).padStart(6, "0");
  await sql`delete from neon_auth.verification where identifier = ${`${kind}-otp-${to}`}`;
  await sql`insert into neon_auth.verification (identifier, value, "expiresAt") values (${`${kind}-otp-${to}`}, ${code}, now() + interval '5 minutes')`;
  mailbox.unshift({ to, subject: kind, code, at: new Date().toISOString() });
}
/** Uses the code up. Returns the error code Neon Auth gives, or null. */
async function redeem(to: string, kind: string, code: unknown) {
  const identifier = `${kind}-otp-${to.toLowerCase()}`;
  const [row] = await sql`select * from neon_auth.verification where identifier = ${identifier} and "expiresAt" > now()`;
  if (!row) return "INVALID_OTP";
  if (row.tries >= 3) { await sql`delete from neon_auth.verification where id = ${row.id}`; return "TOO_MANY_ATTEMPTS"; }
  if (row.value !== code) { await sql`update neon_auth.verification set tries = tries + 1 where id = ${row.id}`; return "INVALID_OTP"; }
  await sql`delete from neon_auth.verification where id = ${row.id}`;
  return null;
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", `http://127.0.0.1:${API_PORT}`);
  const send = (status: number, body: unknown, cookies: string[] = []) => { res.writeHead(status, { "content-type": "application/json", ...(cookies.length ? { "set-cookie": cookies } : {}) }); res.end(JSON.stringify(body)); };
  const fail = (status: number, code: string) => send(status, { code, message: code });
  try {
    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(chunk as Buffer);
    const raw = Buffer.concat(chunks);

    if (url.pathname === "/mailbox") {
      if (url.searchParams.has("json")) return send(200, mailbox);
      const esc = (s: string) => s.replace(/[<>&"]/g, (c) => `&#${c.charCodeAt(0)};`);
      res.writeHead(200, { "content-type": "text/html" });
      const accounts = await sql`select email from neon_auth."user" where email like '%@local.test' order by "createdAt"`;
      return res.end(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta http-equiv="refresh" content="4"><title>Practice mailbox</title><style>body{max-width:34rem;margin:3rem auto;padding:0 1.25rem;font:16px/1.6 system-ui;color:#211c1a;background:#f5f1e9}h1,h2{color:#451d2b}b{font-size:2rem;letter-spacing:.12em}.m{padding:1rem 1.25rem;margin:1rem 0;background:#fffdfa;border:1px solid #d9d0c4}</style>
        <h1>Practice mailbox</h1><p>Codes for the practice store arrive here in place of real emails. The newest is on top.</p>
        ${mailbox.map((m) => `<div class="m">${m.subject === "forget-password" ? "Code to choose a new password" : "Code to confirm your email"}<br><b>${m.code}</b><br>${esc(m.to)}, ${new Date(m.at).toLocaleTimeString("en-IN")}</div>`).join("") || `<div class="m">No codes yet. Create an account in the store and the code will appear here.</div>`}
        ${accounts.length ? `<h2>Ready-made accounts</h2><p>Sign in with any of these. The password for all of them is <strong>local-password-1</strong>. They exist only on this computer.</p><ul>${accounts.map((a) => `<li>${esc(a.email)}</li>`).join("")}</ul>` : ""}`);
    }

    // Storage: public to read, and writable only with the signed key, like the real bucket.
    const object = url.pathname.match(/^\/media\/([\w-]+\.webp)$/);
    if (object) {
      const file = path.join(media, object[1]);
      if (req.method === "PUT") {
        if (!/^AWS4-HMAC-SHA256 Credential=local-key\/\d{8}\/local\/s3\/aws4_request, .*Signature=[0-9a-f]{64}$/.test(req.headers.authorization ?? "")) return send(403, { error: "AccessDenied" });
        writeFileSync(file, raw);
        res.writeHead(200); return res.end();
      }
      if (req.method !== "GET" || !existsSync(file)) return send(404, { error: "NoSuchKey" });
      res.writeHead(200, { "content-type": "image/webp" });
      return res.end(readFileSync(file));
    }

    const route = `${req.method} ${url.pathname.replace(/^\/auth\//, "")}`;
    const body = raw.length ? JSON.parse(raw.toString()) : {};
    if (req.method === "POST" && !/^http:\/\/localhost(:\d+)?$/.test(req.headers.origin ?? "")) return fail(403, "INVALID_ORIGIN");

    if (route === "POST sign-up/email") {
      const email = String(body.email).toLowerCase();
      if (String(body.password).length < 8) return fail(400, "PASSWORD_TOO_SHORT");
      // The real service hides whether an address is registered: same answer, made-up id, no email.
      if (await find(email)) return send(200, { token: null, user: present({ id: randomUUID(), name: body.name, email, emailVerified: false }) });
      const [user] = await sql<User[]>`insert into neon_auth."user" (name, email, "emailVerified") values (${body.name}, ${email}, false) returning *`;
      await sql`insert into neon_auth.account ("userId", password) values (${user.id}, ${hash(body.password)})`;
      await mail(email, "email-verification");
      return send(200, { token: null, user: present(user) });
    }
    if (route === "POST sign-in/email") {
      const user = await find(body.email);
      if (!user?.password || !matches(String(body.password), user.password)) return fail(401, "INVALID_EMAIL_OR_PASSWORD");
      if (!user.emailVerified) { await mail(user.email, "email-verification"); return fail(403, "EMAIL_NOT_VERIFIED"); }
      const token = await open(user);
      return send(200, { redirect: false, token, user: present(user) }, [cookie(token, 604_800)]);
    }
    if (route === "GET get-session") {
      const token = tokenOf(req);
      const [user] = await sql<User[]>`select u.* from neon_auth.session s join neon_auth."user" u on u.id = s."userId" where s.token = ${token} and s."expiresAt" > now()`;
      return user ? send(200, { session: { token, userId: user.id }, user: present(user) }) : send(200, null, token ? [cookie("", 0)] : []);
    }
    if (route === "POST sign-out") {
      await sql`delete from neon_auth.session where token = ${tokenOf(req)}`;
      return send(200, { success: true }, [cookie("", 0)]);
    }
    if (route === "POST email-otp/send-verification-otp") {
      const user = await find(body.email);
      if (user && !user.emailVerified) await mail(user.email, "email-verification");
      return send(200, { success: true });
    }
    if (route === "POST email-otp/verify-email") {
      const user = await find(body.email);
      const problem = await redeem(String(body.email), "email-verification", body.otp);
      if (problem || !user) return fail(problem === "TOO_MANY_ATTEMPTS" ? 403 : 400, problem ?? "INVALID_OTP");
      await sql`update neon_auth."user" set "emailVerified" = true where id = ${user.id}`;
      const token = await open(user);
      return send(200, { status: true, token, user: present({ ...user, emailVerified: true }) }, [cookie(token, 604_800)]);
    }
    if (route === "POST email-otp/request-password-reset") {
      const user = await find(body.email);
      if (user) await mail(user.email, "forget-password");
      return send(200, { success: true });
    }
    if (route === "POST email-otp/reset-password") {
      const user = await find(body.email);
      const problem = await redeem(String(body.email), "forget-password", body.otp);
      if (problem || !user) return fail(problem === "TOO_MANY_ATTEMPTS" ? 403 : 400, problem ?? "INVALID_OTP");
      await sql`update neon_auth.account set password = ${hash(String(body.password))} where "userId" = ${user.id}`;
      await sql`update neon_auth."user" set "emailVerified" = true where id = ${user.id}`;
      await sql`delete from neon_auth.session where "userId" = ${user.id}`;
      return send(200, { success: true });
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
