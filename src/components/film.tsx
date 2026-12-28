"use client";
import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";

/** Loads only when it is about to be seen, and stays still for people who prefer less motion. */
export function Film({ src, poster, label }: { src: string; poster: string; label: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const held = useRef(false);
  useEffect(() => {
    const video = ref.current;
    if (!video || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const watch = new IntersectionObserver(([entry]) => { if (entry.isIntersecting && !held.current) void video.play().catch(() => {}); else video.pause(); }, { threshold: 0.35 });
    watch.observe(video);
    return () => watch.disconnect();
  }, []);
  const toggle = () => { const v = ref.current!; if (v.paused) { held.current = false; void v.play(); } else { held.current = true; v.pause(); } };
  return (
    <div className="relative bg-plaster">
      <video ref={ref} src={src} poster={poster} preload="none" muted loop playsInline aria-label={label} className="aspect-[4/5] w-full object-cover" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} />
      <button type="button" className="icon-btn absolute right-0 bottom-0 bg-white" onClick={toggle} aria-label={playing ? "Pause film" : "Play film"}>{playing ? <Pause size={18} /> : <Play size={18} />}</button>
    </div>
  );
}
