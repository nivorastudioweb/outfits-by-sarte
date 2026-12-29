import { NextResponse } from "next/server";
import { getViewer } from "@/lib/auth";
import { findBagId, readBag } from "@/lib/bag";
import { asUser } from "@/lib/db";

/** Per-visitor state, loaded after the page so pages themselves stay the same for everyone. */
export async function GET() {
  const viewer = await getViewer();
  const [bag, saved] = await Promise.all([
    findBagId().then(readBag),
    viewer ? asUser(viewer.id, (tx) => tx`select product_id from public.wishlist_items`) : [],
  ]);
  return NextResponse.json({ bag, saved: saved.map((r) => r.product_id), signedIn: !!viewer, desk: viewer?.role === "delivery" ? "/delivery" : viewer?.role ? "/admin" : "" }, { headers: { "cache-control": "private, no-store" } });
}
