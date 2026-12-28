import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { authConnection, sessionCookie } from "@/lib/client";

/** Refreshes the sign-in session and sets a per-request content security policy. */
export async function proxy(request: NextRequest) {
  const nonce = btoa(crypto.randomUUID());
  const dev = process.env.NODE_ENV === "development";
  const media = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!).origin;
  const secure = (process.env.NEXT_PUBLIC_SITE_URL ?? "").startsWith("https:");
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    `img-src 'self' data: blob: ${media} https://*.razorpay.com`,
    "font-src 'self' https://fonts.gstatic.com",
    `connect-src 'self' https://*.razorpay.com${dev ? " ws:" : ""}`,
    "frame-src https://*.razorpay.com https://www.google.com",
    "media-src 'self'", "object-src 'none'", "base-uri 'self'", "form-action 'self' https://*.razorpay.com", "frame-ancestors 'none'",
    ...(secure ? ["upgrade-insecure-requests"] : []),
  ].join("; ");

  const headers = new Headers(request.headers);
  headers.set("x-nonce", nonce);
  headers.set("content-security-policy", csp);
  headers.set("x-path", request.nextUrl.pathname);
  let response = NextResponse.next({ request: { headers } });

  // A page loaded ahead of a click does not need the session refreshed. The page itself still checks who is asking.
  if (!request.headers.has("next-router-prefetch") && request.cookies.getAll().some((c) => c.name.startsWith("sb-"))) {
    const { key, options } = authConnection(request.headers);
    const client = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, {
      ...options,
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (list) => {
          for (const { name, value } of list) request.cookies.set(name, value);
          headers.set("cookie", request.cookies.toString());
          response = NextResponse.next({ request: { headers } });
          for (const { name, value, options } of list) response.cookies.set(name, value, sessionCookie(options));
        },
      },
    });
    await client.auth.getUser();
  }
  response.headers.set("content-security-policy", csp);
  if (request.nextUrl.pathname.startsWith("/admin")) response.headers.set("x-robots-tag", "noindex");
  return response;
}

export const config = { matcher: ["/((?!_next/static|_next/image|images/|videos/|icon.svg|robots.txt|sitemap.xml|api/webhooks).*)"] };
