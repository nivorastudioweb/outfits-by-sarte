import { allows, getViewer } from "@/lib/auth";
import { asUser } from "@/lib/db";
import { csv } from "@/lib/csv";
import { statusLabel } from "@/lib/format";

const rupees = (p: number | null) => (p === null ? "" : (p / 100).toFixed(2));
const day = (d: Date | null) => (d ? new Date(d).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }) : "");
const isDay = (v: string | null) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);

/** Spreadsheets for managers. Each read runs with the person's own rights. */
export async function GET(request: Request, { params }: { params: Promise<{ what: string }> }) {
  const viewer = await getViewer(), { what } = await params, q = new URL(request.url).searchParams;
  if (!viewer || !allows(viewer.role, "manager")) return new Response("Not found", { status: 404 });
  const from = isDay(q.get("from")), to = isDay(q.get("to"));
  const rows = await asUser(viewer.id, async (tx): Promise<unknown[][] | null> => {
    if (what === "orders") {
      const list = await tx`select o.*, (select string_agg(i.quantity || ' x ' || i.name || case when i.size || i.color <> '' then ' (' || trim(i.color || ' ' || i.size) || ')' else '' end, '; ') from public.order_items i where i.order_id = o.id) as pieces from public.orders o
        where (${from}::date is null or (o.created_at at time zone 'Asia/Kolkata')::date >= ${from}::date) and (${to}::date is null or (o.created_at at time zone 'Asia/Kolkata')::date <= ${to}::date) order by o.created_at desc limit 20000`;
      return [["Order", "Date", "Status", "Payment", "Paid with", "Customer", "Email", "Phone", "Town", "State", "PIN", "Pieces", "Subtotal", "Discount", "Code", "Delivery", "Tax", "Total", "Refunded", "Courier", "Tracking", "Delivered"],
        ...list.map((o) => [o.number, day(o.created_at), o.returned_at ? statusLabel.returned : statusLabel[o.status], statusLabel[o.payment_status], statusLabel[o.payment_method], o.customer_name, o.email, o.phone, o.shipping_address?.city, o.shipping_address?.state, o.shipping_address?.pincode, o.pieces, rupees(o.subtotal_paise), rupees(o.discount_paise), o.discount_code, rupees(o.shipping_paise), rupees(o.tax_paise), rupees(o.total_paise), rupees(o.refunded_paise), o.courier, o.tracking_number, day(o.delivered_at)])];
    }
    if (what === "customers") {
      const list = await tx`select p.*, (select count(*)::int from public.orders o where o.user_id = p.id and o.status <> 'cancelled') as orders, (select coalesce(sum(total_paise - refunded_paise), 0)::float8 from public.orders o where o.user_id = p.id and o.paid_at is not null) as spent from public.profiles p order by p.created_at desc limit 20000`;
      return [["Name", "Email", "Phone", "Joined", "Orders", "Spent"], ...list.map((c) => [c.full_name, c.email, c.phone, day(c.created_at), c.orders, rupees(c.spent)])];
    }
    if (what === "stock") {
      const list = await tx`select p.name, p.status, c.name as category, v.*, coalesce(v.price_paise, p.sale_price_paise, p.price_paise) as price from public.product_variants v join public.products p on p.id = v.product_id left join public.categories c on c.id = p.category_id order by p.name, v.sort limit 20000`;
      return [["Piece", "Status", "Category", "SKU", "Colour", "Size", "Price", "Stock", "Low at", "For sale"], ...list.map((v) => [v.name, statusLabel[v.status], v.category, v.sku, v.color, v.size, rupees(v.price), v.stock, v.low_stock_at, v.active ? "Yes" : "No"])];
    }
    return null;
  });
  return rows ? csv(rows, `sarte-${what}.csv`) : new Response("Not found", { status: 404 });
}
