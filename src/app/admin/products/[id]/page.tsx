import Link from "next/link";
import { notFound } from "next/navigation";
import { copyProduct, deleteProduct } from "@/actions/admin";
import { ActionForm } from "@/components/admin/form";
import { ProductForm } from "@/components/admin/product-form";
import { PageHead, Pill } from "@/components/admin/ui";
import { isId } from "@/lib/admin";
import { requireStaff } from "@/lib/auth";
import { loadProduct } from "@/lib/edit-product";
export const metadata = { title: "Edit piece" };
export default async function EditProductPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> }) {
  const viewer = await requireStaff("manager");
  const [{ id }, { saved }] = await Promise.all([params, searchParams]);
  if (!isId(id)) notFound();
  const { product: p, version, recent, categories, collections } = await loadProduct(viewer.id, id);
  if (!p) notFound();
  const ready = p.variants.map((v) => `${v.id}${v.stock}`).join();
  return (
    <>
      <PageHead title={p.name} back={["/admin/products", "All products"]} note={<Pill status={p.status} />}><div className="flex flex-wrap items-center gap-5"><ActionForm action={copyProduct} hidden={{ id }} button="Make a copy" pending="Copying…" buttonClass="btn btn-line btn-sm" className="grid gap-2" />{p.status === "published" && <Link prefetch={false} href={`/products/${p.slug}`} target="_blank" className="link text-sm">See it on the site</Link>}</div></PageHead>
      <ProductForm key={`${version}${ready}`} justSaved={!!saved || recent} product={p} categories={categories} collections={collections} />
      <section className="mt-10 border-t border-line pt-6"><h2 className="text-xl">Delete this piece</h2><p className="mt-1 mb-4 max-w-xl text-sm text-muted">It leaves the site, every bag and every wishlist for good. Past orders keep their own copy. To take it off sale for now, archive it instead.</p><ActionForm action={deleteProduct} hidden={{ id }} button="Delete piece" pending="Deleting…" buttonClass="btn btn-danger btn-sm" className="grid gap-3" confirm={`Delete “${p.name}”? This cannot be undone.`} /></section>
    </>
  );
}
