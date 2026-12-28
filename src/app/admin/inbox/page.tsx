import Link from "next/link";
import { answerRequest } from "@/actions/admin";
import { ActionForm } from "@/components/admin/form";
import { Empty, PageHead, pageNumber, Pager, Pill, readQuery, type Query } from "@/components/admin/ui";
import { Field } from "@/components/forms";
import { requireStaff } from "@/lib/auth";
import { asUser } from "@/lib/db";
import { formatMoment } from "@/lib/format";
export const metadata = { title: "Messages" };
const SIZE = 20;
export default async function Inbox({ searchParams }: { searchParams: Query }) {
  const viewer = await requireStaff(), { page: p, ...f } = await readQuery(searchParams, ["status", "page"]), page = pageNumber(p);
  const rows = await asUser(viewer.id, (tx) => tx`select r.*, o.id as order_id, count(*) over ()::int as total from public.support_requests r left join public.orders o on o.number = upper(r.order_number) and lower(o.email) = lower(r.email)
    ${["open", "in_progress", "closed"].includes(f.status) ? tx`where r.status = ${f.status}` : tx``} order by (r.status = 'closed'), r.created_at desc limit ${SIZE} offset ${(page - 1) * SIZE}`);
  return (
    <>
      <PageHead title="Messages" note="Sent from the help page. Reply by email or phone, then record what you did here." />
      <nav aria-label="Filter" className="mb-6 flex flex-wrap gap-5 text-sm">{[["", "All"], ["open", "Open"], ["in_progress", "In progress"], ["closed", "Closed"]].map(([v, l]) => <Link prefetch={false} key={v} href={v ? `/admin/inbox?status=${v}` : "/admin/inbox"} aria-current={(f.status ?? "") === v ? "page" : undefined} className="py-2 hover:underline aria-[current]:border-b aria-[current]:border-wine">{l}</Link>)}</nav>
      {rows.length === 0 ? <Empty>No messages here.</Empty> : <ul className="grid gap-5">{rows.map((r) => <li key={r.id} className="grid gap-6 border border-line bg-white p-5 lg:grid-cols-[1.4fr_1fr] md:p-7">
        <div><p className="flex flex-wrap items-center gap-3"><Pill status={r.status} /><span className="font-medium">{r.name}</span><span className="text-sm text-muted">{formatMoment(r.created_at)}</span></p><p className="mt-4 whitespace-pre-line">{r.message}</p><p className="mt-4 text-sm"><a className="link" href={`mailto:${r.email}?subject=${encodeURIComponent("Your message to Outfits by SARTÉ")}`}>{r.email}</a>{r.phone && <>, <a className="link" href={`tel:${r.phone}`}>{r.phone}</a></>}{r.order_number && <>, {r.order_id ? <Link prefetch={false} className="link" href={`/admin/orders/${r.order_id}`}>{r.order_number}</Link> : `order ${r.order_number}, not found for this email`}</>}</p></div>
        <ActionForm action={answerRequest} hidden={{ id: r.id }} button="Save" buttonClass="btn btn-line btn-sm" className="grid content-start gap-4"><Field label="Status" as="select" name="status" defaultValue={r.status}><option value="open">Open</option><option value="in_progress">In progress</option><option value="closed">Closed</option></Field><Field label="Staff note" as="textarea" name="staff_note" defaultValue={r.staff_note} maxLength={2000} /></ActionForm></li>)}</ul>}
      <Pager page={page} total={rows[0]?.total ?? 0} size={SIZE} path="/admin/inbox" query={f} />
    </>
  );
}
