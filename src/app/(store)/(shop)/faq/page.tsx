import Link from "next/link";
import { JsonLd } from "@/components/json-ld";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { getContent } from "@/lib/content";
import { Markdown } from "@/lib/markdown";
import { pageMeta } from "@/lib/seo";
export const generateMetadata = () => pageMeta({ title: "Questions", description: "Answers to common questions about ordering from and visiting Outfits by SARTÉ.", path: "/faq" });
export default async function Faq() {
  const { faqs } = await getContent();
  return <div className="wrap pt-8"><Breadcrumbs trail={[{ name: "Questions", path: "/faq" }]} /><h1 className="mt-6 text-3xl">Questions</h1>
    <div className="mt-12 max-w-3xl border-t border-line">{faqs.map((f) => <details key={f.id} className="group border-b border-line"><summary className="flex min-h-18 list-none items-center justify-between gap-6 py-4 font-display text-xl [&::-webkit-details-marker]:hidden">{f.question}<span aria-hidden className="text-2xl transition-transform group-open:rotate-45">+</span></summary><div className="prose pb-8"><Markdown text={f.answer} /></div></details>)}</div>
    <p className="mt-10">Something else? <Link href="/contact" className="link">Contact the boutique</Link></p>
    {faqs.length > 0 && <JsonLd data={{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.question, acceptedAnswer: { "@type": "Answer", text: f.answer } })) }} />}</div>;
}
