import { unsubscribe } from "@/actions/account";
import { Narrow } from "@/components/narrow";
import { pageMeta } from "@/lib/seo";
export const generateMetadata = () => pageMeta({ title: "Unsubscribe", description: "Leave the newsletter.", path: "/unsubscribe", index: false });
export default async function Unsubscribe({ searchParams }: { searchParams: Promise<{ token?: string; done?: string }> }) {
  const { token, done } = await searchParams;
  if (done || !token) return <Narrow title={done ? "You have left the list" : "Unsubscribe"}><p>{done ? "We will not send you the newsletter again." : "Open this page from the link in one of our emails."}</p></Narrow>;
  return <Narrow title="Leave the newsletter?"><form action={unsubscribe}><input type="hidden" name="token" value={token} /><button className="btn">Unsubscribe</button></form></Narrow>;
}
