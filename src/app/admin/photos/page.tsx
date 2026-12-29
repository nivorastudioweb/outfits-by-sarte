import Link from "next/link";
import type { ReactNode } from "react";
import { PhotoSlot, type SlotPhoto } from "@/components/admin/photo-slot";
import { Empty, PageHead, pageNumber, Pager, readQuery, Tabs, type Query } from "@/components/admin/ui";
import { requireStaff } from "@/lib/auth";
import { asUser } from "@/lib/db";
import { FILM_STILL, fixedPhotos, photoFor, type ChosenPhotos, type FixedPhoto, type Photo, type PhotoKind } from "@/lib/photos";

export const metadata = { title: "Website photos" };
const SIZE = 24;
const views = {
  home: ["Home page", "/"], collections: ["Collections", "/collections"], stories: ["Collection pages", "/collections"], lookbook: ["Lookbook", "/lookbook"],
  about: ["About", "/about"], pieces: ["Shop pieces", "/shop"], links: ["Shared links", ""],
} as const;
type View = keyof typeof views;
type Row = Record<string, string | null> & { id: string };

/** Words that stand on the real page beside a photograph, so the owner can tell where they are. */
const Words = ({ title, lines = 2, light }: { title: string; lines?: number; light?: boolean }) => (
  <div className="min-w-0 self-center"><p className={`font-display text-xl leading-tight ${light ? "text-white" : "text-wine"}`}>{title}</p><span aria-hidden="true">{Array.from({ length: lines }, (_, i) => <span key={i} className={`mt-2 block h-1.5 ${light ? "bg-white/40" : "bg-paper"}`} style={{ width: `${88 - i * 22}%` }} />)}</span></div>
);
const Part = ({ children, className = "" }: { children: ReactNode; className?: string }) => <section className={`border-b border-dashed border-line p-4 last:border-b-0 md:p-7 ${className}`}>{children}</section>;

