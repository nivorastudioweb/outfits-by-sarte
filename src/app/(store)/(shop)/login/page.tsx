import Link from "next/link";
import { redirect } from "next/navigation";
import { SignInForm } from "@/components/forms";
import { Narrow } from "@/components/narrow";
import { getViewer, safeNext } from "@/lib/auth";
import { pageMeta } from "@/lib/seo";
export const metadata = pageMeta({ title: "Sign in", description: "Sign in to your Outfits by SARTÉ account.", path: "/login", index: false });
const reasons: Record<string, string> = { wishlist: "Sign in to save pieces to your wishlist.", expired: "That link has expired or was already used. Sign in, or request a new link." };
export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string; why?: string }> }) {
  const q = await searchParams, next = safeNext(q.next);
  if (await getViewer()) redirect(next);
  return <Narrow title="Sign in" intro={reasons[q.why ?? ""]}><SignInForm next={next} /><p className="mt-10 border-t border-line pt-6">New here? <Link className="link" href={`/register?next=${encodeURIComponent(next)}`}>Create an account</Link></p></Narrow>;
}
