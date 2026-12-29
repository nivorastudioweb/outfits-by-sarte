"use server";
import { randomBytes } from "node:crypto";
import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { audit, explain, isId, isLink, isOwnImage } from "@/lib/admin";
import { staffAction } from "@/lib/auth";
import { contentTypes, type ContentField } from "@/lib/content-types";
import { asUser, dbCode, service } from "@/lib/db";
import { sendOrderEmail } from "@/lib/email";
import { FILM_STILL, photoColumns, readTarget, type Photo } from "@/lib/photos";
import { statusLabel } from "@/lib/format";
import { formatPaise, orderTotals, parseRupees } from "@/lib/money";
import { createProviderRefund } from "@/lib/razorpay";
import { addressSchema, email as emailSchema, fieldErrors, phone, type FormState } from "@/lib/schemas";

/*
 * Every action checks the role here, then runs as that person, so row-level security checks it again.
 */
const get = (form: FormData, key: string) => String(form.get(key) ?? "").trim();
const published = () => { updateTag("content"); updateTag("catalog"); };

// Products ---------------------------------------------------------------------

const money = z.string().trim().transform((v, ctx) => {
  if (!v) return null;
  const paise = parseRupees(v);
  if (!paise) { ctx.addIssue({ code: "custom", message: "Enter prices as numbers, for example 4999." }); return z.NEVER; }
  return paise;
});
const productSchema = z.object({
  name: z.string().trim().min(1, "Give the piece a name.").max(160),
  slug: z.string().trim().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use small letters, numbers and hyphens in the web address.").max(80),
  summary: z.string().trim().max(300, "Keep the short description under 300 characters."),
  description: z.string().trim().max(8000), fabric_care: z.string().trim().max(4000),
  category_id: z.union([z.uuid(), z.literal("")]).transform((v) => v || null),
  price: money, sale_price: money,
  status: z.enum(["draft", "published", "archived"]), featured: z.boolean(),
  seo_title: z.string().trim().max(120), seo_description: z.string().trim().max(300),
  collections: z.array(z.uuid()).max(50),
  images: z.array(z.object({ url: z.string().refine(isOwnImage, "Upload photographs here instead of linking to them."), alt: z.string().trim().max(200), color: z.string().trim().max(40) })).max(20, "Use 20 photographs or fewer."),
  variants: z.array(z.object({
    id: z.union([z.uuid(), z.literal("")]), sku: z.string().trim().min(1, "Every option needs a SKU.").max(64),
    size: z.string().trim().max(40), color: z.string().trim().max(40), color_hex: z.string().trim().regex(/^(#[0-9a-fA-F]{6})?$/, "Colour codes look like #451d2b."),
    price: money, stock: z.coerce.number().int().min(0, "Stock cannot be below zero.").max(100000), loaded: z.coerce.number().int().min(0), low_stock_at: z.coerce.number().int().min(0).max(1000), active: z.boolean(),
  })).max(100),
});

export async function saveProduct(_: FormState, form: FormData): Promise<FormState> {
  const id = get(form, "id");
  let saved = id;
  try {
    const viewer = await staffAction("manager");
    let raw: unknown;
    try { raw = JSON.parse(get(form, "product")); } catch { return { message: "The form could not be read. Reload the page and try again." }; }
    const parsed = productSchema.safeParse(raw);
    if (!parsed.success) return { message: "Some details need attention.", errors: fieldErrors(parsed.error) };
    const p = parsed.data;
    if (p.sale_price !== null && (p.price === null || p.sale_price >= p.price)) return { message: "The sale price must be lower than the price." };
    if (p.status === "published") {
      if (p.price === null) return { message: "Add a price before publishing." };
      if (!p.images.length) return { message: "Add at least one photograph before publishing." };
      if (!p.variants.some((v) => v.active)) return { message: "Add at least one size or option before publishing." };
    }
    await asUser(viewer.id, async (tx) => {
      const row = { name: p.name, slug: p.slug, summary: p.summary, description: p.description, fabric_care: p.fabric_care, category_id: p.category_id, price_paise: p.price, sale_price_paise: p.sale_price, status: p.status, featured: p.featured, seo_title: p.seo_title, seo_description: p.seo_description };
      const [product] = isId(id) ? await tx`update public.products set ${tx(row)} where id = ${id} returning id` : await tx`insert into public.products ${tx(row)} returning id`;
      if (!product) throw new Error("FORBIDDEN");
      saved = product.id;
      await tx`delete from public.product_images where product_id = ${saved}`;
      if (p.images.length) await tx`insert into public.product_images ${tx(p.images.map((m, sort) => ({ ...m, product_id: saved, sort })))}`;
      await tx`delete from public.collection_products where product_id = ${saved} and not (collection_id = any(${p.collections}::uuid[]))`;
      if (p.collections.length) await tx`insert into public.collection_products ${tx(p.collections.map((collection_id) => ({ collection_id, product_id: saved })))} on conflict do nothing`;
      const keep = p.variants.map((v) => v.id).filter(Boolean);
      await tx`delete from public.product_variants where product_id = ${saved} and not (id = any(${keep}::uuid[]))`;
      for (const [sort, v] of p.variants.entries()) {
        const values = { sku: v.sku, size: v.size, color: v.color, color_hex: v.color_hex, price_paise: v.price, low_stock_at: v.low_stock_at, active: v.active, sort };
        // Apply the change in stock, not the number on screen: an order may have come in since the page opened.
        if (v.id) await tx`update public.product_variants set ${tx(values)}, stock = greatest(0, stock + ${v.stock - v.loaded}) where id = ${v.id} and product_id = ${saved}`;
        else await tx`insert into public.product_variants ${tx({ ...values, product_id: saved, stock: v.stock })}`;
      }
      await audit(tx, viewer, id ? "update" : "create", "product", saved, { name: p.name, status: p.status });
    });
  } catch (error) { return explain(error); }
  published();
  if (!id) redirect(`/admin/products/${saved}?saved=1`);
  return { ok: true, message: "Saved." };
}

export async function deleteProduct(_: FormState, form: FormData): Promise<FormState> {
  try {
    const viewer = await staffAction("manager");
    await asUser(viewer.id, async (tx) => {
      const [gone] = await tx`delete from public.products where id = ${get(form, "id")} returning name`;
      if (gone) await audit(tx, viewer, "delete", "product", get(form, "id"), { name: gone.name });
    });
  } catch (error) { return explain(error); }
  published();
  redirect("/admin/products");
}

export async function setStock(_: FormState, form: FormData): Promise<FormState> {
  try {
    const viewer = await staffAction("manager");
    const stock = Number(get(form, "stock"));
    if (!/^\d{1,6}$/.test(get(form, "stock"))) return { message: "Enter a whole number." };
    const rows = await asUser(viewer.id, async (tx) => {
      const done = await tx`update public.product_variants set stock = ${stock} where id = ${get(form, "id")} and stock = ${Number(get(form, "loaded"))} returning sku`;
      if (done.length) await audit(tx, viewer, "stock", "variant", get(form, "id"), { sku: done[0].sku, from: Number(get(form, "loaded")), to: stock });
      return done;
    });
    if (!rows.length) { updateTag("catalog"); return { message: "Stock changed while this page was open. The current number is now shown. Check it, then set it again." }; }
  } catch (error) { return explain(error); }
  updateTag("catalog");
  return { ok: true, message: "Saved." };
}

// Orders -----------------------------------------------------------------------

export async function setOrderStatus(_: FormState, form: FormData): Promise<FormState> {
  const id = get(form, "id"), status = get(form, "status");
  if (!isId(id) || !["processing", "shipped", "delivered", "cancelled"].includes(status)) return { message: "Choose a valid step." };
  try {
    const viewer = await staffAction("support");
    await asUser(viewer.id, async (tx) => {
      await tx`select private.set_order_status(${id}, ${status}::public.order_status)`;
      if (status === "cancelled") await tx`update public.orders set needs_attention = 'Cancelled after payment. Issue the refund.' where id = ${id} and payment_status in ('paid', 'partially_refunded')`;
      await audit(tx, viewer, "status", "order", id, { status });
    });
  } catch (error) { return explain(error); }
  if (status === "shipped" || status === "delivered" || status === "cancelled") after(() => sendOrderEmail(id, status));
  updateTag("catalog");
  return { ok: true, message: `Moved to ${statusLabel[status].toLowerCase()}.` };
}

export async function saveTracking(_: FormState, form: FormData): Promise<FormState> {
  const url = get(form, "tracking_url"), date = get(form, "estimated_delivery"), id = get(form, "id");
  const errors: Record<string, string> = {};
  if (url && !/^https:\/\/\S+$/.test(url)) errors.tracking_url = "The tracking link must start with https://";
  if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) errors.estimated_delivery = "Choose a date.";
  if (Object.keys(errors).length) return { errors };
  try {
    const viewer = await staffAction("support");
    await asUser(viewer.id, async (tx) => {
      await tx`update public.orders set courier = ${get(form, "courier").slice(0, 80)}, tracking_number = ${get(form, "tracking_number").slice(0, 80)}, tracking_url = ${url.slice(0, 500)}, estimated_delivery = ${date || null} where id = ${id}`;
      await audit(tx, viewer, "tracking", "order", id, { courier: get(form, "courier").slice(0, 80), number: get(form, "tracking_number").slice(0, 80) });
    });
  } catch (error) { return explain(error); }
  refresh();
  return { ok: true, message: "Delivery details saved. The customer can see them now." };
}

export async function clearAttention(_: FormState, form: FormData): Promise<FormState> {
  try {
    const viewer = await staffAction("support");
    await asUser(viewer.id, async (tx) => { await tx`update public.orders set needs_attention = '' where id = ${get(form, "id")}`; await audit(tx, viewer, "attention_cleared", "order", get(form, "id")); });
  } catch (error) { return explain(error); }
  updateTag("catalog");
  return { ok: true, message: "Marked as dealt with." };
}

export async function refundOrder(_: FormState, form: FormData): Promise<FormState> {
  const id = get(form, "id"), amount = parseRupees(get(form, "amount")), reason = get(form, "reason").slice(0, 300);
  if (!isId(id) || !amount) return { errors: { amount: "Enter the amount in rupees." } };
  if (!reason) return { errors: { reason: "Write a short reason. Only staff see it." } };
  let refund: { refund_id: string; provider_payment_id: string };
  try {
    const viewer = await staffAction("manager");
    refund = await asUser(viewer.id, async (tx) => {
      const [row] = await tx`select * from private.request_refund(${id}, ${amount}, ${reason}, ${viewer.id})`;
      await audit(tx, viewer, "refund", "order", id, { amount: formatPaise(amount), reason });
      return row as typeof refund;
    });
  } catch (error) { return explain(error); }
  try {
    const made = await createProviderRefund(refund.provider_payment_id, amount, refund.refund_id);
    await service()`select private.settle_refund(${refund.refund_id}, ${made.id}, ${made.status})`;
    refresh();
    if (made.status === "failed") return { message: "Razorpay declined the refund. Nothing was sent." };
    return { ok: true, message: made.status === "processed" ? `${formatPaise(amount)} was refunded.` : `The refund of ${formatPaise(amount)} has started. This page updates when Razorpay confirms it.` };
  } catch (error) {
    console.error("Refund failed", refund.refund_id, error);
    refresh();
    const text = String((error as Error).message);
    // A clear refusal frees the amount again. Silence does not: the refund may have gone through.
    if (/^Razorpay 4\d\d/.test(text) || text === "PAYMENTS_NOT_CONFIGURED") {
      await service()`select private.settle_refund(${refund.refund_id}, null, 'failed')`;
      return { message: text === "PAYMENTS_NOT_CONFIGURED" ? "Online payments are not set up, so no refund was sent." : `Razorpay refused the refund. ${text.replace(/^Razorpay \d+: /, "")}` };
    }
    return { message: "Razorpay did not answer, so the refund may or may not have gone through. Check the payment in your Razorpay dashboard before trying again." };
  }
}

// Delivery -------------------------------------------------------------------------

const ids = (form: FormData) => [...new Set(form.getAll("id").map(String).filter(isId))].slice(0, 50);
const orders = (n: number) => (n === 1 ? "1 order" : `${n} orders`);

export async function setPacked(_: FormState, form: FormData): Promise<FormState> {
  const list = ids(form), packed = get(form, "packed") !== "no";
  if (!list.length) return { message: "Tick the orders first." };
  try {
    const viewer = await staffAction("support");
    await asUser(viewer.id, async (tx) => { for (const id of list) { await tx`select private.set_packed(${id}, ${packed})`; await audit(tx, viewer, packed ? "packed" : "unpacked", "order", id); } });
  } catch (error) { return explain(error); }
  updateTag("catalog"); refresh();
  return { ok: true, message: packed ? `${orders(list.length)} packed.` : "Moved back to packing." };
}

/** Saves who carries it, then marks it as sent. All chosen orders move together or none do. */
export async function sendOut(_: FormState, form: FormData): Promise<FormState> {
  const list = ids(form), person = get(form, "person"), courier = get(form, "courier").slice(0, 80), number = get(form, "tracking_number").slice(0, 80), url = get(form, "tracking_url").slice(0, 500), date = get(form, "estimated_delivery");
  if (!list.length) return { message: "Tick the orders first." };
  const errors: Record<string, string> = {};
  if (url && !/^https:\/\/\S+$/.test(url)) errors.tracking_url = "The tracking link must start with https://";
  if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) errors.estimated_delivery = "Choose a date.";
  if (list.length > 1 && number) errors.tracking_number = "Each parcel has its own tracking number. Send these one at a time.";
  if (!person && !courier) errors.courier = "Choose a delivery person or enter the courier.";
  if (Object.keys(errors).length) return { errors };
  try {
    const viewer = await staffAction("support");
    await asUser(viewer.id, async (tx) => {
      for (const id of list) {
        await tx`select private.assign_delivery(${id}, ${isId(person) ? person : null})`;
        await tx`update public.orders set courier = ${courier}, tracking_number = ${number}, tracking_url = ${url}, estimated_delivery = coalesce(${date || null}::date, estimated_delivery) where id = ${id}`;
        await tx`select private.set_order_status(${id}, 'shipped')`;
        await audit(tx, viewer, "sent_out", "order", id, { courier, number });
      }
    });
  } catch (error) { return explain(error); }
  after(async () => { for (const id of list) await sendOrderEmail(id, "shipped"); });
  updateTag("catalog"); refresh();
  return { ok: true, message: `${orders(list.length)} on the way.` };
}

