import Link from "next/link";
import { saveSettings } from "@/actions/admin";
import { ActionForm } from "@/components/admin/form";
import { PageHead, Panel } from "@/components/admin/ui";
import { Field } from "@/components/forms";
import { requireStaff } from "@/lib/auth";
import type { Settings } from "@/lib/content";
import { asUser } from "@/lib/db";
import { env } from "@/lib/env";
export const metadata = { title: "Settings" };
const Section = ({ name, children }: { name: string; children: React.ReactNode }) => <ActionForm action={saveSettings} hidden={{ section: name }} button="Save" className="grid gap-5">{children}</ActionForm>;
export default async function SettingsPage() {
  const viewer = await requireStaff("manager");
  const [{ s }] = await asUser(viewer.id, (tx) => tx<{ s: Settings }[]>`select jsonb_object_agg(key, value) as s from public.settings`);
  const keys = env.razorpay, live = keys?.keyId.startsWith("rzp_live");
  return (
    <>
      <PageHead title="Settings" />
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <Panel title="Store"><Section name="store"><Field label="Store name" name="name" defaultValue={s.store.name} /><div className="grid gap-5 sm:grid-cols-2"><Field label="Phone" name="phone" defaultValue={s.store.phone} /><Field label="WhatsApp number" name="whatsapp" defaultValue={s.store.whatsapp} hint="Country code first, no plus sign." /></div><Field label="Email customers can write to" name="email" type="email" defaultValue={s.store.email} /><Field label="Address" as="textarea" name="address" defaultValue={s.store.address} /><Field label="Opening hours" as="textarea" name="hours" defaultValue={s.store.hours} hint="Shown on the contact page and in the footer once filled in." /><Field label="GSTIN" name="gstin" defaultValue={s.store.gstin} hint="Shown in the footer once filled in." /><p className="hint">Currency: Indian rupee. Razorpay, prices and past orders all use it.</p></Section></Panel>
        <div className="grid gap-6">
          <Panel title="Online payment"><p>{keys ? (live ? "Razorpay is connected with live keys." : "Razorpay is connected with test keys. No real money moves.") : "Razorpay is not connected, so customers cannot pay online."}</p><p className="hint mt-2">Keys are kept in the hosting settings, never here. The setup guide lists which ones and how to add the webhook.</p>
            <div className="mt-6 border-t border-line pt-6"><Section name="checkout"><label className="check"><input type="checkbox" name="cod_enabled" defaultChecked={s.checkout.cod_enabled} />Accept cash on delivery, and payment at the boutique for pickup</label></Section></div></Panel>
          <Panel title="Order emails"><p>{env.email ? `Emails are sent from ${env.email.from}.` : "Email is not connected. Orders still work, and customers can follow them on the site."}</p></Panel>
          <Panel title="Delivery"><p>Fees and times are set on each <Link prefetch={false} href="/admin/content/delivery" className="link">delivery method</Link>.</p></Panel>
          <Panel title="Tax"><Section name="tax"><Field label="Rate as a percentage" name="rate" inputMode="decimal" defaultValue={String(s.tax.rate_bps / 100)} hint="Use 0 for no tax. Ask your accountant which rate applies." /><label className="check"><input type="checkbox" name="inclusive" defaultChecked={s.tax.inclusive} />Prices already include this tax</label></Section></Panel>
        </div>
        <Panel title="Announcement"><Section name="announcement"><Field label="Text" name="text" defaultValue={s.announcement.text} maxLength={120} /><Field label="Link (optional)" name="link" defaultValue={s.announcement.link} hint="For example /shop" /><label className="check"><input type="checkbox" name="active" defaultChecked={s.announcement.active} />Show it across the top of every page</label></Section></Panel>
        <Panel title="Home page introduction"><Section name="home"><Field label="Paragraph under “Fashion, thoughtfully discovered”" as="textarea" name="intro" defaultValue={s.home.intro} maxLength={400} /><p className="hint">Photographs and headlines are under <Link prefetch={false} href="/admin/content/banners" className="link">Banners and lookbook</Link>.</p></Section></Panel>
        <Panel title="Google and Bing"><Section name="seo"><p className="hint">Add the site to Google Search Console and Bing Webmaster Tools, choose the HTML tag, and paste it here. This lets you see how people find the shop.</p><Field label="Google tag" name="google" defaultValue={s.seo?.google} /><Field label="Bing tag" name="bing" defaultValue={s.seo?.bing} /></Section></Panel>
        <Panel title="Social links"><Section name="social">{(["instagram", "facebook", "youtube", "pinterest"] as const).map((k) => <Field key={k} label={k[0].toUpperCase() + k.slice(1)} name={k} type="url" defaultValue={s.social[k]} placeholder="https://" />)}<p className="hint">Each one appears in the footer once filled in.</p></Section></Panel>
      </div>
    </>
  );
}
