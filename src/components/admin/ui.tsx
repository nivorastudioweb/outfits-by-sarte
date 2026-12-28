import Link from "next/link";
import type { ReactNode } from "react";
import { statusLabel } from "@/lib/format";

export function PageHead({ title, note, children, back }: { title: string; note?: ReactNode; children?: ReactNode; back?: [string, string] }) {
  return (
    <div className="mb-8">
      {back && <p className="mb-3 text-sm"><Link href={back[0]} className="link">{back[1]}</Link></p>}
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4"><div className="min-w-0"><h1 className="text-[2.5rem] leading-none tracking-[-0.03em]">{title}</h1>{note && <p className="mt-3 max-w-2xl text-sm text-muted">{note}</p>}</div>{children}</div>
    </div>
  );
}
export function Panel({ title, children, action, id }: { title: string; children: ReactNode; action?: ReactNode; id?: string }) {
  return <section id={id} className="min-w-0 border border-line bg-white p-5 md:p-7"><div className="mb-5 flex items-baseline justify-between gap-4"><h2 className="text-xl">{title}</h2>{action}</div>{children}</section>;
}
const tones: Record<string, string> = {
  awaiting_payment: "bg-mist", confirmed: "bg-wine text-white", processing: "bg-champagne", shipped: "bg-champagne", delivered: "bg-ok text-white", cancelled: "bg-paper text-muted",
  paid: "bg-ok text-white", failed: "bg-red text-white", published: "bg-ok text-white", pending: "bg-champagne", open: "bg-wine text-white", in_progress: "bg-champagne", approved: "bg-ok text-white",
};
export function Pill({ status, label }: { status: string; label?: string }) {
  return <span className={`inline-block px-2 py-0.5 text-xs whitespace-nowrap ${tones[status] ?? "bg-paper"}`}>{label ?? statusLabel[status] ?? status}</span>;
}
export function Empty({ children }: { children: ReactNode }) {
  return <p className="border border-line bg-white p-7 text-muted">{children}</p>;
}
/** Tables scroll sideways inside their own box on small screens. */
export function Scroll({ children, label }: { children: ReactNode; label: string }) {
  return <div className="overflow-x-auto border border-line bg-white px-5" tabIndex={0} role="region" aria-label={label}>{children}</div>;
}
export function Pager({ page, total, size, path, query }: { page: number; total: number; size: number; path: string; query: Record<string, string> }) {
  const pages = Math.ceil(total / size);
  if (pages <= 1) return null;
  const to = (n: number) => `${path}?${new URLSearchParams({ ...query, page: String(n) })}`;
  return <nav aria-label="Pages" className="mt-6 flex items-center gap-5 text-sm">{page > 1 && <Link className="btn btn-line btn-sm" href={to(page - 1)}>Previous</Link>}<span>Page {page} of {pages}</span>{page < pages && <Link className="btn btn-line btn-sm" href={to(page + 1)}>Next</Link>}</nav>;
}
export type Query = Promise<Record<string, string | string[] | undefined>>;
export async function readQuery(query: Query, keys: string[]) {
  const q = await query;
  return Object.fromEntries(keys.map((k) => [k, typeof q[k] === "string" ? (q[k] as string).slice(0, 100) : ""]).filter(([, v]) => v)) as Record<string, string>;
}
export const pageNumber = (v?: string) => Math.min(5000, Math.max(1, Number.parseInt(v ?? "", 10) || 1));
