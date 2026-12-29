"use server";
import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { getViewer, safeNext } from "@/lib/auth";
import { mergeGuestBag } from "@/lib/bag";
import { asUser, dbCode, service } from "@/lib/db";
import { sendOrderEmail } from "@/lib/email";
import { SLOW_DOWN, withinLimit } from "@/lib/rate-limit";
import { addressSchema, code, email, fieldErrors, formValues, password, phone, type FormState } from "@/lib/schemas";
import { auth, signOutHere } from "@/lib/session";

const FAILED = "That could not be saved. Try again in a moment.";
const UNAVAILABLE = "That did not go through. Try again in a moment.";
const codeSent = (to: string) => `We sent a 6-digit code to ${to}. Enter it within 5 minutes.`;
const codeTriesLeft = async (to: string) => (await withinLimit("code", 20, 900)) && (await withinLimit("code-account", 10, 900, to));
function codeProblem(error: { status: number; code: string } | null): FormState {
  if (error?.status === 429) return { message: SLOW_DOWN };
  if (!error || error.status >= 500) return { message: UNAVAILABLE };
  return { errors: { code: error.code === "TOO_MANY_ATTEMPTS" ? "Too many tries with this code. Send a new one." : "That code is wrong or has expired. Check it, or send a new one." } };
}

export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  const values = formValues(form);
  const input = z.object({ email, password: z.string().min(1, "Enter your password.").max(200) }).safeParse(Object.fromEntries(form));
  if (!input.success) return { errors: fieldErrors(input.error), values };
  // By address, and by account, so guesses spread over many addresses are slowed too.
  if (!(await withinLimit("login", 10, 600)) || !(await withinLimit("login-account", 30, 900, input.data.email))) return { message: SLOW_DOWN, values };
  const { data, error } = await auth("sign-in/email", input.data);
  if (error?.status === 429) return { message: SLOW_DOWN, values };
  // The password was right, and Neon Auth has just sent a fresh code.
  if (error?.code === "EMAIL_NOT_VERIFIED") return { step: "confirm", message: codeSent(input.data.email), ok: true, values };
  if (error && error.status >= 500) return { message: UNAVAILABLE, values };
  if (error || !data?.user) return { message: "That email and password do not match.", values };
  await mergeGuestBag(data.user.id);
  redirect(safeNext(form.get("next")));
}

export async function register(_: FormState, form: FormData): Promise<FormState> {
  const values = formValues(form);
  const input = z.object({ full_name: z.string().trim().min(2, "Enter your name.").max(120), email, password }).safeParse(Object.fromEntries(form));
  if (!input.success) return { errors: fieldErrors(input.error), values };
  if (!(await withinLimit("register", 5, 3600))) return { message: SLOW_DOWN, values };
  const { data, error } = await auth("sign-up/email", { name: input.data.full_name, email: input.data.email, password: input.data.password });
  if (error?.status === 429) return { message: SLOW_DOWN, values };
  if (error || !data?.user) { console.error("Sign-up failed", error?.code); return { message: UNAVAILABLE, values }; }
  // Somebody may have registered this address earlier with a password of their own and never confirmed it.
  // Confirming now would let that person in, so the owner of the mailbox sets the password with their code instead.
  const [earlier] = await service()`select 1 from neon_auth."user" where email = ${input.data.email} and id <> ${data.user.id} and not "emailVerified"`;
  if (earlier) {
    await auth("email-otp/request-password-reset", { email: input.data.email });
    return { step: "reset", ok: true, message: `${codeSent(input.data.email)} Then choose your password once more.`, values };
  }
  // The same words whether or not the address already has an account.
  return { step: "confirm", ok: true, message: codeSent(input.data.email), values };
}

/** Finishes a registration with the code from the email. Neon Auth signs the person in. */
export async function confirmEmail(_: FormState, form: FormData): Promise<FormState> {
  const values = formValues(form);
  const input = z.object({ email, code }).safeParse(Object.fromEntries(form));
  if (!input.success) return { errors: fieldErrors(input.error), values };
  if (!(await codeTriesLeft(input.data.email))) return { message: SLOW_DOWN, values };
  const { data, error } = await auth("email-otp/verify-email", { email: input.data.email, otp: input.data.code });
  if (error || !data?.user) return { ...codeProblem(error), values };
  await mergeGuestBag(data.user.id);
  redirect(safeNext(form.get("next")));
}

