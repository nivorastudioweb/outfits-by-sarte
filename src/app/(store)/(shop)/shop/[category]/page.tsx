import { notFound } from "next/navigation";
import { Listing, type Query } from "@/components/listing";
import { getContent } from "@/lib/content";
import { pageMeta } from "@/lib/seo";
type Props = { params: Promise<{ category: string }>; searchParams: Promise<Query> };
const find = async (slug: string) => (await getContent()).categories.find((c) => c.slug === slug) ?? notFound();
export async function generateMetadata({ params, searchParams }: Props) {
  const c = await find((await params).category);
  return pageMeta({ title: c.name, description: c.description || `${c.name} pieces from Outfits by SARTÉ, Srinagar.`, path: `/shop/${c.slug}`, image: c.image, index: c.products > 0 && !Object.keys(await searchParams).some((k) => k !== "page") });
}
export default async function CategoryPage({ params, searchParams }: Props) {
  const c = await find((await params).category);
  return <Listing title={c.name} intro={c.description} path={`/shop/${c.slug}`} query={await searchParams} base={{ category: c.slug }} trail={[{ name: "Shop", path: "/shop" }]} />;
}
