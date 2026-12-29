import { setStaff } from "@/actions/admin";
import { ActionForm } from "@/components/admin/form";
import { PageHead, Panel } from "@/components/admin/ui";
import { Field } from "@/components/forms";
import { requireStaff } from "@/lib/auth";
import { asUser } from "@/lib/db";
export const metadata = { title: "Staff" };
const Roles = () => <><option value="delivery">Delivery</option><option value="support">Support</option><option value="manager">Manager</option><option value="owner">Owner</option></>;
export default async function Staff() {
  const viewer = await requireStaff("owner");
  const rows = await asUser(viewer.id, (tx) => tx`select s.user_id, s.role, p.email, p.full_name from public.staff s join public.profiles p on p.id = s.user_id order by s.role desc, p.email`);
  return (
    <>
      <PageHead title="Staff" note="Delivery sees only the parcels given to them, on a page for their phone. Support handles orders, messages and reviews. Managers also edit products, content and settings, and send refunds. Owners also manage staff." />
      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <Panel title="People with access"><ul className="divide-y divide-line">{rows.map((r) => <li key={r.user_id} className="flex flex-wrap items-start justify-between gap-4 py-4"><span>{r.full_name || r.email}<span className="block text-sm text-muted">{r.email}</span></span><div className="flex flex-wrap items-start gap-3"><ActionForm key={r.role} action={setStaff} hidden={{ email: r.email }} button="Change" buttonClass="btn btn-line btn-sm" className="flex flex-wrap items-center gap-2"><select name="role" aria-label={`Role of ${r.email}`} className="input min-h-11! w-36!" defaultValue={r.role}><Roles /></select></ActionForm><ActionForm action={setStaff} hidden={{ email: r.email, role: "none" }} button="Remove" buttonClass="btn btn-danger btn-sm" className="grid gap-2" confirm={`Remove admin access for ${r.email}?`} /></div></li>)}</ul></Panel>
        <Panel title="Give someone access"><ActionForm action={setStaff} button="Give access" className="grid gap-4"><Field label="Email" name="email" type="email" hint="They need an account on the site first." /><Field label="Role" as="select" name="role" defaultValue="support"><Roles /></Field></ActionForm></Panel>
      </div>
    </>
  );
}
