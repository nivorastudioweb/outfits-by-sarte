import { createHmac, randomInt } from "node:crypto";
import { test as base, expect, type Browser, type BrowserContext, type Page } from "@playwright/test";

/** Fonts and the map come from Google. The tests must not depend on the internet connection. */
async function offline(c: BrowserContext) {
  await c.route(/fonts\.googleapis\.com/, (r) => r.fulfill({ contentType: "text/css", body: "" }));
  await c.route(/google\.com\/maps/, (r) => r.abort());
  return c;
}
/** Every test is its own visitor, so one test cannot use up another's rate limit. */
const visitor = () => ({ "x-real-ip": `10.${randomInt(255)}.${randomInt(255)}.${randomInt(255)}` });
export const test = base.extend<{ problems: string[] }>({
  context: async ({ browser, baseURL }, run) => { const c = await offline(await browser.newContext({ baseURL, extraHTTPHeaders: visitor(), reducedMotion: "reduce" })); await run(c); await c.close(); },
  problems: [async ({ page }, run) => {
    const list: string[] = [];
    page.on("pageerror", (e) => list.push(e.message));
    page.on("console", (m) => { if (m.type() === "error" && /hydrat|Content Security|Minified React/i.test(m.text())) list.push(m.text()); });
    await run(list);
    expect(list).toEqual([]);
  }, { auto: true }],
});
export { expect };

export async function signIn(page: Page, who: "owner" | "manager" | "support" | "delivery" | "customer") {
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(`${who}@local.test`);
  await page.getByLabel("Password").fill("local-password-1");
  await page.locator("main").getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("**/account");
}
/** The panel asks before anything that cannot be undone. */
export async function agree(page: Page) {
  await page.getByRole("dialog").getByRole("button", { name: /^Yes, / }).click();
}
/** A second, signed-out visitor in the same test. */
export async function visit(browser: Browser) {
  return (await offline(await browser.newContext({ baseURL: "http://localhost:3000", extraHTTPHeaders: visitor(), reducedMotion: "reduce" }))).newPage();
}
export async function as(browser: Browser, who: Parameters<typeof signIn>[1]) {
  const page = await visit(browser);

  await signIn(page, who);
  return page;
}
export async function addToBag(page: Page, slug: string, size: string) {
  await page.goto(`/products/${slug}`);
  await page.locator("main").getByText(size, { exact: true }).first().click();
  await page.getByRole("button", { name: "Add to bag" }).click();
  await expect(page.getByRole("dialog", { name: "Your bag" })).toBeVisible();
}
export async function fillCheckout(page: Page) {
  await page.goto("/checkout");
  const details = page.getByRole("region", { name: "Your details" });
  await details.getByLabel("Full name").fill("Test Shopper");
  await details.getByLabel("Email").fill("shopper@local.test");
  await details.getByLabel("Phone").fill("9876543210");
  const a = page.getByRole("group", { name: "Address" });
  const other = a.getByLabel("Use a different address");
  if (await other.count()) await other.check();
  await page.locator('[name="address.full_name"]').fill("Test Shopper");
  await page.locator('[name="address.phone"]').fill("9876543210");
  await page.locator('[name="address.line1"]').fill("1 Test Lane");
  await page.locator('[name="address.city"]').fill("Srinagar");
  await page.locator('[name="address.state"]').selectOption("Jammu and Kashmir");
  await page.locator('[name="address.pincode"]').fill("190008");
}
export const sign = (text: string, secret = "local-key-secret") => createHmac("sha256", secret).update(text).digest("hex");

/** Replaces Razorpay's payment window. `signature` lets a test pretend to be a forger. */
export async function razorpay(page: Page, does: "pays" | "closes" | "forges") {
  let paid: { id: string; order_id: string; amount: number } | null = null;
  await page.exposeFunction("standInPay", async (order: string) => {
    const r = await fetch("http://127.0.0.1:4010/pay", { method: "POST", body: JSON.stringify({ order_id: order }) });
    paid = await r.json();
    return { razorpay_order_id: order, razorpay_payment_id: paid!.id, razorpay_signature: does === "forges" ? "0".repeat(64) : sign(`${order}|${paid!.id}`) };
  });
  await page.route("https://checkout.razorpay.com/**", (r) => r.fulfill({ contentType: "text/javascript", body: does === "closes"
    ? "window.Razorpay = function (o) { this.open = () => o.modal.ondismiss(); }"
    : "window.Razorpay = function (o) { this.open = () => window.standInPay(o.order_id).then(o.handler); }" }));
  return () => paid;
}