export async function assignDelivery(_: FormState, form: FormData): Promise<FormState> {
  const id = get(form, "id"), person = get(form, "person");
  try {
    const viewer = await staffAction("support");
    await asUser(viewer.id, async (tx) => { await tx`select private.assign_delivery(${id}, ${isId(person) ? person : null})`; await audit(tx, viewer, "assigned", "order", id); });
  } catch (error) { return explain(error); }
  refresh();
  return { ok: true, message: person ? "Handed over. It is on their list now." : "Nobody is carrying this now." };
}

export async function returnOrder(_: FormState, form: FormData): Promise<FormState> {
  const id = get(form, "id"), reason = get(form, "reason");
  if (!reason) return { errors: { reason: "Write what happened. Only staff see it." } };
  try {
    const viewer = await staffAction("support");
    await asUser(viewer.id, async (tx) => { await tx`select private.return_order(${id}, ${get(form, "restock") === "on"}, ${reason})`; await audit(tx, viewer, "came_back", "order", id, { reason: reason.slice(0, 200) }); });
  } catch (error) { return explain(error); }
  updateTag("catalog"); refresh();
  return { ok: true, message: "Closed. The parcel is recorded as back at the boutique." };
}

export async function addNote(_: FormState, form: FormData): Promise<FormState> {
  const id = get(form, "id"), note = get(form, "note").slice(0, 1000);
  try {
    const viewer = await staffAction("support");
    await asUser(viewer.id, async (tx) => { await tx`select private.add_order_note(${id}, ${note})`; });
  } catch (error) { return explain(error); }
  refresh();
  return { ok: true, message: "Note added. Only staff can see it." };
}

