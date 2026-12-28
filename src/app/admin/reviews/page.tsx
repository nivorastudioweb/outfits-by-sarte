import Link from "next/link";
import { moderateReview } from "@/actions/admin";
import { ActionForm } from "@/components/admin/form";
import { Empty, PageHead, pageNumber, Pager, Pill, readQuery, type Query } from "@/components/admin/ui";
import { requireStaff } from "@/lib/auth";
import { asUser } from "@/lib/db";
import { formatDay } from "@/lib/format";
export const metadata = { title: "Reviews" };
const SIZE = 20;
export default async function Reviews({ searchParams }: { searchParams: Query }) {
  const viewer = await requireStaff(), { page: p } = await readQuery(searchParams, ["page"]), page = pageNumber(p);
  const rows = await asUser(viewer.id, (tx) => tx`select r.*, p.name as product, p.slug, count(*) over ()::int as total from public.reviews r join public.products p on p.id = r.product_id order by (r.status <> 'pending'), r.created_at desc limit ${SIZE} offset ${(page - 1) * SIZE}`);
  return (
    <>
      <PageHead title="Reviews" note="Only customers whose order was delivered can write one. Nothing shows on the site until you approve it." />
      {rows.length === 0 ? <Empty>No reviews yet.</Empty> : <ul className="grid gap-5">{rows.map((r) => <li key={r.id} className="border border-line bg-white p-5 md:p-7"><p className="flex flex-wrap items-center gap-3"><Pill status={r.status} /><Link prefetch={false} href={`/products/${r.slug}`} className="link">{r.product}</Link><span>{r.rating} out of 5</span><span className="text-sm text-muted">{r.author_name}, {formatDay(r.created_at)}</span></p><p className="my-4 max-w-3xl whitespace-pre-line">{r.body}</p><div className="flex gap-3">{r.status !== "approved" && <ActionForm action={moderateReview} hidden={{ id: r.id, status: "approved" }} button="Approve" buttonClass="btn btn-sm" className="grid gap-2" />}{r.status !== "rejected" && <ActionForm action={moderateReview} hidden={{ id: r.id, status: "rejected" }} button={r.status === "approved" ? "Hide" : "Reject"} buttonClass="btn btn-line btn-sm" className="grid gap-2" />}</div></li>)}</ul>}
      <Pager page={page} total={rows[0]?.total ?? 0} size={SIZE} path="/admin/reviews" query={{}} />
    </>
  );
}
