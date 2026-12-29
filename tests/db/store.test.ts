/** Runs against the local stack (npm run local). Every row it makes is removed afterwards. */
import { randomUUID } from "node:crypto";
import postgres, { type TransactionSql } from "postgres";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

const url = process.env.TEST_DATABASE_URL ?? "postgres://postgres:postgres@127.0.0.1:54329/postgres";
if (!/127\.0\.0\.1|localhost/.test(url)) throw new Error("These tests write data. They only run against a local database.");
const sql = postgres(url, { max: 12, onnotice: () => {} });
const tag = randomUUID().slice(0, 8);
const people = { ann: randomUUID(), ben: randomUUID(), support: randomUUID(), courier: randomUUID(), manager: randomUUID(), owner: randomUUID() };
let product: string, variant: string, method: string;

const as = <T>(id: string | null, run: (tx: TransactionSql) => Promise<T>) => sql.begin(async (tx) => {
  await tx`select set_config('request.jwt.claims', ${id ? JSON.stringify({ sub: id }) : ""}, true), set_config('role', ${id ? "authenticated" : "anon"}, true)`;
  return run(tx);
}) as Promise<T>;
async function bag(quantity = 1, user: string | null = null) {
  if (user) await sql`delete from carts where user_id = ${user}`;
  const [c] = await sql`insert into carts (user_id) values (${user}) returning id`;
  await sql`insert into cart_items values (${c.id}, ${variant}, ${quantity})`;
  return c.id as string;
}
const order = async (cart: string, o: { user?: string | null; key?: string; total?: number; pay?: string; code?: string; staff?: boolean } = {}) =>
  (await sql`select private.place_order(${cart}, ${o.user ?? null}, ${o.key ?? randomUUID()}, ${`${tag}@test.invalid`}, '+919000000000', 'Test Person',
    ${sql.json({ city: "Srinagar" })}, ${method}, ${o.pay ?? "online"}, '', ${o.total ?? 110000}, ${o.code ?? ""}, ${o.staff ?? false}) as id`)[0].id as string;
const stock = async () => (await sql`select stock from product_variants where id = ${variant}`)[0].stock as number;
const setStock = (n: number) => sql`update product_variants set stock = ${n} where id = ${variant}`;
const get = async (id: string) => (await sql`select * from orders where id = ${id}`)[0];
async function payable(id: string, amount = 110000) {
  const ref = `order_${randomUUID()}`;
  await sql`insert into payments (order_id, provider, provider_order_id, amount_paise) values (${id}, 'razorpay', ${ref}, ${amount})`;
  return ref;
}
const pay = (ref: string, amount = 110000) => sql`select private.record_payment('razorpay', ${ref}, ${`pay_${ref}`}, ${amount})`;

beforeAll(async () => {
  for (const [name, id] of Object.entries(people)) {
    await sql`insert into neon_auth."user" (id, name, email, "emailVerified", role) values (${id}, ${name}, ${`${name}-${tag}@test.invalid`}, true, 'owner')`;
    await sql`select private.ensure_profile(${id})`;
    if (["support", "manager", "owner"].includes(name)) await sql`insert into staff values (${id}, ${name})`;
    if (name === "courier") await sql`insert into staff values (${id}, 'delivery')`;
  }
  [{ id: product }] = await sql`insert into products (slug, name, price_paise, status) values (${`t-${tag}`}, 'Test piece', 100000, 'published') returning id` as unknown as [{ id: string }];
  [{ id: variant }] = await sql`insert into product_variants (product_id, sku, size, stock) values (${product}, ${`T-${tag}`}, 'M', 5) returning id` as unknown as [{ id: string }];
  [{ id: method }] = await sql`insert into shipping_methods (name, fee_paise, active) values (${`Test ${tag}`}, 10000, true) returning id` as unknown as [{ id: string }];
});
beforeEach(() => setStock(5));
afterAll(async () => {
  await sql`delete from refunds where payment_id in (select p.id from payments p join orders o on o.id = p.order_id where o.email = ${`${tag}@test.invalid`})`;
  await sql`delete from payments where order_id in (select id from orders where email = ${`${tag}@test.invalid`})`;
  await sql`delete from orders where email = ${`${tag}@test.invalid`}`;
  await sql`delete from discount_codes where note = ${tag}`;
  await sql`delete from products where id = ${product}`;
  await sql`delete from shipping_methods where id = ${method}`;
  await sql`delete from carts where user_id is null and id not in (select cart_id from cart_items)`;
  await sql`update settings set value = '{"cod_enabled":false}' where key = 'checkout'`;
  await sql`alter table staff disable trigger keep_one_owner`;
  await sql`delete from neon_auth."user" where email like ${`%-${tag}@test.invalid`}`;
  await sql`alter table staff enable trigger keep_one_owner`;
  await sql.end();
});

