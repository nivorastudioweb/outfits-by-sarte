import Link from "next/link";
import { PageHead } from "@/components/admin/ui";
import { requireStaff } from "@/lib/auth";
import { contentTypes } from "@/lib/content-types";
export const metadata = { title: "Content" };
export default async function Content() {
  await requireStaff("manager");
  return <><PageHead title="Content" note="What visitors read and see. Changes appear on the site straight away." /><ul className="grid gap-px border border-line bg-line md:grid-cols-2">{Object.entries(contentTypes).map(([key, t]) => <li key={key} className="bg-white"><Link prefetch={false} href={`/admin/content/${key}`} className="group block h-full p-6"><h2 className="text-xl group-hover:underline">{t.label}</h2><p className="mt-2 text-sm text-muted">{t.note}</p></Link></li>)}</ul></>;
}
