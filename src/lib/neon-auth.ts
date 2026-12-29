/**
 * Talks to Neon Auth, which runs Better Auth, over its HTTP API. Shared by the pages and the proxy.
 * The browser never speaks to it: this server passes the session cookies on in both directions.
 * Neon Auth limits attempts per account. Limits per visitor are ours, in rate-limit.ts.
 */

const PREFIX = "__Secure-neon-auth";
type Cookie = { name: string; value: string };
export type SessionCookie = Cookie & { maxAge?: number; expires?: Date };
export type AuthUser = { id: string; email: string; name: string; emailVerified: boolean };
export type AuthReply<T> = { data: T | null; error: { status: number; code: string } | null; cookies: SessionCookie[] };
type Caller = { cookies: Cookie[]; headers: { get(name: string): string | null } };

export const hasSession = (cookies: Cookie[]) => cookies.some((c) => c.name === `${PREFIX}.session_token` && c.value);

function readCookie(line: string): SessionCookie {
  const [pair, ...rest] = line.split(";");
  const at = pair.indexOf("=");
  const out: SessionCookie = { name: pair.slice(0, at).trim(), value: decodeURIComponent(pair.slice(at + 1).trim()) };
  for (const part of rest) {
    const cut = part.indexOf("=");
    const key = part.slice(0, cut < 0 ? undefined : cut).trim(), value = cut < 0 ? "" : part.slice(cut + 1).trim();
    if (/^max-age$/i.test(key) && Number.isFinite(Number(value))) out.maxAge = Number(value);
    if (/^expires$/i.test(key) && !Number.isNaN(Date.parse(value))) out.expires = new Date(value);
  }
  return out;
}

/** No script on the site reads the session, so none may. Browsers accept secure cookies on localhost too. */
export const cookieOptions = ({ maxAge, expires }: SessionCookie) => ({ path: "/", httpOnly: true, secure: true, sameSite: "lax" as const, maxAge, expires });

export async function callAuth<T>(caller: Caller, path: string, body?: object): Promise<AuthReply<T>> {
  const base = process.env.NEON_AUTH_BASE_URL;
  if (!base) throw new Error("Missing environment variable NEON_AUTH_BASE_URL. See .env.example.");
  const headers = new Headers({
    cookie: caller.cookies.filter((c) => c.name.startsWith(PREFIX)).map((c) => `${c.name}=${encodeURIComponent(c.value)}`).join("; "),
    origin: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").origin,
  });
  const agent = caller.headers.get("user-agent");
  if (agent) headers.set("user-agent", agent);
  if (body) headers.set("content-type", "application/json");
  try {
    const reply = await fetch(`${base.replace(/\/$/, "")}/${path}`, { method: body ? "POST" : "GET", headers, body: body && JSON.stringify(body), cache: "no-store", redirect: "manual", signal: AbortSignal.timeout(10_000) });
    const json = await reply.json().catch(() => null);
    return { data: reply.ok ? json : null, error: reply.ok ? null : { status: reply.status, code: json?.code ?? "" }, cookies: reply.headers.getSetCookie().map(readCookie).filter((c) => c.name.startsWith(PREFIX)) };
  } catch (error) {
    console.error("Neon Auth could not be reached", path, error instanceof Error ? error.name : "");
    return { data: null, error: { status: 503, code: "UNREACHABLE" }, cookies: [] };
  }
}
