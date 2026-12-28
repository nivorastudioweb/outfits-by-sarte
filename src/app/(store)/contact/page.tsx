import { Breadcrumbs } from "@/components/breadcrumbs";
import { ContactForm } from "@/components/forms";
import { directionsUrl, getContent, whatsappUrl } from "@/lib/content";
import { pageMeta } from "@/lib/seo";
export const metadata = pageMeta({ title: "Contact the boutique", description: "Visit, call or message Outfits by SARTÉ in Rajbagh, Srinagar. Get directions or send a question about a piece or an order.", path: "/contact" });
export default async function Contact({ searchParams }: { searchParams: Promise<{ order?: string }> }) {
  const [{ settings: { store } }, { order }] = await Promise.all([getContent(), searchParams]);
  return (
    <div className="wrap pt-8"><Breadcrumbs trail={[{ name: "Contact", path: "/contact" }]} /><h1 className="mt-6 text-3xl">Contact the boutique</h1>
      <div className="mt-12 grid gap-16 lg:grid-cols-2">
        <div><h2 className="mb-6 text-2xl">Send a message</h2><ContactForm order={typeof order === "string" ? order.slice(0, 40) : ""} /></div>
        <div className="grid content-start gap-8"><div><h2 className="text-2xl">Visit</h2><address className="mt-3 max-w-md not-italic">{store.address}</address>{store.hours && <p className="mt-3 whitespace-pre-line">{store.hours}</p>}<p className="mt-3"><a className="link" href={directionsUrl(store.address)} target="_blank" rel="noreferrer">Get directions</a></p></div>
          <div><h2 className="text-2xl">Call or message</h2><p className="mt-3"><a className="link" href={`tel:${store.phone.replace(/\s/g, "")}`}>{store.phone}</a></p><p className="mt-2"><a className="link" href={whatsappUrl(store.whatsapp, "Hello, I have a question for Outfits by SARTÉ.")} target="_blank" rel="noreferrer">Message on WhatsApp</a></p>{store.email && <p className="mt-2"><a className="link" href={`mailto:${store.email}`}>{store.email}</a></p>}</div>
          <iframe title="Map of the area around the boutique" className="aspect-[4/3] w-full border-0 bg-plaster" loading="lazy" referrerPolicy="no-referrer-when-downgrade" src={`https://www.google.com/maps?q=${encodeURIComponent(`Outfits by SARTÉ, ${store.address}`)}&output=embed`} /></div>
      </div></div>
  );
}
