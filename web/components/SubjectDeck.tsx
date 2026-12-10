"use client";

import { useRef, useState } from "react";

export type DeckSubject = {
  id: string;
  name: string;
  tagline: string;
  image?: string;
  icon: string;
  accent: string;
  accentLight: string;
  comingSoon?: boolean;
  tier?: { emoji: string; label: string } | null;
};

type Props = { subjects: DeckSubject[]; onOpen: (id: string) => void };

function Backdrop({ s, broken, onBroken }: { s: DeckSubject; broken: boolean; onBroken: () => void }) {
  if (s.image && !broken) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={s.image} alt="" draggable={false} onError={onBroken} className="absolute inset-0 w-full h-full object-cover" />
    );
  }
  return (
    <div className="absolute inset-0 flex items-center justify-center" style={{ background: `linear-gradient(155deg, ${s.accentLight}, ${s.accent})` }}>
      <span className="text-8xl drop-shadow">{s.icon}</span>
    </div>
  );
}

// Subject picker. Phones: a full-screen carousel, one subject per screen, native scroll-snap so it
// swipes with the platform's own momentum. Tablets/desktops: a gallery of tall image panels where
// the hovered/focused one expands to show its tagline and call to action. Either way, tapping or
// clicking a subject opens it.
export default function SubjectDeck({ subjects, onOpen }: Props) {
  const [broken, setBroken] = useState<Record<string, boolean>>({});
  const [page, setPage] = useState(0);
  const [active, setActive] = useState(0);
  const scroller = useRef<HTMLDivElement>(null);
  const n = subjects.length;
  if (n === 0) return null;
  const markBroken = (id: string) => setBroken((b) => ({ ...b, [id]: true }));

  // Wraps at both ends so the carousel never dead-ends.
  function goTo(i: number) {
    const el = scroller.current;
    if (!el) return;
    const t = ((i % n) + n) % n;
    el.scrollTo({ left: t * el.clientWidth, behavior: "smooth" });
  }

  // Parallax: the photo drifts slower than the slide and the text fades as a slide leaves, written
  // straight to the DOM in a rAF so swiping stays at 60fps without React re-renders.
  const raf = useRef(0);
  function onScroll(e: React.UIEvent<HTMLDivElement>) {
    const el = e.currentTarget;
    const w = el.clientWidth || 1;
    const left = el.scrollLeft;
    const next = Math.round(left / w);
    if (next !== page) setPage(next);
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(() => {
      Array.from(el.children).forEach((child, i) => {
        const p = (left - i * w) / w; // -1 .. 1, 0 = centred
        if (Math.abs(p) > 1.2) return;
        const bg = child.querySelector<HTMLElement>("[data-parallax]");
        const tx = child.querySelector<HTMLElement>("[data-text]");
        if (bg) bg.style.transform = `translate3d(${p * w * 0.28}px,0,0) scale(1.15)`;
        if (tx) {
          tx.style.transform = `translate3d(${p * -w * 0.12}px,0,0)`;
          tx.style.opacity = String(Math.max(0, 1 - Math.abs(p) * 1.4));
        }
      });
    });
  }

  return (
    <div>
      {/* ---- phones: full-screen story-style carousel ---- */}
      <div className="md:hidden -mx-4 -mt-6 relative select-none">
        <div
          ref={scroller}
          onScroll={onScroll}
          className="flex overflow-x-auto snap-x snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          style={{ height: "calc(100dvh - 7.5rem)", overscrollBehaviorX: "contain", WebkitOverflowScrolling: "touch" }}
        >
          {subjects.map((s, i) => (
            <div
              key={s.id}
              className="relative min-w-full h-full snap-center snap-always overflow-hidden"
              onClick={(e) => {
                // Story-style tap zones: left quarter = back, right quarter = forward, middle = open.
                const r = e.currentTarget.getBoundingClientRect();
                const x = (e.clientX - r.left) / r.width;
                if ((e.target as HTMLElement).closest("[data-cta]")) return;
                if (x < 0.25) goTo(i - 1);
                else if (x > 0.75) goTo(i + 1);
                else if (!s.comingSoon) onOpen(s.id);
              }}
              role="group"
              aria-label={`${s.name}: ${s.tagline}`}
            >
              <div data-parallax className="absolute inset-0 will-change-transform" style={{ transform: "scale(1.15)" }}>
                <Backdrop s={s} broken={!!broken[s.id]} onBroken={() => markBroken(s.id)} />
              </div>
              <div className="absolute inset-0 pointer-events-none" style={{ background: "linear-gradient(to top, rgba(10,8,6,.88) 0%, rgba(10,8,6,.12) 48%, rgba(10,8,6,.35) 100%)" }} />
              {s.tier && (
                <span className="absolute top-12 right-4 w-9 h-9 rounded-full bg-white flex items-center justify-center shadow" title={s.tier.label}>{s.tier.emoji}</span>
              )}
              <div data-text className="absolute inset-x-0 bottom-0 p-6 pb-12 text-white will-change-transform">
                <p className="text-[11px] font-bold tracking-[0.22em] text-white/70 mb-2">{String(i + 1).padStart(2, "0")} / {String(n).padStart(2, "0")}</p>
                <h3 className="font-display text-5xl font-bold leading-[1.02]">{s.name}</h3>
                {s.tagline && <p className="text-white/85 mt-2 text-lg">{s.tagline}</p>}
                <button
                  data-cta
                  onClick={() => !s.comingSoon && onOpen(s.id)}
                  className="mt-6 inline-flex items-center gap-2 rounded-full bg-white text-ink font-semibold px-6 py-3.5 shadow-lg active:scale-95 transition-transform"
                >
                  {s.comingSoon ? "Coming soon" : "Watch trailer ▶"}
                </button>
              </div>
            </div>
          ))}
        </div>
        {/* story-style segmented progress */}
        <div className="absolute top-3 inset-x-3 flex gap-1.5 pointer-events-none" aria-hidden>
          {subjects.map((x, i) => (
            <span key={x.id} className="h-[3px] flex-1 rounded-full overflow-hidden bg-white/35">
              <span className="block h-full bg-white rounded-full transition-all duration-300" style={{ width: i < page ? "100%" : i === page ? "100%" : "0%", opacity: i <= page ? 1 : 0 }} />
            </span>
          ))}
        </div>
      </div>

      {/* ---- tablet / desktop: expanding image panels ---- */}
      <div
        className="hidden md:flex gap-3 outline-none"
        style={{ height: "min(72vh, 640px)", minHeight: 440 }}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") setActive((a) => Math.min(n - 1, a + 1));
          if (e.key === "ArrowLeft") setActive((a) => Math.max(0, a - 1));
        }}
      >
        {subjects.map((s, i) => {
          const on = i === active;
          return (
            <button
              key={s.id}
              onMouseEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
              onClick={() => !s.comingSoon && onOpen(s.id)}
              aria-label={`${s.name}: ${s.tagline}`}
              className="relative overflow-hidden rounded-[28px] text-left transition-[flex] duration-500 ease-out focus-visible:ring-4 focus-visible:ring-black/30"
              style={{ flex: on ? 5 : 1, boxShadow: on ? `0 30px 60px -28px ${s.accent}aa, 0 10px 24px -12px rgba(0,0,0,.3)` : "0 6px 16px -10px rgba(0,0,0,.3)" }}
            >
              <Backdrop s={s} broken={!!broken[s.id]} onBroken={() => markBroken(s.id)} />
              <div className="absolute inset-0 transition-opacity duration-500" style={{ background: "linear-gradient(to top, rgba(10,8,6,.88), rgba(10,8,6,.1) 60%)", opacity: on ? 1 : 0.75 }} />
              {s.tier && on && (
                <span className="absolute top-4 right-4 w-9 h-9 rounded-full bg-white flex items-center justify-center shadow" title={s.tier.label}>{s.tier.emoji}</span>
              )}
              <div className="absolute inset-x-0 bottom-0 p-6 text-white">
                <p className="text-[11px] font-bold tracking-[0.2em] text-white/60 mb-1">{String(i + 1).padStart(2, "0")}</p>
                <h3 className={`font-display font-bold leading-tight whitespace-nowrap transition-all duration-500 ${on ? "text-4xl" : "text-xl"}`}>{s.name}</h3>
                <div className={`grid transition-all duration-500 ${on ? "grid-rows-[1fr] opacity-100 mt-2" : "grid-rows-[0fr] opacity-0"}`}>
                  <div className="overflow-hidden">
                    {s.tagline && <p className="text-white/85 text-lg">{s.tagline}</p>}
                    <span className="mt-4 inline-flex rounded-full bg-white text-ink font-semibold px-5 py-2.5">
                      {s.comingSoon ? "Coming soon" : "Explore →"}
                    </span>
                  </div>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
