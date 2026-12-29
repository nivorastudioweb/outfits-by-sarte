import { BagPage } from "@/components/bag-page";
import { pageMeta } from "@/lib/seo";
export const generateMetadata = () => pageMeta({ title: "Your bag", description: "The pieces in your bag.", path: "/bag", index: false });
export default function Page() { return <BagPage />; }
