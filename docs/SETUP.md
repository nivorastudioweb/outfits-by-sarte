# Putting the store online

Set aside about an hour, plus the time Razorpay takes to approve the business.

## 1. Neon: database, sign-in and photographs

Already done, in the Neon project `outfits-by-sarte` (Singapore, the nearest region Neon offers to India):

- The tables, access rules and five draft pieces are on the `main` branch.
- Sign-in is on. New customers confirm their email with a 6-digit code, and a password reset signs out every device.
- The `media` bucket holds photographs. Anyone can view them, and only the store's server can add them.
- The `testing` branch is a separate copy for trying things. It holds made-up test accounts and one test piece. The store never reads it.

Before customers use the store, open the project at [console.neon.tech](https://console.neon.tech), choose the `main` branch, then **Settings > Better Auth**:

1. Add your address, for example `https://example.com`, to the **trusted domains**. Until then, sign-in on the live site is refused.
2. Connect your own email sender. With Resend: host `smtp.resend.com`, port `465`, user `resend`, and a Resend API key as the password. Neon's shared sender is only for testing, so codes may not reach customers.
3. Switch **Allow localhost** off. Sign-in on your own computer then works only with the offline copy described in the README.

To rebuild the database somewhere else: turn on Neon Auth, create a public `media` bucket, put the values in `.env.local`, and run `npm run db:migrate`.

## 2. Hosting: Vercel

1. Put this folder in a **private** GitHub repository and import it in Vercel.
2. Add these environment variables, then deploy. The Neon values are already in the file `.env.local` in this folder. Copy them, but change `NEXT_PUBLIC_SITE_URL`. Never put that file on GitHub.

| Name | Where to find it |
| --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Your address, no slash at the end |
| `NEON_AUTH_BASE_URL` | Neon, the Auth page |
| `DATABASE_URL` | Neon, Connect, with **connection pooling** on. Secret. |
| `STORAGE_ENDPOINT`, `STORAGE_REGION` | Neon, Object Storage page |
| `STORAGE_KEY_ID`, `STORAGE_SECRET` | Neon credentials with `storage:read` and `storage:write`. Secret. |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | Step 4. The last two are secret. |
| `RESEND_API_KEY`, `EMAIL_FROM` | Step 5. The key is secret. |

Set the server region to Singapore (`sin1`) so it sits beside the database. After changing any variable, deploy again.

On a host other than Vercel, make sure it sets the `x-real-ip` header itself. The limits on sign-in attempts and uploads depend on it.

## 3. Your owner account

1. Register on the live site with your own email and confirm it.
2. In Neon's **SQL Editor**, on the `main` branch, run this once, with your email:

```sql
insert into public.staff (user_id, role)
select id, 'owner' from public.profiles where email = 'you@example.com';
```

3. Open `/admin`. Add other staff from **Staff**: delivery, support, manager or owner. Each person needs an account on the site first. Delivery people then use `/delivery` on their phone.

## 4. Razorpay: online payments

1. Start in **Test mode**. In Account & Settings, create API keys.
2. Under Webhooks, add `https://example.com/api/webhooks/razorpay` with a long random secret. Choose these events: `payment.captured`, `payment.failed`, `refund.processed`, `refund.failed`.
3. Keep **automatic capture** on. An order is confirmed only once the money is captured.
4. Add the three variables, deploy, and place a test order. Try a payment, a failed payment and a refund from the admin panel.
5. When all three behave, swap in the Live mode keys and a Live mode webhook. Pay for one small real order and refund it before telling customers.

Without these keys the online option stays hidden. Cash on delivery can be switched on alone in Settings.

## 5. Resend: order emails

Verify your domain in Resend, then set `RESEND_API_KEY` and `EMAIL_FROM`, for example `Outfits by SARTÉ <orders@example.com>`. Until then orders still work, and each unsent email is listed under Activity.

## 6. Before the first sale, in the admin panel

- **Products**: five draft pieces are ready with your photographs. Check their names and categories, which were written from the photographs. Add price, sizes, stock and fabric, then publish.
- **Delivery methods**: add your real fees and times. Boutique pickup is there but switched off.
- **Policies**: shipping, returns, privacy, terms and the size guide start empty, because they are your promises to customers.
- **Discount codes**: optional. Each code can have dates, a smallest order and a limit.
- **Settings**: email, opening hours, GSTIN, tax rate, social links.

## Looking after it

- After an update that adds files to `db/migrations`, run `npm run db:migrate` before the new version goes online.
- Check in Neon how far back you can restore on your plan, and upgrade before taking real orders if that is too short. The free plan also has monthly limits on use.
- The Dashboard shows orders that need a person, such as a payment that arrived after a piece sold out.
- If Razorpay does not answer during a refund, the panel says so. Check the Razorpay dashboard before trying again.

## Policies and search engines

- **Policies.** Privacy and terms describe how the store works and are published. Delivery, returns and the size guide wait as drafts under Policies in the panel. Every `[CONFIRM: …]` is an answer only the owner can give, and the panel refuses to publish a page that still has one. Have a lawyer read them before launch.
- **Google Search Console and Bing Webmaster Tools.** Add the site there, choose the HTML tag, and paste it under Settings, "Google and Bing". Then submit `/sitemap.xml`. Do this after the final domain is connected.
- **Google Merchant Center.** Give it `/feeds/google.xml` as the product list. A piece joins once it is published and has a real photograph in place of its placeholder.
- Empty lists, filtered lists and placeholder pictures are kept out of search results until there is something to show.
