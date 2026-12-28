import { NextResponse, type NextRequest } from "next/server";
import { listProducts } from "@/lib/catalog";
import { getContent } from "@/lib/content";
import { withinLimit } from "@/lib/rate-limit";

export async function GET(request: NextRequest) {
  const q = (request.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 80);
  if (q.length < 2) return NextResponse.json({ items: [], total: 0, collections: [] });
  if (!(await withinLimit("search", 120, 60))) return NextResponse.json({ error: "slow down" }, { status: 429 });
  const [{ items, total }, { collections }] = await Promise.all([listProducts({ q, perPage: 6 }), getContent()]);
  const needle = q.toLowerCase();
  return NextResponse.json({ items, total, collections: collections.filter((c) => `${c.name} ${c.note}`.toLowerCase().includes(needle)).slice(0, 3).map((c) => ({ slug: c.slug, name: c.name })) });
}
