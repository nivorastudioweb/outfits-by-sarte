import { Breadcrumbs } from "@/components/breadcrumbs";
import { getContent, getPage, whatsappUrl } from "@/lib/content";
import { Markdown } from "@/lib/markdown";
import { pageMeta } from "@/lib/seo";
export const generateMetadata = () => pageMeta({ title: "Size guide", description: "How to find your size at Outfits by SARTÉ.", path: "/size-guide" });
export default async function SizeGuide() {
  const [page, { settings }] = await Promise.all([getPage("size-guide"), getContent()]);
  return <div className="wrap pt-8"><Breadcrumbs trail={[{ name: "Size guide", path: "/size-guide" }]} /><h1 className="mt-6 text-3xl">Size guide</h1>
    <div className="prose mt-10">{page?.body ? <Markdown text={page.body} /> : <><p className="text-lg">Tell us the piece you like and your bust, waist, hip and height. We will tell you which size to choose.</p><p><a className="btn no-underline!" href={whatsappUrl(settings.store.whatsapp, "Hello, could you help me choose a size?")} target="_blank" rel="noreferrer">Ask for sizing help</a></p></>}</div></div>;
}
