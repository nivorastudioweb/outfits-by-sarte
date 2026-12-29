"use client";

import { useEffect, useRef, useState } from "react";

/** The seconds in which the embroidered name fills the film. The headline stands aside for them. */
const NAME = [7, 11.2];

/**
 * The craft film. Its first frame is the photograph underneath, so that stays in view until the film
 * is really playing, and for good where it cannot play or the visitor asks for less motion or data.
 */
export function HeroMedia() {
  const ref = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const video = ref.current;
    const hero = video?.closest<HTMLElement>(".hero");
    if (!video || !hero) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const phone = window.matchMedia("(max-width: 760px)");
    const saving = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    let small = video.canPlayType('video/mp4; codecs="av01.0.05M.08"') === "probably", visible = true;

    const play = () => { if (video.src && visible) void video.play().catch(() => setPlaying(false)); };
    const load = () => {
      setPlaying(false);
      delete hero.dataset.naming;
      if (still.matches || saving) { video.pause(); video.removeAttribute("src"); video.load(); return; }
      video.src = `/videos/craft-film${phone.matches ? "-phone" : ""}${small ? ".av1" : ""}.mp4`;
      play();
    };
    const fail = () => { setPlaying(false); delete hero.dataset.naming; if (small && video.src) { small = false; load(); } };
    const time = () => { hero.toggleAttribute("data-naming", !video.paused && video.currentTime > NAME[0] && video.currentTime < NAME[1]); };
    const watch = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) play(); else video.pause(); });

    load();
    watch.observe(hero);
    video.addEventListener("error", fail);
    video.addEventListener("timeupdate", time);
    still.addEventListener("change", load);
    phone.addEventListener("change", load);
    return () => {
      watch.disconnect();
      video.removeEventListener("error", fail);
      video.removeEventListener("timeupdate", time);
      still.removeEventListener("change", load);
      phone.removeEventListener("change", load);
      delete hero.dataset.naming;
      video.pause();
      video.removeAttribute("src");
      video.load();
    };
  }, []);

  return <video ref={ref} className={`hero-video${playing ? " is-playing" : ""}`} muted loop playsInline disablePictureInPicture preload="none" tabIndex={-1} aria-hidden="true" onPlaying={() => setPlaying(true)} />;
}
