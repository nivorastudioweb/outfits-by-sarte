import { notFound } from "next/navigation";
import { Listing, type Query } from "@/components/listing";
import { getContent } from "@/lib/content";
import { listMeta } from "@/lib/seo";
type Props = { params: Promise<{ category: string }>; searchParams: Promise<Query> };
const find = async (slug: string) => (await getContent()).categories.find((c) => c.slug === slug) ?? notFound();
export async function generateMetadata({ params, searchParams }: Props) {
  const c = await find((await params).category);
  return listMeta({ title: `${c.name} pieces`, description: `${c.description ? `${c.description} ` : ""}Shop ${c.name.toLowerCase()} pieces from Outfits by SARTÉ, a boutique in Srinagar.`, path: `/shop/${c.slug}`, image: c.image, query: await searchParams, filled: c.products > 0 });
}
export default async function CategoryPage({ params, searchParams }: Props) {
  const c = await find((await params).category);
  return <Listing title={c.name} intro={c.description} path={`/shop/${c.slug}`} query={await searchParams} base={{ category: c.slug }} trail={[{ name: "Shop", path: "/shop" }]} />;
}
