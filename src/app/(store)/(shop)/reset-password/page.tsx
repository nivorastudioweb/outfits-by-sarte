import { redirect } from "next/navigation";
import { ResetForm } from "@/components/forms";
import { Narrow } from "@/components/narrow";
import { getViewer } from "@/lib/auth";
import { pageMeta } from "@/lib/seo";
export const metadata = pageMeta({ title: "New password", description: "Choose a new password.", path: "/reset-password", index: false });
export default async function Reset() { if (!(await getViewer())) redirect("/forgot-password"); return <Narrow title="New password" intro="Your other devices will be signed out."><ResetForm /></Narrow>; }
