"use client";

import { useEffect, useRef, useState } from "react";

export function HeroMedia() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const compactViewport = window.matchMedia("(max-width: 760px)");
    if (reducedMotion.matches || compactViewport.matches) return;

    video.src = "/videos/sarte-film-one.mp4";
    video.load();
    void video.play().catch(() => setPlaying(false));

    return () => {
      video.pause();
      video.removeAttribute("src");
      video.load();
    };
  }, []);

  return (
    <video
      ref={videoRef}
      className={`hero-video${playing ? " is-playing" : ""}`}
      autoPlay
      muted
      loop
      playsInline
      preload="none"
      poster="/images/teal-velvet.png"
      aria-hidden="true"
      onPlaying={() => setPlaying(true)}
      onError={() => setPlaying(false)}
    />
  );
}
