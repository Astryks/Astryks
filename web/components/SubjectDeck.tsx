"use client";

import { useEffect, useRef, useState } from "react";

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

const THRESHOLD = 90;

// Tinder-style carousel where every card is a subject. Drag/swipe (touch or mouse), use the arrow
// buttons, or the ← → keys to move through the deck, which loops. Tapping (not dragging) a card
// opens it.
export default function SubjectDeck({ subjects, onOpen }: Props) {
  const n = subjects.length;
  const [index, setIndex] = useState(0);
  const [dx, setDx] = useState(0);
  const [flying, setFlying] = useState<0 | 1 | -1>(0);
  const [broken, setBroken] = useState<Record<string, boolean>>({});
  const startX = useRef<number | null>(null);
  const moved = useRef(false);

  useEffect(() => {
    if (index >= n && n > 0) setIndex(0);
  }, [n, index]);

  if (n === 0) return null;

  function advance(dir: 1 | -1) {
    if (n <= 1) return setDx(0);
    setFlying(dir);
    window.setTimeout(() => {
      setFlying(0);
      setDx(0);
      setIndex((i) => (i + 1) % n);
    }, 240);
  }
  const back = () => n > 1 && setIndex((i) => (i - 1 + n) % n);

  const translate = flying ? flying * 700 : dx;
  const rotate = Math.max(-12, Math.min(12, translate / 25));
  const hint = Math.min(1, Math.abs(translate) / THRESHOLD);
  const H = 460;

  function Face({ s, big }: { s: DeckSubject; big?: boolean }) {
    const showImg = s.image && !broken[s.id];
    return (
      <>
        {showImg ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={s.image}
            alt=""
            draggable={false}
            onError={() => setBroken((b) => ({ ...b, [s.id]: true }))}
            className="absolute inset-0 w-full h-full object-cover"
          />
        ) : (
          <div
            className="absolute inset-0 flex items-center justify-center"
            style={{ background: `linear-gradient(155deg, ${s.accentLight}, ${s.accent})` }}
          >
            <span className="text-8xl drop-shadow">{s.icon}</span>
          </div>
        )}
        <div className="absolute inset-x-0 bottom-0 h-3/5" style={{ background: "linear-gradient(to top, rgba(10,8,6,.88), rgba(10,8,6,0))" }} />
        {big && s.tier && (
          <span className="absolute top-4 right-4 w-9 h-9 rounded-full bg-white flex items-center justify-center shadow" title={s.tier.label}>
            {s.tier.emoji}
          </span>
        )}
        <div className="absolute inset-x-0 bottom-0 p-6 text-white">
          <h3 className="font-display text-3xl font-bold leading-tight">{s.name}</h3>
          {s.tagline && <p className="text-white/80 mt-1">{s.tagline}</p>}
          {big && (
            <p className="mt-4 inline-flex items-center rounded-full bg-white/95 text-ink text-sm font-semibold px-4 py-2">
              {s.comingSoon ? "Coming soon" : "Tap to explore →"}
            </p>
          )}
        </div>
      </>
    );
  }

  const s = subjects[index];
  const peek1 = n > 1 ? subjects[(index + 1) % n] : null;
  const peek2 = n > 2 ? subjects[(index + 2) % n] : null;
  const base = "absolute inset-x-0 mx-auto w-full max-w-sm sm:max-w-md rounded-[28px] overflow-hidden";

  return (
    <div
      className="outline-none"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") advance(1);
        if (e.key === "ArrowLeft") back();
        if (e.key === "Enter" && !s.comingSoon) onOpen(s.id);
      }}
    >
      <div className="relative mx-auto max-w-sm sm:max-w-md" style={{ height: H + 30 }}>
        {peek2 && (
          <div className={base} style={{ top: 28, height: H, transform: "scale(.86)", opacity: 0.5, background: peek2.accent }}>
            <div className="absolute inset-0" style={{ background: `linear-gradient(155deg, ${peek2.accentLight}, ${peek2.accent})` }} />
          </div>
        )}
        {peek1 && (
          <div
            className={base}
            style={{
              top: 14,
              height: H,
              transform: `scale(${0.93 + hint * 0.07})`,
              opacity: 0.85 + hint * 0.15,
              transition: "transform 180ms ease-out",
              boxShadow: "0 14px 36px -14px rgba(0,0,0,.3)",
            }}
          >
            <Face s={peek1} />
          </div>
        )}
        <div
          role="button"
          aria-label={`${s.name}: ${s.tagline}`}
          className={`${base} select-none cursor-grab active:cursor-grabbing`}
          style={{
            top: 0,
            height: H,
            boxShadow: `0 34px 60px -26px ${s.accent}aa, 0 12px 26px -12px rgba(0,0,0,.3)`,
            touchAction: "pan-y",
            transform: `translateX(${translate}px) rotate(${rotate}deg)`,
            transition: flying || startX.current === null ? "transform 280ms cubic-bezier(.2,.9,.3,1.15)" : "none",
          }}
          onPointerDown={(e) => {
            startX.current = e.clientX;
            moved.current = false;
            (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (startX.current === null || flying) return;
            const d = e.clientX - startX.current;
            if (Math.abs(d) > 6) moved.current = true;
            setDx(d);
          }}
          onPointerUp={() => {
            if (startX.current === null) return;
            startX.current = null;
            if (Math.abs(dx) > THRESHOLD) advance(dx > 0 ? 1 : -1);
            else {
              setDx(0);
              if (!moved.current && !s.comingSoon) onOpen(s.id);
            }
          }}
          onPointerCancel={() => {
            startX.current = null;
            setDx(0);
          }}
        >
          <Face s={s} big />
          <span className="absolute top-5 left-5 rounded-lg border-2 border-white text-white px-2 py-0.5 text-xs font-extrabold tracking-widest -rotate-12" style={{ opacity: translate > 0 ? hint : 0 }}>NEXT</span>
          <span className="absolute top-5 right-14 rounded-lg border-2 border-white text-white px-2 py-0.5 text-xs font-extrabold tracking-widest rotate-12" style={{ opacity: translate < 0 ? hint : 0 }}>NEXT</span>
        </div>
      </div>

      <div className="max-w-sm sm:max-w-md mx-auto mt-4 flex items-center justify-between">
        <button onClick={back} disabled={n <= 1} aria-label="Previous subject" className="h-11 w-11 rounded-full bg-white border border-ink/10 shadow-sm text-lg font-semibold disabled:opacity-30 active:scale-95 transition-transform">‹</button>
        <div className="flex items-center gap-1.5" aria-hidden>
          {subjects.map((x, i) => (
            <span key={x.id} className="h-2 rounded-full transition-all" style={{ width: i === index ? 20 : 8, background: i === index ? s.accent : "rgba(0,0,0,.15)" }} />
          ))}
        </div>
        <button onClick={() => advance(1)} disabled={n <= 1} aria-label="Next subject" className="h-11 w-11 rounded-full bg-ink text-white shadow-md text-lg font-semibold disabled:opacity-30 active:scale-95 transition-transform">›</button>
      </div>
    </div>
  );
}
