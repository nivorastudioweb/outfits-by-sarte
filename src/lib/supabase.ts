import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies, headers } from "next/headers";
import { authConnection, sessionCookie } from "./client";
import { env } from "./env";

async function connect(key: string, options: object) {
  const jar = await cookies();
  return createServerClient(env.supabaseUrl, key, {
    ...options,
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (list) => {
        // Server Components cannot set cookies. The proxy refreshes the session for them.
        try { for (const { name, value, options } of list) jar.set(name, value, sessionCookie(options)); } catch {}
      },
    },
  });
}

/** Sign-in only. It may carry the secret key, so nothing else on the client is handed out. */
export async function supabaseAuth() {
  const { key, options } = authConnection(await headers());
  return (await connect(key, options)).auth;
}

/** Photographs, always with the person's own session, so the storage policies apply. */
export const supabaseStorage = async () => (await connect(env.supabaseKey, {})).storage;
