import "server-only";
import type { Viewer } from "./auth";
import type { Tx } from "./db";
import type { FormState } from "./schemas";
import { isMediaUrl } from "./storage";

/** Records who changed what. Runs in the same transaction as the change itself. */
export const audit = (tx: Tx, viewer: Viewer, action: string, entity: string, entityId = "", detail: Record<string, string | number | boolean> = {}) =>
  tx`insert into public.audit_log (actor_id, action, entity, entity_id, detail) values (${viewer.id}, ${action}, ${entity}, ${entityId}, ${tx.json(detail)})`;

/** A photograph from the site itself or from our own storage. Nothing else may be stored. */
export const isOwnImage = (url: string) => /^\/images\/[\w.-]+$/.test(url) || isMediaUrl(url);
export const isLink = (url: string) => /^\/(?![/\\])[^\s\\]*$/.test(url) || /^https:\/\/[^\s]+$/.test(url);
export const isId = (id: string) => /^[0-9a-f-]{36}$/.test(id);

/** Turns a database complaint into something a shopkeeper can act on. */
export function explain(error: unknown): FormState {
  const e = error as { code?: string; constraint_name?: string; message?: string };
  if (e.code === "23505") {
    const name = e.constraint_name ?? "";
    if (name.includes("sku")) return { message: "Another option already uses one of these SKUs. Each SKU must be different." };
    if (name.includes("slug")) return { message: "That web address is already taken.", errors: { slug: "Choose a different web address." } };
    if (name.includes("size_color")) return { message: "Two options have the same size and colour. Remove one of them." };
    if (name.includes("discount_codes")) return { message: "That code already exists.", errors: { code: "Choose a different code." } };
    return { message: "That already exists." };
  }
  if (e.code === "42501") return { message: "Your role does not allow this." };
  if (e.code === "23514" || e.code === "22P02") return { message: "One of the values is not allowed. Check the form and try again." };
  const known: Record<string, string> = {
    FORBIDDEN: "Your role does not allow this.", BAD_TRANSITION: "The order has moved on since you opened it. Reload the page to see where it is now.",
    ORDER_NOT_FOUND: "That order no longer exists.", REFUND_TOO_LARGE: "That is more than is left to refund on this payment.",
    NOT_PAID_ONLINE: "This order was not paid online, so there is no payment to refund here. Settle it with the customer directly.",
    NOT_STAFF: "That person no longer works here. Choose someone else.", EMPTY_NOTE: "Write the note first.",
    PHOTO_GONE: "That photo is no longer on the website. Reload the page to see what is there now.", NO_EARLIER_PHOTO: "There is no earlier photo to put back.",
    LAST_OWNER: "The store needs at least one owner. Make someone else an owner first.",
  };
  const code = (e.message ?? "").split(":")[0];
  if (known[code]) return { message: known[code] };
  if (e.message === "You do not have permission to do this.") return { message: e.message };
  console.error("Admin action failed", error);
  return { message: "That did not save. Try again, and tell your developer if it keeps happening." };
}
