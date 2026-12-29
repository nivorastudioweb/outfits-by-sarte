import { randomInt } from "node:crypto";
import type { Browser, Page } from "@playwright/test";
import { addToBag, agree, as, expect, fillCheckout, test, visit } from "./helpers";

const name = () => `Parcel ${randomInt(1e9)}`;
/** Staff type in an order the customer gave by phone. */
async function phoneOrder(page: Page, customer: string) {
  await page.goto("/admin/orders/new");
  await page.getByLabel("Piece 1", { exact: true }).selectOption({ label: await page.locator("#v0 option", { hasText: /Teal Velvet.*(M|L), .* left/i }).first().innerText() });
  await page.getByLabel("Full name").fill(customer);
  await page.getByLabel("Phone").fill("9876500000");
  await page.getByLabel("Email").fill("phone-order@local.test");
  await page.getByLabel("Delivery method").selectOption({ index: await page.locator("#method option").evaluateAll((all) => all.findIndex((o) => o.textContent!.includes("Local test delivery"))) });
  await page.getByLabel("House number and street").fill("7 Test Street");
  await page.getByLabel("Town or city").fill("Srinagar");
  await page.getByLabel("PIN code").fill("190008");
  await page.getByRole("button", { name: "Place this order" }).click();
  await page.waitForURL(/admin\/orders\/[0-9a-f-]{36}/);
  return page.url().match(/[0-9a-f-]{36}/)![0];
}
const card = (page: Page, customer: string) => page.locator("main li", { hasText: customer }).first();
async function send(page: Page, customer: string) {
  await page.goto(`/admin/delivery?q=${encodeURIComponent(customer)}`);
  await card(page, customer).getByRole("button", { name: "Mark as packed" }).click();
  await expect(card(page, customer)).toHaveCount(0);
  await page.goto(`/admin/delivery?view=ready&q=${encodeURIComponent(customer)}`);
  await card(page, customer).getByText("Send out", { exact: true }).click();
  await card(page, customer).getByRole("button", { name: "Confirm, it has left" }).click();
  await expect(card(page, customer)).toContainText("Choose a delivery person or enter the courier.");
  await card(page, customer).getByLabel("Delivery person").selectOption({ label: "Local delivery" });
  await card(page, customer).getByRole("button", { name: "Confirm, it has left" }).click();
  await expect(card(page, customer)).toHaveCount(0);
}
async function parcel(browser: Browser) {
  const staff = await as(browser, "support"), customer = name(), id = await phoneOrder(staff, customer);
  await send(staff, customer);
  return { staff, customer, id };
}

test("a phone order is packed, sent, tried, and handed over by the delivery person", async ({ browser }) => {
  const { staff, customer, id } = await parcel(browser);
  const rider = await as(browser, "delivery");
  await rider.goto("/admin/orders");
  await expect(rider).toHaveURL(/\/delivery$/);
  await expect(card(rider, customer)).toContainText("7 Test Street");
  await expect(card(rider, customer)).toContainText("Collect ₹");
  await card(rider, customer).getByText("I could not deliver it").click();
  await card(rider, customer).getByLabel("What happened").selectOption("Nobody was there.");
  await card(rider, customer).getByRole("button", { name: "Save" }).click();
  await expect(card(rider, customer)).toContainText("Tried once");
  await card(rider, customer).getByLabel(/Who took it/).fill("A neighbour");
  await card(rider, customer).getByRole("button", { name: "Delivered" }).click();
  await agree(rider);
  await expect(rider.getByRole("heading", { name: "Delivered in the last day" })).toBeVisible();
  await staff.goto(`/admin/orders/${id}`);
  await expect(staff.locator("main")).toContainText("Received by A neighbour.");
  await staff.getByRole("link", { name: "See what the customer sees" }).evaluate((a) => a.removeAttribute("target"));
  await staff.getByRole("link", { name: "See what the customer sees" }).click();
  await expect(staff.getByTestId("order-heading")).toHaveText("Your order was delivered");
  await expect(staff.getByRole("list", { name: "Where your order is" }).locator("[aria-current]")).toContainText("Delivered");
  await expect(staff.locator("main")).not.toContainText("neighbour");
  await rider.context().close(); await staff.context().close();
});

test("a parcel that comes back closes the order, with a note only staff see", async ({ browser }) => {
  const { staff, customer, id } = await parcel(browser);
  await staff.goto(`/admin/delivery?view=way&q=${encodeURIComponent(customer)}`);
  await card(staff, customer).getByText("The parcel came back", { exact: true }).click();
  await card(staff, customer).getByLabel("What happened").fill("Refused at the door");
  await card(staff, customer).getByRole("button", { name: "Close this order" }).click();
  await agree(staff);
  await expect(card(staff, customer)).toHaveCount(0);
  await staff.goto(`/admin/delivery?view=back&q=${encodeURIComponent(customer)}`);
  await expect(card(staff, customer)).toBeVisible();
  await staff.goto(`/admin/orders/${id}`);
  await staff.getByLabel("Note for staff").fill("Ring first next time");
  await staff.getByRole("button", { name: "Add note" }).click();
  await expect(staff.locator("main")).toContainText("Ring first next time");
  for (const [kind, text] of [["slip", "Packing slip"], ["label", "Cash on delivery"], ["receipt", "Receipt"]]) { await staff.goto(`/admin/print?kind=${kind}&ids=${id}`); await expect(staff.locator("article"), kind).toContainText(text); }
  await staff.context().close();
});

