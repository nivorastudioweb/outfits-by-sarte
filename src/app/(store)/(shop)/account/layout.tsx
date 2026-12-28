import Link from "next/link";
import { signOut } from "@/actions/account";
export const metadata = { title: "Your account", robots: { index: false } };
const links = [["/account", "Overview"], ["/account/orders", "Orders"], ["/account/wishlist", "Wishlist"], ["/account/addresses", "Addresses"]];
export default function AccountLayout({ children }: { children: React.ReactNode }) {
  return <div className="wrap grid gap-10 pt-14 lg:grid-cols-[12rem_1fr] lg:gap-20"><nav aria-label="Account" className="self-start"><ul className="flex flex-wrap gap-x-6 gap-y-1 lg:grid">{links.map(([url, label]) => <li key={url}><Link href={url} className="block py-2 hover:underline">{label}</Link></li>)}<li><form action={signOut}><button className="py-2 hover:underline">Sign out</button></form></li></ul></nav><div className="min-w-0">{children}</div></div>;
}
