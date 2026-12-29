"use client";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);
type Undo = () => void;

type Fiber = { alternate: Fiber | null; return: Fiber | null; flags: number };
/**
 * True once React has finished taking an element over from the server's HTML. Touching text before that would break the page.
 * React marks the element while it is still working, and the parts it has not finished carry a flag (2 or 4096), as in React's own getNearestMountedFiber.
 */
const taken = (el: Element) => {
  const key = Object.keys(el).find((k) => k.startsWith("__reactFiber$"));
  if (!key) return false;
  for (let f = (el as unknown as Record<string, Fiber | null>)[key]; f; f = f.return) if (!f.alternate && f.flags & 4098) return false;
  return true;
};
const make = (name: string, text = "") => { const s = document.createElement("span"); s.className = name; s.textContent = text; return s; };
function words(el: Element) {
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, (n) => (n.nodeValue?.trim() && !n.parentElement?.closest(".sr-only, svg") ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT));
  const found: Text[] = [];
  while (walk.nextNode()) found.push(walk.currentNode as Text);
  return found;
}
/** Splits text for an animation. React's own text nodes stay in place, emptied, and get their words back afterwards. */
function split(el: Element, by: "word" | "letter" | "digit") {
  const parts: HTMLElement[] = [], undo: Undo[] = [];
  for (const node of words(el)) {
    const text = node.nodeValue!, added: Node[] = [];
    for (const piece of text.split(/(\s+)/)) {
      if (!piece) continue;
      if (/^\s+$/.test(piece)) { added.push(document.createTextNode(piece)); continue; }
      const word = make("split-word");
      if (by === "word") { const inner = make("split-in", piece); word.append(inner); parts.push(inner); }
      else { word.classList.toggle("is-plain", by === "letter"); for (const c of piece) { const s = make(by === "digit" ? "split-in" : "", c); word.append(s); parts.push(s); } }
      added.push(word);
    }
    node.nodeValue = "";
    node.before(...added);
    undo.push(() => { for (const a of added) (a as ChildNode).remove(); if (node.nodeValue === "") node.nodeValue = text; });
  }
  return { parts, undo: () => undo.splice(0).forEach((u) => u()) };
}

/** Runs once, when the element is properly on screen. Anything already scrolled past is left alone. */
function onSight(el: Element, run: Undo): Undo {
  const watch = new IntersectionObserver(([e]) => { if (e.isIntersecting) { watch.disconnect(); run(); } }, { rootMargin: el.getBoundingClientRect().top < innerHeight ? "0px" : "0px 0px -9% 0px" });
  watch.observe(el);
  return () => watch.disconnect();
}
/** A window that is covered or in the background stops drawing. Whatever is on screen still ends up right, on time. */
function atLatest(el: Element, ms: number, finish: Undo): Undo {
  if (el.getBoundingClientRect().top >= innerHeight) return () => {};
  const timer = setTimeout(finish, ms);
  return () => clearTimeout(timer);
}
const past = (el: Element) => el.getBoundingClientRect().bottom < 0;

