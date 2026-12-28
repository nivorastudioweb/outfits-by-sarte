import Link from "next/link";
import { ProductGrid } from "@/components/product";
import { requireViewer } from "@/lib/auth";
import { listProducts } from "@/lib/catalog";
import { asUser } from "@/lib/db";
export default async function Wishlist() {
  const v = await requireViewer("/account/wishlist");
  const ids = (await asUser(v.id, (tx) => tx`select product_id from public.wishlist_items where user_id = ${v.id} order by created_at desc limit 100`)).map((r) => r.product_id as string);
  const { items } = await listProducts({ ids, perPage: 100 });
  return <><h1 className="mb-8 text-3xl">Wishlist</h1>{items.length ? <ProductGrid products={items} /> : <><p>Tap the heart on a piece to keep it here.</p><Link href="/shop" className="btn mt-6">Browse the shop</Link></>}</>;
}
