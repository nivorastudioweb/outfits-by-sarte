import Image from "next/image";
import Link from "next/link";
import { Film } from "@/components/film";
import { ProductGrid } from "@/components/product";
import { bestsellerIds, featuredProducts, listProducts } from "@/lib/catalog";
import { directionsUrl, getContent, whatsappUrl } from "@/lib/content";
import { pageMeta } from "@/lib/seo";

export const metadata = {
  ...pageMeta({ title: "Outfits by SARTÉ", description: "Velvet, zari and hand-finished embroidery from Outfits by SARTÉ, a fashion boutique in Rajbagh, Srinagar. Shop new pieces and explore the collections.", path: "/" }),
  title: { absolute: "Outfits by SARTÉ | Fashion boutique in Srinagar" },
};

export default async function Home() {
  const [{ settings, banners, collections, testimonials }, fresh, featured, best] = await Promise.all([
    getContent(), listProducts({ perPage: 4 }), featuredProducts(4), bestsellerIds().then((ids) => listProducts({ ids: ids.slice(0, 4), perPage: 4 })),
  ]);
  const { home, store, social } = settings;
  const hero = banners.filter((b) => b.placement === "hero" && b.image).slice(0, 3);
  const features = banners.filter((b) => b.placement === "feature");
  const promos = banners.filter((b) => b.placement === "promo");
  const edits = collections.filter((c) => c.featured && c.image).slice(0, 3);
  const picks = featured.filter((f) => !fresh.items.some((n) => n.id === f.id));

  return (
    <>
      <section aria-label="Featured looks" className="flex h-[min(78svh,54rem)] snap-x snap-mandatory gap-1 overflow-x-auto md:overflow-hidden">
        {hero.map((b, i) => (
          <Link key={b.id} href={b.link_url || "/shop"} className="hero-panel relative block snap-start overflow-hidden max-md:flex-[0_0_84%]">
            <Image src={b.image!} alt={b.image_alt} fill priority={i < 2} quality={85} sizes="(max-width: 768px) 84vw, 45vw" className="object-cover object-[50%_25%]" />
            {b.title && <span className="absolute bottom-0 left-0 bg-white px-5 py-3 font-display text-lg text-ink">{b.title}</span>}
          </Link>
        ))}
      </section>
      <section className="wrap grid gap-x-16 gap-y-8 py-14 md:py-20 lg:grid-cols-[1.7fr_1fr] lg:items-end">
        <h1 className="text-4xl">{home.headline}</h1>
        <div><p className="max-w-md text-lg">{home.intro}</p><div className="mt-7 flex flex-wrap gap-3"><Link href="/shop" className="btn">Shop all pieces</Link><Link href="/collections" className="btn btn-line">See the collections</Link></div></div>
      </section>

      {fresh.items.length > 0 && <Row title="New in" href="/new" action="All new pieces"><ProductGrid products={fresh.items} /></Row>}

      {edits.length > 0 && (
        <section className="wrap mt-24">
          <h2 className="text-3xl">Collections</h2>
          <div className="mt-10 grid gap-x-6 gap-y-12 md:grid-cols-12">
            {edits.map((c, i) => (
              <Link key={c.id} href={`/collections/${c.slug}`} className={`group block ${["md:col-span-7", "md:col-span-5 md:mt-40", "md:col-span-6 md:col-start-4"][i]}`}>
                <span className={`relative block overflow-hidden bg-plaster ${["aspect-[5/6]", "aspect-[4/5]", "aspect-[6/5]"][i]}`}><Image src={c.image!} alt={c.image_alt} fill sizes="(max-width: 768px) 100vw, 55vw" className="object-cover transition-transform duration-1000 ease-out group-hover:scale-[1.03]" /></span>
                <h3 className="mt-4 text-2xl">{c.name}</h3>{c.note && <p className="text-muted">{c.note}</p>}
              </Link>
            ))}
          </div>
        </section>
      )}

      {picks.length > 0 && <Row title="Chosen by the boutique"><ProductGrid products={picks} /></Row>}

      {features.map((b) => (
        <section key={b.id} className="on-dark mt-24 grid bg-velvet text-white md:grid-cols-2">
          {b.image && <div className="relative min-h-[28rem] md:min-h-[44rem]"><Image src={b.image} alt={b.image_alt} fill sizes="(max-width: 768px) 100vw, 50vw" className="object-cover" /></div>}
          <div className="grid content-center gap-6 p-8 md:p-[clamp(3rem,7vw,8rem)]"><h2 className="text-3xl">{b.title}</h2>{b.body && <p className="max-w-md text-lg">{b.body}</p>}{b.link_url && <Link href={b.link_url} className="btn btn-light justify-self-start">{b.link_label || "See more"}</Link>}</div>
        </section>
      ))}

      {best.items.length > 0 && <Row title="Bestsellers" href="/bestsellers" action="All bestsellers"><ProductGrid products={best.items} /></Row>}

      {promos.length > 0 && <section className="wrap mt-24 grid gap-6 md:grid-cols-2">{promos.map((b) => (
        <div key={b.id} className="grid bg-plaster sm:grid-cols-2">{b.image && <div className="relative aspect-square"><Image src={b.image} alt={b.image_alt} fill sizes="(max-width: 640px) 100vw, 25vw" className="object-cover" /></div>}
          <div className="grid content-center gap-3 p-8"><h2 className="text-xl">{b.title}</h2>{b.body && <p>{b.body}</p>}{b.link_url && <Link href={b.link_url} className="link justify-self-start py-1">{b.link_label || "See more"}</Link>}</div></div>))}</section>}

      <section className="wrap mt-24 grid items-center gap-10 md:grid-cols-[1fr_1.1fr] md:gap-20">
        <Film src="/videos/sarte-film-one.mp4" poster="/images/teal-velvet.png" label="The teal velvet look, filmed at the boutique" />
        <div><h2 className="text-3xl">{home.brand_title}</h2><p className="mt-6 max-w-lg text-lg">{home.brand_body}</p><p className="mt-6"><Link href="/about" className="link py-2">About the boutique</Link></p></div>
      </section>

      {testimonials.length > 0 && <section className="mt-24 bg-plaster"><h2 className="sr-only">What customers say</h2><div className="wrap flex snap-x gap-16 overflow-x-auto py-20">
        {testimonials.map((t) => <figure key={t.id} className="max-w-4xl flex-none snap-start max-md:w-full"><blockquote className="font-display text-2xl">“{t.quote}”</blockquote><figcaption className="mt-6">{t.author}{t.source && <span className="text-muted">, {t.source}</span>}</figcaption></figure>)}</div></section>}

      <section className="wrap mt-24 grid gap-10 md:grid-cols-2 md:gap-20">
        <div className="relative aspect-[4/5] bg-plaster"><Image src="/images/silver-blue-embroidery.jpg" alt="Sage velvet with turquoise beadwork on display inside the boutique" fill sizes="(max-width: 768px) 100vw, 50vw" className="object-cover" /></div>
        <div className="self-center"><h2 className="text-3xl">See it in person</h2><address className="mt-6 max-w-sm text-lg not-italic">{store.address}</address>
          <div className="mt-8 flex flex-wrap gap-3"><a href={directionsUrl(store.address)} target="_blank" rel="noreferrer" className="btn">Get directions</a><a href={whatsappUrl(store.whatsapp, "Hello, I would like to know more about a piece at Outfits by SARTÉ.")} target="_blank" rel="noreferrer" className="btn btn-line">Message on WhatsApp</a></div>
          {social.instagram.startsWith("https://") && <p className="mt-6"><a href={social.instagram} target="_blank" rel="noreferrer" className="link">Follow the boutique on Instagram</a></p>}</div>
      </section>
    </>
  );
}

function Row({ title, href, action, children }: { title: string; href?: string; action?: string; children: React.ReactNode }) {
  return <section className="wrap mt-20 first-of-type:mt-0"><div className="mb-8 flex items-baseline justify-between gap-6"><h2 className="text-3xl">{title}</h2>{href && <Link href={href} className="link flex-none text-sm">{action}</Link>}</div>{children}</section>;
}