/** Words, or the digits of a price, climb into place one after another. */
function rise(el: HTMLElement, by: "word" | "digit"): Undo {
  if (past(el)) return () => {};
  const { parts, undo } = split(el, by);
  // Words arrive in thread gold and settle into their own colour.
  const own = parts.map((p) => getComputedStyle(p).color), big = by === "word";
  gsap.set(parts, { yPercent: 135, rotate: big ? 10 : 0, ...(big && { color: "#c7aa83" }) });
  let tween: gsap.core.Tween | undefined;
  const stop = onSight(el, () => { tween = gsap.to(parts, { yPercent: 0, rotate: 0, ...(big && { color: (i: number) => own[i] }), duration: big ? 1.7 : 1.1, ease: "power4.out", stagger: big ? 0.15 : 0.08, onComplete: undo }); });
  const end = () => { stop(); tween?.kill(); undo(); }, off = atLatest(el, 4600, end);
  return () => { off(); end(); };
}
/** Typed out letter by letter behind a caret. The space is kept from the start, so nothing jumps. */
function type(el: HTMLElement): Undo {
  if (past(el)) return () => {};
  const { parts, undo } = split(el, "letter"), at = { n: 0 };
  for (const p of parts) p.style.opacity = "0";
  let shown = 0, tween: gsap.core.Tween | undefined, rest: gsap.core.Tween | undefined;
  const stop = onSight(el, () => {
    tween = gsap.to(at, { n: parts.length, duration: Math.min(4, 0.3 + parts.length * 0.075), ease: "none", delay: 0.15,
      onUpdate: () => { const n = Math.floor(at.n); if (n === shown) return; parts[shown - 1]?.classList.remove("caret"); for (; shown < n; shown++) parts[shown].style.opacity = "1"; parts[n - 1]?.classList.add("caret"); },
      onComplete: () => { rest = gsap.delayedCall(1.3, undo); } });
  });
  const end = () => { stop(); tween?.kill(); rest?.kill(); undo(); }, off = atLatest(el, 7000, end);
  return () => { off(); end(); };
}
/** Words darken as they are scrolled through, at reading pace. */
function light(el: HTMLElement): Undo {
  if (past(el)) return () => {};
  const { parts, undo } = split(el, "word");
  const tween = gsap.fromTo(parts, { opacity: 0.16 }, { opacity: 1, ease: "none", stagger: 0.1, scrollTrigger: { trigger: el, start: "top 90%", end: "clamp(bottom 58%)", scrub: 0.4, onLeave: () => { tween.scrollTrigger?.kill(); tween.kill(); undo(); } } });
  return () => { tween.scrollTrigger?.kill(); tween.kill(); undo(); };
}
/** Figures count up to the real one, keeping its commas, decimals and leading zeros. */
function count(el: HTMLElement): Undo {
  if (past(el)) return () => {};
  const jobs = words(el).filter((n) => /\d/.test(n.nodeValue!)).map((node) => ({ node, text: node.nodeValue!, last: node.nodeValue! }));
  const at = { n: 0 };
  const draw = (n: number) => { for (const j of jobs) {
    if (j.node.nodeValue !== j.last) continue;
    j.node.nodeValue = j.last = n === 1 ? j.text : j.text.replace(/\d[\d,]*(\.\d+)?/g, (m, dec?: string) => {
      const v = Number(m.replaceAll(",", "")) * n, d = dec ? dec.length - 1 : 0;
      return m.startsWith("0") && !dec ? String(Math.round(v)).padStart(m.length, "0") : v.toLocaleString("en-IN", { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: m.includes(",") });
    });
  } };
  draw(0);
  let tween: gsap.core.Tween | undefined;
  const stop = onSight(el, () => { tween = gsap.to(at, { n: 1, duration: 2.4, ease: "power3.out", onUpdate: () => draw(at.n), onComplete: () => draw(1) }); });
  const end = () => { stop(); tween?.kill(); draw(1); }, off = atLatest(el, 3400, end);
  return () => { off(); end(); };
}
/** Ties a style to how far something has travelled through the window, from 0 to 1. It gets its own layer only while it is moving, so the browser need not repaint it. */
function travel(el: HTMLElement, trigger: Element, draw: (n: number) => void, start = "top bottom", end = "bottom top"): Undo {
  const at = { n: 0 };
  const tween = gsap.to(at, { n: 1, ease: "none", onUpdate: () => draw(at.n), scrollTrigger: { trigger, start, end, scrub: 1, onToggle: (s) => { el.style.willChange = s.isActive ? "translate" : ""; } } });
  draw(0);
  return () => { tween.scrollTrigger?.kill(); tween.kill(); el.style.willChange = ""; };
}
/** Pieces that float for ever rest while they are off the screen. */
function rest(el: HTMLElement): Undo {
  const watch = new IntersectionObserver(([e]) => el.toggleAttribute("data-rest", !e.isIntersecting), { rootMargin: "80px" });
  watch.observe(el);
  return () => { watch.disconnect(); el.removeAttribute("data-rest"); };
}
function tiles(grid: HTMLElement): Undo {
  if (past(grid)) return () => {};
  const tween = gsap.fromTo(grid.children, { clipPath: "inset(100% 0% 0% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 1.7, ease: "power4.out", stagger: 0.18, clearProps: "clipPath", scrollTrigger: { trigger: grid, start: "top 85%", once: true } });
  return () => { tween.scrollTrigger?.kill(); tween.revert(); };
}

const HEADINGS = ".section-pad h2, .feature-copy h2, .visit-copy h2, .about-story-overlay p, .contact-info-block h2, main h2.text-2xl";
const acts: [string, (el: HTMLElement) => Undo][] = [
  ["main h1", (el) => { const held = getComputedStyle(el).opacity === "0"; const undo = held ? rise(el, "word") : () => {}; el.dataset.split = ""; return undo; }],
  [HEADINGS, (el) => rise(el, "word")],
  ["main .eyebrow, .hero-description, .feature-copy p:not(.eyebrow), .detail-caption, .closing-serif, .image-side-note", type],
  [".intro-copy .body-copy, .about-philosophy-copy .body-copy, .details-heading .body-copy, .visit-copy .body-copy, .heading-aside p, .availability-note, .review-content blockquote", light],
  [".review-more, .collection-row-number, .review-card-rating > span:first-child, .page-count, .hero-image-caption span:last-child, .hero-bottom-note span:last-child, .feature-index, [data-count]", count],
  ["main .price, .contact-info-block a[href^='tel:']", (el) => rise(el, "digit")],
  [".image-frame:not(.feature-image) img, .lookbook-tile img", (el) => travel(el, el.parentElement!, (n) => { el.style.translate = `0 ${((n - 0.5) * 16).toFixed(2)}%`; })],
  [".detail-image-main, .story-card-2", (el) => travel(el, el, (n) => { el.style.translate = `0 ${((0.5 - n) * 90).toFixed(1)}px`; })],
  [".story-card-1 .story-image, .story-card-3 .story-image, .intro-image", (el) => travel(el, el, (n) => { el.style.rotate = `${((0.5 - n) * 3).toFixed(2)}deg`; })],
  [".band", (el) => travel(el, el, (n) => { gsap.set(el.firstElementChild, { skewX: (0.5 - n) * 26 }); })],
  [".detail-image-secondary", (el) => travel(el, el, (n) => { el.style.translate = `0 ${((0.5 - n) * 250).toFixed(1)}px`; })],
  [".feature-editorial", (el) => travel(el, el, (n) => { el.style.clipPath = n === 1 ? "" : `inset(${((1 - n) * 13).toFixed(2)}% ${((1 - n) * 20).toFixed(2)}%)`; }, "top bottom", "top 18%")],
  [".hero-copy", (el) => travel(el, el.parentElement!, (n) => { el.style.translate = `0 ${(n * -150).toFixed(1)}px`; el.style.opacity = String(1 - n * 0.9); }, "top top", "bottom 25%")],
  [".lookbook-grid", tiles],
  [".motes, .paisleys, .hero-image", rest],
];

/** Plays the site's movement on whatever page is showing. It changes nothing for anyone who asks their device for less motion. */
export function Stage() {
  const path = usePathname();
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const seen = new WeakSet<Element>(), undo: Undo[] = [];
    let frame = 0, wait: ReturnType<typeof setTimeout>;
    const scan = () => {
      if (document.hidden) { document.addEventListener("visibilitychange", scan, { once: true }); return; }
      let later = false;
      for (const [selector, act] of acts) for (const el of document.querySelectorAll<HTMLElement>(selector)) {
        if (seen.has(el)) continue;
        if (!taken(el)) { later = true; continue; }
        seen.add(el); undo.push(act(el));
      }
      if (later) { clearTimeout(wait); wait = setTimeout(scan, 60); }
    };
    scan();
    const watch = new MutationObserver(() => { cancelAnimationFrame(frame); frame = requestAnimationFrame(scan); });
    const main = document.getElementById("main");
    if (main) watch.observe(main, { childList: true, subtree: true });
    void document.fonts.ready.then(() => ScrollTrigger.refresh());

    // Buttons lean towards the pointer, and photographs tilt under it.
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    let held: HTMLElement | null = null;
    const drop = () => { if (held) { held.style.translate = ""; held.style.transform = ""; held = null; } };
    const media = document.querySelector<HTMLElement>(".hero-media-motion");
    const move = (e: PointerEvent) => {
      if (media && scrollY < innerHeight) media.style.translate = `${((0.5 - e.clientX / innerWidth) * 34).toFixed(1)}px ${((0.5 - e.clientY / innerHeight) * 20).toFixed(1)}px`;
      const el = (e.target as Element).closest?.<HTMLElement>(".button, .header-enquire, .round-arrow, .story-image, .product-photo, .group") ?? null;
      const on = el?.classList.contains("group") ? el.querySelector<HTMLElement>(".product-photo") : el;
      if (on !== held) { drop(); held = on; }
      if (!on) return;
      const box = on.getBoundingClientRect(), x = (e.clientX - box.left) / box.width - 0.5, y = Math.max(-0.5, Math.min(0.5, (e.clientY - box.top) / box.height - 0.5));
      if (on.matches(".story-image, .product-photo")) on.style.transform = `perspective(900px) rotateX(${(-y * 10).toFixed(2)}deg) rotateY(${(x * 12).toFixed(2)}deg)`;
      else on.style.translate = `${(x * 22).toFixed(1)}px ${(y * 16).toFixed(1)}px`;
    };
    if (fine) { document.addEventListener("pointermove", move, { passive: true }); document.documentElement.addEventListener("pointerleave", drop); }
    return () => { clearTimeout(wait); cancelAnimationFrame(frame); watch.disconnect(); document.removeEventListener("visibilitychange", scan); document.removeEventListener("pointermove", move); document.documentElement.removeEventListener("pointerleave", drop); drop(); undo.forEach((u) => u()); };
  }, [path]);
  return null;
}

