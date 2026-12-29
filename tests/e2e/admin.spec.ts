import sharp from "sharp";
import { addToBag, agree, as, expect, fillCheckout, razorpay, signIn, test, visit } from "./helpers";

test("a manager adds a piece with a photograph, sells it, and deletes it", async ({ page, browser }) => {
  await signIn(page, "manager");
  const name = `Test piece ${Date.now()}`;
  await page.goto("/admin/products/new");
  await page.getByLabel("Name", { exact: true }).fill(name);
  await page.getByLabel("Status").selectOption("published");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Add a price before publishing.")).toBeVisible();
  await page.getByLabel("Price in rupees", { exact: true }).fill("4,999");
  await page.getByLabel("Sale price in rupees").fill("3999.50");
  const photo = await sharp({ create: { width: 900, height: 1125, channels: 3, background: "#451d2b" } }).jpeg().toBuffer();
  await page.getByLabel("Add photographs").setInputFiles({ name: "piece.jpg", mimeType: "image/jpeg", buffer: photo });
  await expect(page.getByText("Photograph uploaded.")).toBeVisible();
  await page.getByLabel("Sizes", { exact: true }).fill("S, M");
  await page.getByLabel("Colours", { exact: true }).fill("Wine");
  await page.getByRole("button", { name: "Add these options" }).click();
  await page.getByLabel("Stock, option 2").fill("3");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.waitForURL(/admin\/products\/[0-9a-f-]{36}/);

  const visitor = await visit(browser);
  await visitor.goto(`/products/${name.toLowerCase().replace(/ /g, "-")}`);
  await expect(visitor.getByRole("heading", { level: 1 })).toHaveText(name);
  await expect(visitor.locator("main")).toContainText("₹3,999.50");
  await visitor.close();

  await page.getByRole("button", { name: "Delete piece" }).click();
  await agree(page);
  await page.waitForURL("**/admin/products");
  await expect(page.locator("main")).not.toContainText(name);
});

