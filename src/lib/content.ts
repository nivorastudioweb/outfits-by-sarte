export type EditorialStory = {
  slug: string;
  title: string;
  note: string;
  image: string;
  alt: string;
  detail: string;
  secondaryImage: string;
  secondaryAlt: string;
};

export const editorialStories: EditorialStory[] = [
  {
    slug: "colour-in-full",
    title: "Colour, in full",
    note: "A study in jewel-toned blue",
    image: "/images/teal-seated.png",
    alt: "Teal velvet ensemble with gold-toned embroidery, photographed in a boutique setting",
    detail:
      "A richly coloured look, framed by considered embroidery and the soft sheen of velvet. Ask the boutique about the pieces currently available in this edit.",
    secondaryImage: "/images/teal-velvet.png",
    secondaryAlt: "Teal velvet ensemble with gold-toned embroidery, photographed in profile",
  },
  {
    slug: "the-occasion-edit",
    title: "The occasion edit",
    note: "A closer look at ceremonial dressing",
    image: "/images/bridal-detail.jpg",
    alt: "Close view of a formal ivory ensemble with layered gold-toned embellishment and a sheer veil",
    detail:
      "Layered embellishment, soft drape and a quiet play of light come together in this occasionwear story. Contact SARTÉ to ask about current availability.",
    secondaryImage: "/images/bridal-veil.jpg",
    secondaryAlt: "Ivory formal ensemble with a sheer embellished veil beneath warm chandelier light",
  },
  {
    slug: "details-worth-a-closer-look",
    title: "Details worth a closer look",
    note: "Embroidery, texture, finish",
    image: "/images/navy-detail.png",
    alt: "Gold embroidery and green edging on a deep navy outfit, photographed up close",
    detail:
      "From the line of the neckline to the finish at the cuff, the small details make this look. Enquire with the boutique for information about the pieces pictured.",
    secondaryImage: "/images/navy-editorial.png",
    secondaryAlt: "Navy ensemble with gold embroidery, photographed in a wood-lined interior",
  },
];

export type GalleryItem = {
  src: string;
  alt: string;
  caption: string;
  shape: "portrait" | "landscape" | "detail";
};

export const galleryItems: GalleryItem[] = [
  { src: "/images/teal-velvet.png", alt: "Side portrait in a teal velvet ensemble with ornate neckline embroidery", caption: "Velvet in jewel tones", shape: "portrait" },
  { src: "/images/red-detail.png", alt: "Close view of red fabric and black and gold embroidered trim", caption: "A study in red", shape: "detail" },
  { src: "/images/navy-balcony.png", alt: "Navy ensemble with pale embroidery in a wood-lined interior", caption: "A quiet statement", shape: "portrait" },
  { src: "/images/bridal-detail.jpg", alt: "Formal ivory outfit with gold embellishment and a sheer veil", caption: "Ceremonial layers", shape: "portrait" },
  { src: "/images/teal-seated.png", alt: "Teal and midnight blue ensemble with gold details, photographed seated", caption: "Colour, in full", shape: "portrait" },
  { src: "/images/navy-detail.png", alt: "Gold embroidered front panel and sleeve on a deep navy outfit", caption: "The details", shape: "detail" },
  { src: "/images/red-ensemble.png", alt: "Red embroidered outfit in a warm, softly lit boutique interior", caption: "A note in red", shape: "portrait" },
  { src: "/images/silver-blue-embroidery.jpg", alt: "Silver-toned garment with turquoise embroidery and a pale blue sheer drape", caption: "Soft light, fine finish", shape: "portrait" },
  { src: "/images/navy-editorial.png", alt: "Navy outfit with embroidered borders in a warmly lit wood interior", caption: "The embroidered line", shape: "portrait" },
  { src: "/images/bridal-veil.jpg", alt: "Embellished veil over an ivory formal ensemble beneath warm chandelier light", caption: "An occasion, remembered", shape: "portrait" },
];

export const boutique = {
  name: "OUTFITS BY SARTÉ",
  phoneDisplay: "+91 94693 67861",
  phoneLink: "+919469367861",
  whatsappNumber: "919469367861",
  address: "Post Office Lane, near Cafe Morals, Ikhrajpora, Rajbagh, Srinagar, Jammu and Kashmir 190008, India",
  mapQuery: "OUTFITS BY SARTÉ, Post Office Lane, near Cafe Morals, Ikhrajpora, Rajbagh, Srinagar, Jammu and Kashmir 190008, India",
};

export const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(boutique.mapQuery)}`;

export function whatsappUrl(message: string) {
  return `https://wa.me/${boutique.whatsappNumber}?text=${encodeURIComponent(message)}`;
}
