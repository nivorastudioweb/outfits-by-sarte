import "server-only";
import { asUser, service, type Tx } from "./db";
import { env } from "./env";
import { createProviderOrder, PROVIDER } from "./razorpay";

export type Address = { full_name: string; phone: string; line1: string; line2: string; city: string; state: string; pincode: string };
export type Order = {
  id: string; number: string; user_id: string | null; access_token: string; email: string; phone: string; customer_name: string; customer_note: string;
  status: string; payment_status: string; payment_method: string; subtotal_paise: number; shipping_paise: number; discount_code: string; discount_paise: number; tax_paise: number; tax_inclusive: boolean;
  total_paise: number; refunded_paise: number; shipping_method: string; is_pickup: boolean; shipping_address: Address | null;
  courier: string; tracking_number: string; tracking_url: string; estimated_delivery: string | null; needs_attention: string;
  packed_at: Date | null; shipped_at: Date | null; delivered_at: Date | null; returned_at: Date | null; assigned_to: string | null;
  expires_at: Date | null; created_at: Date;
  items: { id: string; product_id: string | null; slug: string | null; name: string; sku: string; size: string; color: string; image: string | null; unit_price_paise: number; quantity: number }[];
  events: { id: number; kind: string; message: string; customer_visible: boolean; created_at: string }[];
};

const select = (tx: Tx) => tx`select o.*, o.estimated_delivery::text as estimated_delivery,
  (select jsonb_agg(jsonb_build_object('id', i.id, 'product_id', i.product_id, 'slug', (select slug from public.products p where p.id = i.product_id and p.status = 'published'),
    'name', i.name, 'sku', i.sku, 'size', i.size, 'color', i.color, 'image', i.image, 'unit_price_paise', i.unit_price_paise, 'quantity', i.quantity) order by i.name) from public.order_items i where i.order_id = o.id) as items,
  (select coalesce(jsonb_agg(jsonb_build_object('id', e.id, 'kind', e.kind, 'message', e.message, 'customer_visible', e.customer_visible, 'created_at', e.created_at) order by e.id), '[]') from public.order_events e where e.order_id = o.id) as events
  from public.orders o`;

/** Holding the token is the permission: it is a random id only given to the person who ordered. */
export async function orderByToken(token: string): Promise<Order | null> {
  if (!/^[0-9a-f-]{36}$/.test(token)) return null;
  const order = await service().begin(async (tx) => {
    await tx`select private.release_expired_orders()`;
    const [row] = await tx`${select(tx)} where o.access_token = ${token}`;
    return row as unknown as Order | undefined;
  });
  if (!order) return null;
  return { ...order, needs_attention: "", assigned_to: null, events: order.events.filter((e) => e.customer_visible) };
}
export async function orderForStaff(userId: string, id: string): Promise<Order | null> {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  return asUser(userId, async (tx) => ((await tx`${select(tx)} where o.id = ${id}`)[0] ?? null) as unknown as Order | null);
}

export async function ordersForStaff(userId: string, ids: string[]): Promise<Order[]> {
  return ids.length ? asUser(userId, async (tx) => (await tx`${select(tx)} where o.id = any(${ids}::uuid[]) order by o.created_at`) as unknown as Order[]) : [];
}

export type PaymentStart = { keyId: string; providerOrderId: string; amount: number; number: string; name: string; email: string; phone: string };

/** One provider order per store order, reused on retry, so a customer cannot pay twice. */
export async function startPayment(token: string): Promise<PaymentStart> {
  const keys = env.razorpay;
  if (!keys) throw new Error("PAYMENTS_NOT_CONFIGURED");
  return service().begin(async (tx) => {
    const [order] = await tx`select * from public.orders where access_token = ${token} for update`;
    if (!order || order.status !== "awaiting_payment" || order.expires_at < new Date()) throw new Error("ORDER_CLOSED");
    let [payment] = await tx`select provider_order_id from public.payments where order_id = ${order.id} and provider = ${PROVIDER}`;
    if (!payment) {
      const made = await createProviderOrder(order.total_paise, order.number);
      if (made.amount !== order.total_paise) throw new Error("AMOUNT_MISMATCH");
      [payment] = await tx`insert into public.payments (order_id, provider, provider_order_id, amount_paise) values (${order.id}, ${PROVIDER}, ${made.id}, ${order.total_paise}) returning provider_order_id`;
    }
    return { keyId: keys.keyId, providerOrderId: payment.provider_order_id, amount: order.total_paise, number: order.number, name: order.customer_name, email: order.email, phone: order.phone };
  }) as Promise<PaymentStart>;
}
