import { ProductForm } from "@/components/admin/product-form";
import { PageHead } from "@/components/admin/ui";
import { requireStaff } from "@/lib/auth";
import { loadProduct } from "@/lib/edit-product";
export const metadata = { title: "Add a piece" };
export default async function NewProduct() {
  const viewer = await requireStaff("manager");
  const { product, categories, collections } = await loadProduct(viewer.id, null);
  return <><PageHead title="Add a piece" back={["/admin/products", "All products"]} /><ProductForm product={product!} categories={categories} collections={collections} /></>;
}
