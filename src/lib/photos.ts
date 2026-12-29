export type Photo = { url: string; alt: string };

/** The first frame of the craft film. The film plays over it, and not over a photograph chosen in the admin panel. */
export const FILM_STILL: Photo = { url: "/images/craft-film-still.jpg", alt: "An elderly craftsman sewing burgundy cloth at a hand-turned machine, in a room of carved wood and embroidered shawls" };

/** Photographs that belong to a page's design, not to a collection or a banner. The owner's choice is kept in the `photos` setting. */
export const fixedPhotos = {
  "home-intro": { url: "/images/teal-seated.png", alt: "Teal and midnight blue ensemble with ornate neckline and sleeve trim" },
  "home-detail-large": { url: "/images/navy-detail.png", alt: "Gold and green embroidery on the neckline and front of a navy outfit" },
  "home-detail-small": { url: "/images/red-detail.png", alt: "Gold embroidery on black trim against vivid red fabric" },
  "home-visit": { url: "/images/navy-balcony.png", alt: "Navy embroidered outfit photographed in the boutique's wood-lined interior" },
  "collections-cover": { url: "/images/teal-seated.png", alt: "Teal velvet outfit with embroidered neckline and a deep blue drape" },
  "about-cover": { url: "/images/navy-balcony.png", alt: "Navy outfit with embroidered borders in a warmly finished interior" },
  "about-wide": { url: "/images/bridal-detail.jpg", alt: "Close detail of an ivory formal ensemble with gold embellishment and a sheer veil" },
  "lookbook-cover": { url: "/images/red-ensemble.png", alt: "Red outfit with black and gold embroidered details in a softly lit boutique" },
  "film-one-cover": { url: "/images/teal-velvet.png", alt: "" },
  "film-two-cover": { url: "/images/red-ensemble.png", alt: "" },
  "share": { url: "/images/teal-seated.png", alt: "A teal velvet ensemble from Outfits by SARTÉ" },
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
