import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Empty, PageHead } from "@/components/admin/ui";
import { requireStaff } from "@/lib/auth";
import { contentTypes } from "@/lib/content-types";
import { asUser } from "@/lib/db";
export const metadata = { title: "Content" };
export default async function ContentList({ params }: { params: Promise<{ type: string }> }) {
  const viewer = await requireStaff("manager"), { type } = await params;
  const t = Object.hasOwn(contentTypes, type) ? contentTypes[type] : notFound();
  const rows = await asUser(viewer.id, (tx) => tx`select * from public.${tx(t.table)} order by ${tx(t.order)}`);
  const options = Object.fromEntries(t.fields.flatMap((f) => f.options ?? []));
  return (
    <>
      <PageHead title={t.label} note={t.note} back={["/admin/content", "All content"]}><Link prefetch={false} href={`/admin/content/${type}/new`} className="btn">Add a {t.singular}</Link></PageHead>
      {rows.length ? <ul className="divide-y divide-line border border-line bg-white">{rows.map((r) => <li key={r.id}><Link prefetch={false} href={`/admin/content/${type}/${r.id}`} className="flex min-h-16 items-center gap-5 px-5 py-3 hover:underline">{"image" in r && <span className="relative block h-14 w-11 flex-none bg-paper">{r.image && <Image src={r.image} alt="" fill sizes="3rem" className="object-cover" />}</span>}<span className="min-w-0 flex-1"><span className="block font-medium">{String(r[t.title] || "Untitled").replace(/\n/g, " ")}</span>{t.detail && <span className="block truncate text-sm text-muted">{options[r[t.detail]] ?? r[t.detail]}</span>}</span>{!r.active && <span className="text-sm text-muted">Hidden</span>}</Link></li>)}</ul> : <Empty>Nothing here yet.</Empty>}
    </>
  );
}
