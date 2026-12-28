import { notFound } from "next/navigation";
import { OrderView } from "@/components/order-view";
import { orderByToken } from "@/lib/orders";
export const metadata = { title: "Your order", robots: { index: false, follow: false }, referrer: "no-referrer" as const };
export default async function OrderPage({ params }: { params: Promise<{ token: string }> }) {
  const order = (await orderByToken((await params).token)) ?? notFound();
  return <div className="wrap pt-14"><OrderView order={order} /></div>;
}
