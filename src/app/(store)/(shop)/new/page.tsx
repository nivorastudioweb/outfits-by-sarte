import { Listing, type Query } from "@/components/listing";
import { getContent } from "@/lib/content";
import { listMeta } from "@/lib/seo";
export const generateMetadata = async ({ searchParams }: { searchParams: Promise<Query> }) => listMeta({ title: "New in", description: "The latest pieces to arrive at Outfits by SARTÉ, newest first.", path: "/new", query: await searchParams, filled: (await getContent()).open });
export default async function NewIn({ searchParams }: { searchParams: Promise<Query> }) {
  return <Listing title="New in" intro="The latest pieces, newest first." path="/new" query={await searchParams} />;
}
