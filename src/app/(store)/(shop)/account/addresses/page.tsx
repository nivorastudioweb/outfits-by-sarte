import Link from "next/link";
import { removeAddress } from "@/actions/account";
import { requireViewer } from "@/lib/auth";
import { asUser } from "@/lib/db";
export default async function Addresses() {
  const v = await requireViewer("/account/addresses");
  const list = await asUser(v.id, (tx) => tx`select * from public.addresses where user_id = ${v.id} order by is_default desc, created_at`);
  return <><h1 className="text-3xl">Addresses</h1><ul className="mt-8 grid gap-5 md:grid-cols-2">{list.map((a) => <li key={a.id} className="flex flex-col border border-line p-6"><p className="font-medium">{a.full_name}{a.is_default && <span className="font-normal text-muted">, main address</span>}</p><address className="mt-1 not-italic">{[a.line1, a.line2].filter(Boolean).join(", ")}<br />{a.city} {a.pincode}<br />{a.state}<br />{a.phone}</address><div className="mt-auto flex gap-6 pt-5 text-sm"><Link className="link py-1" href={`/account/addresses/${a.id}`}>Edit</Link><form action={removeAddress}><input type="hidden" name="id" value={a.id} /><button className="link py-1">Remove</button></form></div></li>)}</ul>{!list.length && <p className="text-muted">No saved addresses yet.</p>}<Link href="/account/addresses/new" className="btn mt-8">Add an address</Link></>;
}
