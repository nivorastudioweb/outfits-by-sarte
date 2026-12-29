import { ContactForm } from "@/components/forms";
import { Narrow } from "@/components/narrow";
import { pageMeta } from "@/lib/seo";
export const generateMetadata = () => pageMeta({ title: "Get help", description: "Write to Outfits by SARTÉ about an order or a piece.", path: "/help" });
export default async function Help({ searchParams }: { searchParams: Promise<{ order?: string }> }) {
  const { order } = await searchParams;
  return <Narrow title="Write to" em="the boutique." eyebrow="Get help" intro="Ask about an order, a size or a piece you have seen."><ContactForm order={typeof order === "string" ? order.slice(0, 40) : ""} /></Narrow>;
}