describe("placing orders", () => {
  it("prices from the catalogue and takes stock", async () => {
    const id = await order(await bag(2), { total: 210000 });
    expect(await get(id)).toMatchObject({ subtotal_paise: 200000, shipping_paise: 10000, total_paise: 210000, status: "awaiting_payment" });
    expect(await stock()).toBe(3);
  });
  it("refuses a total that does not match", async () => {
    await expect(order(await bag(), { total: 100 })).rejects.toThrow("TOTAL_CHANGED");
    expect(await stock()).toBe(5);
  });
  it("returns the same order when the same submission arrives twice at once", async () => {
    const key = randomUUID(), cart = await bag();
    const ids = await Promise.all([1, 2, 3, 4].map(() => order(cart, { key })));
    expect(new Set(ids).size).toBe(1);
    expect(await stock()).toBe(4);
  });
  it("never oversells the last piece", async () => {
    await setStock(1);
    const carts = await Promise.all(Array.from({ length: 8 }, () => bag()));
    const results = await Promise.allSettled(carts.map((c) => order(c)));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await stock()).toBe(0);
  });
  it("refuses cash on delivery until the owner allows it", async () => {
    const [{ value }] = await sql`select value from settings where key = 'checkout'`;
    await sql`update settings set value = '{"cod_enabled":false}' where key = 'checkout'`;
    try {
      await expect(order(await bag(), { pay: "cod" })).rejects.toThrow("COD_DISABLED");
    } finally { await sql`update settings set value = ${sql.json(value)} where key = 'checkout'`; }
  });
  it("returns stock once when a payment window lapses", async () => {
    const id = await order(await bag());
    await sql`update orders set expires_at = now() - interval '1 minute' where id = ${id}`;
    await Promise.all([1, 2, 3].map(() => sql`select private.release_expired_orders()`));
    expect((await get(id)).status).toBe("cancelled");
    expect(await stock()).toBe(5);
  });
});

describe("payments", () => {
  it("confirms once, however many times the provider reports it", async () => {
    const id = await order(await bag()), ref = await payable(id);
    await Promise.all([pay(ref), pay(ref), pay(ref)]);
    expect(await get(id)).toMatchObject({ status: "confirmed", payment_status: "paid" });
    expect(await sql`select 1 from order_events where order_id = ${id} and kind = 'paid'`).toHaveLength(1);
  });
  it("rejects the wrong amount", async () => {
    const id = await order(await bag()), ref = await payable(id);
    await expect(pay(ref, 100)).rejects.toThrow("AMOUNT_MISMATCH");
    expect((await get(id)).payment_status).toBe("unpaid");
  });
  it("takes stock again for a late payment, or flags it when the piece is gone", async () => {
    for (const left of [5, 0]) {
      await setStock(5);
      const id = await order(await bag()), ref = await payable(id);
      await sql`update orders set expires_at = now() - interval '1 minute' where id = ${id}`;
      await sql`select private.release_expired_orders()`;
      await setStock(left);
      await pay(ref);
      const row = await get(id);
      expect(row.payment_status).toBe("paid");
      expect(await stock()).toBe(left ? 4 : 0);
      expect(row.needs_attention !== "").toBe(left === 0);
    }
  });
  it("keeps a deliberately cancelled order cancelled if money still arrives", async () => {
    const id = await order(await bag()), ref = await payable(id);
    await sql`select private.cancel_unpaid_order(${(await get(id)).access_token})`;
    await pay(ref);
    const row = await get(id);
    expect(row.status).toBe("cancelled");
    expect(row.needs_attention).toContain("refund");
  });
  it("cannot refund more than was paid, even in parallel", async () => {
    const id = await order(await bag()), ref = await payable(id);
    await pay(ref);
    const ask = () => as(people.manager, (tx) => tx`select * from private.request_refund(${id}, 60000, 'test', ${people.manager})`);
    const results = await Promise.allSettled([ask(), ask(), ask()]);
    const won = results.filter((r) => r.status === "fulfilled");
    expect(won).toHaveLength(1);
    const [{ refund_id }] = (won[0] as PromiseFulfilledResult<postgres.RowList<postgres.Row[]>>).value;
    await sql`select private.settle_refund(${refund_id}, ${`rfnd_${tag}`}, 'processed')`;
    await sql`select private.settle_refund(null, ${`rfnd_${tag}`}, 'processed')`;
    expect(await get(id)).toMatchObject({ refunded_paise: 60000, payment_status: "partially_refunded" });
  });
});