/** Used on the delivery person's own screen. The database checks that the parcel is theirs. */
export async function handOver(_: FormState, form: FormData): Promise<FormState> {
  const id = get(form, "id");
  try { const viewer = await staffAction("delivery"); await asUser(viewer.id, (tx) => tx`select private.deliver_mine(${id}, ${get(form, "receiver")})`); }
  catch (error) { return explain(error); }
  after(() => sendOrderEmail(id, "delivered"));
  updateTag("catalog"); refresh();
  return { ok: true, message: "Delivered. Thank you." };
}
export async function couldNotDeliver(_: FormState, form: FormData): Promise<FormState> {
  const reason = get(form, "reason");
  if (!["Nobody was there.", "The phone was not answered.", "The address could not be found.", "The customer asked for another day.", "The parcel was refused."].includes(reason)) return { errors: { reason: "Choose what happened." } };
  try { const viewer = await staffAction("delivery"); await asUser(viewer.id, (tx) => tx`select private.delivery_attempt(${get(form, "id")}, ${reason})`); }
  catch (error) { return explain(error); }
  refresh();
  return { ok: true, message: "Saved. The boutique and the customer can see it." };
}

/** An order taken by phone, on WhatsApp or in the boutique. It goes through the same checks as one from the site. */
export async function takeOrder(_: FormState, form: FormData): Promise<FormState> {
  const picked = form.getAll("variant").map(String).map((id, i) => ({ id, quantity: Number(form.getAll("quantity")[i]) })).filter((l) => isId(l.id));
  if (!picked.length) return { message: "Choose at least one piece." };
  if (picked.some((l) => !Number.isInteger(l.quantity) || l.quantity < 1 || l.quantity > 10)) return { message: "Quantities go from 1 to 10." };
  if (new Set(picked.map((l) => l.id)).size !== picked.length) return { message: "The same piece is listed twice. Raise its quantity instead." };
  const who = z.object({ name: z.string().trim().min(2, "Enter the customer’s name.").max(120), phone, email: emailSchema }).safeParse(Object.fromEntries(form));
  const errors = who.success ? {} : fieldErrors(who.error);
  let id: string;
  try {
    const viewer = await staffAction("support");
    const [method] = await asUser(viewer.id, (tx) => tx`select * from public.shipping_methods where id = ${isId(get(form, "method")) ? get(form, "method") : null} and active`);
    if (!method) return { message: "Choose how the customer receives it.", errors };
    const where = method.is_pickup ? null : addressSchema.safeParse({ ...Object.fromEntries(form), full_name: get(form, "name") });
    if (where && !where.success) Object.assign(errors, fieldErrors(where.error));
    if (!who.success || Object.keys(errors).length) return { message: "Some details need attention.", errors };
    id = await service().begin(async (tx) => {
      const [cart] = await tx`insert into public.carts default values returning id`;
      await tx`insert into public.cart_items ${tx(picked.map((l) => ({ cart_id: cart.id, variant_id: l.id, quantity: l.quantity })))}`;
      const [sum] = await tx`select sum(coalesce(v.price_paise, p.sale_price_paise, p.price_paise) * ci.quantity)::int as subtotal from public.cart_items ci join public.product_variants v on v.id = ci.variant_id join public.products p on p.id = v.product_id where ci.cart_id = ${cart.id}`;
      const [tax] = await tx`select value from public.settings where key = 'tax'`;
      const { total } = orderTotals(sum.subtotal, method as never, tax.value);
      const [placed] = await tx`select private.place_order(${cart.id}, null, ${get(form, "key")}, ${who.data.email}, ${who.data.phone}, ${who.data.name}, ${where?.success ? tx.json(where.data) : null}, ${method.id}, 'cod', ${get(form, "note").slice(0, 500)}, ${total}, '', true) as id`;
      await tx`delete from public.carts where id = ${cart.id}`;
      return placed.id as string;
    });
    await asUser(viewer.id, async (tx) => { await tx`select private.add_order_note(${id}, 'Taken by the boutique, not placed on the site.')`; await audit(tx, viewer, "taken", "order", id); });
  } catch (error) {
    const { code, detail } = dbCode(error);
    if (code === "OUT_OF_STOCK") return { message: `${detail} does not have enough stock left.` };
    if (code === "ITEM_UNAVAILABLE") return { message: `${detail} is not for sale at the moment. Publish it first.` };
    return explain(error);
  }
  after(() => sendOrderEmail(id, "confirmed"));
  updateTag("catalog");
  redirect(`/admin/orders/${id}`);
}