test("several orders are packed together, and search finds them", async ({ browser }) => {
  const staff = await as(browser, "support"), customer = name();
  await phoneOrder(staff, `${customer} one`); await phoneOrder(staff, `${customer} two`);
  await staff.goto(`/admin/search?q=${encodeURIComponent(customer)}`);
  await expect(staff.getByRole("link", { name: customer })).toHaveCount(2);
  await staff.goto(`/admin/delivery?q=${encodeURIComponent(customer)}`);
  await staff.getByLabel("Choose all").check();
  await expect(staff.getByText("2 chosen")).toBeVisible();
  await staff.locator("form#bulk").getByRole("button", { name: "Mark as packed" }).click();
  await expect(card(staff, customer)).toHaveCount(0);
  await staff.goto(`/admin/delivery?view=ready&q=${encodeURIComponent(customer)}`);
  await staff.getByLabel("Choose all").check();
  await staff.getByText("Send the chosen parcels together").click();
  await staff.locator("form#bulk").getByLabel("Or courier company").fill("Test Courier");
  await staff.getByRole("button", { name: "Send out" }).click();
  await expect(card(staff, customer)).toHaveCount(0);
  await staff.goto(`/admin/delivery?view=way&q=${encodeURIComponent(customer)}`);
  await expect(staff.locator("main li", { hasText: `${customer} two` }).first()).toContainText("With Test Courier");
  await staff.context().close();
});

test("a manager makes a code and a shopper uses it", async ({ page, browser }) => {
  const manager = await as(browser, "manager"), code = `T${randomInt(1e8)}`;
  await manager.goto("/admin/content/discounts/new");
  await manager.getByLabel("Code", { exact: true }).fill(code);
  await manager.getByRole("button", { name: "Save", exact: true }).click();
  await expect(manager.getByText("Give either a percentage or an amount, not both.").first()).toBeVisible();
  await manager.getByLabel(/^Percent/).fill("10");
  const live = manager.getByLabel("Customers can use it now");
  if (!(await live.isChecked())) await live.check();
  await manager.getByRole("button", { name: "Save", exact: true }).click();
  await manager.waitForURL("**/admin/content/discounts");

  await addToBag(page, "teal-velvet-kurta-set", "L");
  await fillCheckout(page);
  await page.getByText("Have a discount code?").click();
  await page.getByLabel("Discount code").fill("WRONGCODE");
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page.locator("main")).toContainText(/code.*not/i);
  await page.getByLabel("Discount code").fill(code.toLowerCase());
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page.locator("main")).toContainText("−₹1,250");
  await page.getByLabel(/cash on delivery/i).check();
  await page.getByRole("button", { name: "Place order" }).click();
  await page.waitForURL("**/order/*");
  await expect(page.locator("main")).toContainText(`Discount, ${code}`);

  const sheet = await manager.request.get("/api/admin/export/orders");
  expect(sheet.headers()["content-type"]).toContain("text/csv");
  expect(await sheet.text()).toContain(code);
  await manager.context().close();
});

test("a delivery person and a visitor are kept out of the panel", async ({ browser }) => {
  const rider = await as(browser, "delivery");
  for (const path of ["/admin", "/admin/delivery", "/admin/customers", "/admin/print?kind=label"]) { await rider.goto(path); await expect(rider, path).toHaveURL(/\/delivery$/); }
  for (const what of ["orders", "customers", "stock"]) expect((await rider.request.get(`/api/admin/export/${what}`)).status()).toBe(404);
  await rider.context().close();
  const visitor = await visit(browser);
  await visitor.goto("/delivery");
  await expect(visitor).toHaveURL(/\/login/);
  await visitor.context().close();
});

test("on a phone, the bag button follows the shopper down the page", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/products/teal-velvet-kurta-set");
  await page.locator("footer").scrollIntoViewIfNeeded();
  await page.getByRole("button", { name: "Choose a size" }).click();
  await expect(page.getByText("Choose a size first.")).toBeVisible();
  await page.locator("main").getByText("M", { exact: true }).first().click();
  await page.locator("footer").scrollIntoViewIfNeeded();
  await page.getByRole("button", { name: /^Add .* to bag$/ }).last().click();
  await expect(page.getByRole("dialog", { name: "Your bag" })).toBeVisible();
});
