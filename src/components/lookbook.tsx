"use client";
import Image from "next/image";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRef, useState } from "react";
import { CloseButton, Dialog } from "./dialog";

export function Lookbook({ looks }: { looks: { src: string; alt: string }[] }) {
  const [at, setAt] = useState<number | null>(null);
  const touch = useRef(0);
  const go = (step: number) => setAt((i) => (i === null ? null : (i + step + looks.length) % looks.length));
  return (
    <>
      <ul className="columns-2 gap-4 lg:columns-3 lg:gap-6">{looks.map((l, i) => (
        <li key={l.src} className="mb-4 break-inside-avoid lg:mb-6"><button type="button" onClick={() => setAt(i)} className={`relative block w-full cursor-zoom-in overflow-hidden bg-plaster ${["aspect-[4/5]", "aspect-[3/4]", "aspect-square"][i % 3]}`} aria-label={`Open: ${l.alt}`}><Image src={l.src} alt={l.alt} fill priority={i < 2} sizes="(max-width: 1024px) 50vw, 33vw" className="object-cover" /></button></li>))}</ul>
      <Dialog open={at !== null} onClose={() => setAt(null)} label="Lookbook image" className="sheet sheet-full">
        {at !== null && <div className="flex h-dvh flex-col" onKeyDown={(e) => { if (e.key === "ArrowRight") go(1); if (e.key === "ArrowLeft") go(-1); }} onTouchStart={(e) => { touch.current = e.touches[0].clientX; }} onTouchEnd={(e) => { const d = e.changedTouches[0].clientX - touch.current; if (Math.abs(d) > 48) go(d < 0 ? 1 : -1); }}>
          <div className="flex items-center justify-between px-4 py-2"><p className="text-sm" aria-live="polite">{at + 1} of {looks.length}</p><div className="flex"><button type="button" className="icon-btn" onClick={() => go(-1)} aria-label="Previous image"><ChevronLeft strokeWidth={1.5} /></button><button type="button" className="icon-btn" onClick={() => go(1)} aria-label="Next image"><ChevronRight strokeWidth={1.5} /></button><CloseButton onClick={() => setAt(null)} /></div></div>
          <div className="relative flex-1 bg-mist"><Image src={looks[at].src} alt={looks[at].alt} fill quality={85} sizes="100vw" className="object-contain" /></div></div>}
      </Dialog>
    </>
  );
}