export async function sendNewCode(_: FormState, form: FormData): Promise<FormState> {
  const input = z.object({ email }).safeParse(Object.fromEntries(form));
  if (!input.success) return { message: UNAVAILABLE };
  if (!(await withinLimit("send-code", 5, 3600)) || !(await withinLimit("send-code-account", 5, 3600, input.data.email))) return { message: SLOW_DOWN };
  const reset = form.get("step") === "reset";
  const { error } = reset ? await auth("email-otp/request-password-reset", { email: input.data.email }) : await auth("email-otp/send-verification-otp", { email: input.data.email, type: "email-verification" });
  if (error) { console.error("Code not sent", error.code); return { message: error.status === 429 ? SLOW_DOWN : UNAVAILABLE }; }
  return { ok: true, message: "A new code is on its way. Use the newest one." };
}

export async function forgotPassword(_: FormState, form: FormData): Promise<FormState> {
  const values = formValues(form);
  const input = z.object({ email }).safeParse(Object.fromEntries(form));
  if (!input.success) return { errors: fieldErrors(input.error), values };
  if (!(await withinLimit("forgot", 5, 3600)) || !(await withinLimit("send-code-account", 5, 3600, input.data.email))) return { message: SLOW_DOWN, values };
  const { error } = await auth("email-otp/request-password-reset", { email: input.data.email });
  if (error) { console.error("Password email failed", error.code); return { message: error.status === 429 ? SLOW_DOWN : UNAVAILABLE, values }; }
  return { step: "reset", ok: true, message: "If that address has an account, a 6-digit code is on its way. It works for 5 minutes.", values };
}

/** Sets a new password with a code. Neon Auth signs every device out, and then this one is signed in again. */
export async function resetPassword(_: FormState, form: FormData): Promise<FormState> {
  const values = formValues(form);
  const input = z.object({ email, code, password }).safeParse(Object.fromEntries(form));
  if (!input.success) return { errors: fieldErrors(input.error), values };
  if (!(await codeTriesLeft(input.data.email))) return { message: SLOW_DOWN, values };
  const { error } = await auth("email-otp/reset-password", { email: input.data.email, otp: input.data.code, password: input.data.password });
  if (error) return { ...codeProblem(error), values };
  const { data } = await auth("sign-in/email", { email: input.data.email, password: input.data.password });
  if (!data?.user) redirect("/login");
  await mergeGuestBag(data.user.id);
  redirect("/account?changed=password");
}

export async function signOut() {
  await signOutHere();
  redirect("/");
}

export async function saveProfile(_: FormState, form: FormData): Promise<FormState> {
  const viewer = await getViewer();
  if (!viewer) redirect("/login");
  const input = z.object({ full_name: z.string().trim().min(2, "Enter your name.").max(120), phone: z.union([z.literal(""), phone]) }).safeParse(Object.fromEntries(form));
  if (!input.success) return { errors: fieldErrors(input.error), values: formValues(form) };
  await asUser(viewer.id, (tx) => tx`update public.profiles set full_name = ${input.data.full_name}, phone = ${input.data.phone} where id = ${viewer.id}`);
  refresh();
  return { ok: true, message: "Profile saved." };
}

export async function saveAddress(_: FormState, form: FormData): Promise<FormState> {
  const viewer = await getViewer();
  if (!viewer) redirect("/login");
  const input = addressSchema.safeParse(Object.fromEntries(form));
  if (!input.success) return { errors: fieldErrors(input.error), values: formValues(form) };
  const a = input.data, id = String(form.get("id") ?? "");
  try {
    await asUser(viewer.id, async (tx) => {
      const [{ count }] = await tx`select count(*)::int as count from public.addresses where user_id = ${viewer.id}`;
      if (!id && count >= 10) throw new Error("ADDRESS_LIMIT");
      const main = form.get("is_default") === "on" || count === 0;
      if (main) await tx`update public.addresses set is_default = false where user_id = ${viewer.id} and is_default`;
      const row = { ...a, ...(main ? { is_default: true } : {}) };
      if (id) await tx`update public.addresses set ${tx(row)} where id = ${id} and user_id = ${viewer.id}`;
      else await tx`insert into public.addresses ${tx({ ...row, user_id: viewer.id })}`;
    });
  } catch (error) { return { message: dbCode(error).code === "ADDRESS_LIMIT" ? "You can save up to 10 addresses. Remove one first." : FAILED, values: formValues(form) }; }
  redirect("/account/addresses");
}
export async function removeAddress(form: FormData) {
  const viewer = await getViewer();
  if (!viewer) redirect("/login");
  await asUser(viewer.id, (tx) => tx`delete from public.addresses where id = ${z.uuid().parse(form.get("id"))} and user_id = ${viewer.id}`);
  refresh();
}

