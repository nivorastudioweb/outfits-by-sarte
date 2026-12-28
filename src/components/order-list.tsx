import Link from "next/link";
import { asUser } from "@/lib/db";
import { formatDay, statusLabel } from "@/lib/format";
import { formatPaise } from "@/lib/money";
export async function OrderList({ userId, limit }: { userId: string; limit: number }) {
  const orders = await asUser(userId, (tx) => tx`select id, number, status, total_paise, created_at, (select sum(quantity)::int from public.order_items i where i.order_id = o.id) as pieces from public.orders o where user_id = ${userId} order by created_at desc limit ${limit}`);
  if (!orders.length) return <p className="text-muted">No orders yet. <Link href="/shop" className="link text-ink">Browse the shop</Link></p>;
  return <ul className="border-t border-line">{orders.map((o) => <li key={o.id} className="border-b border-line"><Link href={`/account/orders/${o.id}`} className="flex flex-wrap items-center justify-between gap-x-8 gap-y-1 py-4 hover:bg-mist"><span><span className="block font-medium">{o.number}</span><span className="text-sm text-muted">{formatDay(o.created_at)}, {o.pieces} {o.pieces === 1 ? "piece" : "pieces"}</span></span><span className="text-right"><span className="block tabular-nums">{formatPaise(o.total_paise)}</span><span className="text-sm text-muted">{statusLabel[o.status]}</span></span></Link></li>)}</ul>;
}
