import { NextResponse, type NextRequest } from "next/server";
import { callAuth, cookieOptions, hasSession } from "@/lib/neon-auth";

const RENEWED = "sarte-renewed";

/** Refreshes the sign-in session and sets a per-request content security policy. */
export async function proxy(request: NextRequest) {
  const nonce = btoa(crypto.randomUUID());
  const dev = process.env.NODE_ENV === "development";
  const media = new URL(process.env.STORAGE_ENDPOINT!).origin;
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

  // Neon Auth extends a session when it is used, and only this file can store the result. Twice a day is enough.
  // This never decides who is signed in: every page and action checks that for itself.
  const jar = request.cookies.getAll();
  if (request.method === "GET" && !request.headers.has("next-router-prefetch") && hasSession(jar) && !request.cookies.has(RENEWED)) {
    const { cookies, error } = await callAuth({ cookies: jar, headers: request.headers }, "get-session");
    for (const c of cookies) request.cookies.set(c.name, c.value);
    headers.set("cookie", request.cookies.toString());
    response = NextResponse.next({ request: { headers } });
    for (const c of cookies) response.cookies.set(c.name, c.value, cookieOptions(c));
    if (!error) response.cookies.set(RENEWED, "1", cookieOptions({ name: RENEWED, value: "1", maxAge: 43_200 }));
  }
  response.headers.set("content-security-policy", csp);
  if (/^\/(admin|delivery)(\/|$)/.test(request.nextUrl.pathname)) response.headers.set("x-robots-tag", "noindex");
  return response;
}

export const config = { matcher: ["/((?!_next/static|_next/image|images/|videos/|icon.svg|robots.txt|sitemap.xml|api/webhooks).*)"] };
