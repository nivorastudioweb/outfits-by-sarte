import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { asUser, service } from "./db";
import { currentUser } from "./session";

export type StaffRole = "delivery" | "support" | "manager" | "owner";
export type Viewer = { id: string; email: string; name: string; phone: string; role: StaffRole | null };
const rank: Record<StaffRole, number> = { delivery: 0, support: 1, manager: 2, owner: 3 };
export const allows = (role: StaffRole | null, min: StaffRole) => role !== null && rank[role] >= rank[min];

/** The signed-in person, checked with Neon Auth on every request. */
export const getViewer = cache(async (): Promise<Viewer | null> => {
  const user = await currentUser();
  if (!user) return null;
  const find = () => asUser(user.id, (tx) => tx`
    select p.email, p.full_name as name, p.phone, s.role
    from public.profiles p left join public.staff s on s.user_id = p.id where p.id = ${user.id}`);
  let [row] = await find();
  if (row?.email !== user.email) {
    await service()`select private.ensure_profile(${user.id})`;
    [row] = await find();
  }
  return row ? { id: user.id, email: row.email, name: row.name, phone: row.phone, role: row.role } : null;
});

export async function requireViewer(next: string): Promise<Viewer> {
  return (await getViewer()) ?? redirect(`/login?next=${encodeURIComponent(next)}`);
}

/** For admin pages. Someone without the role gets a 404, so the panel does not advertise itself. */
export async function requireStaff(min: StaffRole = "support"): Promise<Viewer & { role: StaffRole }> {
  const viewer = await getViewer();
  if (!viewer) redirect(`/login?next=${min === "delivery" ? "/delivery" : "/admin"}`);
  // A delivery person has one screen of their own.
  if (viewer.role === "delivery" && min !== "delivery") redirect("/delivery");
  if (!allows(viewer.role, min)) notFound();
  return viewer as Viewer & { role: StaffRole };
}

/** For admin actions. The database checks the role again through row-level security. */
export async function staffAction(min: StaffRole): Promise<Viewer & { role: StaffRole }> {
  const viewer = await getViewer();
  if (!viewer || !allows(viewer.role, min)) throw new Error("You do not have permission to do this.");
  return viewer as Viewer & { role: StaffRole };
}

/** Only ever redirect to a path on this site. */
export function safeNext(value: unknown, fallback = "/account"): string {
  return typeof value === "string" && /^\/(?![/\\])[^\s\\]*$/.test(value) ? value : fallback;
}
