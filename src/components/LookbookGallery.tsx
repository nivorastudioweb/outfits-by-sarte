"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import type { GalleryItem } from "@/lib/content";

export function LookbookGallery({ items, className = "" }: { items: GalleryItem[]; className?: string }) {
  const [index, setIndex] = useState<number | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const startX = useRef<number | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (index !== null && !dialog.open) dialog.showModal();
    if (index === null && dialog.open) dialog.close();
  }, [index]);

  const move = (direction: number) => setIndex((current) => current === null ? null : (current + direction + items.length) % items.length);

  return (
    <>
      <div className={`lookbook-grid ${className}`}>
        {items.map((item, itemIndex) => (
          <button key={item.src} type="button" className={`lookbook-tile tile-${item.shape}`} onClick={() => setIndex(itemIndex)} aria-label={`Open image: ${item.caption}`}>
            <Image src={item.src} alt={item.alt} fill sizes="(max-width: 700px) 50vw, (max-width: 1100px) 33vw, 25vw" />
            <span className="tile-caption">{item.caption}</span>
          </button>
        ))}
      </div>
      <dialog
        className="lightbox"
        ref={dialogRef}
        aria-label="Lookbook image viewer"
        onClose={() => setIndex(null)}
        onClick={(event) => { if (event.target === dialogRef.current) setIndex(null); }}
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft") { event.preventDefault(); move(-1); }
          if (event.key === "ArrowRight") { event.preventDefault(); move(1); }
        }}
        onTouchStart={(event) => { startX.current = event.touches[0]?.clientX ?? null; }}
        onTouchEnd={(event) => {
          if (startX.current === null) return;
          const difference = (event.changedTouches[0]?.clientX ?? startX.current) - startX.current;
          if (Math.abs(difference) > 44) move(difference < 0 ? 1 : -1);
          startX.current = null;
        }}
      >
        {index !== null && (
          <div className="lightbox-content">
            <button className="lightbox-close" type="button" onClick={() => setIndex(null)} aria-label="Close image viewer"><X size={21} /></button>
            <button className="lightbox-arrow lightbox-prev" type="button" onClick={() => move(-1)} aria-label="Previous image"><ChevronLeft size={26} /></button>
            <figure className="lightbox-figure">
              <div className="lightbox-image"><Image src={items[index].src} alt={items[index].alt} fill sizes="90vw" priority /></div>
              <figcaption>{items[index].caption}<span>{String(index + 1).padStart(2, "0")} / {String(items.length).padStart(2, "0")}</span></figcaption>
            </figure>
            <button className="lightbox-arrow lightbox-next" type="button" onClick={() => move(1)} aria-label="Next image"><ChevronRight size={26} /></button>
          </div>
        )}
      </dialog>
    </>
  );
}
