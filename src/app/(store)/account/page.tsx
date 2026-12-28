import { OrderList } from "@/components/order-list";
import { ProfileForm } from "@/components/forms";
import { requireViewer } from "@/lib/auth";
export default async function Account({ searchParams }: { searchParams: Promise<{ changed?: string }> }) {
  const [viewer, { changed }] = await Promise.all([requireViewer("/account"), searchParams]);
  return <><h1 className="text-3xl">Hello{viewer.name && `, ${viewer.name.split(" ")[0]}`}</h1>{changed === "password" && <p role="status" className="mt-5 border-l-2 border-ok pl-4">Your password is changed.</p>}
    <section className="mt-12"><h2 className="mb-4 text-xl">Recent orders</h2><OrderList userId={viewer.id} limit={3} /></section><section className="mt-14"><h2 className="mb-6 text-xl">Your details</h2><ProfileForm name={viewer.name} phone={viewer.phone} email={viewer.email} /></section></>;
}
