import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { getPage } from "@/lib/content";
import { formatDay } from "@/lib/format";
import { Markdown } from "@/lib/markdown";
import { pageMeta } from "@/lib/seo";
type Props = { params: Promise<{ slug: string }> };
const find = async (slug: string) => { const p = await getPage(slug); return p && slug !== "size-guide" ? p : notFound(); };
export async function generateMetadata({ params }: Props) {
  const p = await find((await params).slug);
  return pageMeta({ title: p.title, description: `${p.title} for Outfits by SARTÉ.`, path: `/policies/${p.slug}` });
}
export default async function Policy({ params }: Props) {
  const p = await find((await params).slug);
  return <div className="wrap pt-8"><Breadcrumbs trail={[{ name: p.title, path: `/policies/${p.slug}` }]} /><h1 className="mt-6 text-3xl">{p.title}</h1><p className="mt-3 text-sm text-muted">Last updated {formatDay(p.updated_at)}</p><div className="prose mt-10"><Markdown text={p.body} /></div></div>;
}