describe("discount codes", () => {
  const code = async (o: Record<string, unknown> = {}) => {
    const c = `T${randomUUID().slice(0, 8)}`.toUpperCase();
    await sql`insert into discount_codes ${sql({ code: c, note: tag, percent: 10, active: true, ...o })}`;
    return c;
  };
  it("takes the discount off the pieces, not the delivery", async () => {
    const id = await order(await bag(2), { code: (await code()).toLowerCase(), total: 190000 });
    expect(await get(id)).toMatchObject({ subtotal_paise: 200000, discount_paise: 20000, shipping_paise: 10000, total_paise: 190000 });
  });
  it("never lets a fixed amount exceed the price", async () => {
    const id = await order(await bag(), { code: await code({ percent: null, amount_paise: 9000000 }), total: 10100 });
    expect((await get(id)).total_paise).toBe(10100);
  });
  it("refuses codes that are off, early, over, too small or unknown", async () => {
    for (const c of [await code({ active: false }), await code({ starts_on: "2999-01-01" }), await code({ ends_on: "2001-01-01" }), "NOSUCHCODE"]) await expect(order(await bag(), { code: c }), c).rejects.toThrow("CODE_INVALID");
    await expect(order(await bag(), { code: await code({ min_subtotal_paise: 500000 }) })).rejects.toThrow("CODE_MINIMUM:500000");
    expect(await stock()).toBe(5);
  });
  it("counts its uses, even when everyone presses at once", async () => {
    const c = await code({ max_uses: 1 }), carts = await Promise.all([1, 2, 3, 4].map(() => bag()));
    const results = await Promise.allSettled(carts.map((x) => order(x, { code: c, total: 100000 })));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  });
  it("can be limited to one order each", async () => {
    const c = await code({ once_per_customer: true });
    await order(await bag(), { code: c, total: 100000 });
    await expect(order(await bag(), { code: c, total: 100000 })).rejects.toThrow("CODE_ALREADY_USED");
  });
  it("is never listed to shoppers, and only managers change it", async () => {
    const c = await code();
    expect(await as(people.ann, (tx) => tx`select 1 from discount_codes`)).toHaveLength(0);
    await expect(as(null, (tx) => tx`select 1 from discount_codes`)).rejects.toThrow("permission denied");
    await expect(as(people.ann, (tx) => tx`select private.discount_for(${c}, 100000, '')`)).rejects.toThrow("permission denied");
    expect(await as(people.support, (tx) => tx`update discount_codes set percent = 90 where code = ${c} returning 1`)).toHaveLength(0);
    expect(await as(people.manager, (tx) => tx`update discount_codes set percent = 20 where code = ${c} returning 1`)).toHaveLength(1);
  });
});

