# Outfits by SARTÉ — Demo

A responsive editorial catalogue and direct-enquiry website for the Srinagar boutique. The project uses the supplied fashion photography and two supplied video clips. Collection pages are presented as photo stories; the site does not imply that pictured pieces are currently in stock.

## Pages

- `/` — Home
- `/collections` — Editorial collection stories
- `/collections/colour-in-full` — Teal look story
- `/collections/the-occasion-edit` — Occasionwear photo story
- `/collections/details-worth-a-closer-look` — Embroidery and finish story
- `/about` — Boutique introduction
- `/lookbook` — Photo gallery and two boutique clips
- `/reviews` — The one supplied Google review
- `/contact` — Address, map, phone and WhatsApp enquiry

## Run locally

Requires Node.js 20.9 or newer.

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Build and deploy

```bash
npm run build
npm start
```

### GitHub and Vercel demo

The project folder and suggested repository name are `outfits-by-sarte-demo`.

1. Create a GitHub repository named `outfits-by-sarte-demo` and push this folder to its `main` branch.
2. In Vercel, import that GitHub repository. Vercel detects Next.js and uses `npm run build` automatically.
3. After the first deploy, set `NEXT_PUBLIC_SITE_URL` to the Vercel production URL in the project settings and redeploy so canonical URLs and the sitemap use the live address.

The generated Vercel URL is the public demo link. This site uses no server secrets or database credentials.

### Netlify

This is a Next.js app, so deploy it through Netlify's Next.js runtime rather than the static drag-and-drop uploader.

1. Extract the ZIP and push the project folder to a Git provider, or open the folder with the Netlify CLI and link it to your site.
2. Import the repository in Netlify. The included `netlify.toml` sets the build command; Netlify detects and configures its Next.js adapter automatically.
3. Set `NEXT_PUBLIC_SITE_URL` in the site's environment variables to the verified public domain. The sitemap and canonical/Open Graph URLs use this value.
4. Deploy. Netlify runs `npm run build` from the project root.

No production domain was supplied, so none is assumed in the project. The same source also runs on other Node.js hosts that support Next.js.

## Stack

Next.js App Router, React, TypeScript, GSAP with ScrollTrigger, Lucide React, and custom CSS. Next Image serves responsive, optimized local photography. No commerce backend or checkout is included.

## Editorial interactions

The home hero uses the supplied SARTÉ boutique film on desktop when motion is allowed. Its still image remains visible until playback begins and acts as the fallback. Compact screens and reduced-motion preferences keep the still image and do not load the hero film. The Lookbook retains both supplied clips with native controls.

Collection stories stay editorial rather than acting as a live product catalogue. Hovering or focusing a story image reveals a second supplied photograph only where the pair shows the same look. Product details and availability remain direct enquiries with the boutique.

## Owner details still needed

- Confirmed domain for canonical metadata and sitemap output.
- Official logo and social accounts, if they should appear.
- Actual catalogue data, product names, prices, sizes, availability, and product-specific care details.
- Confirmed opening hours, delivery terms, and return/exchange policy.
- Brand history or founder details, if the About page should include them.

The current tagline and editorial story names are proposed site copy. They are not presented as verified official brand lines or live product categories. The images and clips are supplied boutique assets. The only displayed review is the supplied Sumaica Mehraj review, with a 5.0 rating from one review.
