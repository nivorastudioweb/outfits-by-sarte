import { Breadcrumbs } from "@/components/breadcrumbs";
import { getContent } from "@/lib/content";
import { pageMeta } from "@/lib/seo";
export const metadata = pageMeta({ title: "Customer reviews", description: "What customers say about Outfits by SARTÉ in Srinagar.", path: "/reviews" });
export default async function Reviews() {
  const { testimonials } = await getContent();
  return <div className="wrap pt-8"><Breadcrumbs trail={[{ name: "Customer reviews", path: "/reviews" }]} /><h1 className="mt-6 text-3xl">Customer reviews</h1>
    <ul className="mt-14 grid gap-14">{testimonials.map((t) => <li key={t.id} className="max-w-4xl"><blockquote className="font-display text-2xl">“{t.quote}”</blockquote><p className="mt-4">{t.author}{t.source && <span className="text-muted">, {t.source}</span>}{t.rating && <span className="text-muted">, {t.rating} out of 5</span>}</p></li>)}{testimonials.length === 0 && <li>No reviews to show yet.</li>}</ul></div>;
}
