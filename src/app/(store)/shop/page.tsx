import { Listing, type Query } from "@/components/listing";
import { pageMeta } from "@/lib/seo";
type Props = { searchParams: Promise<Query> };
export async function generateMetadata({ searchParams }: Props) {
  const query = await searchParams;
  // Filtered views all point back here, so search engines see one shop page.
  return pageMeta({ title: query.q ? `Search: ${query.q}` : "Shop all pieces", description: "Every piece available from Outfits by SARTÉ: velvet, embroidered and occasion wear, with delivery and boutique pickup.", path: "/shop", index: !Object.keys(query).some((k) => k !== "page") });
}
export default async function Shop({ searchParams }: Props) {
  const query = await searchParams;
  const q = typeof query.q === "string" ? query.q.slice(0, 80) : "";
  return <Listing title={q ? `Results for “${q}”` : "All pieces"} path="/shop" query={query} />;
}
