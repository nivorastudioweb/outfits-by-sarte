import { TakeOrder } from "@/components/admin/take-order";
import { PageHead } from "@/components/admin/ui";
import { requireStaff } from "@/lib/auth";
import { asUser } from "@/lib/db";
export const metadata = { title: "Take an order" };
export default async function NewOrder() {
  const viewer = await requireStaff();
  const { options, methods } = await asUser(viewer.id, async (tx) => ({
    options: await tx`select v.id, p.name, v.color, v.size, v.stock, coalesce(v.price_paise, p.sale_price_paise, p.price_paise) as price from public.product_variants v join public.products p on p.id = v.product_id where p.status = 'published' and v.active and v.stock > 0 order by p.name, v.sort`,
    methods: await tx`select id, name, is_pickup, fee_paise from public.shipping_methods where active order by sort`,
  }));
  return <><PageHead title="Take an order" back={["/admin/orders", "All orders"]} note="For customers who order by phone, on WhatsApp or in the boutique. The pieces leave your stock straight away, and the money counts once you mark the order as delivered." /><TakeOrder options={options.map((o) => ({ ...o })) as never} methods={methods.map((m) => ({ ...m })) as never} /></>;
}
