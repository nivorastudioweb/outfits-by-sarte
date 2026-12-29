import "server-only";
import { cookies, headers } from "next/headers";
import { callAuth, cookieOptions, hasSession, type AuthUser } from "./neon-auth";

/** Calls Neon Auth for the current visitor and keeps any session it hands back. */
export async function auth<T = { user?: AuthUser }>(path: string, body?: object) {
  const jar = await cookies();
  const reply = await callAuth<T>({ cookies: jar.getAll(), headers: await headers() }, path, body);
  // Pages cannot set cookies. The proxy renews the session for them.
  try { for (const c of reply.cookies) jar.set(c.name, c.value, cookieOptions(c)); } catch {}
  return reply;
}

export async function currentUser(): Promise<AuthUser | null> {
  if (!hasSession((await cookies()).getAll())) return null;
  const { data } = await auth<{ user: AuthUser } | null>("get-session");
  return data?.user?.emailVerified ? data.user : null;
}

/** Forgets the session in this browser even when Neon Auth could not be told. */
export async function signOutHere() {
  await auth("sign-out", {});
  const jar = await cookies();
  for (const c of jar.getAll()) if (c.name.startsWith("__Secure-neon-auth")) jar.set(c.name, "", cookieOptions({ ...c, maxAge: 0 }));
}
