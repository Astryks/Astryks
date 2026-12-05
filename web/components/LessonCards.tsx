"use client";

import { useEffect, useRef, useState } from "react";
import type { PlayerLessonState } from "@/components/LessonPlayer";

type Props = {
  lessons: any[];
  initialIndex?: number;
  accent: string;
  accentLight: string;
  icon: string;
  image?: string;
  getState: (lesson: any, index: number) => PlayerLessonState;
  onPlay: (lessonId: string) => void;
  playingId: string | null;
};

const THRESHOLD = 90; // px of horizontal drag that counts as a swipe

// Tinder-style stack of lesson cards: drag (touch or mouse) the top card away, or use the buttons /
// arrow keys, to move to the next lesson. After the last lesson it wraps back to the first.
export default function LessonCards({ lessons, initialIndex = 0, accent, accentLight, icon, image, getState, onPlay, playingId }: Props) {
  const n = lessons.length;
  const [index, setIndex] = useState(Math.min(Math.max(initialIndex, 0), Math.max(n - 1, 0)));
  const [dx, setDx] = useState(0);
  const [flying, setFlying] = useState<0 | 1 | -1>(0);
  const [imgBroken, setImgBroken] = useState(false);
  const startX = useRef<number | null>(null);
  const moved = useRef(false);

  useEffect(() => {
    if (index >= n && n > 0) setIndex(0);
  }, [n, index]);

  function advance(dir: 1 | -1) {
    if (n <= 1) {
      setDx(0);
      return;
    }
    setFlying(dir);
    window.setTimeout(() => {
      setFlying(0);
      setDx(0);
      setIndex((i) => (i + 1) % n);
    }, 220);
  }

  function back() {
    if (n > 1) setIndex((i) => (i - 1 + n) % n);
  }

  function onPointerDown(e: React.PointerEvent) {
    startX.current = e.clientX;
    moved.current = false;
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
  }
  function onPointerMove(e: React.PointerEvent) {
    if (startX.current === null || flying) return;
    const d = e.clientX - startX.current;
    if (Math.abs(d) > 4) moved.current = true;
    setDx(d);
  }
  function onPointerUp() {
    if (startX.current === null) return;
    startX.current = null;
    if (Math.abs(dx) > THRESHOLD) advance(dx > 0 ? 1 : -1);
    else setDx(0);
  }

  if (n === 0) return null;
  const lesson = lessons[index];
  const st = getState(lesson, index);
  const playing = playingId === lesson.id;
  const peek1 = n > 1 ? (index + 1) % n : null;
  const peek2 = n > 2 ? (index + 2) % n : null;
  const translate = flying ? flying * 700 : dx;
  const rotate = Math.max(-12, Math.min(12, translate / 25));
  const statusLabel = st.done ? "Completed" : st.locked ? "Locked" : "Up next";
  const statusIcon = st.done ? "✓" : st.locked ? "🔒" : "▶";
  const progress = n > 1 ? (index + 1) / n : 1;
  const hint = Math.min(1, Math.abs(translate) / THRESHOLD);
  const cardBase = "absolute inset-x-0 mx-auto w-full max-w-md sm:max-w-lg rounded-[28px] p-6 border border-white/60";
  const H = 400;

  return (
    <div
      className="mb-10 outline-none"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") advance(1);
        if (e.key === "ArrowLeft") back();
      }}
    >
      <div className="relative mx-auto max-w-md sm:max-w-lg" style={{ height: H + 28 }}>
        {peek2 !== null && (
          <div
            className={cardBase}
            style={{ top: 26, height: H, background: accentLight, transform: "scale(0.86)", opacity: 0.5, boxShadow: "0 10px 30px -12px rgba(0,0,0,.18)" }}
          />
        )}
        {peek1 !== null && (
          <div
            className={cardBase}
            style={{
              top: 13,
              height: H,
              background: accentLight,
              transform: `scale(${0.93 + hint * 0.07})`,
              opacity: 0.8 + hint * 0.2,
              transition: "transform 180ms ease-out, opacity 180ms",
              boxShadow: "0 14px 36px -14px rgba(0,0,0,.22)",
            }}
          >
            <p className="text-[11px] font-bold tracking-[0.18em] text-ink/40">LESSON {peek1 + 1}</p>
            <p className="font-display text-xl font-semibold mt-3 text-ink/50 line-clamp-2">{lessons[peek1].title}</p>
          </div>
        )}

        <div
          className={`${cardBase} flex flex-col select-none cursor-grab active:cursor-grabbing overflow-hidden`}
          style={{
            top: 0,
            height: H,
            background: `linear-gradient(160deg, #ffffff 0%, ${accentLight} 55%, ${accentLight} 100%)`,
            boxShadow: `0 30px 60px -24px ${accent}66, 0 12px 24px -12px rgba(0,0,0,.18)`,
            touchAction: "pan-y",
            transform: `translateX(${translate}px) rotate(${rotate}deg)`,
            transition: flying || startX.current === null ? "transform 260ms cubic-bezier(.2,.9,.3,1.2)" : "none",
          }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          {/* oversized lesson number as a watermark */}
          <span
            aria-hidden
            className="absolute -right-3 -top-6 font-display font-black leading-none pointer-events-none"
            style={{ fontSize: 190, color: accent, opacity: 0.08 }}
          >
            {index + 1}
          </span>
          {/* swipe stamps */}
          <span
            className="absolute top-5 left-5 rounded-lg border-2 px-2 py-0.5 text-xs font-extrabold tracking-widest -rotate-12"
            style={{ borderColor: accent, color: accent, opacity: translate > 0 ? hint : 0 }}
          >
            NEXT
          </span>
          <span
            className="absolute top-5 right-5 rounded-lg border-2 px-2 py-0.5 text-xs font-extrabold tracking-widest rotate-12"
            style={{ borderColor: accent, color: accent, opacity: translate < 0 ? hint : 0 }}
          >
            NEXT
          </span>

          <div className="relative flex items-center justify-between">
            <p className="text-[11px] font-bold tracking-[0.18em] text-ink/50">LESSON {index + 1} OF {n}</p>
            <span className="rounded-full bg-white/90 shadow-sm px-3 py-1 text-xs font-semibold flex items-center gap-1.5">
              <span aria-hidden>{statusIcon}</span>
              {statusLabel}
            </span>
          </div>

          <div className="relative flex-1 flex items-center justify-center">
            <div
              className="relative flex items-center justify-center rounded-full text-6xl"
              style={{ width: 132, height: 132, background: "rgba(255,255,255,.75)", boxShadow: `0 0 0 10px ${accent}1f, inset 0 -6px 16px ${accent}22` }}
            >
              {image && !imgBroken ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={image} alt="" draggable={false} onError={() => setImgBroken(true)} className="w-full h-full rounded-full object-cover" />
              ) : (
                icon
              )}
              {st.done && <span className="absolute -bottom-1 -right-1 w-9 h-9 rounded-full bg-white shadow flex items-center justify-center text-xl">✅</span>}
            </div>
          </div>

          <h3 className="relative font-display text-[26px] font-bold leading-tight line-clamp-3">
            {lesson.pinned ? "📌 " : ""}
            {lesson.title}
          </h3>
          <p className="relative text-xs text-ink/45 mt-1.5">{lesson.viewCount ?? 0} views</p>
          <button
            onClick={() => !moved.current && !st.locked && !playing && onPlay(lesson.id)}
            disabled={st.locked}
            className="relative mt-4 min-h-12 rounded-2xl bg-ink text-white font-semibold shadow-lg transition-transform active:scale-[0.98] disabled:bg-ink/15 disabled:text-ink/45 disabled:shadow-none"
          >
            {st.locked ? "Finish the previous lesson first" : playing ? "Now playing ↑" : st.done ? "Watch again" : "▶  Play lesson"}
          </button>
        </div>
      </div>

      {/* progress + controls */}
      <div className="max-w-md sm:max-w-lg mx-auto mt-4 px-1">
        <div className="h-1.5 rounded-full bg-ink/10 overflow-hidden">
          <div className="h-full rounded-full transition-all duration-300" style={{ width: `${progress * 100}%`, background: accent }} />
        </div>
        <div className="flex items-center justify-between mt-3">
          <button
            onClick={back}
            disabled={n <= 1}
            className="h-11 w-11 rounded-full bg-white border border-ink/10 shadow-sm text-lg font-semibold disabled:opacity-30 active:scale-95 transition-transform"
            aria-label="Previous lesson"
          >
            ‹
          </button>
          <div className="text-center">
            <p className="text-sm font-semibold">{index + 1} / {n}</p>
            <p className="text-xs text-ink/45">
              {index === n - 1 && n > 1 ? "🔁 Next swipe starts over at lesson 1" : "Swipe, drag or use ← →"}
            </p>
          </div>
          <button
            onClick={() => advance(1)}
            disabled={n <= 1}
            className="h-11 w-11 rounded-full bg-ink text-white shadow-md text-lg font-semibold disabled:opacity-30 active:scale-95 transition-transform"
            aria-label="Next lesson"
          >
            ›
          </button>
        </div>
      </div>
    </div>
  );
}
