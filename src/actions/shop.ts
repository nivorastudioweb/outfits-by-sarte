"use server";
import { updateTag } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { getViewer } from "@/lib/auth";
import { findBagId, readBag, type Bag } from "@/lib/bag";
import { asUser, dbCode, service } from "@/lib/db";
import { sendOrderEmail } from "@/lib/email";
import { env } from "@/lib/env";
import { formatPaise } from "@/lib/money";
import { startPayment, type PaymentStart } from "@/lib/orders";
import { SLOW_DOWN, withinLimit } from "@/lib/rate-limit";
import { fetchProviderPayment, PROVIDER, signatureMatches } from "@/lib/razorpay";
import { checkoutSchema, fieldErrors, type CheckoutInput } from "@/lib/schemas";

type BagResult = { bag: Bag; error?: string };

export async function addToBag(variantId: string, quantity: number): Promise<BagResult> {
  const input = z.object({ id: z.uuid(), quantity: z.number().int().min(1).max(10) }).safeParse({ id: variantId, quantity });
  const sql = service();
  if (!input.success) return { bag: await readBag(await findBagId()), error: "Choose a size and quantity." };
  await sql`select private.release_expired_orders()`;
  const [variant] = await sql`select v.stock from public.product_variants v join public.products p on p.id = v.product_id where v.id = ${variantId} and v.active and p.status = 'published'`;
  if (!variant || variant.stock < 1) return { bag: await readBag(await findBagId()), error: "This piece has just sold out." };
  const id = (await findBagId(true))!;
  const cap = Math.min(variant.stock, 10);
  const [before] = await sql`select quantity from public.cart_items where cart_id = ${id} and variant_id = ${variantId}`;
  await sql`insert into public.cart_items (cart_id, variant_id, quantity) values (${id}, ${variantId}, ${Math.min(quantity, cap)})
    on conflict (cart_id, variant_id) do update set quantity = least(cart_items.quantity + ${quantity}, ${cap})`;
  const wanted = (before?.quantity ?? 0) + quantity;
  return { bag: await readBag(id), error: wanted > cap ? `Only ${cap} available. Your bag has all of them.` : undefined };
}

export async function setQuantity(variantId: string, quantity: number): Promise<BagResult> {
  const id = await findBagId();
  if (!id || !z.uuid().safeParse(variantId).success || !Number.isInteger(quantity)) return { bag: await readBag(id) };
  const sql = service();
  if (quantity < 1) await sql`delete from public.cart_items where cart_id = ${id} and variant_id = ${variantId}`;
  else await sql`update public.cart_items ci set quantity = greatest(1, least(${quantity}, v.stock, 10)) from public.product_variants v where v.id = ci.variant_id and ci.cart_id = ${id} and ci.variant_id = ${variantId}`;
  return { bag: await readBag(id) };
}

/** The visitor says what they want, so a repeated or early tap can never do the opposite. */
export async function setWishlist(productId: string, want: boolean): Promise<{ saved: boolean } | { signIn: true }> {
  const viewer = await getViewer();
  if (!viewer) return { signIn: true };
  z.uuid().parse(productId);
  return asUser(viewer.id, async (tx) => {
    if (want) await tx`insert into public.wishlist_items (user_id, product_id) values (${viewer.id}, ${productId}) on conflict do nothing`;
    else await tx`delete from public.wishlist_items where user_id = ${viewer.id} and product_id = ${productId}`;
    return { saved: want };
  });
}

const codeProblem = (detail = "") => ({
  CODE_INVALID: "This code is not valid. Check the spelling, or remove it to continue.",
  CODE_USED_UP: "This code has been used as many times as it allows.",
  CODE_ALREADY_USED: "You have already used this code.",
  CODE_MINIMUM: `This code needs an order of ${formatPaise(Number(detail) || 0)} or more.`,
}) as Record<string, string>;

/** Shows what a code takes off before ordering. place_order works it out again, so nothing sent from here is trusted. */
export async function checkCode(raw: string): Promise<{ code: string; discount: number } | { error: string }> {
  const code = z.string().trim().toUpperCase().regex(/^[A-Z0-9]{3,24}$/).safeParse(raw);
  if (!code.success) return { error: "Codes are letters and numbers, with no spaces." };
  if (!(await withinLimit("code", 20, 600))) return { error: SLOW_DOWN };
  const [bag, viewer] = await Promise.all([findBagId().then(readBag), getViewer()]);
  try {
    const [row] = await service()`select private.discount_for(${code.data}, ${bag.subtotal}, ${viewer?.email ?? ""}) as off`;
    return { code: code.data, discount: row.off };
  } catch (error) {
    const { code: why, detail } = dbCode(error), text = codeProblem(detail)[why];
    if (!text) console.error("checkCode failed", error);
    return { error: text ?? "That did not work. Try again." };
  }
}

