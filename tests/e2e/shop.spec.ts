import type { APIRequestContext, Page } from "@playwright/test";
import { addToBag, as, expect, fillCheckout, razorpay, sign, signIn, test, visit } from "./helpers";

test("the original pages keep their words and gain the shop links", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(/Dress\s*beyond\s*the\s*expected/i);
  await expect(page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: "Shop" })).toBeVisible();
  for (const path of ["/collections", "/collections/colour-in-full", "/lookbook", "/about", "/reviews", "/contact", "/faq", "/help", "/track", "/new", "/sale", "/bestsellers"]) {
    const response = await page.goto(path);
    expect(response?.status(), path).toBe(200);
    await expect(page.getByRole("heading", { level: 1 }), path).toBeVisible();
  }
  expect((await page.goto("/nothing-here"))?.status()).toBe(404);
});

test("the menu has a working button for every page", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Open menu" }).click();
  const menu = page.getByRole("dialog", { name: "Menu" });
  for (const name of ["All pieces", "New in", "Collections", "Bag", "Sign in", "Register", "Wishlist", "Track an order", "Visit and contact"]) await expect(menu.getByRole("link", { name, exact: true })).toBeVisible();
  const links = await menu.getByRole("link").evaluateAll((all) => all.map((a) => a.getAttribute("href")!));
  expect(links.length).toBeGreaterThan(17);
  for (const link of links) expect((await page.request.get(link)).status(), link).toBe(200);
  await menu.getByRole("link", { name: "Register", exact: true }).click();
  await page.waitForURL("**/register");
  await expect(menu).toBeHidden();
  await page.getByRole("navigation", { name: "Go to another page" }).getByRole("link", { name: "Sign in", exact: true }).click();
  await page.waitForURL("**/login");
});

test("staff find their panels in the menu, and customers do not", async ({ page, browser }) => {
  const menu = async (p: typeof page) => {
    await p.goto("/");
    await p.getByRole("button", { name: "Open menu" }).click();
    const m = p.getByRole("dialog", { name: "Menu" });
    await expect(m.getByRole("link", { name: "Wishlist", exact: true })).toBeVisible();
    return m;
  };
  await (await menu(page)).getByRole("link", { name: "Staff sign in" }).click();
  await page.waitForURL("**/login?next=/admin");
  await page.getByLabel("Email", { exact: true }).fill("owner@local.test");
  await page.getByLabel("Password").fill("local-password-1");
  await page.locator("main").getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL((url) => url.pathname === "/admin");
  await (await menu(page)).getByRole("link", { name: "Delivery panel" }).click();
  await page.waitForURL("**/admin/delivery");
  const rider = await as(browser, "delivery");
  await (await menu(rider)).getByRole("link", { name: "My deliveries" }).click();
  await rider.waitForURL("**/delivery");
  const customer = await as(browser, "customer"), theirs = await menu(customer);
  await expect(theirs.getByRole("link", { name: "My account" })).toBeVisible();
  await expect(theirs.getByRole("link", { name: /Admin|Delivery panel|deliveries|Staff/ })).toHaveCount(0);
});

test("filters, sorts and searches", async ({ page }) => {
  await page.goto("/shop?sort=price-asc");
  const names = page.locator("main article h3");
  await expect(names.first()).toContainText("Red kurta");
  await page.goto("/shop?color=Navy");
  await expect(names).toHaveCount(1);
  await page.goto("/");
  await page.getByRole("button", { name: "Search the shop" }).click();
  await page.getByRole("searchbox").fill("ivory");
  await expect(page.getByRole("dialog").getByRole("link", { name: /Ivory ensemble/ })).toBeVisible();
});

test("a guest orders with cash on delivery, and a double submit makes one order", async ({ page }) => {
  await page.goto("/products/teal-velvet-kurta-set");
  await page.getByRole("button", { name: "Add to bag" }).click();
  await expect(page.getByText("Choose a size first.")).toBeVisible();
  await addToBag(page, "teal-velvet-kurta-set", "M");
  await page.getByRole("dialog").getByRole("button", { name: "One more" }).click();
  await expect(page.getByRole("dialog").getByText("₹25,000").first()).toBeVisible();
  await fillCheckout(page);
  await page.getByLabel(/Cash on delivery/).check();
  await expect(page.getByTestId("total")).toHaveText("₹25,000");
  await page.getByRole("button", { name: "Place order" }).dblclick();
  await page.waitForURL("**/order/*");
  await expect(page.locator("main")).toContainText("Your order is confirmed");
  await expect(page.getByRole("button", { name: "Open bag, 0 pieces" })).toBeVisible();
});