export default async function WebsitePhotos({ searchParams }: { searchParams: Query }) {
  const viewer = await requireStaff("manager"), q = await readQuery(searchParams, ["view", "page"]), page = pageNumber(q.page);
  const view: View = Object.hasOwn(views, q.view ?? "") ? (q.view as View) : "home";
  const { banners, collections, categories, pieces, chosen, before, total } = await asUser(viewer.id, async (tx) => {
    const settings = Object.fromEntries((await tx`select key, value from public.settings where key in ('photos', 'photos_before')`).map((r) => [r.key, r.value]));
    const pieces = view !== "pieces" ? [] : await tx`select p.id, p.name, p.status, count(*) over ()::int as total,
      (select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'url', i.url, 'alt', i.alt) order by i.sort), '[]') from public.product_images i where i.product_id = p.id) as images
      from public.products p where p.status <> 'archived' order by p.name, p.id limit ${SIZE} offset ${(page - 1) * SIZE}`;
    return {
      banners: (await tx`select id, placement, title, image, image_alt from public.banners where active and placement <> 'promo' order by sort`) as unknown as Row[],
      collections: (await tx`select id, slug, name, image, image_alt, secondary_image, secondary_alt, featured::text from public.collections where active order by sort, name`) as unknown as Row[],
      categories: (await tx`select id, name, image from public.categories where active order by sort, name`) as unknown as Row[],
      pieces: pieces as unknown as { id: string; name: string; status: string; images: (Photo & { id: string })[] }[], total: (pieces[0]?.total ?? 0) as number,
      chosen: settings.photos as ChosenPhotos | undefined, before: (settings.photos_before ?? {}) as Record<string, Photo>,
    };
  });

  let n = 0;
  const slot = (photo: SlotPhoto, className: string) => <PhotoSlot key={photo.id} photo={photo} n={++n} className={className} />;
  const fixed = (id: FixedPhoto, name: string, where: string, shape: SlotPhoto["shape"], className: string, describe = true) => {
    const now = photoFor(chosen, id), first = fixedPhotos[id];
    return slot({ id, ...now, name, where, shape, describe, back: now.url === first.url ? undefined : { url: first.url, label: "Put the original back" } }, className);
  };
  const stored = (kind: PhotoKind, row: { id: string; url: string | null; alt?: string | null }, name: string, where: string, shape: SlotPhoto["shape"], className: string, more: Partial<SlotPhoto> = {}) => {
    const id = `${kind}:${row.id}`, last = before[id];
    return slot({ id, url: row.url ?? "", alt: row.alt ?? "", name, where, shape, describe: kind !== "category", back: last?.url && last.url !== row.url ? { url: last.url, label: "Put the earlier photo back" } : undefined, ...more }, className);
  };
  const flat = (text: string | null) => (text ?? "").replace(/\s*\n\s*/g, " ");
  const at = (r: Row): { id: string; url: string | null; alt: string | null } => ({ id: r.id, url: r.image, alt: r.image_alt });

  const looks = banners.filter((b) => b.placement === "lookbook" && b.image), shown = collections.filter((c) => c.image), stories = shown.filter((c) => c.featured === "true").slice(0, 3);
  const hero = banners.find((b) => b.placement === "hero"), feature = banners.find((b) => b.placement === "feature");
  const film = hero?.image === FILM_STILL.url || !hero?.image;
  const cover = (c: Row, className: string) => stored("collection", at(c), c.name!, `The main photo of “${c.name}”. It shows in three places: on the home page if this collection is featured, in the list on the Collections page, and at the top of the collection’s own page.`, "tall", className);
  const second = (c: Row, className: string) => stored("second", { id: c.id, url: c.secondary_image, alt: c.secondary_alt }, `${c.name}, second photo`, `The second photo of “${c.name}”. It shows lower down on the collection’s own page, and on the home page when someone points at the main photo with a mouse.`, "tall", className);
  const look = (b: Row, i: number, className: string) => stored("banner", at(b), flat(b.title) || `Lookbook photo ${i + 1}`, `Number ${i + 1} in the lookbook gallery.${i < 5 ? " The first five also show on the home page, so it changes there too." : ""}`, "tall", className);

  const sheets: Record<View, () => ReactNode> = {
    home: () => <>
      {hero && <Part className="bg-wine-deep"><div className="grid items-center gap-5 md:grid-cols-[1fr_1.7fr]"><Words light title={flat(hero.title)} />{stored("banner", { ...at(hero), url: hero.image ?? FILM_STILL.url }, film ? "Top of the page, your film" : "Top of the page", "The first thing visitors see, across the whole top of the home page.", "wide", "aspect-[16/9]", { dark: true, ...(film ? { note: "Your sewing film plays here. If you put a photo here, the photo takes the film’s place. You can bring the film back at any time." } : { back: { url: FILM_STILL.url, label: "Play the sewing film again" } }) })}</div></Part>}
      <Part><div className="grid grid-cols-2 gap-5 md:grid-cols-[1.2fr_1fr]">{fixed("home-intro", "Beside “Fashion, thoughtfully discovered”", "On the home page, just below the top, beside the words “Fashion, thoughtfully discovered”.", "tall", "aspect-[4/5]")}<Words title="Fashion, thoughtfully discovered." lines={3} /></div></Part>
      <Part><Words title="Find your own expression." lines={1} /><div className="mt-5 grid grid-cols-2 gap-4 md:grid-cols-3">{stories.map((c) => <div key={c.id}>{cover(c, "aspect-[4/5]")}</div>)}</div><p className="mt-4 text-xs text-muted">The second photo of each is under “Collection pages”.</p></Part>
      {feature && <Part><div className="grid gap-4">{stored("banner", at(feature), `Wide photo behind “${flat(feature.title)}”`, `On the home page, the photo that fills the whole width behind the words “${flat(feature.title)}”.`, "wide", "aspect-[16/8]")}</div></Part>}
      <Part><div className="grid grid-cols-2 gap-4 md:grid-cols-[1fr_1.2fr_0.8fr]"><div className="max-md:col-span-2"><Words title="It’s all in the details." /></div>{fixed("home-detail-large", "The details, large photo", "On the home page beside “It’s all in the details”, the larger of the two.", "tall", "aspect-[4/5]")}<div className="self-end">{fixed("home-detail-small", "The details, small photo", "On the home page beside “It’s all in the details”, the smaller of the two.", "square", "aspect-square")}</div></div></Part>
      <Part><Words title="Looks that stay with you." lines={1} /><div className="mt-5 grid grid-cols-2 gap-4 md:grid-cols-5">{looks.slice(0, 5).map((b, i) => look(b, i, "aspect-[4/5]"))}</div></Part>
      <Part><div className="grid grid-cols-2 gap-5">{fixed("home-visit", "Beside “Your next favourite find awaits”", "Near the bottom of the home page, beside the address and directions.", "tall", "aspect-[4/5]")}<Words title="Your next favourite find awaits." lines={3} /></div></Part>
    </>,
    collections: () => <>
      <Part><div className="grid grid-cols-2 gap-5"><Words title="Explore the collection." />{fixed("collections-cover", "Top of the page", "At the top of the Collections page, beside “Explore the collection”.", "tall", "aspect-[4/5]")}</div></Part>
      {shown.map((c) => <Part key={c.id}><div className="grid grid-cols-[1fr_1.4fr] gap-5 md:grid-cols-[1fr_2.4fr]">{cover(c, "aspect-[4/3]")}<Words title={c.name!} lines={1} /></div></Part>)}
    </>,
    stories: () => collections.map((c) => <Part key={c.id}><div className="grid grid-cols-2 gap-5 md:grid-cols-[1fr_1.2fr_1fr]"><div className="max-md:col-span-2"><Words title={c.name!} /><p className="mt-4 text-sm"><Link prefetch={false} href={`/collections/${c.slug}`} target="_blank" className="link">See this page</Link></p></div>{cover(c, "aspect-[4/5]")}<div className="self-end">{second(c, "aspect-[4/5]")}</div></div></Part>),
    lookbook: () => <>
      <Part><Words title="In good company." lines={1} /><div className="mt-5">{fixed("lookbook-cover", "Large cover photo", "At the top of the Lookbook page, across the whole width.", "wide", "aspect-[16/9]")}</div></Part>
      <Part><Words title="A closer look at SARTÉ." lines={1} /><div className="mt-5 grid grid-cols-2 gap-4 md:grid-cols-4">{looks.map((b, i) => look(b, i, "aspect-[4/5]"))}</div><p className="mt-5 text-sm">To add, remove or reorder these, open <Link prefetch={false} href="/admin/content/banners" className="link">Banners and lookbook</Link>.</p></Part>
      <Part><Words title="A little movement changes everything." lines={1} /><div className="mt-5 grid max-w-md grid-cols-2 gap-5">{fixed("film-one-cover", "Cover of Film 01", "What visitors see on the first film before they press play. The film itself stays the same.", "tall", "aspect-[4/5]", false)}{fixed("film-two-cover", "Cover of Film 02", "What visitors see on the second film before they press play. The film itself stays the same.", "tall", "aspect-[4/5]", false)}</div></Part>
    </>,
    about: () => <>
      <Part><div className="grid grid-cols-2 gap-5"><Words title="An eye for the exceptional." lines={3} />{fixed("about-cover", "Top of the page", "At the top of the About page, beside “An eye for the exceptional”.", "tall", "aspect-[4/5]")}</div></Part>
      <Part><Words title="Fashion, thoughtfully discovered." /></Part>
      <Part>{fixed("about-wide", "Wide photo behind “Texture, colour and a sense of occasion”", "Lower down on the About page, across the whole width.", "wide", "aspect-[16/8]")}</Part>
    </>,
    pieces: () => pieces.map((p) => <Part key={p.id}><div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-5 gap-y-1"><h2 className="text-xl">{p.name}</h2><Link prefetch={false} href={`/admin/products/${p.id}`} className="link py-2 text-sm">Add, remove or reorder photos</Link></div>
      {p.status === "draft" && <p className="mb-4 text-sm text-muted">This piece is a draft, so customers cannot see it yet.</p>}
      {p.images.length ? <div className="grid grid-cols-2 gap-4 md:grid-cols-5">{p.images.map((m, i) => stored("piece", m, i ? `Photo ${i + 1} of the piece` : "Main photo", `${i ? `Photo ${i + 1}` : "The main photo"} of “${p.name}” in the shop.${i ? "" : " It also shows in lists, search and the bag."} Orders already placed keep the photo they were bought with.`, "tall", "aspect-[4/5]"))}</div> : <p className="text-sm text-muted">No photos yet.</p>}</Part>),
    links: () => <>
      <Part><div className="grid grid-cols-2 gap-5">{fixed("share", "Picture for shared links", "When someone sends a link to your website on WhatsApp or Facebook, this picture appears with it. Pieces show their own photo instead. WhatsApp can keep showing the old picture for a few days.", "wide", "aspect-[1.91/1]")}<Words title="Outfits by SARTÉ" /></div></Part>
      {categories.length > 0 && <Part><Words title="Shop categories" lines={0} /><p className="mt-2 text-sm text-muted">Shown when someone shares a link to one category of the shop.</p><div className="mt-5 grid grid-cols-2 gap-4 md:grid-cols-3">{categories.map((c) => stored("category", { id: c.id, url: c.image }, c.name!, `The picture sent with a shared link to “${c.name}” in the shop.`, "wide", "aspect-[1.91/1]"))}</div></Part>}
    </>,
  };
  const body = sheets[view](), [name, url] = views[view];
  return (
    <>
      <PageHead title="Website photos" note="A blueprint of your website. Choose a page, press the photo you want to change, and put a new one in its place. Nothing else on the page moves." />
      <Tabs wrap label="Pages of the website" current={view} items={Object.entries(views).map(([key, [label]]) => ({ key, label, url: `/admin/photos?view=${key}` }))} />
      <div className="mt-6 max-w-4xl">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-4 text-sm"><p>{n === 1 ? "1 photo" : `${n} photos`} {view === "pieces" ? "on this list" : "here"}, numbered from top to bottom.</p>{url && view !== "stories" && <Link prefetch={false} href={url} target="_blank" className="link">See the real page</Link>}</div>
        {n || view === "about" ? <div role="region" aria-label={`Blueprint: ${name}`} className="border border-line bg-white">{body}</div> : <Empty>There are no photos here yet.</Empty>}
        {view === "pieces" && <Pager page={page} total={total} size={SIZE} path="/admin/photos" query={{ view }} />}
      </div>
    </>
  );
}
