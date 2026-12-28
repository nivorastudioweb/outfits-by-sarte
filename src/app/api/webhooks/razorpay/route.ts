import { createHash } from "node:crypto";
import { revalidateTag } from "next/cache";
import { after, NextResponse, type NextRequest } from "next/server";
import { service } from "@/lib/db";
import { sendOrderEmail } from "@/lib/email";
import { env } from "@/lib/env";
import { PROVIDER, signatureMatches } from "@/lib/razorpay";

type Event = { event: string; payload: { payment?: { entity: { id: string; order_id: string; amount: number; error_description?: string } }; refund?: { entity: { id: string; notes?: { refund_id?: string } } } } };

/** The source of truth for payment. Signed, handled once, and retried by Razorpay if it fails. */
export async function POST(request: NextRequest) {
  const keys = env.razorpay;
  if (!keys) return NextResponse.json({ error: "Payments are not configured" }, { status: 503 });
  const body = await request.text();
  if (body.length > 200_000 || !signatureMatches(body, request.headers.get("x-razorpay-signature") ?? "", keys.webhookSecret)) return NextResponse.json({ error: "Bad signature" }, { status: 401 });
  let event: Event;
  try { event = JSON.parse(body); } catch { return NextResponse.json({ error: "Bad request" }, { status: 400 }); }
  const id = request.headers.get("x-razorpay-event-id") ?? createHash("sha256").update(body).digest("hex");
  try {
    const paidOrder = await service().begin(async (tx) => {
      const fresh = await tx`insert into public.webhook_events (provider, event_id) values (${PROVIDER}, ${id}) on conflict do nothing returning 1`;
      if (!fresh.length) return null;
      const payment = event.payload.payment?.entity, refund = event.payload.refund?.entity;
      if (event.event === "payment.captured" && payment) {
        // The same Razorpay account may serve other sites. Ignore payments that are not ours.
        const [known] = await tx`select 1 from public.payments where provider = ${PROVIDER} and provider_order_id = ${payment.order_id}`;
        if (!known) return null;
        return (await tx`select private.record_payment(${PROVIDER}, ${payment.order_id}, ${payment.id}, ${payment.amount}) as id`)[0].id as string;
      }
      if (event.event === "payment.failed" && payment) await tx`select private.record_payment_failure(${PROVIDER}, ${payment.order_id}, ${payment.error_description ?? "Payment failed"})`;
      if (refund && (event.event === "refund.processed" || event.event === "refund.failed")) {
        const ours = /^[0-9a-f-]{36}$/.test(refund.notes?.refund_id ?? "") ? refund.notes!.refund_id! : null;
        await tx`select private.settle_refund(${ours}, ${refund.id}, ${event.event === "refund.processed" ? "processed" : "failed"})`;
      }
      return null;
    });
    if (paidOrder) { revalidateTag("catalog", { expire: 0 }); after(() => sendOrderEmail(paidOrder, "confirmed")); }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Razorpay webhook failed", event.event, error);
    return NextResponse.json({ error: "Try again" }, { status: 500 });
  }
}
