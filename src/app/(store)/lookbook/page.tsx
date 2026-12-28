import { Breadcrumbs } from "@/components/breadcrumbs";
import { Film } from "@/components/film";
import { Lookbook } from "@/components/lookbook";
import { pageMeta } from "@/lib/seo";
export const metadata = pageMeta({ title: "Lookbook", description: "Photographs and short films of pieces from Outfits by SARTÉ in Srinagar.", path: "/lookbook" });
const looks = [
  { src: "/images/teal-velvet.png", alt: "Side portrait in teal velvet with an ornate gold neckline" },
  { src: "/images/navy-balcony.png", alt: "Navy kurta and embroidered shawl on a wooden balcony" },
  { src: "/images/red-detail.png", alt: "Close view of red fabric with black and gold embroidered trim" },
  { src: "/images/bridal-detail.jpg", alt: "Ivory outfit with green and gold embroidery and a sheer veil" },
  { src: "/images/teal-seated.png", alt: "Teal velvet and midnight organza, photographed seated" },
  { src: "/images/navy-detail.png", alt: "Gold embroidery and green edging on a dark sleeve" },
  { src: "/images/red-ensemble.png", alt: "Red kurta with embroidered trim in a warmly lit interior" },
  { src: "/images/silver-blue-embroidery.jpg", alt: "Sage velvet with turquoise beadwork and a pale blue dupatta" },
  { src: "/images/navy-editorial.png", alt: "Navy kurta and shawl, seated against wood panelling" },
  { src: "/images/bridal-veil.jpg", alt: "Embellished green and gold veil beneath a chandelier" },
];
export default function LookbookPage() {
  return <div className="wrap pt-8"><Breadcrumbs trail={[{ name: "Lookbook", path: "/lookbook" }]} /><h1 className="mt-6 text-3xl">Lookbook</h1>
    <div className="mt-12"><Lookbook looks={looks} /></div>
    <section className="mt-24"><h2 className="text-3xl">On film</h2><div className="mt-10 grid gap-6 md:grid-cols-2"><Film src="/videos/sarte-film-one.mp4" poster="/images/teal-velvet.png" label="Short film of the teal velvet look" /><Film src="/videos/sarte-film-two.mp4" poster="/images/navy-balcony.png" label="Second short film from the boutique" /></div></section></div>;
}