test("uploads refuse files that are not photographs", async ({ browser }) => {
  const page = await as(browser, "manager");
  const send = (buffer: Buffer, mimeType: string, name: string) => page.request.post("/api/admin/upload", { multipart: { file: { name, mimeType, buffer } } });
  expect((await send(Buffer.from("<script>alert(1)</script>"), "image/png", "a.png")).status()).toBe(415);
  expect((await send(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>1</script></svg>'), "image/svg+xml", "a.svg")).status()).toBe(415);
  expect((await page.request.post("/api/admin/upload", { headers: { origin: "https://example.com" }, multipart: { file: { name: "a.png", mimeType: "image/png", buffer: Buffer.from("x") } } })).status()).toBe(403);
  await page.context().close();
});

test("staff take a paid order through delivery, tracking and refund", async ({ page, browser }) => {
  await razorpay(page, "pays");
  await addToBag(page, "navy-kurta-with-shawl", "M");
  await fillCheckout(page);
  await page.getByRole("button", { name: /^Pay ₹/ }).click();
  await page.waitForURL("**/order/*");
  const number = (await page.locator("main").innerText()).match(/SRT-?\w+|[A-Z]{2,}-[A-Z0-9-]+/)![0];

  const staff = await as(browser, "manager");
  await staff.goto(`/admin/orders?q=${number}`);
  await staff.getByRole("link", { name: number }).click();
  await staff.getByRole("button", { name: "Start preparing" }).click();
  await expect(staff.getByRole("button", { name: "Mark as shipped" })).toBeVisible();
  await staff.getByLabel("Courier").fill("Test Courier");
  await staff.getByLabel("Tracking number").fill("TRACK123");
  await staff.getByRole("button", { name: "Save delivery details" }).click();
  await expect(staff.getByText("Delivery details saved.")).toBeVisible();
  await staff.getByRole("button", { name: "Mark as shipped" }).click();
  await expect(staff.getByRole("button", { name: "Mark as delivered" })).toBeVisible();
  await page.reload();
  await expect(page.locator("main")).toContainText("TRACK123");
  await staff.getByRole("button", { name: "Mark as delivered" }).click();
  await expect(staff.locator("main")).toContainText("Your order was delivered.");

  await staff.getByText("Refund this payment").click();
  await staff.getByLabel("Amount in rupees").fill("99999");
  await staff.getByLabel("Reason").fill("Test");
  await staff.getByRole("button", { name: "Send refund", exact: true }).click();
  await agree(staff);
  await expect(staff.getByText("That is more than is left to refund")).toBeVisible();
  await staff.getByLabel("Amount in rupees").fill("1000");
  await staff.getByRole("button", { name: "Send refund", exact: true }).click();
  await agree(staff);
  await expect(staff.locator("main")).toContainText("Partly refunded");
  await staff.goto("/admin");
  await expect(staff.getByRole("img", { name: /Paid sales/ })).toBeVisible();
  await staff.context().close();
});

test("each role sees only what it may use", async ({ browser }) => {
  const support = await as(browser, "support");
  expect((await support.goto("/admin/orders"))?.status()).toBe(200);
  for (const path of ["/admin/settings", "/admin/products/new", "/admin/staff", "/admin/content", "/admin/newsletter", "/admin/reports", "/admin/content/discounts"]) { await support.goto(path); await expect(support.locator("h1").last(), path).toContainText("isn’t here"); }
  expect((await support.request.get("/api/admin/export/orders")).status()).toBe(404);
  await support.context().close();
  const manager = await as(browser, "manager");
  await manager.goto("/admin/staff");
  await expect(manager.locator("h1").last()).toContainText("isn’t here");
  await manager.context().close();
});

test("every admin page opens for the owner", async ({ browser }) => {
  const owner = await as(browser, "owner");
  for (const path of ["", "/orders", "/products", "/inventory", "/customers", "/inbox", "/reviews", "/content", "/pages", "/newsletter", "/settings", "/staff", "/activity", "/content/collections", "/content/categories", "/content/banners", "/content/testimonials", "/content/faqs", "/content/navigation", "/content/delivery", "/content/faqs/new", "/pages/returns", "/delivery", "/delivery?view=way", "/delivery?view=done", "/delivery?view=back", "/orders/new", "/search?q=velvet", "/reports", "/reports?days=365", "/help", "/content/discounts", "/content/discounts/new", "/photos", "/photos?view=collections", "/photos?view=stories", "/photos?view=lookbook", "/photos?view=about", "/photos?view=pieces", "/photos?view=links"]) {
    expect((await owner.goto(`/admin${path}`))?.status(), path).toBe(200);
    await expect(owner.getByRole("heading", { level: 1 }), path).toBeVisible();
  }
  await owner.context().close();
});

test("content edits reach the site at once", async ({ page, browser }) => {
  await signIn(page, "manager");
  const question = `Test question ${Date.now()}?`;
  await page.goto("/admin/content/faqs/new");
  await page.getByLabel("Question", { exact: true }).fill(question);
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Answer is required.")).toBeVisible();
  await page.getByLabel("Answer", { exact: true }).fill("Test answer.");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.waitForURL("**/admin/content/faqs");
  const visitor = await visit(browser);
  await visitor.goto("/faq");
  await expect(visitor.locator("main")).toContainText(question);
  await visitor.close();
  await page.getByRole("link", { name: question }).click();
  await page.getByRole("button", { name: "Delete this question" }).click();
  await agree(page);
  await page.waitForURL("**/admin/content/faqs");
  await expect(page.locator("main")).not.toContainText(question);
});

const plain = (width: number, height: number, background: string) => sharp({ create: { width, height, channels: 3, background } }).jpeg().toBuffer();

test("the owner replaces a photo from the blueprint and puts the old one back", async ({ page, browser }) => {
  await signIn(page, "owner");
  await page.goto("/admin/photos?view=about");
  await page.getByRole("button", { name: /Photo 1, Top of the page/ }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByLabel("Choose a new photo").setInputFiles({ name: "new.jpg", mimeType: "image/jpeg", buffer: await plain(900, 1200, "#3f5b3c") });
  await expect(sheet.getByText("Will take its place")).toBeVisible();
  const visitor = await visit(browser), photo = visitor.locator(".about-hero-photo img");
  await visitor.goto("/about");
  await expect(photo).toHaveAttribute("src", /placeholder-about-cover/);
  await sheet.getByLabel(/Describe the photo/).fill("A plain green test photo");
  await sheet.getByRole("button", { name: "Put it on the website" }).click();
  await expect(sheet.getByText("Saved. The website shows it now.")).toBeVisible();
  await visitor.reload();
  await expect(photo).toHaveAttribute("src", /media%2F/);
  await expect(photo).toHaveAttribute("alt", "A plain green test photo");
  // The home page keeps its own.
  await visitor.goto("/");
  await expect(visitor.locator(".visit-photo img")).toHaveAttribute("src", /placeholder-home-visit/);
  await sheet.getByRole("button", { name: "Put the original back" }).click();
  await expect(sheet.getByText("Done. It is back on the website.")).toBeVisible();
  await visitor.goto("/about");
  await expect(photo).toHaveAttribute("src", /placeholder-about-cover/);
  await visitor.close();
});

test("a photo can take the film's place, and the film can come back", async ({ page, browser }) => {
  await signIn(page, "manager");
  await page.goto("/admin/photos");
  await page.getByRole("button", { name: /Photo 1, Top of the page/ }).click();
  const sheet = page.getByRole("dialog"), visitor = await visit(browser);
  // Noise does not compress, so this file is over the limit, like one from a phone.
  const large = await sharp({ create: { width: 3600, height: 2400, channels: 3, background: "#777", noise: { type: "gaussian", mean: 128, sigma: 60 } } }).jpeg({ quality: 95 }).toBuffer();
  expect(large.length).toBeGreaterThan(4 * 1024 * 1024);
  await sheet.getByLabel("Choose a new photo").setInputFiles({ name: "phone.jpg", mimeType: "image/jpeg", buffer: large });
  await expect(sheet.getByText("Will take its place")).toBeVisible({ timeout: 20_000 });
  await sheet.getByRole("button", { name: "Put it on the website" }).click();
  await expect(sheet.getByText("Saved. The website shows it now.")).toBeVisible();
  await visitor.goto("/");
  await expect(visitor.locator(".hero[data-film]")).toHaveCount(0);
  await sheet.getByRole("button", { name: "Play the sewing film again" }).click();
  await expect(sheet.getByText("Done. It is back on the website.")).toBeVisible();
  await visitor.reload();
  await expect(visitor.locator(".hero[data-film]")).toHaveCount(1);
  // The photo that stood in for the film is still one press away, and so is the film.
  await sheet.getByRole("button", { name: "Put the earlier photo back" }).click();
  await expect(sheet.getByRole("button", { name: "Play the sewing film again" })).toBeVisible();
  await visitor.reload();
  await expect(visitor.locator(".hero[data-film]")).toHaveCount(0);
  await sheet.getByRole("button", { name: "Play the sewing film again" }).click();
  await expect(sheet.getByRole("button", { name: "Put the earlier photo back" })).toBeVisible();
  await visitor.close();
});

test("a lookbook photo changes on both pages that show it", async ({ page, browser }) => {
  await signIn(page, "manager");
  await page.goto("/admin/photos?view=lookbook");
  await page.getByRole("button", { name: /^Photo 3, / }).click();
  const sheet = page.getByRole("dialog"), visitor = await visit(browser);
  await sheet.getByLabel("Choose a new photo").setInputFiles({ name: "new.jpg", mimeType: "image/jpeg", buffer: await plain(900, 1200, "#9a2a24") });
  await sheet.getByRole("button", { name: "Put it on the website" }).click();
  await expect(sheet.getByText("Saved. The website shows it now.")).toBeVisible();
  for (const path of ["/", "/lookbook"]) { await visitor.goto(path); await expect(visitor.locator(".lookbook-tile img").nth(1)).toHaveAttribute("src", /media%2F/); }
  await sheet.getByRole("button", { name: "Put the earlier photo back" }).click();
  await expect(sheet.getByText("Done. It is back on the website.")).toBeVisible();
  await visitor.goto("/lookbook");
  await expect(visitor.locator(".lookbook-tile img").nth(1)).toHaveAttribute("src", /images%2F/);
  await visitor.close();
});

test("support staff cannot reach the website photos", async ({ browser }) => {
  const page = await as(browser, "support");
  await expect(page.getByRole("link", { name: "Website photos" })).toHaveCount(0);
  await page.goto("/admin/photos");
  await expect(page.getByRole("heading", { name: "Website photos" })).toHaveCount(0);
  await page.context().close();
});

test("a message from the help page lands in the inbox", async ({ page, browser }) => {
  const text = `Test message ${Date.now()}`;
  await page.goto("/help");
  await page.getByLabel("Name", { exact: true }).fill("Test Visitor");
  await page.locator("main").getByLabel("Email", { exact: true }).first().fill("visitor@local.test");
  await page.getByLabel("Message").fill(text);
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.locator("main").getByRole("status").first()).toBeVisible();
  const staff = await as(browser, "support");
  await staff.goto("/admin/inbox");
  const item = staff.locator("li", { hasText: text });
  await item.getByLabel("Status").selectOption("closed");
  await item.getByRole("button", { name: "Save" }).click();
  await expect(item.getByText("Saved.")).toBeVisible();
  await staff.context().close();
});

test("the store always keeps an owner", async ({ browser }) => {
  const page = await as(browser, "owner");
  await page.goto("/admin/staff");
  await page.locator("li", { hasText: "owner@local.test" }).getByRole("button", { name: "Remove" }).click();
  await agree(page);
  await expect(page.getByText("The store needs at least one owner.")).toBeVisible();
  await page.context().close();
});