test("checkout points at what is missing", async ({ page }) => {
  await addToBag(page, "red-embroidered-kurta", "L");
  await page.goto("/checkout");
  await page.getByLabel(/Cash on delivery/).check();
  await page.getByRole("button", { name: "Place order" }).click();
  await expect(page.getByText("Enter a valid email address.")).toBeVisible();
  await expect(page).toHaveURL(/checkout/);
});

test("an online payment confirms the order, and repeated notices change nothing", async ({ page, request }) => {
  const paid = await razorpay(page, "pays");
  await addToBag(page, "red-embroidered-kurta", "M");
  await fillCheckout(page);
  await page.getByRole("button", { name: /^Pay ₹/ }).click();
  await page.waitForURL("**/order/*");
  await expect(page.locator("main")).toContainText("Payment received");
  const p = paid()!;
  const body = JSON.stringify({ event: "payment.captured", payload: { payment: { entity: { id: p.id, order_id: p.order_id, amount: p.amount } } } });
  const send = (signature: string) => request.post("/api/webhooks/razorpay", { data: body, headers: { "content-type": "application/json", "x-razorpay-signature": signature } });
  expect((await send("wrong")).status()).toBe(401);
  expect((await send(sign(body, "local-hook-secret"))).status()).toBe(200);
  expect((await send(sign(body, "local-hook-secret"))).status()).toBe(200);
  await page.reload();
  await expect(page.getByText("Payment received. Your order is confirmed.")).toHaveCount(1);
});

test("a forged payment result does not mark the order paid, but the signed notice does", async ({ page, request }) => {
  const paid = await razorpay(page, "forges");
  await addToBag(page, "ivory-and-green-ensemble", "M");
  await fillCheckout(page);
  await page.getByRole("button", { name: /^Pay ₹/ }).click();
  await page.waitForURL("**/order/*");
  await expect(page.getByRole("button", { name: /^Pay ₹/ })).toBeVisible();
  const p = paid()!;
  const body = JSON.stringify({ event: "payment.captured", payload: { payment: { entity: { id: p.id, order_id: p.order_id, amount: p.amount } } } });
  await request.post("/api/webhooks/razorpay", { data: body, headers: { "content-type": "application/json", "x-razorpay-signature": sign(body, "local-hook-secret") } });
  await page.reload();
  await expect(page.locator("main")).toContainText("Payment received");
});

test("closing the payment window keeps the bag, and the order can be dropped", async ({ page }) => {
  await razorpay(page, "closes");
  await addToBag(page, "sage-velvet-kurta-set", "L");
  await fillCheckout(page);
  await page.getByRole("button", { name: /^Pay ₹/ }).click();
  await page.waitForURL("**/order/*");
  await expect(page.getByRole("button", { name: "Open bag, 1 piece" })).toBeVisible();
  await page.getByRole("button", { name: "Cancel order" }).click();
  await expect(page.locator("main")).toContainText("This order was cancelled");
});

const inbox = async (request: APIRequestContext, to: string) => ((await (await request.get("http://127.0.0.1:54321/mailbox?json")).json()) as { to: string; subject: string; code: string }[]).filter((m) => m.to === to);
/** Waits for the nth message to this address, then reads its code. */
async function codeFor(request: APIRequestContext, to: string, nth: number) {
  await expect.poll(async () => (await inbox(request, to)).length).toBe(nth);
  return (await inbox(request, to))[0].code;
}
async function startRegistering(page: Page, email: string, password: string) {
  await page.goto("/register");
  await page.getByLabel("Full name").fill("New Customer");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.locator("main").getByRole("button", { name: "Create account" }).click();
}

