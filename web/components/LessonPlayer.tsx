"use client";

import { useEffect, useRef, useState } from "react";

declare global {
  interface Window {
    playerjs?: any;
  }
}

// Bunny's embed player is remote-controlled with Player.js (hosted by Bunny, see their docs under
// stream/player/javascript). Loaded once, on demand.
let playerjsPromise: Promise<any> | null = null;
function loadPlayerJs(): Promise<any> {
  if (window.playerjs) return Promise.resolve(window.playerjs);
  if (!playerjsPromise) {
    playerjsPromise = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = "https://assets.mediadelivery.net/playerjs/playerjs-latest.min.js";
      s.async = true;
      s.onload = () => resolve(window.playerjs);
      s.onerror = () => {
        playerjsPromise = null;
        reject(new Error("player.js failed to load"));
      };
      document.head.appendChild(s);
    });
  }
  return playerjsPromise;
}

export type PlayerLessonState = { done: boolean; locked: boolean };

type Props = {
  lessons: any[];
  currentId: string;
  embedUrl: string | null;
  loading: boolean;
  error: string | null;
  getState: (lesson: any, index: number) => PlayerLessonState;
  onSelect: (lessonId: string) => void;
  onClose: () => void;
  onLessonEnded: (lessonId: string) => void;
};

function fmt(total: number): string {
  const s = Math.max(0, Math.floor(total || 0));
  return `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, "0")}`;
}

