/** Who is calling, and how the server introduces them to Supabase. Shared by the pages and the proxy. */
type HeaderList = { get(name: string): string | null };

/** The host must set x-real-ip itself, or a visitor could choose this value. Vercel does. */
export const clientIp = (list: HeaderList) => list.get("x-real-ip") ?? list.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;

/**
 * Sign-ins pass through this server, so Supabase would count every customer as one visitor and could lock real people out.
 * With a secret key it accepts the visitor's own address and counts each person apart. Without one, sign-in still works.
 */
export function authConnection(list: HeaderList) {
  const secret = process.env.SUPABASE_SECRET_KEY, ip = clientIp(list);
  if (!secret?.startsWith("sb_secret_") || !ip) return { key: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, options: {} };
  return { key: secret, options: { global: { headers: { "sb-forwarded-for": ip } } } };
}

/** No script on the site reads the session, so none may. */
export const sessionCookie = <T extends object>(options: T) => ({ ...options, httpOnly: true, sameSite: "lax" as const, secure: (process.env.NEXT_PUBLIC_SITE_URL ?? "").startsWith("https:") });
