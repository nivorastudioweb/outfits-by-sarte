import { notFound } from "next/navigation";
import { AddressForm } from "@/components/forms";
import { requireViewer } from "@/lib/auth";
import { asUser } from "@/lib/db";
export default async function EditAddress({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const v = await requireViewer(`/account/addresses/${id}`);
  if (id === "new") return <><h1 className="mb-8 text-3xl">New address</h1><AddressForm /></>;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [a] = await asUser(v.id, (tx) => tx`select id, full_name, phone, line1, line2, city, state, pincode, is_default::text from public.addresses where id = ${id} and user_id = ${v.id}`);
  if (!a) notFound();
  return <><h1 className="mb-8 text-3xl">Edit address</h1><AddressForm address={{ ...a } as unknown as React.ComponentProps<typeof AddressForm>["address"]} /></>;
}
