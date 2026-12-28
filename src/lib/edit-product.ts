import "server-only";
import type { EditProduct } from "@/components/admin/product-form";
import { asUser } from "./db";

const rupees = (paise: number | null) => (paise === null ? "" : String(paise / 100));

export async function loadProduct(userId: string, id: string | null) {
  return asUser(userId, async (tx) => {
    const categories = await tx<{ id: string; name: string }[]>`select id, name from public.categories order by sort, name`;
    const collections = await tx<{ id: string; name: string }[]>`select id, name from public.collections order by sort, name`;
    let product: EditProduct | null = { id: "", name: "", slug: "", summary: "", description: "", fabric_care: "", category_id: "", price: "", sale_price: "", status: "draft", featured: false, seo_title: "", seo_description: "", collections: [], images: [], variants: [] };
    let version = "new", recent = false;
    if (id) {
      const [p] = await tx`select *, updated_at > now() - interval '4 seconds' as recent from public.products where id = ${id}`;
      if (!p) product = null;
      else {
        const images = await tx`select url, alt, color from public.product_images where product_id = ${id} order by sort`;
        const variants = await tx`select * from public.product_variants where product_id = ${id} order by sort`;
        const inCollections = await tx`select collection_id from public.collection_products where product_id = ${id}`;
        recent = p.recent;
        version = new Date(p.updated_at).toISOString();
        product = { id: p.id, name: p.name, slug: p.slug, summary: p.summary, description: p.description, fabric_care: p.fabric_care, category_id: p.category_id ?? "", price: rupees(p.price_paise), sale_price: rupees(p.sale_price_paise), status: p.status, featured: p.featured, seo_title: p.seo_title, seo_description: p.seo_description,
          collections: inCollections.map((c) => c.collection_id), images: images.map((i) => ({ url: i.url, alt: i.alt, color: i.color })),
          variants: variants.map((v) => ({ id: v.id, sku: v.sku, size: v.size, color: v.color, color_hex: v.color_hex, price: rupees(v.price_paise), stock: String(v.stock), loaded: v.stock, low_stock_at: String(v.low_stock_at), active: v.active })) };
      }
    }
    return { product, version, recent, categories: [...categories], collections: [...collections] };
  });
}
