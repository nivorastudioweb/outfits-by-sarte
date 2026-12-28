# Outfits by SARTÉ

The SARTÉ boutique website, with a shop, customer accounts and an admin panel behind it. The public pages keep the original design. `src/app/original.css` is the original stylesheet, unchanged, and nothing should be edited in it.

Built with Next.js, React, TypeScript, GSAP, Postgres on Supabase, Razorpay for payments and Resend for order emails.

**To put it online, follow [docs/SETUP.md](docs/SETUP.md).**

## How the shop appears

Until the first piece is published in the admin panel, the site looks exactly as it did before. After that, these appear: a Shop link, search, account and bag icons in the header, a Shop button in the phone menu, shop links in the footer, and a "Pieces in this edit" row on collection pages that have pieces.

## Run it on your computer

Needs Node.js 24. Nothing else: a small stand-in for Supabase is included, for development only.

```bash
npm install
cp .env.example .env.local
npm run local            # leave running: database, sign-in, image storage
npm run dev              # in a second terminal, then open http://localhost:3000
```

`npm run local:fixtures` adds made-up prices, stock and test accounts so every screen can be tried. The accounts are listed at the top of `scripts/local-fixtures.ts`. It refuses to run against anything but a local database. Confirmation emails land at http://127.0.0.1:54321/mailbox. To start again from an empty database, stop `npm run local` and delete the `.local` folder.

## Checks

```bash
npm run typecheck
npm run lint
npm test                 # needs npm run local
npm run build
npm run test:e2e         # needs npm run local and a fresh build; uses Microsoft Edge
```

The browser tests pay through a stand-in for Razorpay on this computer. They never contact Razorpay.

## Where things are

| Folder | What it holds |
| --- | --- |
| `src/app/(store)/(site)` | The original pages: home, collections, lookbook, about, reviews, contact |
| `src/app/(store)/(shop)` | Shop, product, bag, checkout, account, policies, help |
| `src/app/admin` | The admin panel |
| `src/actions` | Everything a form or button can do on the server |
| `src/lib` | Database access, sign-in and roles, payments, emails, prices |
| `supabase/migrations` | The database: tables, rules, access policies, first content |
| `tests` | Unit, database and browser tests |

## Rules the code keeps

- Prices, stock and totals come from the database, never from the browser. The database refuses an order whose total does not match.
- An order becomes paid only through Razorpay's signed response or signed notice. Reaching the success page changes nothing.
- Unpaid orders hold stock for 30 minutes. A repeated click or notice cannot create a second order or payment.
- Roles are checked on the server and again by row-level security in the database.
- Uploaded photographs are read, resized and saved again as WebP. Anything that is not a photograph is refused.
- Money is stored as whole paise.