export async function copyProduct(_: FormState, form: FormData): Promise<FormState> {
  let made = "";
  try {
    const viewer = await staffAction("manager");
    made = await asUser(viewer.id, async (tx) => {
      const [old] = await tx`select * from public.products where id = ${get(form, "id")}`;
      if (!old) throw new Error("FORBIDDEN");
      const tag = randomBytes(2).toString("hex");
      const [p] = await tx`insert into public.products (slug, name, summary, description, fabric_care, category_id, price_paise, sale_price_paise) values (${`${old.slug.slice(0, 74)}-${tag}`}, ${`${old.name.slice(0, 150)} copy`}, ${old.summary}, ${old.description}, ${old.fabric_care}, ${old.category_id}, ${old.price_paise}, ${old.sale_price_paise}) returning id`;
      await tx`insert into public.product_images (product_id, url, alt, color, sort) select ${p.id}, url, alt, color, sort from public.product_images where product_id = ${old.id}`;
      await tx`insert into public.product_variants (product_id, sku, size, color, color_hex, price_paise, stock, low_stock_at, active, sort) select ${p.id}, left(sku, 58) || ${`-${tag.toUpperCase()}`}, size, color, color_hex, price_paise, 0, low_stock_at, active, sort from public.product_variants where product_id = ${old.id}`;
      await audit(tx, viewer, "copy", "product", p.id, { name: old.name });
      return p.id as string;
    });
  } catch (error) { return explain(error); }
  redirect(`/admin/products/${made}`);
}

