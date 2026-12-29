import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { Hanger } from "@/components/graphics";

export default function NotFound() {
  return <section className="not-found"><Hanger /><p className="eyebrow">Page not found</p><h1>This look<br /><em>isn’t here.</em></h1><Link href="/" className="text-link"><ArrowLeft size={15} aria-hidden="true" /> Back to SARTÉ</Link></section>;
}