export async function cancelOrder(_: FormState, form: FormData): Promise<FormState> {
  const viewer = await getViewer();
  if (!viewer) redirect("/login");
  const id = z.uuid().safeParse(form.get("id"));
  if (!id.success) return { message: "This order could not be found." };
  try { await asUser(viewer.id, (tx) => tx`select private.cancel_own_order(${id.data})`); }
  catch (error) { return { message: dbCode(error).code === "CANNOT_CANCEL" ? "The boutique has started preparing this order, so it cannot be cancelled here. Contact us instead." : FAILED }; }
  updateTag("catalog");
  after(() => sendOrderEmail(id.data, "cancelled"));
  return { ok: true, message: "Your order is cancelled." };
}

export async function writeReview(_: FormState, form: FormData): Promise<FormState> {
  const viewer = await getViewer();
  if (!viewer) redirect("/login");
  const input = z.object({ product_id: z.uuid(), author_name: z.string().trim().min(1, "Enter the name to show.").max(80), rating: z.coerce.number({ error: "Choose a rating." }).int().min(1, "Choose a rating.").max(5), body: z.string().trim().min(10, "Write at least 10 characters.").max(2000) }).safeParse(Object.fromEntries(form));
  if (!input.success) return { errors: fieldErrors(input.error), values: formValues(form) };
  try { await asUser(viewer.id, (tx) => tx`insert into public.reviews ${tx({ ...input.data, user_id: viewer.id })}`); }
  catch (error) { return { message: String(error).includes("duplicate") ? "You have already reviewed this piece." : "You can review a piece once it has been delivered.", values: formValues(form) }; }
  return { ok: true, message: "Thank you. Your review will appear once the boutique has read it." };
}

export async function subscribe(_: FormState, form: FormData): Promise<FormState> {
  const input = z.object({ email }).safeParse(Object.fromEntries(form));
  if (!input.success) return { errors: fieldErrors(input.error), values: formValues(form) };
  if (form.get("website")) return { ok: true, message: "You are on the list." };
  if (!(await withinLimit("newsletter", 5, 3600))) return { message: SLOW_DOWN };
  await service()`insert into public.newsletter_subscribers (email) values (${input.data.email}) on conflict (lower(email)) do update set unsubscribed_at = null`;
  return { ok: true, message: "You are on the list." };
}
export async function unsubscribe(form: FormData) {
  const token = z.uuid().safeParse(form.get("token"));
  if (token.success) await service()`update public.newsletter_subscribers set unsubscribed_at = coalesce(unsubscribed_at, now()) where unsubscribe_token = ${token.data}`;
  redirect("/unsubscribe?done=1");
}

export async function sendMessage(_: FormState, form: FormData): Promise<FormState> {
  const values = formValues(form);
  const input = z.object({ name: z.string().trim().min(2, "Enter your name.").max(120), email, phone: z.union([z.literal(""), phone]), order_number: z.string().trim().max(40), message: z.string().trim().min(10, "Write at least 10 characters.").max(4000) }).safeParse(Object.fromEntries(form));
  if (!input.success) return { errors: fieldErrors(input.error), values };
  if (form.get("website")) return { ok: true, message: "Message sent." };
  if (!(await withinLimit("contact", 5, 3600))) return { message: SLOW_DOWN, values };
  const viewer = await getViewer();
  await service()`insert into public.support_requests ${service()({ ...input.data, user_id: viewer?.id ?? null })}`;
  return { ok: true, message: "Message sent. The boutique will reply by email or phone." };
}

export async function trackOrder(_: FormState, form: FormData): Promise<FormState> {
  const values = formValues(form);
  const input = z.object({ number: z.string().trim().toUpperCase().regex(/^SRT-\d{1,10}$/, "Enter the number from your confirmation, like SRT-1001."), email }).safeParse(Object.fromEntries(form));
  if (!input.success) return { errors: fieldErrors(input.error), values };
  if (!(await withinLimit("track", 10, 600))) return { message: SLOW_DOWN, values };
  const [row] = await service()`select access_token from public.orders where number = ${input.data.number} and email = ${input.data.email}`;
  if (!row) return { message: "No order matches that number and email. Check both and try again.", values };
  redirect(`/order/${row.access_token}`);
}
