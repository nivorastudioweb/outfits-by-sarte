"use client";
import Link from "next/link";
import { useActionState, useEffect, useId, useRef, type ReactNode } from "react";
import { cancelOrder, confirmEmail, forgotPassword, register, resetPassword, saveAddress, saveProfile, sendMessage, sendNewCode, signIn, subscribe, trackOrder, writeReview } from "@/actions/account";
import { INDIAN_STATES } from "@/lib/format";
import type { FormState } from "@/lib/schemas";

type Action = (state: FormState, form: FormData) => Promise<FormState>;

export function Field({ label, name, error, hint, as = "input", children, ...props }: { label: string; name: string; error?: string; hint?: string; as?: "input" | "textarea" | "select"; children?: ReactNode } & React.InputHTMLAttributes<HTMLInputElement> & { rows?: number }) {
  const id = useId();
  const Tag = as as "input";
  const described = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;
  return (
    <div className="field"><label htmlFor={id}>{label}</label>
      <Tag id={id} name={name} className="input" aria-invalid={error ? true : undefined} aria-describedby={described} {...props}>{children}</Tag>
      {hint && <p id={`${id}-hint`} className="hint">{hint}</p>}{error && <p id={`${id}-error`} className="error">{error}</p>}</div>
  );
}

/** Moves focus to the first problem so nobody has to hunt for it. */
export function useForm(action: Action) {
  const [state, run, pending] = useActionState(action, {} as FormState);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state.errors) ref.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(); }, [state]);
  return { state, run, pending, ref, value: (k: string, d = "") => state.values?.[k] ?? d, error: (k: string) => state.errors?.[k] };
}
export function Notice({ state }: { state: FormState }) {
  return <div aria-live="polite">{state.message && <p className={state.ok ? "border-l-2 border-ok pl-4" : "error border-l-2 border-red pl-4"}>{state.message}</p>}</div>;
}
const Trap = () => <div className="absolute -left-[999rem]" aria-hidden><label>Leave this empty<input name="website" tabIndex={-1} autoComplete="off" /></label></div>;

