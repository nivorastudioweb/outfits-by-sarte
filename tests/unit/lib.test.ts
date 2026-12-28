import { createHmac } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { authConnection, sessionCookie } from "@/lib/client";
import { formatPaise, orderTotals, parseRupees } from "@/lib/money";
import { slugify } from "@/lib/format";
import { addressSchema, phone } from "@/lib/schemas";
import { signatureMatches } from "@/lib/razorpay";

describe("money", () => {
  it("reads rupees without floating point drift", () => {
    expect(parseRupees("4,999.50")).toBe(499950);
    expect(parseRupees("₹ 1,25,000")).toBe(12500000);
    expect(parseRupees("0.1")).toBe(10);
    for (const bad of ["", "-5", "abc", "1.234", "1e5"]) expect(parseRupees(bad)).toBeNull();
  });
  it("formats Indian grouping", () => expect(formatPaise(12500000)).toBe("₹1,25,000"));
  it("adds delivery and tax", () => {
    const method = { fee_paise: 10000, free_over_paise: 500000 };
    expect(orderTotals(200000, method, { rate_bps: 0, inclusive: true }).total).toBe(210000);
    expect(orderTotals(500000, method, { rate_bps: 0, inclusive: true }).shipping).toBe(0);
    expect(orderTotals(105000, method, { rate_bps: 500, inclusive: true })).toMatchObject({ tax: 5000, total: 115000 });
    expect(orderTotals(100000, method, { rate_bps: 500, inclusive: false })).toMatchObject({ tax: 5000, total: 115000 });
  });
});
describe("input", () => {
  it("makes clean slugs", () => expect(slugify("SARTÉ Teal  Velvet!")).toBe("sarte-teal-velvet"));
  it("accepts spaced phone numbers and rejects letters", () => {
    expect(phone.parse("+91 94693 67861")).toBe("+919469367861");
    expect(phone.safeParse("call me").success).toBe(false);
  });
  it("checks the PIN code", () => {
    const good = { full_name: "Test Person", phone: "9000000000", line1: "1 Street", city: "Srinagar", state: "Jammu and Kashmir", pincode: "190008" };
    expect(addressSchema.safeParse(good).success).toBe(true);
    expect(addressSchema.safeParse({ ...good, pincode: "012345" }).success).toBe(false);
  });
});
it("accepts only a correct payment signature", () => {
  const good = createHmac("sha256", "secret").update("order|pay").digest("hex");
  expect(signatureMatches("order|pay", good, "secret")).toBe(true);
  expect(signatureMatches("order|other", good, "secret")).toBe(false);
  expect(signatureMatches("order|pay", "", "secret")).toBe(false);
});

describe("talking to Supabase", () => {
  afterEach(() => vi.unstubAllEnvs());
  const from = (h: Record<string, string>) => new Headers(h);
  it("passes on the visitor's address only with a secret key", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "public");
    vi.stubEnv("SUPABASE_SECRET_KEY", "");
    expect(authConnection(from({ "x-real-ip": "10.0.0.1" }))).toEqual({ key: "public", options: {} });
    vi.stubEnv("SUPABASE_SECRET_KEY", "sb_secret_test");
    expect(authConnection(from({ "x-real-ip": "10.0.0.1", "x-forwarded-for": "9.9.9.9" }))).toEqual({ key: "sb_secret_test", options: { global: { headers: { "sb-forwarded-for": "10.0.0.1" } } } });
    expect(authConnection(from({})).key).toBe("public");
  });
  it("keeps the session away from scripts", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://example.com");
    expect(sessionCookie({ httpOnly: false, path: "/" })).toEqual({ httpOnly: true, path: "/", sameSite: "lax", secure: true });
  });
});
