import { Listing, type Query } from "@/components/listing";
import { pageMeta } from "@/lib/seo";
export const generateMetadata = () => pageMeta({ title: "Sale", description: "Reduced pieces from Outfits by SARTÉ.", path: "/sale" });
export default async function Sale({ searchParams }: { searchParams: Promise<Query> }) {
  return <Listing title="Sale" path="/sale" query={await searchParams} base={{ sale: true }} empty="Nothing is reduced at the moment." />;
}