// Reviews and messages ------------------------------------------------------------

export async function moderateReview(_: FormState, form: FormData): Promise<FormState> {
  const status = get(form, "status"), id = get(form, "id");
  if (!["approved", "rejected"].includes(status)) return { message: "Choose approve or reject." };
  try {
    const viewer = await staffAction("support");
    await asUser(viewer.id, async (tx) => { await tx`update public.reviews set status = ${status}::public.review_status where id = ${id}`; await audit(tx, viewer, status, "review", id); });
  } catch (error) { return explain(error); }
  updateTag("catalog");
  return { ok: true, message: status === "approved" ? "Published on the product page." : "Hidden from the site." };
}

export async function answerRequest(_: FormState, form: FormData): Promise<FormState> {
  const status = get(form, "status"), id = get(form, "id");
  if (!["open", "in_progress", "closed"].includes(status)) return { message: "Choose a status." };
  try {
    const viewer = await staffAction("support");
    await asUser(viewer.id, async (tx) => { await tx`update public.support_requests set status = ${status}::public.request_status, staff_note = ${get(form, "staff_note").slice(0, 2000)} where id = ${id}`; await audit(tx, viewer, "update", "support_request", id, { status }); });
  } catch (error) { return explain(error); }
  updateTag("catalog");
  return { ok: true, message: "Saved." };
}

