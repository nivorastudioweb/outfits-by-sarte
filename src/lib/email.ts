import "server-only";
import { service } from "./db";
import { env } from "./env";
import { formatPaise } from "./money";

type Kind = "confirmed" | "shipped" | "delivered" | "cancelled";
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Sends an order email. A failure is logged for staff and never breaks the order itself. */
export async function sendOrderEmail(orderId: string, kind: Kind) {
  const sql = service();
  try {
    const [order] = await sql`select o.*, (select jsonb_agg(i) from public.order_items i where i.order_id = o.id) as items from public.orders o where id = ${orderId}`;
    if (!order) return;
    const [already] = await sql`select 1 from public.email_log where order_id = ${orderId} and template = ${kind} and status = 'sent'`;
    if (already) return;
    const text = {
      confirmed: { subject: `Order ${order.number} is confirmed`, line: order.payment_method === "cod" ? "We have your order. Payment is due on delivery." : "We have your payment and your order is confirmed." },
      shipped: { subject: order.is_pickup ? `Order ${order.number} is ready to collect` : `Order ${order.number} is on its way`, line: order.is_pickup ? "Your order is ready at the boutique in Rajbagh." : `Your order is on its way${order.courier ? ` with ${order.courier}` : ""}.${order.tracking_number ? ` Tracking number: ${order.tracking_number}.` : ""}` },
      delivered: { subject: `Order ${order.number} is complete`, line: order.is_pickup ? "Your order was collected. Thank you." : "Your order was delivered. Thank you." },
      cancelled: { subject: `Order ${order.number} was cancelled`, line: order.payment_status === "paid" ? "Your order was cancelled. The boutique will send your refund to the original payment method." : "Your order was cancelled." },
    }[kind];
    const link = `${env.siteUrl}/order/${order.access_token}`;
    const items = (order.items as { name: string; size: string; color: string; quantity: number; unit_price_paise: number }[])
      .map((i) => `<tr><td style="padding:8px 0;border-bottom:1px solid #c9d1cd">${esc(i.name)}${[i.size, i.color].filter(Boolean).length ? `<br><small>${esc([i.color, i.size].filter(Boolean).join(", "))}</small>` : ""}</td><td align="right" style="border-bottom:1px solid #c9d1cd">${i.quantity} × ${formatPaise(i.unit_price_paise)}</td></tr>`).join("");
    const html = `<div style="font-family:Arial,sans-serif;color:#0c2328;max-width:560px;margin:auto;padding:24px"><p style="font-size:22px;font-family:Georgia,serif">Outfits by SARTÉ</p><p>Hello ${esc(order.customer_name)},</p><p>${esc(text.line)}</p><table width="100%" cellspacing="0">${items}<tr><td style="padding:12px 0"><strong>Total</strong></td><td align="right"><strong>${formatPaise(order.total_paise)}</strong></td></tr></table><p><a href="${link}" style="color:#0f4a55">View your order</a></p></div>`;

    const settings = env.email;
    if (!settings) { await log("not_configured", ""); return; }
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${settings.key}`, "content-type": "application/json", "idempotency-key": `${orderId}-${kind}` },
      body: JSON.stringify({ from: settings.from, to: [order.email], subject: text.subject, html }),
      signal: AbortSignal.timeout(10000),
    });
    await log(response.ok ? "sent" : "failed", response.ok ? "" : `${response.status} ${(await response.text()).slice(0, 300)}`);
    async function log(status: string, error: string) {
      await sql`insert into public.email_log (recipient, template, order_id, status, error) values (${order.email}, ${kind}, ${orderId}, ${status}, ${error})`;
    }
  } catch (error) {
    console.error("Order email failed", orderId, kind, error);
    await sql`insert into public.email_log (recipient, template, order_id, status, error) values ('', ${kind}, ${orderId}, 'failed', ${String(error).slice(0, 300)})`.catch(() => {});
  }
}
