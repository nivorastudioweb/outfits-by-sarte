"use client";
import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);
const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const paths = [
  "M-20 74 C 180 20, 330 118, 520 74 S 700 10, 760 58 S 690 128, 660 78 S 860 34, 1010 74 S 1290 116, 1460 60",
  "M1460 66 C 1250 118, 1110 22, 930 70 S 640 122, 470 68 S 190 26, -20 78",
  "M-20 60 C 210 122, 380 14, 600 66 S 930 126, 1120 62 S 1350 26, 1460 80",
];
/** A line of running stitch sewn across the seam between two sections as the page is scrolled. */
export function Stitch({ line = 0 }: { line?: 0 | 1 | 2 }) {
  const ref = useRef<HTMLDivElement>(null), id = `stitch-${line}`;
  useEffect(() => {
    const box = ref.current, mask = box?.querySelector<SVGPathElement>(".stitch-mask"), needle = box?.querySelector<SVGGElement>(".stitch-needle");
    if (!box || !mask || !needle || still()) return;
    const length = mask.getTotalLength(), at = { n: 0 };
    const draw = () => {
      const p = mask.getPointAtLength(at.n * length), q = mask.getPointAtLength(Math.min(length, at.n * length + 2));
      mask.style.strokeDashoffset = String(length * (1 - at.n));
      needle.setAttribute("transform", `translate(${p.x} ${p.y}) rotate(${(Math.atan2(q.y - p.y, q.x - p.x) * 180) / Math.PI})`);
    };
    mask.style.strokeDasharray = String(length); draw();
    const tween = gsap.to(at, { n: 0.985, ease: "none", onUpdate: draw, scrollTrigger: { trigger: box, start: "top 92%", end: "top 22%", scrub: 1 } });
    return () => { tween.scrollTrigger?.kill(); tween.kill(); mask.style.strokeDasharray = ""; mask.style.strokeDashoffset = ""; };
  }, []);
  return (
    <div ref={ref} className="stitch" aria-hidden="true">
      <svg viewBox="0 0 1440 140" preserveAspectRatio="xMidYMid slice">
        <mask id={id} maskUnits="userSpaceOnUse" x="-40" y="-20" width="1520" height="180"><path className="stitch-mask" d={paths[line]} /></mask>
        <path className="stitch-line" d={paths[line]} mask={`url(#${id})`} />
        <g className="stitch-needle" transform="translate(-200 0)"><path d="M0 -1.8 L34 -1 L46 0 L34 1 L0 1.8 Q-3 0 0 -1.8Z" /></g>
      </svg>
    </div>
  );
}

/** A thread runs along the top while the next page loads, and the new page fades in. */
export function PageThread() {
  const path = usePathname(), bar = useRef<HTMLDivElement>(null), first = useRef(true);
  useLayoutEffect(() => {
    if (first.current) { first.current = false; return; }
    if (bar.current?.dataset.state === "going") bar.current.dataset.state = "done";
    if (!still()) document.getElementById("main")?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 380, easing: "ease-out" });
  }, [path]);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const click = (e: MouseEvent) => {
      const a = (e.target as Element).closest?.("a");
      if (!a || e.button || e.metaKey || e.ctrlKey || e.shiftKey || a.target || a.hasAttribute("download") || a.origin !== location.origin || a.pathname === location.pathname || !bar.current) return;
      bar.current.dataset.state = "";
      void bar.current.offsetWidth;
      bar.current.dataset.state = "going";
      clearTimeout(timer);
      timer = setTimeout(() => { if (bar.current?.dataset.state === "going") bar.current.dataset.state = "done"; }, 10000);
    };
    document.addEventListener("click", click);
    return () => { clearTimeout(timer); document.removeEventListener("click", click); };
  }, []);
  return <><div className="read-thread" aria-hidden="true" /><div ref={bar} className="thread-bar" aria-hidden="true" /></>;
}

/** A ring of running stitch that trails the pointer and opens over anything that can be pressed. The real pointer stays. */
export function ThreadRing() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const ring = ref.current;
    if (!ring || still() || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const x = gsap.quickTo(ring, "x", { duration: 0.9, ease: "power3" }), y = gsap.quickTo(ring, "y", { duration: 0.9, ease: "power3" });
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      if (!ring.dataset.on) { gsap.set(ring, { x: e.clientX, y: e.clientY }); ring.dataset.on = "1"; }
      x(e.clientX); y(e.clientY);
      const target = e.target as Element;
      ring.dataset.on = target.closest?.("input, textarea, select") ? "0" : target.closest?.("a, button, label, summary") ? "2" : "1";
    };
    const leave = () => { delete ring.dataset.on; };
    document.addEventListener("pointermove", move, { passive: true }); document.documentElement.addEventListener("pointerleave", leave);
    return () => { document.removeEventListener("pointermove", move); document.documentElement.removeEventListener("pointerleave", leave); gsap.killTweensOf(ring); };
  }, []);
  return <div ref={ref} className="thread-ring" aria-hidden="true"><svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="21" /></svg></div>;
}

/** A band of names that drifts by and quickens with the scroll. It rests under the pointer. */
export function Band({ words }: { words: string[] }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = ref.current;
    if (!box || still()) return;
    const drift = gsap.to(box.firstElementChild, { xPercent: -50, duration: 44, ease: "none", repeat: -1, paused: true });
    const watch = ScrollTrigger.create({ trigger: box, start: "top bottom", end: "bottom top", onToggle: (s) => drift.paused(!s.isActive),
      onUpdate: (s) => { gsap.killTweensOf(drift, "timeScale"); drift.timeScale(1 + Math.min(7, Math.abs(s.getVelocity()) / 260)); gsap.to(drift, { timeScale: 1, duration: 1.2 }); } });
    drift.paused(!watch.isActive);
    const rest = () => drift.pause(), go = () => drift.play();
    box.addEventListener("pointerenter", rest); box.addEventListener("pointerleave", go);
    return () => { box.removeEventListener("pointerenter", rest); box.removeEventListener("pointerleave", go); watch.kill(); gsap.killTweensOf(drift); drift.kill(); };
  }, []);
  if (words.length < 2) return null;
  const row = Array.from({ length: Math.ceil(10 / words.length) }, () => words).flat();
  return <div ref={ref} className="band" aria-hidden="true"><div>{[0, 1].map((half) => <span key={half}>{row.map((w, i) => <span key={i}>{w}<i /></span>)}</span>)}</div></div>;
}
