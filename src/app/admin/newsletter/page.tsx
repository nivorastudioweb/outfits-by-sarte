import { Empty, PageHead, Scroll } from "@/components/admin/ui";
import { requireStaff } from "@/lib/auth";
import { asUser } from "@/lib/db";
import { formatDay } from "@/lib/format";
export const metadata = { title: "Newsletter" };
export default async function Newsletter() {
  const viewer = await requireStaff("manager");
  const rows = await asUser(viewer.id, (tx) => tx`select id, email, created_at, count(*) over ()::int as total from public.newsletter_subscribers where unsubscribed_at is null order by created_at desc limit 100`);
  return <><PageHead title="Newsletter" note={`${rows[0]?.total ?? 0} people have asked for news. Export the list to use it in your email tool. Anyone who unsubscribes leaves it at once.`}>{rows.length > 0 && <a href="/api/admin/newsletter" download className="btn">Export as CSV</a>}</PageHead>
    {rows.length ? <Scroll label="Latest subscribers"><table className="table"><thead><tr><th scope="col">Email</th><th scope="col">Joined</th></tr></thead><tbody>{rows.map((r) => <tr key={r.id}><td>{r.email}</td><td>{formatDay(r.created_at)}</td></tr>)}</tbody></table></Scroll> : <Empty>Nobody has signed up yet.</Empty>}</>;
}
