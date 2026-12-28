import Link from "next/link";
import { notFound } from "next/navigation";
import { savePage } from "@/actions/admin";
import { ActionForm } from "@/components/admin/form";
import { PageHead } from "@/components/admin/ui";
import { Field } from "@/components/forms";
import { requireStaff } from "@/lib/auth";
import { asUser } from "@/lib/db";
export const metadata = { title: "Edit policy" };
export default async function EditPage({ params }: { params: Promise<{ slug: string }> }) {
  const viewer = await requireStaff("manager"), { slug } = await params;
  const [p] = await asUser(viewer.id, (tx) => tx`select * from public.pages where slug = ${slug}`);
  if (!p) notFound();
  return <><PageHead title={p.title} back={["/admin/pages", "All policies"]}>{p.published && <Link prefetch={false} href={slug === "size-guide" ? "/size-guide" : `/policies/${slug}`} target="_blank" className="link text-sm">See it on the site</Link>}</PageHead>
    <ActionForm action={savePage} hidden={{ slug }} button="Save" className="grid max-w-3xl gap-5"><Field label="Title" name="title" defaultValue={p.title} maxLength={120} /><div className="[&_textarea]:min-h-96"><Field label="Text" as="textarea" name="body" defaultValue={p.body} hint="Leave a blank line between paragraphs. Start a line with ## for a heading or - for a list. For a table, put | between columns." /></div><label className="check"><input type="checkbox" name="published" defaultChecked={p.published} />Published</label></ActionForm></>;
}
