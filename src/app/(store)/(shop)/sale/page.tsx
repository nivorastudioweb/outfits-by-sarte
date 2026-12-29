import { Listing, type Query } from "@/components/listing";
import { getFacets } from "@/lib/catalog";
import { listMeta } from "@/lib/seo";
export const generateMetadata = async ({ searchParams }: { searchParams: Promise<Query> }) => listMeta({ title: "Sale", description: "Reduced pieces from Outfits by SARTÉ.", path: "/sale", query: await searchParams, filled: (await getFacets()).has_sale });
export default async function Sale({ searchParams }: { searchParams: Promise<Query> }) {
  return <Listing title="Sale" path="/sale" query={await searchParams} base={{ sale: true }} empty="Nothing is reduced at the moment." />;
}
