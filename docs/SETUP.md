# Putting the store online

Set aside about an hour, plus the time Razorpay takes to approve the business.

## 1. Supabase: database, sign-in and photographs

1. Create a project named `outfits-by-sarte`, region **Mumbai (ap-south-1)**. A free account allows two active projects, so an older one may need pausing or the plan upgrading first. Free projects also pause after a quiet spell, so use a paid plan once real customers arrive.
2. Open **SQL Editor** and run the four files in `supabase/migrations` one at a time, in number order.
3. In **Authentication > URL Configuration**, set the Site URL to your address, for example `https://example.com`, and add `https://example.com/auth/confirm**` to the redirect URLs.
4. In **Authentication > Emails**, connect your own SMTP sender (Resend works). Supabase's built-in sender is only for testing, so customers would not get their confirmation emails.
5. In **Authentication > Rate Limits**, turn on **IP address forwarding**. It works together with `SUPABASE_SECRET_KEY` below. Without the pair, Supabase counts all your customers as one visitor and may refuse sign-ins on a busy day.
6. In **Authentication**, keep email confirmation on and set the minimum password length to 10.

## 2. Hosting: Vercel

1. Put this folder in a **private** GitHub repository and import it in Vercel.
2. Add these environment variables, then deploy:

| Name | Where to find it |
| --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Your address, no slash at the end |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase, Project Settings, API |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase, Project Settings, API keys |
| `SUPABASE_SECRET_KEY` | Supabase, Project Settings, API keys, the key starting `sb_secret_`. Secret. |
| `DATABASE_URL` | Supabase, Connect, **Transaction pooler** (port 6543), with your database password. Secret. |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | Step 4. The last two are secret. |
| `RESEND_API_KEY`, `EMAIL_FROM` | Step 5. The key is secret. |

Set the server region to Mumbai (`bom1`) so it sits beside the database. After changing any variable, deploy again.

On a host other than Vercel, make sure it sets the `x-real-ip` header itself. The limits on sign-in attempts and uploads depend on it.

## 3. Your owner account

1. Register on the live site with your own email and confirm it.
2. In Supabase's SQL Editor run this once, with your email:

```sql
insert into public.staff (user_id, role)
select id, 'owner' from auth.users where email = 'you@example.com';
```

3. Open `/admin`. Add other staff from **Staff**: support, manager or owner.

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
- **Settings**: email, opening hours, GSTIN, tax rate, social links.

## Looking after it

- Turn on Supabase's daily backups (paid plan) before taking real orders.
- The Dashboard shows orders that need a person, such as a payment that arrived after a piece sold out.
- If Razorpay does not answer during a refund, the panel says so. Check the Razorpay dashboard before trying again.
