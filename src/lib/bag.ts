import "server-only";
import { cookies } from "next/headers";
import { service } from "./db";
import { getViewer } from "./auth";

const COOKIE = "sarte_bag";
const UUID = /^[0-9a-f-]{36}$/;

export type BagLine = {
  variant_id: string; quantity: number; slug: string; name: string; size: string; color: string;
  image: string | null; alt: string; unit: number; stock: number; available: boolean;
};
export type Bag = { lines: BagLine[]; count: number; subtotal: number };
export const EMPTY_BAG: Bag = { lines: [], count: 0, subtotal: 0 };

/** A guest's bag is found by a random id in an httpOnly cookie, a customer's by their account. */
export async function findBagId(create = false): Promise<string | null> {
  const sql = service();
  const viewer = await getViewer();
  if (viewer) {
    const [row] = await sql`select id from public.carts where user_id = ${viewer.id}`;
    if (row || !create) return row?.id ?? null;
    const [made] = await sql`insert into public.carts (user_id) values (${viewer.id}) on conflict (user_id) do update set updated_at = now() returning id`;
    return made.id;
  }
  const jar = await cookies();
  const id = jar.get(COOKIE)?.value;
  if (id && UUID.test(id)) {
    const [row] = await sql`select id from public.carts where id = ${id} and user_id is null`;
    if (row) return row.id;
  }
  if (!create) return null;
  const [made] = await sql`insert into public.carts default values returning id`;
  jar.set(COOKIE, made.id, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" && !process.env.NEXT_PUBLIC_SITE_URL?.startsWith("http://localhost"), path: "/", maxAge: 60 * 60 * 24 * 60 });
  return made.id;
}

export async function readBag(id: string | null): Promise<Bag> {
  if (!id) return EMPTY_BAG;
  const rows = await service()<BagLine[]>`
    select ci.variant_id, ci.quantity, p.slug, p.name, v.size, v.color, i.url as image, coalesce(i.alt, p.name) as alt,
      coalesce(v.price_paise, p.sale_price_paise, p.price_paise) as unit, v.stock,
      (p.status = 'published' and v.active and v.stock >= ci.quantity) as available
    from public.cart_items ci join public.product_variants v on v.id = ci.variant_id join public.products p on p.id = v.product_id
    left join lateral (select url, alt from public.product_images where product_id = p.id order by (color = v.color and v.color <> '') desc, sort limit 1) i on true
    where ci.cart_id = ${id} order by ci.added_at, ci.variant_id`;
  const lines = rows.map((l) => ({ ...l, unit: l.unit ?? 0 }));
  return { lines, count: lines.reduce((n, l) => n + l.quantity, 0), subtotal: lines.reduce((n, l) => n + l.unit * l.quantity, 0) };
}

/** After sign-in, move the guest's pieces into the customer's own bag. */
export async function mergeGuestBag(userId: string) {
  const jar = await cookies();
  const guest = jar.get(COOKIE)?.value;
  if (!guest || !UUID.test(guest)) return;
  await service().begin(async (tx) => {
    const [found] = await tx`select id from public.carts where id = ${guest} and user_id is null for update`;
    if (!found) return;
    const [own] = await tx`insert into public.carts (user_id) values (${userId}) on conflict (user_id) do update set updated_at = now() returning id`;
    await tx`insert into public.cart_items (cart_id, variant_id, quantity) select ${own.id}, variant_id, quantity from public.cart_items where cart_id = ${guest}
      on conflict (cart_id, variant_id) do update set quantity = greatest(cart_items.quantity, excluded.quantity)`;
    await tx`delete from public.carts where id = ${guest}`;
  });
  jar.delete(COOKIE);
}