describe("deliveries", () => {
  const sent = async (to: string | null = people.courier, user: string | null = null) => {
    const id = await order(await bag(1, user), { pay: "cod", staff: true, user });
    await as(people.support, async (tx) => { await tx`select private.set_packed(${id}, true)`; await tx`select private.assign_delivery(${id}, ${to})`; await tx`select private.set_order_status(${id}, 'shipped')`; });
    return id;
  };
  it("shows a delivery person only their own parcels, and nothing else in the store", async () => {
    const mine = await sent(), other = await sent(people.support);
    const list = await as(people.courier, (tx) => tx`select * from private.my_deliveries()`);
    expect(list.map((r) => r.id)).toContain(mine);
    expect(list.map((r) => r.id)).not.toContain(other);
    expect(Object.keys(list[0])).not.toContain("email");
    for (const table of ["orders", "order_items", "order_events", "payments", "discount_codes", "support_requests"]) expect(await as(people.courier, (tx) => tx`select 1 from ${tx(table)}`), table).toHaveLength(0);
    expect(await as(people.courier, (tx) => tx`select 1 from profiles where id <> ${people.courier}`)).toHaveLength(0);
    await expect(as(people.courier, (tx) => tx`select private.deliver_mine(${other}, '')`)).rejects.toThrow("FORBIDDEN");
    await expect(as(people.courier, (tx) => tx`select private.delivery_attempt(${other}, 'x')`)).rejects.toThrow("FORBIDDEN");
    for (const call of ["set_packed", "return_order", "set_order_status"] as const) await expect(as(people.courier, (tx) => call === "set_packed" ? tx`select private.set_packed(${mine}, false)` : call === "return_order" ? tx`select private.return_order(${mine}, true, 'x')` : tx`select private.set_order_status(${mine}, 'delivered')`), call).rejects.toThrow("FORBIDDEN");
  });
  it("records the cash when a parcel is handed over, once", async () => {
    const id = await sent();
    await as(people.courier, (tx) => tx`select private.delivery_attempt(${id}, 'Nobody was there.')`);
    for (let i = 0; i < 2; i++) await as(people.courier, (tx) => tx`select private.deliver_mine(${id}, 'A neighbour')`);
    expect(await get(id)).toMatchObject({ status: "delivered", payment_status: "paid" });
    expect((await get(id)).delivered_at).not.toBeNull();
    expect(await sql`select 1 from order_events where order_id = ${id} and kind = 'delivered'`).toHaveLength(1);
  });
  it("takes a parcel back, and restocks only when asked", async () => {
    for (const restock of [true, false]) {
      await setStock(5);
      const id = await sent();
      expect(await stock()).toBe(4);
      await as(people.support, (tx) => tx`select private.return_order(${id}, ${restock}, 'Refused at the door')`);
      expect(await stock()).toBe(restock ? 5 : 4);
      expect(await get(id)).toMatchObject({ status: "cancelled", payment_status: "unpaid" });
      await expect(as(people.support, (tx) => tx`select private.return_order(${id}, true, 'again')`)).rejects.toThrow("BAD_TRANSITION");
    }
  });
  it("gives parcels only to people who work here", async () => {
    const id = await order(await bag(), { pay: "cod", staff: true });
    await expect(as(people.support, (tx) => tx`select private.assign_delivery(${id}, ${people.ben})`)).rejects.toThrow("NOT_STAFF");
  });
  it("keeps staff notes from the customer", async () => {
    const id = await sent(people.courier, people.ann);
    await as(people.support, (tx) => tx`select private.add_order_note(${id}, 'Call before noon')`);
    const notes = (who: string) => as(who, (tx) => tx`select 1 from order_events where order_id = ${id} and message = 'Call before noon'`);
    expect(await notes(people.support)).toHaveLength(1);
    expect(await notes(people.ann)).toHaveLength(0);
    await expect(as(people.ann, (tx) => tx`select private.add_order_note(${id}, 'x')`)).rejects.toThrow("FORBIDDEN");
  });
  it("lets staff take a cash order while the site does not offer cash", async () => {
    const [{ value }] = await sql`select value from settings where key = 'checkout'`;
    await sql`update settings set value = '{"cod_enabled":false}' where key = 'checkout'`;
    try { expect((await get(await order(await bag(), { pay: "cod", staff: true }))).status).toBe("confirmed"); }
    finally { await sql`update settings set value = ${sql.json(value)} where key = 'checkout'`; }
  });
});