// Content --------------------------------------------------------------------------

function readField(f: ContentField, form: FormData): { value?: string | number | boolean | null; error?: string } {
  const raw = get(form, f.name);
  if (f.kind === "check") return { value: raw === "on" };
  if (!raw) {
    if (f.required) return { error: `${f.label} is required.` };
    if (f.name === "sort") return { value: 0 };
    return { value: ["number", "money", "image", "date"].includes(f.kind) || f.name === "rating" ? null : "" };
  }
  if (f.max && raw.length > f.max) return { error: `${f.label} can have up to ${f.max} characters.` };
  switch (f.kind) {
    case "number": return /^\d{1,5}$/.test(raw) ? { value: Number(raw) } : { error: `${f.label} must be a whole number.` };
    case "money": { const paise = parseRupees(raw); return paise === null ? { error: `${f.label} must be an amount, for example 250.` } : { value: paise || (f.required ? 0 : null) }; }
    case "slug": return /^[a-z0-9]+(-[a-z0-9]+)*$/.test(raw) ? { value: raw.slice(0, 80) } : { error: "The web address can use small letters, numbers and hyphens." };
    case "date": return /^\d{4}-\d{2}-\d{2}$/.test(raw) ? { value: raw } : { error: `${f.label} must be a date.` };
    case "code": return /^[A-Z0-9]{3,24}$/.test(raw.toUpperCase()) ? { value: raw.toUpperCase() } : { error: "The code can use 3 to 24 letters and numbers, with no spaces." };
    case "link": return isLink(raw) ? { value: raw } : { error: `${f.label} must start with / or https://` };
    case "image": return isOwnImage(raw) ? { value: raw } : { error: "Upload the photograph here instead of linking to it." };
    case "select": return f.options!.some(([v]) => v === raw) ? { value: f.name === "rating" ? Number(raw) : raw } : { error: `Choose an option for ${f.label.toLowerCase()}.` };
    default: return { value: raw.replace(/\r\n/g, "\n") };
  }
}

export async function saveContent(_: FormState, form: FormData): Promise<FormState> {
  const type = contentTypes[get(form, "type")], id = get(form, "id");
  if (!type) return { message: "Unknown content." };
  const row: Record<string, string | number | boolean | null> = {}, errors: Record<string, string> = {};
  for (const f of type.fields) { const { value, error } = readField(f, form); if (error) errors[f.name] = error; else row[f.name] = value!; }
  if (type.table === "shipping_methods" && row.min_days !== null && row.max_days !== null && Number(row.min_days) > Number(row.max_days)) errors.max_days = "The slowest time cannot be shorter than the fastest.";
  if (type.table === "discount_codes") {
    if ((row.percent === null) === (row.amount_paise === null)) errors.percent = "Give either a percentage or an amount, not both.";
    if (row.percent !== null && (Number(row.percent) < 1 || Number(row.percent) > 90)) errors.percent = "The percentage must be from 1 to 90.";
    if (row.max_uses === 0) errors.max_uses = "Leave the limit empty, or enter 1 or more.";
    if (row.starts_on && row.ends_on && row.ends_on < row.starts_on) errors.ends_on = "The last day cannot be before the first.";
  }
  if (Object.keys(errors).length) return { message: "Some details need attention.", errors };
  let saved = id;
  try {
    const viewer = await staffAction("manager");
    await asUser(viewer.id, async (tx) => {
      // The table and column names come from our own list above, never from the form.
      const [done] = id ? await tx`update public.${tx(type.table)} set ${tx(row)} where id = ${id} returning id` : await tx`insert into public.${tx(type.table)} ${tx(row)} returning id`;
      if (!done) throw new Error("FORBIDDEN");
      saved = done.id;
      if (type.table === "collections") {
        const pieces = form.getAll("products").map(String).filter(isId);
        await tx`delete from public.collection_products where collection_id = ${saved} and not (product_id = any(${pieces}::uuid[]))`;
        if (pieces.length) await tx`insert into public.collection_products ${tx(pieces.map((product_id, sort) => ({ collection_id: saved, product_id, sort })))} on conflict (collection_id, product_id) do update set sort = excluded.sort`;
      }
      await audit(tx, viewer, id ? "update" : "create", type.singular, saved, { name: String(row[type.title] ?? "").slice(0, 120) });
    });
  } catch (error) { return explain(error); }
  published();
  if (!id) redirect(`/admin/content/${get(form, "type")}`);
  return { ok: true, message: "Saved. The site shows it now." };
}

