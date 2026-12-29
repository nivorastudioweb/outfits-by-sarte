import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteContent, saveContent } from "@/actions/admin";
import { ActionForm } from "@/components/admin/form";
import { ImageField } from "@/components/admin/image";
import { PageHead } from "@/components/admin/ui";
import { Field } from "@/components/forms";
import { isId } from "@/lib/admin";
import { requireStaff } from "@/lib/auth";
import { contentTypes } from "@/lib/content-types";
import { asUser } from "@/lib/db";
export const metadata = { title: "Edit content" };
export default async function EditContent({ params }: { params: Promise<{ type: string; id: string }> }) {
  const viewer = await requireStaff("manager"), { type, id } = await params;
  const t = Object.hasOwn(contentTypes, type) ? contentTypes[type] : notFound();
  const fresh = id === "new";
  if (!fresh && !isId(id)) notFound();
  const { row, products } = await asUser(viewer.id, async (tx) => ({
    row: fresh ? { active: true } as Record<string, unknown> : (await tx`select * from public.${tx(t.table)} where id = ${id}`)[0],
    products: t.table === "collections" ? await tx`select p.id, p.name, p.status, exists (select 1 from public.collection_products cp where cp.product_id = p.id and cp.collection_id = ${fresh ? null : id}) as inside from public.products p where p.status <> 'archived' order by p.name` : null,
  }));
  if (!row) notFound();
  const title = fresh ? `Add a ${t.singular}` : String(row[t.title] || `Edit ${t.singular}`).replace(/\n/g, " ");
  return (
    <>
      <PageHead title={title} back={[`/admin/content/${type}`, t.label]}>{t.view && !fresh && !!row.active && <Link prefetch={false} href={t.view + row.slug} target="_blank" className="link text-sm">See it on the site</Link>}</PageHead>
      <ActionForm action={saveContent} hidden={{ type, id: fresh ? "" : id }} button="Save" className="grid max-w-2xl gap-6">
        {t.fields.map((f) => {
          const v = row[f.name], label = f.required || f.kind === "check" ? f.label : `${f.label} (optional)`;
          if (f.kind === "check") return <label key={f.name} className="check"><input type="checkbox" name={f.name} defaultChecked={!!v} />{f.label}</label>;
          if (f.kind === "image") return <ImageField key={f.name} name={f.name} label={label} value={(v as string) ?? ""} hint={f.hint} />;
          if (f.kind === "select") return <Field key={f.name} label={f.label} as="select" name={f.name} defaultValue={v == null ? "" : String(v)} hint={f.hint}>{f.required && fresh && <option value="">Choose</option>}{f.options!.map(([value, text]) => <option key={value} value={value}>{text}</option>)}</Field>;
          return <Field key={f.name} label={label} as={f.kind === "textarea" ? "textarea" : "input"} name={f.name} type={f.kind === "date" ? "date" : undefined} maxLength={f.max} inputMode={f.kind === "number" ? "numeric" : f.kind === "money" ? "decimal" : undefined} defaultValue={v == null ? "" : f.kind === "date" ? new Date(v as string).toISOString().slice(0, 10) : f.kind === "money" ? String(Number(v) / 100) : String(v)} hint={f.hint} />;
        })}
        {products && <fieldset className="grid gap-2"><legend className="mb-2 text-sm font-medium">Pieces in this collection</legend>{products.map((p) => <label key={p.id} className="check"><input type="checkbox" name="products" value={p.id} defaultChecked={p.inside} />{p.name}{p.status === "draft" && <span className="text-muted">draft</span>}</label>)}</fieldset>}
      </ActionForm>
      {!fresh && <section className="mt-12 max-w-2xl border-t border-line pt-6"><p className="mb-4 text-sm text-muted">To take it off the site for now, untick the last box above instead.</p><ActionForm action={deleteContent} hidden={{ type, id }} button={`Delete this ${t.singular}`} pending="Deleting…" buttonClass="btn btn-danger btn-sm" className="grid gap-3" confirm={`Delete “${title}”? This cannot be undone.`} /></section>}
    </>
  );
}
