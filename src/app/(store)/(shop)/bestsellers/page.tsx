import { Listing, type Query } from "@/components/listing";
import { bestsellerIds } from "@/lib/catalog";
import { listMeta } from "@/lib/seo";
export const generateMetadata = async ({ searchParams }: { searchParams: Promise<Query> }) => listMeta({ title: "Bestsellers", description: "The pieces SARTÉ customers order most.", path: "/bestsellers", query: await searchParams, filled: (await bestsellerIds()).length > 0 });
export default async function Bestsellers({ searchParams }: { searchParams: Promise<Query> }) {
  return <Listing title="Bestsellers" intro="The pieces customers order most." path="/bestsellers" query={await searchParams} base={{ ids: await bestsellerIds() }} empty="This page fills itself from real orders, and there are none yet." />;
}
