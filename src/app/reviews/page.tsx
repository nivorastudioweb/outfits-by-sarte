import Link from "next/link";
import { ArrowUpRight, Star } from "lucide-react";
import { Reveal } from "@/components/Reveal";

export const metadata = {
  title: "Customer review",
  description: "Read the verified customer feedback supplied for Outfits by SARTÉ, a fashion boutique in Rajbagh, Srinagar.",
  alternates: { canonical: "/reviews" },
};

export default function ReviewsPage() {
  return (
    <div className="inner-page reviews-page">
      <section className="reviews-heading"><p className="eyebrow">Kind words</p><h1>One note,<br /><em>well remembered.</em></h1><p>Customer feedback shared with us.</p></section>
      <Reveal className="review-feature-card"><span className="review-card-quote" aria-hidden="true">“</span><div className="review-card-content"><div className="review-card-rating"><span>5.0</span><span className="review-stars" aria-label="Rated 5 out of 5"><Star fill="currentColor" size={14} /><Star fill="currentColor" size={14} /><Star fill="currentColor" size={14} /><Star fill="currentColor" size={14} /><Star fill="currentColor" size={14} /></span><span>Google · 1 review</span></div><blockquote>One stop shop for luxury ensemble. Irresistible collection. Handmade with love.</blockquote><div className="review-card-footer"><span>Sumaica Mehraj</span><span>Customer review</span></div></div></Reveal>
      <div className="reviews-footnote"><p>This page displays the one review supplied for the boutique.</p><Link href="/contact" className="text-link">Visit or contact SARTÉ <ArrowUpRight size={15} aria-hidden="true" /></Link></div>
    </div>
  );
}
