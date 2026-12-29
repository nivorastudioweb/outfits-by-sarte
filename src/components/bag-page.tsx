"use client";
import Link from "next/link";
import { formatPaise } from "@/lib/money";
import { BagLines } from "./bag";
import { Hanger } from "./graphics";
import { useStore } from "./store";
export function BagPage() {
  const { bag, ready } = useStore();
  return <div className="wrap pt-14"><h1 className="text-3xl">Your bag</h1>
    {!ready ? <div className="mt-10 grid gap-4" aria-busy><div className="skeleton h-32" /><div className="skeleton h-32" /></div> : bag.lines.length === 0 ? <div className="mt-8"><Hanger /><p className="mt-5">Nothing here yet.</p><Link href="/shop" className="btn mt-6">Browse the shop</Link></div> : (
      <div className="mt-8 grid gap-12 lg:grid-cols-[1fr_24rem]"><div className="border-y border-line"><BagLines lines={bag.lines} /></div>
        <aside className="self-start bg-paper p-7"><p className="flex justify-between text-lg"><span>Subtotal</span><span className="tabular-nums">{formatPaise(bag.subtotal)}</span></p><p className="hint mt-2">Delivery is worked out at checkout.</p><Link href="/checkout" className="btn mt-6 w-full">Check out</Link></aside></div>)}</div>;
}
