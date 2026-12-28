import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/auth";
import { mergeGuestBag } from "@/lib/bag";
import { env } from "@/lib/env";
import { supabase } from "@/lib/supabase";

/** Lands sign-up and password links. Supports both of Supabase's link styles. */
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  const next = safeNext(q.get("next"));
  const client = await supabase();
  const code = q.get("code"), hash = q.get("token_hash"), type = q.get("type");
  const { data, error } = code ? await client.auth.exchangeCodeForSession(code)
    : hash && type ? await client.auth.verifyOtp({ token_hash: hash, type: type as EmailOtpType })
    : { data: { user: null }, error: new Error("missing code") };
  if (error || !data.user) return NextResponse.redirect(`${env.siteUrl}/login?why=expired`);
  await mergeGuestBag(data.user.id);
  return NextResponse.redirect(env.siteUrl + next);
}
