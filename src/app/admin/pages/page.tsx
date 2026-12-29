import Link from "next/link";
import { PageHead, Pill } from "@/components/admin/ui";
import { requireStaff } from "@/lib/auth";
import { asUser } from "@/lib/db";
export const metadata = { title: "Policies" };
export default async function Pages() {
  const viewer = await requireStaff("manager");
  const rows = await asUser(viewer.id, (tx) => tx`select slug, title, published, body <> '' as written from public.pages order by title`);
  return <><PageHead title="Policies" note="Drafts have [CONFIRM: …] wherever only you know the answer. Fill those in, then publish. Each one joins the footer when it is published." /><ul className="divide-y divide-line border border-line bg-white">{rows.map((r) => <li key={r.slug}><Link prefetch={false} href={`/admin/pages/${r.slug}`} className="flex min-h-16 items-center justify-between gap-6 px-5 hover:underline"><span>{r.title}</span><Pill status={r.published ? "published" : "draft"} label={r.published ? undefined : r.written ? "Draft" : "Not written"} /></Link></li>)}</ul></>;
}