export function NewsletterForm() {
  const f = useForm(subscribe), id = useId();
  if (f.state.ok) return <p role="status">{f.state.message}</p>;
  return <form ref={f.ref} action={f.run} noValidate><Trap /><div className="flex"><label htmlFor={id} className="sr-only">Email address</label><input id={id} name="email" type="email" autoComplete="email" placeholder="Email address" defaultValue={f.value("email")} aria-invalid={!!f.error("email") || undefined} className="min-h-12 min-w-0 flex-1 border border-white/60 bg-transparent px-4 text-base placeholder:text-white/70 focus:outline-2 focus:outline-white" /><button className="btn border-white! bg-white! bg-none! text-wine! px-5!" disabled={f.pending} data-busy={f.pending || undefined}>{f.pending ? "Joining…" : "Join"}</button></div>
    {(f.error("email") || f.state.message) && <p className="mt-2 text-sm" role="alert">{f.error("email") ?? f.state.message}</p>}</form>;
}
export function ContactForm({ order }: { order: string }) {
  const f = useForm(sendMessage);
  if (f.state.ok) return <p role="status" className="border-l-2 border-ok pl-4 text-lg">{f.state.message}</p>;
  return <form ref={f.ref} action={f.run} noValidate className="relative grid gap-5"><Trap /><Notice state={f.state} />
    <Field label="Name" name="name" autoComplete="name" defaultValue={f.value("name")} error={f.error("name")} />
    <div className="grid gap-5 sm:grid-cols-2"><Field label="Email" name="email" type="email" autoComplete="email" defaultValue={f.value("email")} error={f.error("email")} /><Field label="Phone (optional)" name="phone" type="tel" autoComplete="tel" defaultValue={f.value("phone")} error={f.error("phone")} /></div>
    <Field label="Order number (if you have one)" name="order_number" defaultValue={f.value("order_number", order)} error={f.error("order_number")} />
    <Field label="Message" name="message" as="textarea" defaultValue={f.value("message")} error={f.error("message")} />
    <button className="btn justify-self-start" disabled={f.pending} data-busy={f.pending || undefined}>{f.pending ? "Sending…" : "Send message"}</button></form>;
}
const CodeField = ({ error }: { error?: string }) => <Field label="Code from the email" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={7} error={error} />;
function NewCode({ email, step }: { email: string; step: "confirm" | "reset" }) {
  const f = useForm(sendNewCode);
  return <form action={f.run} className="grid gap-3"><input type="hidden" name="email" value={email} /><input type="hidden" name="step" value={step} /><Notice state={f.state} /><button className="link justify-self-start text-sm" disabled={f.pending} data-busy={f.pending || undefined}>{f.pending ? "Sending…" : "Send a new code"}</button></form>;
}
/** Shown in place of the form that asked for the code, so the address never appears in the page's link. */
function ConfirmForm({ email, next, message }: { email: string; next: string; message?: string }) {
  const f = useForm(confirmEmail);
  return <div className="grid gap-5"><p role="status" className="border-l-2 border-ok pl-4">{message}</p><form ref={f.ref} action={f.run} noValidate className="grid gap-5"><Notice state={f.state} /><input type="hidden" name="email" value={email} /><input type="hidden" name="next" value={next} />
    <CodeField error={f.error("code")} /><button className="btn" disabled={f.pending} data-busy={f.pending || undefined}>{f.pending ? "Checking…" : "Confirm email"}</button></form><NewCode email={email} step="confirm" /><p className="text-sm">No code? Check your spam folder. If you already have an account, <Link href="/login" className="link">sign in</Link> instead.</p></div>;
}
function ResetForm({ email, message }: { email: string; message?: string }) {
  const f = useForm(resetPassword);
  return <div className="grid gap-5"><p role="status" className="border-l-2 border-ok pl-4">{message}</p><form ref={f.ref} action={f.run} noValidate className="grid gap-5"><Notice state={f.state} /><input type="hidden" name="email" value={email} />
    <CodeField error={f.error("code")} /><Field label="New password" name="password" type="password" autoComplete="new-password" hint="At least 10 characters. Your other devices will be signed out." error={f.error("password")} /><button className="btn" disabled={f.pending} data-busy={f.pending || undefined}>{f.pending ? "Saving…" : "Save password"}</button></form><NewCode email={email} step="reset" /></div>;
}
export function SignInForm({ next }: { next: string }) {
  const f = useForm(signIn);
  if (f.state.step) return <ConfirmForm email={f.value("email")} next={next} message={f.state.message} />;
  return <form ref={f.ref} action={f.run} noValidate className="grid gap-5"><Notice state={f.state} /><input type="hidden" name="next" value={next} />
    <Field label="Email" name="email" type="email" autoComplete="email" defaultValue={f.value("email")} error={f.error("email")} />
    <Field label="Password" name="password" type="password" autoComplete="current-password" error={f.error("password")} />
    <button className="btn" disabled={f.pending} data-busy={f.pending || undefined}>{f.pending ? "Signing in…" : "Sign in"}</button><Link href="/forgot-password" className="link justify-self-start text-sm">Forgot your password?</Link></form>;
}
export function RegisterForm({ next }: { next: string }) {
  const f = useForm(register);
  if (f.state.step === "reset") return <ResetForm email={f.value("email")} message={f.state.message} />;
  if (f.state.step) return <ConfirmForm email={f.value("email")} next={next} message={f.state.message} />;
  return <form ref={f.ref} action={f.run} noValidate className="grid gap-5"><Notice state={f.state} /><input type="hidden" name="next" value={next} />
    <Field label="Full name" name="full_name" autoComplete="name" defaultValue={f.value("full_name")} error={f.error("full_name")} />
    <Field label="Email" name="email" type="email" autoComplete="email" defaultValue={f.value("email")} error={f.error("email")} />
    <Field label="Password" name="password" type="password" autoComplete="new-password" hint="At least 10 characters." error={f.error("password")} />
    <button className="btn" disabled={f.pending} data-busy={f.pending || undefined}>{f.pending ? "Creating…" : "Create account"}</button></form>;
}
export function ForgotForm() {
  const f = useForm(forgotPassword);
  if (f.state.step) return <ResetForm email={f.value("email")} message={f.state.message} />;
  return <form ref={f.ref} action={f.run} noValidate className="grid gap-5"><Notice state={f.state} /><Field label="Email" name="email" type="email" autoComplete="email" defaultValue={f.value("email")} error={f.error("email")} /><button className="btn" disabled={f.pending} data-busy={f.pending || undefined}>{f.pending ? "Sending…" : "Send code"}</button></form>;
}
export function ProfileForm({ name, phone, email }: { name: string; phone: string; email: string }) {
  const f = useForm(saveProfile);
  return <form ref={f.ref} action={f.run} noValidate className="grid max-w-lg gap-5"><Notice state={f.state} /><Field label="Full name" name="full_name" autoComplete="name" defaultValue={f.value("full_name", name)} error={f.error("full_name")} /><Field label="Phone" name="phone" type="tel" autoComplete="tel" defaultValue={f.value("phone", phone)} error={f.error("phone")} /><Field label="Email" name="email_shown" defaultValue={email} disabled hint="Contact the boutique to change your email." /><button className="btn justify-self-start" disabled={f.pending} data-busy={f.pending || undefined}>{f.pending ? "Saving…" : "Save profile"}</button></form>;
}
export function AddressFields({ value, error, prefix = "" }: { value: (k: string) => string; error: (k: string) => string | undefined; prefix?: string }) {
  const p = (k: string) => ({ name: prefix + k, defaultValue: value(k), error: error(k) });
  return <><Field label="Full name" autoComplete="shipping name" {...p("full_name")} /><Field label="Phone for delivery" type="tel" autoComplete="shipping tel" {...p("phone")} />
    <Field label="House number and street" autoComplete="shipping address-line1" {...p("line1")} /><Field label="Area or landmark (optional)" autoComplete="shipping address-line2" {...p("line2")} />
    <div className="grid gap-5 sm:grid-cols-2"><Field label="Town or city" autoComplete="shipping address-level2" {...p("city")} /><Field label="PIN code" inputMode="numeric" maxLength={6} autoComplete="shipping postal-code" {...p("pincode")} /></div>
    <Field label="State" as="select" autoComplete="shipping address-level1" {...p("state")}><option value="">Choose a state</option>{INDIAN_STATES.map((s) => <option key={s}>{s}</option>)}</Field></>;
}
export function AddressForm({ address }: { address?: Record<string, string> & { id: string; is_default: string } }) {
  const f = useForm(saveAddress);
  return <form key={JSON.stringify(f.state.values)} ref={f.ref} action={f.run} noValidate className="grid max-w-lg gap-5"><Notice state={f.state} />{address && <input type="hidden" name="id" value={address.id} />}
    <AddressFields value={(k) => f.value(k, address?.[k] ?? "")} error={f.error} /><label className="check"><input type="checkbox" name="is_default" defaultChecked={address?.is_default === "true"} />Use as my main address</label>
    <div className="flex gap-3"><button className="btn" disabled={f.pending} data-busy={f.pending || undefined}>{f.pending ? "Saving…" : "Save address"}</button><Link href="/account/addresses" className="btn btn-line">Go back</Link></div></form>;
}
export function TrackForm() {
  const f = useForm(trackOrder);
  return <form ref={f.ref} action={f.run} noValidate className="grid gap-5"><Notice state={f.state} /><Field label="Order number" name="number" placeholder="SRT-1001" defaultValue={f.value("number")} error={f.error("number")} /><Field label="Email used for the order" name="email" type="email" autoComplete="email" defaultValue={f.value("email")} error={f.error("email")} /><button className="btn" disabled={f.pending} data-busy={f.pending || undefined}>{f.pending ? "Looking…" : "Find my order"}</button></form>;
}
export function CancelForm({ id, paid }: { id: string; paid: boolean }) {
  const f = useForm(cancelOrder);
  if (f.state.ok) return <Notice state={f.state} />;
  return <details><summary className="link inline-block list-none py-2 text-sm">Cancel this order</summary><form action={f.run} className="mt-3 grid gap-4 border border-line p-5"><input type="hidden" name="id" value={id} /><p>{paid ? "The boutique will be told to refund your payment." : "Nothing has been charged."} This cannot be undone.</p><Notice state={f.state} /><button className="btn btn-danger btn-sm justify-self-start" disabled={f.pending} data-busy={f.pending || undefined}>{f.pending ? "Cancelling…" : "Cancel order"}</button></form></details>;
}
export function ReviewForm({ productId, product, name }: { productId: string; product: string; name: string }) {
  const f = useForm(writeReview);
  if (f.state.ok) return <Notice state={f.state} />;
  return <details><summary className="link inline-block list-none py-2 text-sm">Review {product}</summary><form ref={f.ref} action={f.run} noValidate className="mt-3 grid gap-5 border border-line p-5"><input type="hidden" name="product_id" value={productId} /><Notice state={f.state} />
    <Field label="Rating" as="select" name="rating" defaultValue={f.value("rating")} error={f.error("rating")}><option value="">Choose</option><option value="5">5, excellent</option><option value="4">4, good</option><option value="3">3, fair</option><option value="2">2, poor</option><option value="1">1, bad</option></Field>
    <Field label="Name to show" name="author_name" defaultValue={f.value("author_name", name)} error={f.error("author_name")} /><Field label="Your review" as="textarea" name="body" defaultValue={f.value("body")} error={f.error("body")} /><button className="btn btn-sm justify-self-start" disabled={f.pending} data-busy={f.pending || undefined}>{f.pending ? "Sending…" : "Send review"}</button></form></details>;
}