/** The photograph of the piece flies up to the bag. Called only once the store has accepted it. */
export function flyToBag(from: Element | null) {
  const photo = from?.closest("dialog")?.querySelector("img") ?? document.querySelector("main img"), bag = document.querySelector(".shop-tool:last-child");
  if (!photo || !bag || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const a = photo.getBoundingClientRect(), b = bag.getBoundingClientRect(), w = Math.min(220, a.width), h = w * 1.25;
  const x = a.left + (a.width - w) / 2, y = Math.max(20, Math.min(innerHeight - h - 20, a.top + (a.height - h) / 2));
  const copy = photo.cloneNode() as HTMLImageElement;
  copy.removeAttribute("id"); copy.alt = ""; copy.className = "flying"; copy.popover = "manual";
  copy.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px`;
  document.body.append(copy); copy.showPopover();
  const dx = b.left + b.width / 2 - x - w / 2, dy = b.top + b.height / 2 - y - h / 2;
  copy.animate([{ transform: "none", opacity: 1 }, { transform: `translate(${dx * 0.45}px, ${dy * 0.75}px) scale(0.55) rotate(-14deg)`, opacity: 1, offset: 0.55 }, { transform: `translate(${dx}px, ${dy}px) scale(0.06) rotate(24deg)`, opacity: 0.4 }], { duration: 1400, easing: "cubic-bezier(0.5, 0, 0.2, 1)" }).finished.finally(() => copy.remove());
}
