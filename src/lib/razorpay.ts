import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { env } from "./env";

/** Thin client for Razorpay's REST API. Card data never touches this server: Razorpay's own window collects it. */
/** Tests may point this at a stand-in, but only one on this machine. */
const local = process.env.RAZORPAY_API_BASE;
const API = local && ["127.0.0.1", "localhost"].includes(new URL(local).hostname) ? local : "https://api.razorpay.com/v1";
export const PROVIDER = "razorpay";

async function call<T>(path: string, init?: { body: object; idempotencyKey?: string }): Promise<T> {
  const keys = env.razorpay;
  if (!keys) throw new Error("PAYMENTS_NOT_CONFIGURED");
  const response = await fetch(`${API}${path}`, {
    method: init ? "POST" : "GET",
    headers: {
      authorization: `Basic ${Buffer.from(`${keys.keyId}:${keys.keySecret}`).toString("base64")}`,
      "content-type": "application/json",
    },
    body: init ? JSON.stringify(init.body) : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(`Razorpay ${response.status}: ${data?.error?.description ?? "request failed"}`);
  return data as T;
}

export const createProviderOrder = (amount: number, receipt: string) =>
  call<{ id: string; amount: number }>("/orders", { body: { amount, currency: "INR", receipt } });

export const fetchProviderPayment = (id: string) =>
  call<{ id: string; order_id: string; amount: number; status: string }>(`/payments/${encodeURIComponent(id)}`);

export const createProviderRefund = (paymentId: string, amount: number, refundId: string) =>
  call<{ id: string; status: "pending" | "processed" | "failed" }>(`/payments/${encodeURIComponent(paymentId)}/refund`, { body: { amount, receipt: refundId, notes: { refund_id: refundId } } });

export function signatureMatches(payload: string, signature: string, secret: string): boolean {
  const expected = Buffer.from(createHmac("sha256", secret).update(payload).digest("hex"));
  const given = Buffer.from(signature);
  return expected.length === given.length && timingSafeEqual(expected, given);
}
