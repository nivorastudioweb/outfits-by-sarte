/**
 * LOCAL DEVELOPMENT ONLY. Gives the draft products made-up prices and stock, opens
 * ordering, and adds one confirmed account per role so every screen can be tried.
 * Refuses to run against anything but a local database.
 *
 *   npm run local:fixtures
 *   Accounts: owner@local.test, manager@local.test, support@local.test, delivery@local.test, customer@local.test
 *   Password: local-password-1
 */
import { randomBytes, scryptSync } from "node:crypto";
import postgres from "postgres";

const url = process.env.TEST_DATABASE_URL ?? "postgres://postgres:postgres@127.0.0.1:54329/postgres";
if (!["127.0.0.1", "localhost"].includes(new URL(url).hostname)) throw new Error("Fixtures only run against a local database.");
const sql = postgres(url, { onnotice: () => {} });

/** The store makes a profile at first sign-in. Made here too, so sample staff can be chosen before they have signed in. */
const profiles = () => sql`insert into profiles (id, email, full_name) select id, email, name from neon_auth."user" where email = any(${["owner", "manager", "support", "delivery", "customer"].map((x) => `${x}@local.test`)}) on conflict do nothing`;

if (process.argv.includes("--if-missing")) {
  await profiles();
  const [{ n }] = await sql`select count(*)::int as n from neon_auth."user" where email like '%@local.test'`;
  if (n >= 5) { await sql.end(); process.exit(0); }
}

const salt = randomBytes(16).toString("hex");
const password = `${salt}:${scryptSync("local-password-1", salt, 32).toString("hex")}`;
for (const role of ["owner", "manager", "support", "delivery", "customer"]) {
  const email = `${role}@local.test`;
  const [user] = await sql`insert into neon_auth."user" (name, email, "emailVerified") values (${`Local ${role}`}, ${email}, true) on conflict (email) do update set "emailVerified" = true returning id`;
  await sql`delete from neon_auth.account where "userId" = ${user.id}`;
  await sql`insert into neon_auth.account ("userId", password) values (${user.id}, ${password})`;
  if (role !== "customer") await sql`insert into staff values (${user.id}, ${role}) on conflict do nothing`;
}
await profiles();
const pieces = [
  { slug: "teal-velvet-kurta-set", price: 1250000, sale: null, colors: [["Teal", "#0f6f86"]] },
  { slug: "navy-kurta-with-shawl", price: 1480000, sale: 1290000, colors: [["Navy", "#151c33"]] },
  { slug: "red-embroidered-kurta", price: 890000, sale: null, colors: [["Red", "#c23a22"]] },
  { slug: "sage-velvet-kurta-set", price: 1320000, sale: null, colors: [["Sage", "#8d9186"], ["Teal", "#0f6f86"]] },
  { slug: "ivory-and-green-ensemble", price: 4200000, sale: null, colors: [["Ivory", "#e9d9c6"]] },
] as const;
for (const p of pieces) {
  const [{ id }] = await sql`update products set price_paise = ${p.price}, sale_price_paise = ${p.sale}, status = 'published', description = 'Local test description. The owner writes the real one.' where slug = ${p.slug} returning id`;
  let sort = 0;
  for (const [color, hex] of p.colors) for (const size of ["XS", "S", "M", "L", "XL"]) {
    const stock = size === "XL" ? 0 : size === "S" ? 1 : 6;
    await sql`insert into product_variants (product_id, sku, size, color, color_hex, stock, sort) values (${id}, ${`${p.slug}-${color}-${size}`.toUpperCase().slice(0, 64)}, ${size}, ${color}, ${hex}, ${stock}, ${sort++})
      on conflict (product_id, size, color) do update set stock = excluded.stock`;
  }
}
await sql`insert into shipping_methods (name, description, fee_paise, free_over_paise, min_days, max_days, sort, active) select 'Local test delivery', 'Made-up fee for testing', 25000, 2000000, 3, 6, 0, true where not exists (select 1 from shipping_methods where name = 'Local test delivery')`;
await sql`update shipping_methods set active = true where is_pickup`;
await sql`update settings set value = '{"cod_enabled":true}' where key = 'checkout'`;
await sql`insert into discount_codes (code, note, percent, active) values ('LOCALTEN', 'Local test code', 10, true) on conflict (code) do nothing`;
// Repeated test runs must not trip the sign-in limits.
await sql`delete from private.rate_limits`;
await sql.end();
console.log("Local fixtures ready.");