test("a new customer registers, confirms by email, saves an address and resets the password", async ({ page, request, browser }) => {
  const email = `new-${Date.now()}@local.test`;
  await startRegistering(page, email, "short");
  await expect(page.locator("main .error").first()).toContainText("10 characters");
  await page.getByLabel("Password", { exact: true }).fill("a-long-password-1");
  await page.locator("main").getByRole("button", { name: "Create account" }).click();
  const code = await codeFor(request, email, 1);
  await page.getByLabel("Code from the email").fill(code === "000000" ? "111111" : "000000");
  await page.getByRole("button", { name: "Confirm email" }).click();
  await expect(page.locator("main .error")).toContainText("wrong or has expired");
  await page.getByRole("button", { name: "Send a new code" }).click();
  await page.getByLabel("Code from the email").fill(await codeFor(request, email, 2));
  await page.getByRole("button", { name: "Confirm email" }).click();
  await page.waitForURL("**/account");
  expect(page.url()).not.toContain(email);
  await page.goto("/account/addresses/new");
  await page.locator('[name="full_name"]').fill("New Customer");
  await page.locator('[name="phone"]').fill("9876543210");
  await page.locator('[name="line1"]').fill("5 Garden Road");
  await page.locator('[name="city"]').fill("Srinagar");
  await page.locator('[name="state"]').selectOption("Jammu and Kashmir");
  await page.locator('[name="pincode"]').fill("190001");
  await page.locator("main").getByRole("button", { name: /Save/ }).click();
  await expect(page.locator("main")).toContainText("5 Garden Road");

  const other = await visit(browser);
  await other.goto("/forgot-password");
  await other.getByLabel("Email", { exact: true }).fill(email);
  await other.getByRole("button", { name: "Send code" }).click();
  await other.getByLabel("Code from the email").fill(await codeFor(request, email, 3));
  await other.getByLabel("New password").fill("another-password-2");
  await other.getByRole("button", { name: "Save password" }).click();
  await other.waitForURL("**/account?changed=password");
  // Every other device is signed out.
  await page.goto("/account");
  await expect(page).toHaveURL(/login/);
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password").fill("another-password-2");
  await page.locator("main").getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("**/account");
  await other.context().close();
});

test("nobody can prepare an account for somebody else's address", async ({ page, request, browser }) => {
  const email = `early-${Date.now()}@local.test`;
  const stranger = await visit(browser);
  await startRegistering(stranger, email, "strangers-password");
  await codeFor(request, email, 1);
  await startRegistering(page, email, "my-own-password-1");
  await page.getByLabel("Code from the email").fill(await codeFor(request, email, 2));
  await page.getByLabel("New password").fill("my-own-password-1");
  await page.getByRole("button", { name: "Save password" }).click();
  await page.waitForURL("**/account?changed=password");
  await stranger.goto("/login");
  await stranger.getByLabel("Email", { exact: true }).fill(email);
  await stranger.getByLabel("Password").fill("strangers-password");
  await stranger.locator("main").getByRole("button", { name: "Sign in" }).click();
  await expect(stranger.locator("main")).toContainText("do not match");
  await stranger.context().close();
});

test("an unconfirmed customer can finish from the sign-in page, and signing out works", async ({ page, request }) => {
  const email = `later-${Date.now()}@local.test`;
  await startRegistering(page, email, "a-long-password-1");
  await codeFor(request, email, 1);
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password").fill("a-long-password-1");
  await page.locator("main").getByRole("button", { name: "Sign in" }).click();
  await page.getByLabel("Code from the email").fill(await codeFor(request, email, 2));
  await page.getByRole("button", { name: "Confirm email" }).click();
  await page.waitForURL("**/account");
  const session = (await page.context().cookies()).find((c) => c.name.endsWith("session_token"));
  expect(session).toMatchObject({ httpOnly: true, secure: true, sameSite: "Lax" });
  await page.locator("main").getByRole("button", { name: "Sign out" }).click();
  await expect(page).not.toHaveURL(/account/);
  await page.goto("/account");
  await expect(page).toHaveURL(/login/);
});

