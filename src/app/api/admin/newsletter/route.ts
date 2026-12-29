import { allows, getViewer } from "@/lib/auth";
import { csv } from "@/lib/csv";
import { asUser } from "@/lib/db";

export async function GET() {
  const viewer = await getViewer();
  if (!viewer || !allows(viewer.role, "manager")) return new Response("Not found", { status: 404 });
  const rows = await asUser(viewer.id, (tx) => tx`select email, created_at from public.newsletter_subscribers where unsubscribed_at is null order by created_at`);
  return csv([["email", "joined"], ...rows.map((r) => [r.email, new Date(r.created_at).toISOString().slice(0, 10)])], "sarte-newsletter.csv");
}
