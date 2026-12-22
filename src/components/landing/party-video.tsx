"use client";

import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { PARTY_ALT } from "./party-alt";

/** What the page looks like now: the person may have chosen the theme by hand. */
const isDark = () => getComputedStyle(document.documentElement).colorScheme === "dark";

/**
 * The moment when a Plan is settled, filmed in the app. It is only downloaded when it comes into view,
 * and it waits for a tap when the person asked for less motion.
 */
export function PartyVideo() {
  const ref = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const video = ref.current;
    if (!video || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Out of sight it stops by itself. What the person paused stays paused.
    let stoppedHere = true;
    const watcher = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          if (stoppedHere) void play(video);
        } else {
          stoppedHere = !video.paused || !video.src;
          video.pause();
        }
      },
      { threshold: 0.4 },
    );
    watcher.observe(video);
    return () => watcher.disconnect();
  }, []);

  return (
    <div className="relative">
      <video
        ref={ref}
        aria-label={PARTY_ALT}
        poster="/landing/fiesta.webp"
        width={600}
        height={1298}
        muted
        loop
        playsInline
        preload="none"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        className="block h-auto w-full"
      />
      <button
        type="button"
        onClick={() => {
          const video = ref.current;
          if (!video) return;
          if (video.paused) void play(video);
          else video.pause();
        }}
        className="yq-press yq-needs-script absolute top-4 right-4 grid size-11 place-items-center rounded-full bg-deep text-on-brand focus-visible:outline-cream"
      >
        {playing ? (
          <Pause aria-hidden className="size-5" />
        ) : (
          <Play aria-hidden className="size-5" />
        )}
        <span className="sr-only">{playing ? "Pausar el video" : "Ver el video"}</span>
      </button>
    </div>
  );
}

async function play(video: HTMLVideoElement) {
  if (!video.src) video.src = `/landing/fiesta-${isDark() ? "dark" : "light"}.mp4`;
  // The browser may refuse, for example to save battery: the still picture stays.
  await video.play().catch(() => {});
}
