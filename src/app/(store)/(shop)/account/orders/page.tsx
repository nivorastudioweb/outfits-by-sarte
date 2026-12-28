import { OrderList } from "@/components/order-list";
import { requireViewer } from "@/lib/auth";
export default async function Orders() { const v = await requireViewer("/account/orders"); return <><h1 className="mb-8 text-3xl">Orders</h1><OrderList userId={v.id} limit={100} /></>; }