export type PlaceResult = { token: string; payment: PaymentStart | null } | { error: string; errors?: Record<string, string>; refresh?: boolean };

export async function placeOrder(raw: CheckoutInput): Promise<PlaceResult> {
  const input = checkoutSchema.safeParse(raw);
  if (!input.success) return { error: "Some details need another look.", errors: fieldErrors(input.error) };
  if (!(await withinLimit("order", 15, 600))) return { error: SLOW_DOWN };
  const o = input.data;
  if (o.payment === "online" && !env.razorpay) return { error: "Online payment is not available yet. Message the boutique to order." };
  const viewer = await getViewer();
  const sql = service();
  let token: string, orderId: string;
  try {
    const bag = await findBagId();
    const [placed] = await sql`select private.place_order(${bag}, ${viewer?.id ?? null}, ${o.key}, ${o.email}, ${o.phone}, ${o.name},
      ${o.address ? sql.json(o.address) : null}, ${o.method}, ${o.payment}, ${o.note}, ${o.expected_total}, ${o.code}) as id`;
    const [order] = await sql`select id, access_token from public.orders where id = ${placed.id}`;
    token = order.access_token; orderId = order.id;
  } catch (error) {
    const { code, detail } = dbCode(error);
    const known: Record<string, string> = {
      EMPTY_BAG: "Your bag is empty.",
      OUT_OF_STOCK: `${detail} does not have enough stock left. Change the quantity in your bag.`,
      ITEM_UNAVAILABLE: `${detail} is no longer available. Remove it from your bag to continue.`,
      TOTAL_CHANGED: "A price or delivery fee changed. Check the new total, then place your order.",
      SHIPPING_UNAVAILABLE: "That delivery option is no longer available. Choose another.",
      ADDRESS_REQUIRED: "Enter a delivery address.",
      ...codeProblem(detail),
      COD_DISABLED: "Cash on delivery is not available. Choose another way to pay.",
    };
    if (!known[code]) console.error("placeOrder failed", error);
    return { error: known[code] ?? "The order could not be placed. Nothing was charged. Try again.", refresh: true };
  }
  updateTag("catalog");
  if (o.payment === "cod") { after(() => sendOrderEmail(orderId, "confirmed")); return { token, payment: null }; }
  try { return { token, payment: await startPayment(token) }; }
  catch (error) { console.error("startPayment failed", error); return { token, payment: null }; }
}

export async function retryPayment(token: string): Promise<{ payment: PaymentStart } | { error: string }> {
  if (!(await withinLimit("pay", 20, 600))) return { error: SLOW_DOWN };
  try { return { payment: await startPayment(z.uuid().parse(token)) }; }
  catch (error) {
    if (dbCode(error).code === "ORDER_CLOSED") return { error: "This order has closed. Your pieces are back in the shop, so you can order again." };
    console.error("retryPayment failed", error);
    return { error: "The payment window could not be opened. Try again in a moment." };
  }
}

/** Called when Razorpay's window reports success. That report is only believed after two checks. */
export async function confirmPayment(raw: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }): Promise<{ ok: boolean }> {
  const input = z.object({ razorpay_order_id: z.string().max(64), razorpay_payment_id: z.string().max(64), razorpay_signature: z.string().max(256) }).safeParse(raw);
  const keys = env.razorpay;
  if (!input.success || !keys) return { ok: false };
  const p = input.data;
  if (!signatureMatches(`${p.razorpay_order_id}|${p.razorpay_payment_id}`, p.razorpay_signature, keys.keySecret)) return { ok: false };
  try {
    const payment = await fetchProviderPayment(p.razorpay_payment_id);
    // Authorised but not captured is not paid yet. The webhook finishes the job when capture happens.
    if (payment.order_id !== p.razorpay_order_id || payment.status !== "captured") return { ok: false };
    const [row] = await service()`select private.record_payment(${PROVIDER}, ${payment.order_id}, ${payment.id}, ${payment.amount}) as id`;
    const bag = await findBagId();
    if (bag) await service()`delete from public.cart_items where cart_id = ${bag} and variant_id in (select variant_id from public.order_items where order_id = ${row.id})`;
    updateTag("catalog");
    after(() => sendOrderEmail(row.id, "confirmed"));
    return { ok: true };
  } catch (error) { console.error("confirmPayment failed", error); return { ok: false }; }
}

/** A guest has no account to cancel from, so the order link itself lets them drop an unpaid order. */
export async function cancelUnpaidOrder(token: string): Promise<{ error?: string }> {
  if (!z.uuid().safeParse(token).success) return { error: "This order could not be found." };
  const [row] = await service()`select private.cancel_unpaid_order(${token}) as done`;
  if (!row.done) return { error: "This order can no longer be cancelled here. Contact the boutique." };
  updateTag("catalog");
  return {};
}