test("private pages stay private", async ({ page, browser }) => {
  await page.goto("/account");
  await expect(page).toHaveURL(/login/);
  await page.goto("/admin");
  await expect(page).toHaveURL(/login/);
  const customer = await as(browser, "customer");
  expect((await customer.goto("/admin"))?.status()).toBe(404);
  expect((await customer.goto("/admin/orders"))?.status()).toBe(404);
  expect((await customer.request.get("/api/admin/newsletter")).status()).toBe(404);
  expect((await customer.request.post("/api/admin/upload", { multipart: { file: { name: "a.png", mimeType: "image/png", buffer: Buffer.from("x") } } })).status()).toBe(403);
  await customer.context().close();
});

test("sign-in cannot be used to send people to another site", async ({ page }) => {
  await page.goto("/login?next=https://example.com");
  await page.getByLabel("Email", { exact: true }).fill("customer@local.test");
  await page.getByLabel("Password").fill("local-password-1");
  await page.locator("main").getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("**/account");
});

test("the wishlist is kept in the account", async ({ page }) => {
  await signIn(page, "customer");
  await page.goto("/products/navy-kurta-with-shawl");
  const heart = page.locator("main").getByRole("button", { name: /Navy kurta.*wishlist/ }).first();
  await page.waitForLoadState("networkidle");
  if ((await heart.getAttribute("aria-pressed")) === "false") await heart.click();
  await expect(heart).toHaveAttribute("aria-pressed", "true");
  // Tap before the page has learned that the piece is already saved. It must stay saved.
  let release = () => {};
  const held = new Promise<void>((r) => { release = r; });
  await page.route("**/api/me", async (r) => { await held; await r.continue(); });
  await page.reload();
  await heart.click();
  await expect(page.getByText(/is in your wishlist/)).toBeVisible();
  release();
  await page.goto("/account/wishlist");
  await expect(page.locator("main")).toContainText("Navy kurta");
});

for (const [name, width] of [["phone", 360], ["tablet", 820], ["laptop", 1280]] as const) {
  test(`nothing spills sideways on a ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await addToBag(page, "teal-velvet-kurta-set", "L");
    for (const path of ["/", "/shop", "/products/navy-kurta-with-shawl", "/bag", "/checkout", "/login", "/register", "/help", "/collections", "/lookbook"]) {
      await page.goto(path);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0);
    }
    await page.goto("/");
    const mark = (await page.locator(".site-header .wordmark").boundingBox())!;
    expect(Math.abs(mark.x + mark.width / 2 - width / 2)).toBeLessThan(2);
  });
}

test("search engines get the shop and not the private parts", async ({ request }) => {
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("/admin");
  const map = await (await request.get("/sitemap.xml")).text();
  expect(map).toContain("/products/teal-velvet-kurta-set");
  expect(map).not.toContain("/account");
  const html = await (await request.get("/products/teal-velvet-kurta-set")).text();
  expect(html).toContain('"@type":"Product"');
  expect((await request.get("/")).headers()["content-security-policy"]).toContain("frame-ancestors 'none'");
});

// Attempts are counted in fixed 15-minute windows, so a run that straddles two of them gets a second try.
test.describe("sign-in protection", () => {
  test.describe.configure({ retries: 1 });
  test("scripts cannot read the session, and guesses from many addresses are stopped", async ({ page, browser }) => {
    await signIn(page, "customer");
    const session = (await page.context().cookies()).filter((c) => c.name.endsWith("session_token"));
    expect(session.length).toBeGreaterThan(0);
    expect(session.every((c) => c.httpOnly && c.sameSite === "Lax")).toBe(true);

    const email = `guess-${Date.now()}@local.test`;
    for (let address = 0, tries = 0; address < 4; address++) {
      const guest = await visit(browser);
      await guest.goto("/login");
      for (let i = 0; i < 9 && tries < 31; i++, tries++) {
        await guest.getByLabel("Email", { exact: true }).fill(email);
        await guest.getByLabel("Password").fill(`wrong-password-${tries}`);
        const reply = guest.waitForResponse((r) => r.request().method() === "POST");
        await guest.locator("main").getByRole("button", { name: "Sign in" }).click();
        await (await reply).finished();
        await expect(guest.locator("main").getByText(tries < 30 ? /do not match/ : /Too many attempts/)).toBeVisible();
      }
      await guest.context().close();
    }
  });
});
