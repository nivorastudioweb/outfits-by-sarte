import { createHmac } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { clientIp } from "@/lib/client";
import { callAuth, cookieOptions, hasSession } from "@/lib/neon-auth";
import { formatPaise, orderTotals, parseRupees } from "@/lib/money";
import { toCsv } from "@/lib/csv";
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
    // A discount lowers the tax too, but not the price that earns free delivery.
    expect(orderTotals(500000, method, { rate_bps: 500, inclusive: false }, 100000)).toEqual({ subtotal: 500000, discount: 100000, shipping: 0, tax: 20000, total: 420000 });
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
it("writes spreadsheets that cannot run formulas", () => {
  const text = toCsv([["=1+1", "@x", "-250.00", 'say "hi"', null]]);
  expect(text).toBe(`\uFEFF"'=1+1","'@x","-250.00","say ""hi""",""`);
});
it("accepts only a correct payment signature", () => {
  const good = createHmac("sha256", "secret").update("order|pay").digest("hex");
  expect(signatureMatches("order|pay", good, "secret")).toBe(true);
  expect(signatureMatches("order|other", good, "secret")).toBe(false);
  expect(signatureMatches("order|pay", "", "secret")).toBe(false);
});

describe("talking to Neon Auth", () => {
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
  const name = "__Secure-neon-auth.session_token";
  it("prefers the address the host vouches for", () => {
    expect(clientIp(new Headers({ "x-real-ip": "10.0.0.1", "x-forwarded-for": "9.9.9.9" }))).toBe("10.0.0.1");
    expect(clientIp(new Headers())).toBeNull();
  });
  it("sends only the session cookie and reads the new one back", async () => {
    vi.stubEnv("NEON_AUTH_BASE_URL", "https://auth.test/db/auth/");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://shop.test");
    const seen = vi.fn(async (...[]: [url: string, init: RequestInit]) => new Response("{}", { headers: { "set-cookie": `${name}=a.b%2Fc%3D; Max-Age=604800; Path=/; HttpOnly; Secure; SameSite=None; Partitioned` } }));
    vi.stubGlobal("fetch", seen);
    const reply = await callAuth({ cookies: [{ name, value: "x/y=" }, { name: "bag", value: "private" }], headers: new Headers() }, "get-session");
    expect(seen.mock.calls[0][0]).toBe("https://auth.test/db/auth/get-session");
    const sent = seen.mock.calls[0][1].headers as Headers;
    expect(sent.get("cookie")).toBe(`${name}=x%2Fy%3D`);
    expect(sent.get("origin")).toBe("https://shop.test");
    expect(reply.cookies).toEqual([{ name, value: "a.b/c=", maxAge: 604800 }]);
    expect(cookieOptions(reply.cookies[0])).toMatchObject({ httpOnly: true, secure: true, sameSite: "lax", maxAge: 604800 });
  });
  it("treats an unreachable service as an error, not as signed in", async () => {
    vi.stubEnv("NEON_AUTH_BASE_URL", "https://auth.test");
    vi.stubGlobal("fetch", async () => { throw new Error("offline"); });
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await callAuth({ cookies: [], headers: new Headers() }, "get-session")).toMatchObject({ data: null, error: { status: 503 } });
    expect(hasSession([{ name, value: "" }])).toBe(false);
  });
});
