import { Listing, type Query } from "@/components/listing";
import { pageMeta } from "@/lib/seo";
export const generateMetadata = () => pageMeta({ title: "New in", description: "The latest pieces to arrive at Outfits by SARTÉ, newest first.", path: "/new" });
export default async function NewIn({ searchParams }: { searchParams: Promise<Query> }) {
  return <Listing title="New in" intro="The latest pieces, newest first." path="/new" query={await searchParams} />;
}
