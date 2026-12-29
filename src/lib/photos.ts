export type Photo = { url: string; alt: string };

/** The first frame of the craft film. The film plays over it, and not over a photograph chosen in the admin panel. */
export const FILM_STILL: Photo = { url: "/images/craft-film-still.jpg", alt: "An elderly craftsman sewing burgundy cloth at a hand-turned machine, in a room of carved wood and embroidered shawls" };

/** Photographs that belong to a page's design, not to a collection or a banner. The owner's choice is kept in the `photos` setting.
 * Until then each shows a placeholder that says what belongs there. */
export const fixedPhotos = {
  "home-intro": { url: "/images/placeholder-home-intro.png", alt: "Placeholder. Home page, photo 2 goes here" },
  "home-detail-large": { url: "/images/placeholder-home-detail-large.png", alt: "Placeholder. Home page, photo 7 goes here" },
  "home-detail-small": { url: "/images/placeholder-home-detail-small.png", alt: "Placeholder. Home page, photo 8 goes here" },
  "home-visit": { url: "/images/placeholder-home-visit.png", alt: "Placeholder. Home page, photo 14 goes here" },
  "collections-cover": { url: "/images/placeholder-collections-cover.png", alt: "Placeholder. Collections, photo 1 goes here" },
  "about-cover": { url: "/images/placeholder-about-cover.png", alt: "Placeholder. About, photo 1 goes here" },
  "about-wide": { url: "/images/placeholder-about-wide.png", alt: "Placeholder. About, photo 2 goes here" },
  "lookbook-cover": { url: "/images/placeholder-lookbook-cover.png", alt: "Placeholder. Lookbook, photo 1 goes here" },
  "film-one-cover": { url: "/images/placeholder-film-one-cover.png", alt: "" },
  "film-two-cover": { url: "/images/placeholder-film-two-cover.png", alt: "" },
  "share": { url: "/images/placeholder-share.png", alt: "Outfits by SARTÉ" },
} satisfies Record<string, Photo>;
export type FixedPhoto = keyof typeof fixedPhotos;
export type ChosenPhotos = Partial<Record<FixedPhoto, Photo>>;
export const photoFor = (chosen: ChosenPhotos | undefined, name: FixedPhoto): Photo => chosen?.[name] ?? fixedPhotos[name];

/** Every other photograph is a column in a table. The admin panel names one as `kind:id`. */
export const photoColumns = {
  banner: { table: "banners", url: "image", alt: "image_alt" },
  collection: { table: "collections", url: "image", alt: "image_alt" },
  second: { table: "collections", url: "secondary_image", alt: "secondary_alt" },
  category: { table: "categories", url: "image", alt: null },
  piece: { table: "product_images", url: "url", alt: "alt" },
} as const;
export type PhotoKind = keyof typeof photoColumns;

export type PhotoTarget = { fixed: FixedPhoto } | { kind: PhotoKind; id: string };
export function readTarget(key: string): PhotoTarget | null {
  if (Object.hasOwn(fixedPhotos, key)) return { fixed: key as FixedPhoto };
  const [, kind, id] = key.match(/^([a-z]+):([0-9a-f-]{36})$/) ?? [];
  return kind && Object.hasOwn(photoColumns, kind) ? { kind: kind as PhotoKind, id } : null;
}
