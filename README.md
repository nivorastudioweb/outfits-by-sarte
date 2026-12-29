# Outfits by SARTÉ

The SARTÉ boutique website, with a shop, customer accounts and an admin panel behind it. The public pages keep the original design. `src/app/original.css` is the original stylesheet, unchanged, and nothing should be edited in it.

Built with Next.js, React, TypeScript, GSAP, Neon (database, sign-in and photograph storage), Razorpay for payments and Resend for order emails.

**To put it online, follow [docs/SETUP.md](docs/SETUP.md).**

## How the shop appears

The shop, search, account and bag buttons are always in the header, beside a menu with a button for every page. The main ones are repeated above the footer. Until the first piece is published in the admin panel, the shop page is empty. Collection pages gain a "Pieces in this edit" row once they have pieces.

Staff use **Menu > Staff sign in**. It opens the admin panel, or a delivery person's own parcels. Once signed in, their menu shows those panels. Customers never see them.

## Run it on your computer

Needs Node.js 24. There are two ways to run it.

**With the live store.** Needs `.env.local`, which holds the Neon keys and never goes on GitHub. What you change in the admin panel is real.

```bash
npm install
npm run dev              # then open http://localhost:3000
```

**Offline, with made-up data.** Nothing here can reach the live store. A small stand-in for Neon is included for this.

```bash
npm install              # the first time only
npm run practice         # everything at once, then open http://localhost:3000
```

This starts the database, adds sample data the first time, and runs the finished site. Codes that would be emailed, and the ready-made accounts, are at http://127.0.0.1:54321/mailbox. To work on the code, run the two parts yourself:

```bash
npm run local            # leave running: database, sign-in, photograph storage
npm run local:dev        # in a second terminal, then open http://localhost:3000
```

`npm run local:fixtures` adds made-up prices, stock and test accounts so every screen can be tried. The accounts are listed at the top of `scripts/local-fixtures.ts`. It refuses to run against anything but a local database. Emails with codes land at http://127.0.0.1:54321/mailbox. To start again from an empty database, stop `npm run local` and delete the `.local` folder.

## Checks

```bash
npm run typecheck
npm run lint
npm test                 # needs npm run local
npm run local:build
npm run test:e2e         # needs npm run local and a fresh local:build; uses Microsoft Edge
```

The browser tests pay through a stand-in for Razorpay on this computer. They never contact Razorpay.

## Where things are

| Folder | What it holds |
| --- | --- |
| `src/app/(store)/(site)` | The original pages: home, collections, lookbook, about, reviews, contact |
| `src/app/(store)/(shop)` | Shop, product, bag, checkout, account, policies, help |
| `src/app/admin` | The admin panel, with the delivery board at `/admin/delivery` |
| `src/app/delivery` | The phone page for delivery people: only the parcels given to them |
| `src/app/motion.css`, `src/components/stage.tsx` | All movement. Off for anyone whose device asks for less motion |
| `src/actions` | Everything a form or button can do on the server |
| `src/lib` | Database access, sign-in and roles, payments, emails, prices |
| `db/migrations` | The database: tables, rules, access policies, first content |
| `tests` | Unit, database and browser tests |

## Rules the code keeps

- Prices, stock and totals come from the database, never from the browser. The database refuses an order whose total does not match.
- An order becomes paid only through Razorpay's signed response or signed notice. Reaching the success page changes nothing.
- Unpaid orders hold stock for 30 minutes. A repeated click or notice cannot create a second order or payment.
- Roles are checked on the server and again by row-level security in the database.
- A delivery person can read only their own parcels: name, phone, address and cash to collect. Nothing else in the store.
- Discount codes are checked again by the database when the order is placed, so a limit of one use holds even when two people press at once.
- Uploaded photographs are read, resized and saved again as WebP. Anything that is not a photograph is refused.
- Money is stored as whole paise.
