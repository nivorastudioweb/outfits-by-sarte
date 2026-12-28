import { allows, getViewer } from "@/lib/auth";
import { asUser } from "@/lib/db";

/** Subscribers as a CSV file. Cells that a spreadsheet would run as a formula are made harmless. */
export async function GET() {
  const viewer = await getViewer();
  if (!viewer || !allows(viewer.role, "manager")) return new Response("Not found", { status: 404 });
  const rows = await asUser(viewer.id, (tx) => tx`select email, created_at from public.newsletter_subscribers where unsubscribed_at is null order by created_at`);
  const cell = (v: string) => `"${(/^[=+\-@\t]/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"`;
  const csv = ["email,joined", ...rows.map((r) => `${cell(r.email)},${new Date(r.created_at).toISOString().slice(0, 10)}`)].join("\r\n");
  return new Response(csv, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": 'attachment; filename="sarte-newsletter.csv"', "cache-control": "no-store" } });
}