export async function deleteContent(_: FormState, form: FormData): Promise<FormState> {
  const type = contentTypes[get(form, "type")], id = get(form, "id");
  if (!type) return { message: "Unknown content." };
  try {
    const viewer = await staffAction("manager");
    await asUser(viewer.id, async (tx) => { await tx`delete from public.${tx(type.table)} where id = ${id}`; await audit(tx, viewer, "delete", type.singular, id); });
  } catch (error) { return explain(error); }
  published();
  redirect(`/admin/content/${get(form, "type")}`);
}

/** Replaces one photograph on the website, or puts back the one before it. */
export async function savePhoto(_: FormState, form: FormData): Promise<FormState> {
  const key = get(form, "photo"), target = readTarget(key), back = get(form, "back") === "1";
  const next: Photo = { url: get(form, "url"), alt: get(form, "alt").replace(/\s+/g, " ") };
  if (!target) return { message: "Unknown photo." };
  if (!back && !next.url) return { message: "Choose a photo first." };
  if (!back && !isOwnImage(next.url)) return { message: "Upload the photo here instead of linking to it." };
  if (next.alt.length > 200) return { errors: { alt: "Keep the description under 200 characters." } };
  try {
    const viewer = await staffAction("manager");
    await asUser(viewer.id, async (tx) => {
      // The photos live in one setting, so each change is merged in and two people cannot undo each other's work.
      const merge = (setting: string, value: Photo) => tx`insert into public.settings (key, value) values (${setting}, ${tx.json({ [key]: value })}) on conflict (key) do update set value = settings.value || excluded.value`;
      if ("fixed" in target) {
        if (back) await tx`update public.settings set value = value - ${key}::text where key = 'photos'`;
        else await merge("photos", next);
        await audit(tx, viewer, back ? "restore" : "replace", "photo", key, { photo: key });
        return;
      }
      // The table and column names come from our own list, never from the form.
      const c = photoColumns[target.kind], url = tx(c.url);
      const [row] = await tx`select ${url} as url, ${c.alt ? tx(c.alt) : tx`''`} as alt, ${target.kind === "banner" ? tx`placement` : tx`''`} as placement from public.${tx(c.table)} where id = ${target.id} for update`;
      if (!row) throw new Error("PHOTO_GONE");
      let photo = next;
      if (back) {
        // Over a photo at the top of the home page, going back means the film. Over the film, it means the photo before it.
        const [old] = row.placement === "hero" && row.url !== FILM_STILL.url ? [FILM_STILL] : await tx`select value -> ${key}::text ->> 'url' as url, value -> ${key}::text ->> 'alt' as alt from public.settings where key = 'photos_before'`;
        if (!old?.url) throw new Error("NO_EARLIER_PHOTO");
        photo = { url: old.url, alt: old.alt ?? "" };
      }
      await tx`update public.${tx(c.table)} set ${tx(c.alt ? { [c.url]: photo.url, [c.alt]: photo.alt } : { [c.url]: photo.url })} where id = ${target.id}`;
      if (row.url && row.url !== photo.url) await merge("photos_before", { url: row.url, alt: row.alt ?? "" });
      await audit(tx, viewer, back ? "restore" : "replace", "photo", target.id, { photo: target.kind });
    });
  } catch (error) { return explain(error); }
  published();
  return { ok: true, message: back ? "Done. It is back on the website." : "Saved. The website shows it now." };
}

