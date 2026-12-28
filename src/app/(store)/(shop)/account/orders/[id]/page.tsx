import { notFound } from "next/navigation";
import { CancelForm, ReviewForm } from "@/components/forms";
import { OrderView } from "@/components/order-view";
import { requireViewer } from "@/lib/auth";
import { asUser } from "@/lib/db";
import { orderByToken } from "@/lib/orders";
export default async function AccountOrder({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const viewer = await requireViewer(`/account/orders/${id}`);
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { own, reviewed } = await asUser(viewer.id, async (tx) => ({ own: (await tx`select access_token from public.orders where id = ${id} and user_id = ${viewer.id}`)[0], reviewed: await tx`select product_id from public.reviews where user_id = ${viewer.id}` }));
  const order = own ? await orderByToken(own.access_token) : null;
  if (!order) notFound();
  const toReview = order.status === "delivered" ? order.items.filter((i, n, all) => i.product_id && !reviewed.some((r) => r.product_id === i.product_id) && all.findIndex((x) => x.product_id === i.product_id) === n) : [];
  return <OrderView order={order}>{toReview.map((i) => <ReviewForm key={i.id} productId={i.product_id!} product={i.name} name={viewer.name} />)}{order.status === "confirmed" && <CancelForm id={order.id} paid={order.payment_status === "paid"} />}</OrderView>;
}
