import Link from "next/link";
import { ArrowUpRight, Star } from "lucide-react";
import { Reveal } from "@/components/Reveal";
import { getContent } from "@/lib/content";
import { pageMeta } from "@/lib/seo";

export const generateMetadata = () => pageMeta({ title: "Customer reviews", description: "Read what customers say about Outfits by SARTÉ, a fashion boutique in Rajbagh, Srinagar.", path: "/reviews" });

export default async function ReviewsPage() {
  const { testimonials } = await getContent();
  const count = testimonials.length;
  return (
    <div className="inner-page reviews-page">
      <section className="reviews-heading"><p className="eyebrow">Kind words</p><h1>{count === 1 ? "One note," : "A few notes,"}<br /><em>well remembered.</em></h1><p>Customer feedback shared with us.</p></section>
      {testimonials.map((t) => (
        <Reveal key={t.id} className="review-feature-card"><span className="review-card-quote" aria-hidden="true">“</span><div className="review-card-content"><div className="review-card-rating">{t.rating && <><span>{t.rating.toFixed(1)}</span><span className="review-stars" role="img" aria-label={`Rated ${t.rating} out of 5`}>{Array.from({ length: t.rating }, (_, i) => <Star key={i} fill="currentColor" size={14} />)}</span></>}{t.source && <span>{t.source.replace(/ review$/, "")}{count === 1 && " · 1 review"}</span>}</div><blockquote>{t.quote}</blockquote><div className="review-card-footer"><span>{t.author}</span><span>Customer review</span></div></div></Reveal>
      ))}
      <div className="reviews-footnote"><p>{count === 1 ? "This page displays the one review supplied for the boutique." : `This page displays ${count} reviews shared with the boutique.`}</p><Link href="/contact" className="text-link">Visit or contact SARTÉ <ArrowUpRight size={15} aria-hidden="true" /></Link></div>
    </div>
  );
}
