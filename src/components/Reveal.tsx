"use client";

import { useEffect, useRef, type ReactNode } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

export function Reveal({ children, className = "", delay = 0, mode = "content" }: { children: ReactNode; className?: string; delay?: number; mode?: "content" | "image" }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const context = gsap.context(() => {
      if (mode === "image") {
        gsap.fromTo(element, { clipPath: "inset(0 0 100% 0)", y: 16 }, {
          clipPath: "inset(0 0 0% 0)",
          y: 0,
          duration: 0.9,
          clearProps: "clipPath",
          delay,
          ease: "power3.out",
          scrollTrigger: { trigger: element, start: "top 88%", once: true },
        });
      } else {
        gsap.fromTo(element, { y: 22, autoAlpha: 0 }, {
          y: 0,
          autoAlpha: 1,
          duration: 0.75,
          delay,
          ease: "power2.out",
          scrollTrigger: { trigger: element, start: "top 87%", once: true },
        });
      }
    }, element);
    return () => context.revert();
  }, [delay, mode]);

  return <div className={className} ref={ref}>{children}</div>;
}

export function HeroMotion({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = ref.current;
    if (!element || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const visual = element.querySelector<HTMLElement>("[data-hero-visual]");
    const copy = element.querySelectorAll<HTMLElement>("[data-hero-copy]");
    const media = element.querySelector<HTMLElement>(".hero-media-motion");
    const context = gsap.context(() => {
      const timeline = gsap.timeline({ defaults: { ease: "power3.out" } });
      if (visual) timeline.fromTo(visual, { clipPath: "inset(5% 0 0 0)", scale: 1.035, autoAlpha: 0.6 }, { clipPath: "inset(0% 0 0 0)", scale: 1, autoAlpha: 1, duration: 1.1 }, 0);
      timeline.fromTo(copy, { y: 12, autoAlpha: 0.92 }, { y: 0, autoAlpha: 1, duration: 0.55, stagger: 0.08 }, 0.05);
      if (visual && media && window.matchMedia("(min-width: 761px)").matches) {
        gsap.fromTo(media, { yPercent: -2 }, {
          yPercent: 4,
          ease: "none",
          scrollTrigger: { trigger: visual, start: "top top", end: "bottom top", scrub: 0.55 },
        });
      }
    }, element);
    return () => context.revert();
  }, []);
  return <div ref={ref}>{children}</div>;
}

export function EditorialFeature({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const section = ref.current;
    if (!section || window.matchMedia("(prefers-reduced-motion: reduce)").matches || window.matchMedia("(max-width: 760px)").matches) return;

    const image = section.querySelector<HTMLElement>(".feature-image img");
    if (!image) return;

    const context = gsap.context(() => {
      gsap.fromTo(image, { scale: 1.035 }, {
        scale: 1.105,
        ease: "none",
        scrollTrigger: { trigger: section, start: "top bottom", end: "bottom top", scrub: 0.7 },
      });
    }, section);

    return () => context.revert();
  }, []);

  return <section className="feature-editorial" ref={ref}>{children}</section>;
}