export async function savePage(_: FormState, form: FormData): Promise<FormState> {
  const slug = get(form, "slug"), title = get(form, "title"), body = get(form, "body").replace(/\r\n/g, "\n"), live = get(form, "published") === "on";
  if (!title || title.length > 120) return { errors: { title: "Give the page a title of up to 120 characters." } };
  if (body.length > 40000) return { errors: { body: "This page is too long." } };
  if (live && /\[CONFIRM\b/i.test(body)) return { errors: { body: "Some answers are still missing. Replace every [CONFIRM: …] with your own words, brackets included, or switch Published off to keep a draft." } };
  if (live && !body) return { errors: { body: "Write the page before publishing it." } };
  try {
    const viewer = await staffAction("manager");
    await asUser(viewer.id, async (tx) => {
      const done = await tx`update public.pages set title = ${title}, body = ${body}, published = ${live} where slug = ${slug} returning slug`;
      if (!done.length) throw new Error("FORBIDDEN");
      await audit(tx, viewer, "update", "page", slug, { published: live });
    });
  } catch (error) { return explain(error); }
  published();
  return { ok: true, message: live ? "Saved and published." : "Saved as a draft. Customers cannot see it." };
}

// Settings and staff ------------------------------------------------------------------

const line = (max: number) => z.string().trim().max(max).transform((v) => v.replace(/\r\n/g, "\n"));
const https = z.union([z.literal(""), z.string().trim().regex(/^https:\/\/\S+$/, "Links must start with https://").max(300)]);
/** Google and Bing show a whole meta tag. Take the code out of it, whichever way it was pasted. */
const siteCode = z.string().trim().transform((v) => v.match(/content=["']([^"']*)["']/)?.[1] ?? v).pipe(z.string().regex(/^[\w-]{0,100}$/, "Paste the code or the whole tag, exactly as it was shown."));
const on = z.preprocess((v) => v === "on", z.boolean());
const sections = {
  store: z.object({
    name: line(80).pipe(z.string().min(1, "Enter the store name.")), phone: line(20).pipe(z.string().min(8, "Enter the phone number.")),
    whatsapp: line(20).transform((v) => v.replace(/\D/g, "")).pipe(z.string().regex(/^\d{10,15}$/, "Enter the WhatsApp number with its country code, for example 919876543210.")),
    email: z.union([z.literal(""), z.email("Enter a valid email address.").max(200)]), address: line(300).pipe(z.string().min(5, "Enter the address.")),
    hours: line(400), gstin: z.string().trim().toUpperCase().regex(/^([0-9A-Z]{15})?$/, "A GSTIN has 15 letters and numbers."), currency: z.literal("INR").default("INR"),
  }),
  home: z.object({ intro: line(400) }),
  announcement: z.object({ text: line(120), link: z.string().trim().refine((v) => !v || isLink(v), "The link must start with / or https://"), active: on }),
  tax: z.object({ rate: z.string().trim().regex(/^\d{1,2}(\.\d{1,2})?$/, "Enter the rate as a percentage, for example 5 or 12."), inclusive: on }).transform((v) => ({ rate_bps: Math.round(Number(v.rate) * 100), inclusive: v.inclusive })),
  checkout: z.object({ cod_enabled: on }),
  seo: z.object({ google: siteCode, bing: siteCode }),
  social: z.object({ instagram: https, facebook: https, youtube: https, pinterest: https }),
};

export async function saveSettings(_: FormState, form: FormData): Promise<FormState> {
  const key = get(form, "section") as keyof typeof sections;
  if (!Object.hasOwn(sections, key)) return { message: "Unknown settings." };
  const parsed = sections[key].safeParse(Object.fromEntries(form));
  if (!parsed.success) return { message: "Some details need attention.", errors: fieldErrors(parsed.error) };
  try {
    const viewer = await staffAction("manager");
    await asUser(viewer.id, async (tx) => {
      const done = await tx`update public.settings set value = ${tx.json(parsed.data)} where key = ${key} returning key`;
      if (!done.length) throw new Error("FORBIDDEN");
      await audit(tx, viewer, "update", "settings", key);
    });
  } catch (error) { return explain(error); }
  published();
  return { ok: true, message: "Saved." };
}

export async function setStaff(_: FormState, form: FormData): Promise<FormState> {
  const role = get(form, "role"), email = get(form, "email").toLowerCase();
  if (!["delivery", "support", "manager", "owner", "none"].includes(role)) return { message: "Choose a role." };
  try {
    const viewer = await staffAction("owner");
    const found = await asUser(viewer.id, async (tx) => {
      const [person] = await tx`select id, email from public.profiles where lower(email) = ${email}`;
      if (!person) return false;
      if (role === "none") await tx`delete from public.staff where user_id = ${person.id}`;
      else await tx`insert into public.staff (user_id, role) values (${person.id}, ${role}::public.staff_role) on conflict (user_id) do update set role = excluded.role`;
      await audit(tx, viewer, role === "none" ? "remove" : "set_role", "staff", person.id, { email: person.email, role });
      return true;
    });
    if (!found) return { errors: { email: "No account uses that email. Ask them to register on the site first, then add them here." } };
  } catch (error) { return explain(error); }
  updateTag("content");
  return { ok: true, message: role === "none" ? "Access removed." : "Saved." };
}