describe("who may do what", () => {
  it("ignores a role claimed at sign-up", async () => {
    expect(await as(people.ann, (tx) => tx`select private.is_staff('support') as ok`)).toMatchObject([{ ok: false }]);
  });
  it("gives a profile only to a confirmed address, and follows a change of address", async () => {
    const id = randomUUID(), mail = `new-${tag}@test.invalid`;
    const profile = async () => { await sql`select private.ensure_profile(${id})`; return (await sql`select email from profiles where id = ${id}`)[0]?.email; };
    await sql`insert into neon_auth."user" (id, name, email, "emailVerified") values (${id}, 'New', ${mail}, false)`;
    expect(await profile()).toBeUndefined();
    await sql`update neon_auth."user" set "emailVerified" = true where id = ${id}`;
    expect(await profile()).toBe(mail);
    await sql`update neon_auth."user" set email = ${`x-${mail}`} where id = ${id}`;
    expect(await profile()).toBe(`x-${mail}`);
    await expect(as(people.ann, (tx) => tx`select private.ensure_profile(${id})`)).rejects.toThrow("permission denied");
    await expect(as(people.ann, (tx) => tx`select * from neon_auth."user"`)).rejects.toThrow("permission denied");
  });
  it("shows a customer only their own orders", async () => {
    const id = await order(await bag(1, people.ann), { user: people.ann });
    const see = (who: string) => as(who, (tx) => tx`select id from orders where id = ${id}`);
    expect(await see(people.ann)).toHaveLength(1);
    expect(await see(people.ben)).toHaveLength(0);
    expect(await see(people.support)).toHaveLength(1);
    await expect(as(null, (tx) => tx`select id from orders`)).rejects.toThrow("permission denied");
    await expect(as(people.ben, (tx) => tx`select private.cancel_own_order(${id})`)).rejects.toThrow("ORDER_NOT_FOUND");
    await expect(as(people.ann, (tx) => tx`select private.set_order_status(${id}, 'shipped')`)).rejects.toThrow("FORBIDDEN");
  });
  it("keeps addresses, wishlists and profiles private", async () => {
    await as(people.ann, (tx) => tx`insert into addresses (user_id, full_name, phone, line1, city, state, pincode) values (${people.ann}, 'Ann', '9000000000', '1 Street', 'Srinagar', 'Jammu and Kashmir', '190008')`);
    await as(people.ann, (tx) => tx`insert into wishlist_items (user_id, product_id) values (${people.ann}, ${product})`);
    expect(await as(people.ben, (tx) => tx`select 1 from addresses where user_id = ${people.ann}`)).toHaveLength(0);
    expect(await as(people.ben, (tx) => tx`select 1 from wishlist_items where user_id = ${people.ann}`)).toHaveLength(0);
    expect(await as(people.ben, (tx) => tx`select 1 from profiles where id = ${people.ann}`)).toHaveLength(0);
    await expect(as(people.ben, (tx) => tx`insert into wishlist_items (user_id, product_id) values (${people.ann}, ${product})`)).rejects.toThrow("row-level security");
    expect(await as(people.ben, (tx) => tx`update profiles set full_name = 'x' where id = ${people.ann} returning 1`)).toHaveLength(0);
  });
  it("stops customers and support staff from changing products, prices or roles", async () => {
    for (const who of [people.ann, people.support]) {
      expect(await as(who, (tx) => tx`update products set price_paise = 1 where id = ${product} returning 1`)).toHaveLength(0);
      await expect(as(who, (tx) => tx`insert into staff values (${people.ann}, 'owner')`)).rejects.toThrow("row-level security");
    }
    expect(await as(people.manager, (tx) => tx`update products set featured = true where id = ${product} returning 1`)).toHaveLength(1);
    await expect(as(people.manager, (tx) => tx`insert into staff values (${people.ann}, 'owner')`)).rejects.toThrow("row-level security");
  });
  it("does not let anyone set an order to paid by hand", async () => {
    const id = await order(await bag());
    await expect(as(people.owner, (tx) => tx`update orders set payment_status = 'paid' where id = ${id}`)).rejects.toThrow("permission denied");
    await expect(as(people.owner, (tx) => tx`select private.record_payment('razorpay', 'x', 'y', 1)`)).rejects.toThrow("permission denied");
  });
  it("hides drafts from visitors", async () => {
    const [draft] = await sql`insert into products (slug, name) values (${`draft-${tag}`}, 'Draft') returning id`;
    expect(await as(null, (tx) => tx`select 1 from products where id = ${draft.id}`)).toHaveLength(0);
    expect(await as(people.support, (tx) => tx`select 1 from products where id = ${draft.id}`)).toHaveLength(1);
    await expect(sql`update products set status = 'published' where id = ${draft.id}`).rejects.toThrow("published_needs_price");
    await sql`delete from products where id = ${draft.id}`;
  });
  it("accepts a review only after delivery, and holds it for approval", async () => {
    const write = (who: string) => as(who, (tx) => tx`insert into reviews (product_id, user_id, author_name, rating, body) values (${product}, ${who}, 'Ann', 5, 'Beautiful work.')`);
    await expect(write(people.ben)).rejects.toThrow("row-level security");
    const id = await order(await bag(1, people.ben), { user: people.ben }), ref = await payable(id);
    await pay(ref);
    for (const step of ["processing", "shipped", "delivered"]) await as(people.support, (tx) => tx`select private.set_order_status(${id}, ${step})`);
    await write(people.ben);
    expect(await as(null, (tx) => tx`select 1 from reviews where product_id = ${product}`)).toHaveLength(0);
  });
  it("only allows sensible order steps", async () => {
    const id = await order(await bag());
    await expect(as(people.manager, (tx) => tx`select private.set_order_status(${id}, 'shipped')`)).rejects.toThrow("BAD_TRANSITION");
  });
  it("has row-level security on every public table", async () => {
    expect(await sql`select tablename from pg_tables where schemaname = 'public' and not rowsecurity`).toHaveLength(0);
  });
  it("counts attempts and then says no", async () => {
    const key = `t:${tag}`;
    const answers = [];
    for (let i = 0; i < 4; i++) answers.push((await sql`select private.rate_limit(${key}, 3, 3600) as ok`)[0].ok);
    expect(answers).toEqual([true, true, true, false]);
  });
});
