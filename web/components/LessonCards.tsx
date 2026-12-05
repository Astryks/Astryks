"use client";

import { useEffect, useRef, useState } from "react";
import type { PlayerLessonState } from "@/components/LessonPlayer";

type Props = {
  lessons: any[];
  initialIndex?: number;
  accent: string;
  accentLight: string;
  icon: string;
  getState: (lesson: any, index: number) => PlayerLessonState;
  onPlay: (lessonId: string) => void;
  playingId: string | null;
};

const THRESHOLD = 90; // px of horizontal drag that counts as a swipe

// Tinder-style stack of lesson cards: drag (touch or mouse) the top card away, or use the buttons /
// arrow keys, to move to the next lesson. After the last lesson it wraps back to the first.
export default function LessonCards({ lessons, initialIndex = 0, accent, accentLight, icon, getState, onPlay, playingId }: Props) {
  const n = lessons.length;
  const [index, setIndex] = useState(Math.min(Math.max(initialIndex, 0), Math.max(n - 1, 0)));
  const [dx, setDx] = useState(0);
  const [flying, setFlying] = useState<0 | 1 | -1>(0);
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
  const statusLabel = st.done ? "✓ Completed" : st.locked ? "🔒 Locked" : "▶ Up next";
  const cardBase = "absolute inset-x-0 mx-auto w-full max-w-md rounded-3xl p-5 border-2";

  return (
    <div
      className="mb-8 outline-none"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") advance(1);
      }}
    >
      <div className="relative mx-auto max-w-md" style={{ height: 380 }}>
        {peek2 !== null && (
          <div className={cardBase} style={{ top: 20, height: 360, background: accentLight, borderColor: accent, transform: "scale(0.88)", opacity: 0.55 }}>
            <p className="text-[11px] font-bold tracking-widest opacity-40">LESSON {peek2 + 1} OF {n}</p>
          </div>
        )}
        {peek1 !== null && (
          <div
            className={cardBase}
            style={{ top: 10, height: 360, background: accentLight, borderColor: accent, transform: `scale(${Math.abs(translate) > 20 ? 1 : 0.94})`, opacity: 0.8, transition: "transform 150ms" }}
          >
            <p className="text-[11px] font-bold tracking-widest opacity-50">LESSON {peek1 + 1} OF {n}</p>
            <p className="font-display text-lg font-semibold mt-3 opacity-60 line-clamp-2">{lessons[peek1].title}</p>
          </div>
        )}

        <div
          className={`${cardBase} flex flex-col select-none shadow-xl cursor-grab active:cursor-grabbing`}
          style={{
            top: 0,
            height: 360,
            background: accentLight,
            borderColor: accent,
            touchAction: "pan-y",
            transform: `translateX(${translate}px) rotate(${rotate}deg)`,
            transition: flying || startX.current === null ? "transform 220ms ease-out" : "none",
          }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-bold tracking-widest text-ink/55">
              LESSON {index + 1} OF {n}
            </p>
            <span className="rounded-full bg-white/80 px-2.5 py-1 text-xs font-semibold">{statusLabel}</span>
          </div>
          <div className="flex-1 flex items-center justify-center text-7xl">{st.done ? "✅" : icon}</div>
          <h3 className="font-display text-2xl font-bold leading-tight line-clamp-3">{lesson.pinned ? "📌 " : ""}{lesson.title}</h3>
          <p className="text-xs text-ink/45 mt-1">{lesson.viewCount ?? 0} views</p>
          <button
            onClick={() => !moved.current && !st.locked && !playing && onPlay(lesson.id)}
            disabled={st.locked}
            className="mt-4 min-h-12 rounded-2xl bg-ink text-white font-semibold disabled:bg-ink/15 disabled:text-ink/45"
          >
            {st.locked ? "Finish the previous lesson first" : playing ? "Now playing ↑" : st.done ? "Watch again" : "Play lesson"}
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between max-w-md mx-auto mt-3 px-2">
        <button onClick={back} disabled={n <= 1} className="p-2 text-sm font-semibold whitespace-nowrap disabled:text-ink/30" aria-label="Previous lesson">
          ‹ Back
        </button>
        <div className="text-center">
          <p className="text-sm font-semibold">{index + 1} / {n}</p>
          <p className="text-xs text-ink/45">
            {index === n - 1 && n > 1 ? "🔁 Next swipe starts over at lesson 1" : "Swipe or drag a card to see the next lesson"}
          </p>
        </div>
        <button onClick={() => advance(-1)} disabled={n <= 1} className="p-2 text-sm font-semibold whitespace-nowrap disabled:text-ink/30" aria-label="Next lesson">
          Next ›
        </button>
      </div>
    </div>
  );
}
