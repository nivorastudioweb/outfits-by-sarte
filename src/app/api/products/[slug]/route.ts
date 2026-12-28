import { NextResponse } from "next/server";
import { getProduct } from "@/lib/catalog";

export async function GET(_: Request, { params }: { params: Promise<{ slug: string }> }) {
  const product = await getProduct((await params).slug);
  return product ? NextResponse.json(product) : NextResponse.json({ error: "not found" }, { status: 404 });
}
