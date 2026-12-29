import type { APIRequestContext } from "@playwright/test";
import { as, expect, test } from "./helpers";

type Data = Record<string, unknown> & { "@type"?: string; "@graph"?: Data[] };
async function look(request: APIRequestContext, path: string) {
  const html = await (await request.get(path)).text();
  const data = [...html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].flatMap((m) => { const d = JSON.parse(m[1]) as Data; return d["@graph"] ?? [d]; });
  return { html, data, of: (type: string) => data.find((d) => d["@type"] === type), robots: html.match(/<meta name="robots" content="([^"]*)"/)?.[1] ?? "", canonical: html.match(/<link rel="canonical" href="([^"]*)"/)?.[1] ?? "" };
}

test("privacy and terms are open to everyone, and unfinished policies are not", async ({ page, request }) => {
  await page.goto("/");
  for (const [name, path, words] of [["Privacy policy", "/policies/privacy", "We do not sell your information."], ["Terms and conditions", "/policies/terms", "within 48 hours"]]) {
    await page.goto(path);
    await expect(page.locator("h1")).toHaveText(name);
    await expect(page.locator("main")).toContainText(words);
    await expect(page.locator("main")).not.toContainText("CONFIRM");
    await expect(page.locator(`footer a[href="${path}"]`)).toBeVisible();
  }
  for (const path of ["/policies/shipping", "/policies/returns"]) expect((await request.get(path)).status(), path).toBe(404);
  expect((await look(request, "/size-guide")).html).not.toContain("CONFIRM");
});

test("a policy with a missing answer cannot be published", async ({ browser, request }) => {
  const manager = await as(browser, "manager");
  await manager.goto("/admin/pages/shipping");
  const body = manager.locator('textarea[name="body"]'), before = await body.inputValue();
  expect(before).toContain("[CONFIRM:");
  await manager.getByLabel(/Published/).check();
  await manager.getByRole("button", { name: /Save/ }).click();
  await expect(manager.locator("main")).toContainText("Some answers are still missing");
  expect((await request.get("/policies/shipping")).status()).toBe(404);
  await manager.context().close();
});

test("search engines are told what each page is, and to skip empty and filtered lists", async ({ request, baseURL }) => {
  const home = await look(request, "/");
  expect(home.html).toContain('lang="en-IN"');
  expect(home.robots).toContain("max-image-preview:large");
  expect(home.of("ClothingStore")).toMatchObject({ telephone: "+91 94693 67861", currenciesAccepted: "INR" });
  expect(home.of("WebSite")).toBeTruthy();
  expect(home.of("VideoObject")).toBeTruthy();
  for (const [path, type] of [["/about", "AboutPage"], ["/contact", "ContactPage"], ["/faq", "FAQPage"], ["/collections", "CollectionPage"], ["/collections/colour-in-full", "CollectionPage"], ["/shop", "CollectionPage"]]) expect((await look(request, path)).of(type), path).toBeTruthy();
  const filtered = await look(request, "/shop?size=M");
  expect(filtered.robots).toContain("noindex");
  expect(filtered.canonical).toBe(`${baseURL}/shop`);
  expect((await look(request, "/shop?page=2")).canonical).toBe(`${baseURL}/shop?page=2`);
  const map = await (await request.get("/sitemap.xml")).text(), first = map.match(/<loc>([^<]*\/products\/[^<]*)</)![1];
  expect(map).not.toMatch(/placeholder-|\/policies\/(shipping|returns)|\/admin|\/checkout/);
  expect(map).toContain("/policies/privacy");
  const piece = await look(request, new URL(first).pathname);
  expect(piece.of("Product")).toBeTruthy();
  expect(JSON.stringify(piece.data)).not.toContain("placeholder-");
});

test("the Google product list and the summary for assistants hold only what is on sale", async ({ request }) => {
  const feed = await request.get("/feeds/google.xml"), xml = await feed.text();
  expect(feed.headers()["content-type"]).toContain("application/xml");
  expect(xml).toContain('xmlns:g="http://base.google.com/ns/1.0"');
  expect(xml).not.toContain("placeholder-");
  for (const item of xml.match(/<item>.*?<\/item>/g) ?? []) { expect(item).toMatch(/<g:price>\d+\.\d\d INR</); expect(item).toMatch(/<g:availability>(in|out_of)_stock</); }
  const text = await (await request.get("/llms.txt")).text();
  expect(text).toMatch(/^# /);
  expect(text).toContain("/policies/privacy");
});

test("a pasted Google tag is kept as its code and appears on the site", async ({ browser, request }) => {
  const manager = await as(browser, "manager");
  const save = async (value: string) => {
    await manager.goto("/admin/settings");
    const form = manager.locator("form", { has: manager.getByLabel("Google tag") });
    await form.getByLabel("Google tag").fill(value);
    await form.getByRole("button", { name: "Save" }).click();
    return form;
  };
  await expect(await save("<script>alert(1)</script>")).toContainText("exactly as it was shown");
  await expect(await save('<meta name="google-site-verification" content="abc_123-XYZ" />')).toContainText("Saved.");
  await expect.poll(async () => (await look(request, "/")).html).toContain('name="google-site-verification" content="abc_123-XYZ"');
  await expect(await save("")).toContainText("Saved.");
  await manager.context().close();
});

test("the shop card in the opening film is in view, clear of everything else, and opens the shop", async ({ page }) => {
  for (const size of [{ width: 1440, height: 900 }, { width: 1024, height: 700 }, { width: 390, height: 844 }, { width: 360, height: 640 }]) {
    await page.setViewportSize(size);
    await page.goto("/");
    const card = page.getByRole("link", { name: /Shop now/ });
    await expect(card).toBeInViewport({ ratio: 1 });
    const box = (await card.boundingBox())!, actions = (await page.locator(".hero-actions").boundingBox())!;
    expect(actions.y + actions.height <= box.y || actions.x + actions.width <= box.x, `${size.width}`).toBe(true);
  }
  await page.getByRole("link", { name: /Shop now/ }).click();
  await expect(page).toHaveURL(/\/shop$/);
});
