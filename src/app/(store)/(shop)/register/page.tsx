import Link from "next/link";
import { redirect } from "next/navigation";
import { RegisterForm } from "@/components/forms";
import { Narrow, PracticeNote } from "@/components/narrow";
import { getViewer, safeNext } from "@/lib/auth";
import { pageMeta } from "@/lib/seo";
export const generateMetadata = () => pageMeta({ title: "Create an account", description: "Create an Outfits by SARTÉ account to track orders and save pieces.", path: "/register", index: false });
export default async function Register({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next);
  if (await getViewer()) redirect(next);
  return <Narrow title="Create an account" intro="Follow your orders, keep a wishlist and check out faster."><PracticeNote /><RegisterForm next={next} /><p className="mt-10 border-t border-line pt-6">Already have an account? <Link className="link" href={`/login?next=${encodeURIComponent(next)}`}>Sign in</Link></p></Narrow>;
}