// Theatre view for a subject's lessons. Desktop (lg+): the video on the left and the rest of the
// course as a YouTube-style playlist on the right (sticky, scrolls on its own). Phones and
// tablets (incl. mobile web): the playlist stacks under the video and the controls are big touch
// targets. Controls: rewind/forward 10s, play/pause, next lesson, fullscreen; click any unlocked
// lesson in the playlist to jump to it.
export default function LessonPlayer({ lessons, currentId, embedUrl, loading, error, getState, onSelect, onClose, onLessonEnded }: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const playerRef = useRef<any>(null);
  const nowRef = useRef(0);
  const endedCbRef = useRef(onLessonEnded);
  endedCbRef.current = onLessonEnded;
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState({ seconds: 0, duration: 0 });
  const [ended, setEnded] = useState(false);
  const [canFullscreen, setCanFullscreen] = useState(false);

  const index = lessons.findIndex((l) => l.id === currentId);
  const lesson = lessons[index];
  const next = index >= 0 && index < lessons.length - 1 ? lessons[index + 1] : null;
  const canPlayNext = !!next && !getState(next, index + 1).locked;

  useEffect(() => {
    setCanFullscreen(!!document.fullscreenEnabled);
  }, []);

  // Bring the player into view when a lesson is opened from the timeline or cards below.
  useEffect(() => {
    rootRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [currentId]);

  // (Re)attach Player.js whenever the iframe for the current lesson mounts.
  useEffect(() => {
    setReady(false);
    setPlaying(false);
    setEnded(false);
    setTime({ seconds: 0, duration: 0 });
    playerRef.current = null;
    if (!embedUrl) return;
    let cancelled = false;
    loadPlayerJs()
      .then((playerjs) => {
        if (cancelled || !frameRef.current) return;
        const player = new playerjs.Player(frameRef.current);
        playerRef.current = player;
        player.on("ready", () => {
          if (cancelled) return;
          setReady(true);
          player.on("timeupdate", (d: any) => {
            nowRef.current = d.seconds;
            setTime({ seconds: d.seconds, duration: d.duration });
          });
          player.on("play", () => setPlaying(true));
          player.on("pause", () => setPlaying(false));
          player.on("ended", () => {
            setEnded(true);
            endedCbRef.current(currentId);
          });
        });
      })
      .catch(() => {
        // Controls simply stay disabled; Bunny's own player controls still work.
      });
    return () => {
      cancelled = true;
    };
  }, [embedUrl, currentId]);

  if (!lesson) return null;

  function seekBy(delta: number) {
    playerRef.current?.setCurrentTime(Math.max(0, nowRef.current + delta));
  }
  function togglePlay() {
    if (playing) playerRef.current?.pause();
    else playerRef.current?.play();
  }
  function fullscreen() {
    frameRef.current?.requestFullscreen?.().catch(() => {});
  }

  const btn =
    "min-h-12 rounded-xl border border-ink/10 bg-white text-sm font-semibold hover:bg-ink/5 active:scale-[0.98] transition disabled:opacity-40 disabled:hover:bg-white";

  return (
    <div
      id="lesson-player"
      ref={rootRef}
      className="mb-8 scroll-mt-4 lg:relative lg:left-1/2 lg:-translate-x-1/2 lg:w-[min(72rem,calc(100vw-16rem))]"
    >
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem] items-start">
        <div>
          <div className="relative rounded-2xl overflow-hidden bg-black aspect-video">
            {embedUrl ? (
              <iframe
                key={currentId}
                ref={frameRef}
                src={embedUrl}
                className="absolute inset-0 w-full h-full"
                style={{ border: "none" }}
                allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture; fullscreen"
                referrerPolicy="strict-origin-when-cross-origin"
                allowFullScreen
              />
            ) : (
              <div className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm" style={{ color: error ? "#FFB4AB" : "#bbb" }}>
                {error ?? (loading ? "Loading video…" : "Video unavailable")}
              </div>
            )}
          </div>

          <div className="flex items-start justify-between gap-3 mt-3">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-ink/45">
                Lesson {index + 1} of {lessons.length}
              </p>
              <h2 className="font-display text-xl font-semibold leading-snug">{lesson.title}</h2>
              {embedUrl && (
                <p className="text-xs text-ink/45 mt-0.5">
                  {fmt(time.seconds)} / {fmt(time.duration)}
                </p>
              )}
            </div>
            <button onClick={onClose} className="text-sm text-ink/50 hover:text-ink flex-shrink-0" aria-label="Close player">
              ✕ Close
            </button>
          </div>

          <div className={`grid gap-2 mt-3 ${canFullscreen ? "grid-cols-5" : "grid-cols-4"}`}>
            <button className={btn} onClick={() => seekBy(-10)} disabled={!ready} aria-label="Rewind 10 seconds">
              ⏪ 10s
            </button>
            <button className={btn} onClick={togglePlay} disabled={!ready} aria-label={playing ? "Pause" : "Play"}>
              {playing ? "⏸ Pause" : "▶ Play"}
            </button>
            <button className={btn} onClick={() => seekBy(10)} disabled={!ready} aria-label="Fast-forward 10 seconds">
              10s ⏩
            </button>
            <button className={btn} onClick={() => next && onSelect(next.id)} disabled={!canPlayNext} aria-label="Next lesson">
              Next ⏭
            </button>
            {canFullscreen && (
              <button className={btn} onClick={fullscreen} disabled={!embedUrl} aria-label="Full screen">
                ⛶ Full
              </button>
            )}
          </div>

          {ended && (
            <div className="mt-3 rounded-xl bg-white border border-ink/10 p-3 text-sm">
              <p className="font-semibold text-green-700">✓ Lesson complete</p>
              {next ? (
                <button
                  onClick={() => canPlayNext && onSelect(next.id)}
                  disabled={!canPlayNext}
                  className={`mt-1 ${canPlayNext ? "underline" : "text-ink/45"}`}
                >
                  {canPlayNext ? `Play next: ${next.title}` : `Next up: ${next.title}`}
                </button>
              ) : (
                <p className="text-ink/50 mt-1">That was the last lesson in this course 🎉</p>
              )}
            </div>
          )}
        </div>

        <aside className="rounded-2xl border border-ink/10 bg-white/70 overflow-hidden lg:sticky lg:top-6 flex flex-col lg:max-h-[calc(100vh-6rem)]">
          <div className="px-4 py-3 border-b border-ink/10 text-[11px] font-semibold uppercase tracking-wider text-ink/50">
            Playlist · {lessons.length} lesson{lessons.length === 1 ? "" : "s"}
          </div>
          <ol className="overflow-y-auto max-h-80 lg:max-h-none">
            {lessons.map((l, i) => {
              const st = getState(l, i);
              const isCurrent = l.id === currentId;
              return (
                <li key={l.id}>
                  <button
                    onClick={() => !st.locked && !isCurrent && onSelect(l.id)}
                    disabled={st.locked}
                    aria-current={isCurrent ? "true" : undefined}
                    className={`w-full flex items-center gap-3 px-4 py-3 text-left transition ${
                      isCurrent ? "bg-[#FFF6F1]" : "hover:bg-ink/5"
                    } ${st.locked ? "opacity-45 cursor-default" : ""}`}
                  >
                    <span
                      className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0"
                      style={{
                        background: st.done ? "#E85D5D" : isCurrent ? "#EFC13B" : "transparent",
                        color: st.done || isCurrent ? "white" : "#17130F",
                        border: st.done || isCurrent ? "none" : "1.5px solid rgba(23,19,15,0.2)",
                      }}
                    >
                      {st.done ? "✓" : st.locked ? "🔒" : isCurrent ? "▶" : i + 1}
                    </span>
                    <span className={`flex-1 text-sm leading-snug ${isCurrent ? "font-semibold" : ""}`}>{l.title}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </aside>
      </div>
    </div>
  );
}
