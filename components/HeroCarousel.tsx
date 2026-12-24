"use client";
import { useEffect, useRef, useState } from "react";
import Image from "next/image";

export interface HeroSlide {
  image: string;
  alt: string;
}

const INTERVAL_MS = 6000;
const overlay =
  "linear-gradient(135deg, rgba(50,34,20,0.85) 0%, rgba(50,34,20,0.6) 60%, rgba(50,34,20,0.3) 100%)";

/** Background images rotate; the hero content passed as children stays put. */
export default function HeroCarousel({
  slides,
  children,
}: {
  slides: HeroSlide[];
  children: React.ReactNode;
}) {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false); // chosen with the pause button
  const [held, setHeld] = useState(false); // typing in the hero, or pointer on the controls
  const touchX = useRef<number | null>(null);
  const many = slides.length > 1;

  const go = (to: number) => setActive((to + slides.length) % slides.length);

  useEffect(() => {
    if (!many || paused || held) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Restarts after every change, so a manually chosen slide gets its full time.
    const timer = setTimeout(() => setActive((i) => (i + 1) % slides.length), INTERVAL_MS);
    return () => clearTimeout(timer);
  }, [active, many, paused, held, slides.length]);

  const controlClass =
    "pressable w-11 h-11 flex items-center justify-center border-2 border-white/70 text-white bg-black/30 hover:bg-black/60";

  return (
    <section
      className="relative min-h-[85vh] flex items-center overflow-hidden blueprint-grid"
      style={{ backgroundColor: "var(--color-surface-container-low)" }}
      aria-roledescription={many ? "carousel" : undefined}
      aria-label="Highlights"
      onFocus={(e) => e.target.matches(":focus-visible") && setHeld(true)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setHeld(false)}
      onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (!many || touchX.current === null) return;
        const moved = e.changedTouches[0].clientX - touchX.current;
        if (Math.abs(moved) > 50) go(active + (moved < 0 ? 1 : -1));
        touchX.current = null;
      }}
    >
      {slides.map((slide, i) => (
        <div
          key={i}
          className={`absolute inset-0 transition-opacity duration-700 motion-reduce:transition-none ${i === active ? "opacity-100" : "opacity-0"}`}
          aria-hidden={i !== active}
        >
          {slide.image && (
            <Image
              src={slide.image}
              alt={slide.alt}
              fill
              sizes="100vw"
              className="object-cover"
              loading={i === 0 ? "eager" : "lazy"}
              fetchPriority={i === 0 ? "high" : "auto"}
            />
          )}
        </div>
      ))}
      <div className="absolute inset-0" style={{ background: overlay }} />

      <div className={`relative w-full ${many ? "pb-20" : ""}`}>{children}</div>

      {many && (
        <div
          className="absolute bottom-5 left-1/2 -translate-x-1/2 flex items-center gap-3"
          onPointerEnter={(e) => e.pointerType === "mouse" && setHeld(true)}
          onPointerLeave={(e) => e.pointerType === "mouse" && setHeld(false)}
        >
          <button type="button" className={controlClass} onClick={() => go(active - 1)} aria-label="Previous slide">
            <span className="material-symbols-outlined" aria-hidden="true">chevron_left</span>
          </button>
          {slides.map((_, i) => (
            <button key={i} type="button" onClick={() => go(i)} aria-label={`Show slide ${i + 1}`} aria-current={i === active} className="p-2">
              <span className={`block h-2 transition-all ${i === active ? "w-8 bg-[var(--color-warning-orange)]" : "w-2 bg-white/70"}`} />
            </button>
          ))}
          <button type="button" className={controlClass} onClick={() => go(active + 1)} aria-label="Next slide">
            <span className="material-symbols-outlined" aria-hidden="true">chevron_right</span>
          </button>
          <button type="button" className={controlClass} onClick={() => setPaused((p) => !p)} aria-label={paused ? "Play slides" : "Pause slides"}>
            <span className="material-symbols-outlined" aria-hidden="true">{paused ? "play_arrow" : "pause"}</span>
          </button>
        </div>
      )}
    </section>
  );
}
