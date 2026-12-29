import { Listing, type Query } from "@/components/listing";
import { getContent } from "@/lib/content";
import { listMeta } from "@/lib/seo";
type Props = { searchParams: Promise<Query> };
export async function generateMetadata({ searchParams }: Props) {
  const query = await searchParams;
  // Filtered views all point back here, so search engines see one shop page.
  return listMeta({ title: query.q ? `Search: ${query.q}` : "Shop kurtas, shawls and occasion wear", description: "Every piece available online from Outfits by SARTÉ in Srinagar: velvet, embroidered and occasion wear.", path: "/shop", query, filled: (await getContent()).open });
}
export default async function Shop({ searchParams }: Props) {
  const query = await searchParams;
  const q = typeof query.q === "string" ? query.q.slice(0, 80) : "";
  return <Listing title={q ? `Results for “${q}”` : "All pieces"} path="/shop" query={query} />;
}
