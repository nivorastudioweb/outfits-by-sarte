"use client";
import { useState } from "react";
import { formatPaise } from "@/lib/money";

type Day = { day: string; total: number; orders: number };
const months = new Intl.DateTimeFormat("en-IN", { month: "short", year: "numeric", timeZone: "UTC" });
const daily = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
const compact = (paise: number) => { const r = paise / 100; return r >= 100000 ? `₹${+(r / 100000).toFixed(2)}L` : r >= 1000 ? `₹${+(r / 1000).toFixed(1)}K` : `₹${Math.round(r)}`; };

/** Paid sales per day. One measure, one colour; the same numbers are in the table underneath. */
export function SalesChart({ days, monthly }: { days: Day[]; monthly?: boolean }) {
  const short = monthly ? months : daily;
  const [on, setOn] = useState<number | null>(null);
  const peak = Math.max(...days.map((d) => d.total));
  if (!peak) return <p className="text-sm text-muted">No paid orders in these dates. Sales appear here as soon as the first payment arrives.</p>;
  const step = [1, 2, 2.5, 5, 10].map((m) => m * 10 ** Math.floor(Math.log10(peak / 3))).find((s) => s * 3 >= peak) ?? peak / 3;
  const top = Math.ceil(peak / step) * step;
  const W = 720, H = 220, left = 52, band = (W - left) / days.length, width = Math.min(18, band * 0.72), every = Math.ceil(days.length / 5);
  const y = (v: number) => H - (v / top) * (H - 14);
  return (
    <div>
      <div className="relative">
        <svg viewBox={`0 0 ${W} ${H + 26}`} className="block w-full" role="img" aria-label={`Paid sales from ${short.format(new Date(days[0].day))} to ${short.format(new Date(days[days.length - 1].day))}. The best day was ${formatPaise(peak)}. The table below lists them all.`} onMouseLeave={() => setOn(null)}>
          {Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step).map((v) => <g key={v}><line x1={left} x2={W} y1={y(v)} y2={y(v)} stroke="var(--color-line)" strokeWidth="1" /><text x={left - 8} y={y(v) + 4} textAnchor="end" fontSize="11" fill="var(--color-muted)">{compact(v)}</text></g>)}
          {days.map((d, i) => { const x = left + i * band + (band - width) / 2, h = H - y(d.total), r = Math.min(4, h); return (
            <g key={d.day} onMouseEnter={() => setOn(i)}>
              <rect x={left + i * band} y={0} width={band} height={H} fill="transparent" />
              {d.total > 0 && <path className="chart-bar" style={{ animationDelay: `${Math.round((i / days.length) * 400)}ms` }} d={`M${x} ${H}V${H - h + r}Q${x} ${H - h} ${x + r} ${H - h}H${x + width - r}Q${x + width} ${H - h} ${x + width} ${H - h + r}V${H}Z`} fill="var(--color-wine)" opacity={on === null || on === i ? 1 : 0.45} />}
              {(i % every === Math.min(1, every - 1)) && <text x={i === days.length - 1 ? W : x + width / 2} y={H + 18} textAnchor={i === days.length - 1 ? "end" : "middle"} fontSize="11" fill="var(--color-muted)">{short.format(new Date(d.day))}</text>}
            </g>); })}
        </svg>
        {on !== null && <div className="pointer-events-none absolute top-0 z-10 bg-ink px-3 py-2 text-xs text-white" style={{ left: `${((left + (on + 0.5) * band) / W) * 100}%`, transform: `translateX(${on > days.length / 2 ? "-105%" : "5%"})` }}><strong className="block text-sm">{formatPaise(days[on].total)}</strong>{short.format(new Date(days[on].day))}, {days[on].orders} {days[on].orders === 1 ? "order" : "orders"}</div>}
      </div>
      <details className="mt-3"><summary className="link inline-block list-none py-2 text-sm">Show as a table</summary><table className="table mt-2"><thead><tr><th scope="col">{monthly ? "Month" : "Day"}</th><th scope="col" className="num">Orders</th><th scope="col" className="num">Sales</th></tr></thead><tbody>{days.filter((d) => d.orders).map((d) => <tr key={d.day}><td>{short.format(new Date(d.day))}</td><td className="num">{d.orders}</td><td className="num">{formatPaise(d.total)}</td></tr>)}</tbody></table></details>
    </div>
  );
}
