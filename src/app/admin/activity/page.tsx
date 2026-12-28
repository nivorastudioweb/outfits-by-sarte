import { Empty, PageHead, pageNumber, Pager, Panel, readQuery, Scroll, type Query } from "@/components/admin/ui";
import { requireStaff } from "@/lib/auth";
import { asUser } from "@/lib/db";
import { formatMoment } from "@/lib/format";
export const metadata = { title: "Activity" };
const SIZE = 50;
export default async function Activity({ searchParams }: { searchParams: Query }) {
  const viewer = await requireStaff("manager"), { page: p } = await readQuery(searchParams, ["page"]), page = pageNumber(p);
  const { rows, emails } = await asUser(viewer.id, async (tx) => ({
    rows: await tx`select a.*, p.email, count(*) over ()::int as total from public.audit_log a left join public.profiles p on p.id = a.actor_id order by a.id desc limit ${SIZE} offset ${(page - 1) * SIZE}`,
    emails: await tx`select e.*, o.number from public.email_log e left join public.orders o on o.id = e.order_id where e.status <> 'sent' order by e.id desc limit 10`,
  }));
  return (
    <>
      <PageHead title="Activity" note="Who changed what in this panel." />
      {rows.length ? <Scroll label="Activity"><table className="table"><thead><tr><th scope="col">When</th><th scope="col">Who</th><th scope="col">Change</th><th scope="col">Details</th></tr></thead><tbody>{rows.map((r) => <tr key={r.id}><td className="whitespace-nowrap">{formatMoment(r.created_at)}</td><td>{r.email ?? "Removed account"}</td><td>{r.action.replace(/_/g, " ")}, {r.entity.replace(/_/g, " ")}</td><td className="text-xs text-muted">{Object.entries(r.detail as Record<string, unknown>).map(([k, v]) => `${k}: ${v}`).join(", ")}</td></tr>)}</tbody></table></Scroll> : <Empty>Nothing yet.</Empty>}
      <Pager page={page} total={rows[0]?.total ?? 0} size={SIZE} path="/admin/activity" query={{}} />
      {emails.length > 0 && <div className="mt-8"><Panel title="Emails that were not sent"><ul className="grid gap-2 text-sm">{emails.map((e) => <li key={e.id}>{formatMoment(e.created_at)}: {e.template} email for {e.number ?? "an order"}. {e.status === "not_configured" ? "Email is not set up." : e.error}</li>)}</ul></Panel></div>}
    </>
  );
}
