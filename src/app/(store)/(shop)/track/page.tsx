import { TrackForm } from "@/components/forms";
import { Narrow } from "@/components/narrow";
import { pageMeta } from "@/lib/seo";
export const generateMetadata = () => pageMeta({ title: "Track an order", description: "Follow an Outfits by SARTÉ order with its number and your email address.", path: "/track" });
export default function Track() { return <Narrow title="Track an order" intro="Enter the order number you were given when you ordered, and the email address you used."><TrackForm /></Narrow>; }
