import { useRef, useState } from "react";
import { View, Text, TouchableOpacity, ScrollView } from "react-native";
import { colors } from "@/lib/styles";
import BunnyPlayer, { BunnyPlayerHandle } from "@/components/BunnyPlayer";
import type { DeckLessonState } from "@/components/LessonSwipeDeck";

type Props = {
  lessons: any[];
  currentId: string;
  embedUrl: string | null;
  loading: boolean;
  error: string | null;
  accent: string;
  accentLight: string;
  getState: (lesson: any, index: number) => DeckLessonState;
  onSelect: (lessonId: string) => void;
  onClose: () => void;
  onLessonEnded: (lessonId: string) => void;
};

function fmt(total: number): string {
  const s = Math.max(0, Math.floor(total || 0));
  return `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, "0")}`;
}

// "Now playing" panel for a subject: the video with rewind / play-pause / fast-forward / next
// controls, and the rest of the subject's lessons listed underneath like a YouTube playlist —
// tap any unlocked lesson to jump straight to it.
export default function LessonPlayerPanel({
  lessons,
  currentId,
  embedUrl,
  loading,
  error,
  accent,
  accentLight,
  getState,
  onSelect,
  onClose,
  onLessonEnded,
}: Props) {
  const player = useRef<BunnyPlayerHandle>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState({ seconds: 0, duration: 0 });
  const [ended, setEnded] = useState(false);

  const index = lessons.findIndex((l) => l.id === currentId);
  const lesson = lessons[index];
  const next = index >= 0 && index < lessons.length - 1 ? lessons[index + 1] : null;
  const nextState = next ? getState(next, index + 1) : null;
  const canPlayNext = !!next && !!nextState && !nextState.locked;
  if (!lesson) return null;

  const ctrl = (label: string, onPress: () => void, disabled = false) => (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled}
      style={{ flex: 1, alignItems: "center", paddingVertical: 10, borderRadius: 12, backgroundColor: disabled ? "rgba(0,0,0,0.05)" : "white", marginHorizontal: 3, opacity: disabled ? 0.5 : 1 }}
    >
      <Text style={{ fontSize: 15, fontWeight: "700", color: colors.ink }}>{label}</Text>
    </TouchableOpacity>
  );

  return (
    <View style={{ marginBottom: 20, backgroundColor: accentLight, borderRadius: 20, padding: 12, borderWidth: 2, borderColor: accent }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
        <Text style={{ fontSize: 12, fontWeight: "800", letterSpacing: 1.2, color: colors.ink, opacity: 0.55 }}>
          NOW PLAYING · LESSON {index + 1} OF {lessons.length}
        </Text>
        <TouchableOpacity onPress={onClose} accessibilityLabel="Close player" hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Text style={{ fontSize: 15, fontWeight: "700", color: colors.ink }}>✕ Close</Text>
        </TouchableOpacity>
      </View>

      <View style={{ borderRadius: 14, overflow: "hidden", backgroundColor: "#000" }}>
        {embedUrl ? (
          <BunnyPlayer
            key={currentId}
            ref={player}
            embedUrl={embedUrl}
            onReady={() => setEnded(false)}
            onTime={(seconds, duration) => setTime({ seconds, duration })}
            onPlayingChange={setPlaying}
            onEnded={() => {
              setEnded(true);
              onLessonEnded(currentId);
            }}
          />
        ) : (
          <View style={{ width: "100%", aspectRatio: 16 / 9, alignItems: "center", justifyContent: "center", padding: 16 }}>
            <Text style={{ color: error ? "#FFB4AB" : "#bbb", textAlign: "center" }}>{error ?? (loading ? "Loading video…" : "Video unavailable")}</Text>
          </View>
        )}
      </View>

      <Text numberOfLines={2} style={{ fontSize: 19, fontWeight: "800", color: colors.ink, marginTop: 10 }}>
        {lesson.title}
      </Text>
      <Text style={{ fontSize: 13, color: colors.muted, marginTop: 2 }}>
        {embedUrl ? `${fmt(time.seconds)} / ${fmt(time.duration)}` : ""}
      </Text>

      <View style={{ flexDirection: "row", marginTop: 10, marginHorizontal: -3 }}>
        {ctrl("⏪ 10s", () => player.current?.seekBy(-10), !embedUrl)}
        {ctrl(playing ? "⏸ Pause" : "▶ Play", () => (playing ? player.current?.pause() : player.current?.play()), !embedUrl)}
        {ctrl("10s ⏩", () => player.current?.seekBy(10), !embedUrl)}
        {ctrl("Next ⏭", () => next && onSelect(next.id), !canPlayNext)}
      </View>

      {ended && (
        <View style={{ marginTop: 10, backgroundColor: "white", borderRadius: 12, padding: 10 }}>
          <Text style={{ fontWeight: "700", color: colors.learnCurrentText }}>✓ Lesson complete</Text>
          {next ? (
            <TouchableOpacity onPress={() => canPlayNext && onSelect(next.id)} disabled={!canPlayNext} style={{ marginTop: 6 }}>
              <Text style={{ color: canPlayNext ? colors.ink : colors.muted, textDecorationLine: canPlayNext ? "underline" : "none" }}>
                {canPlayNext ? `Play next: ${next.title}` : `Next up: ${next.title}`}
              </Text>
            </TouchableOpacity>
          ) : (
            <Text style={{ color: colors.muted, marginTop: 6 }}>That was the last lesson in this course 🎉</Text>
          )}
        </View>
      )}

      <Text style={{ fontSize: 12, fontWeight: "800", letterSpacing: 1.2, color: colors.ink, opacity: 0.55, marginTop: 14, marginBottom: 6 }}>
        PLAYLIST
      </Text>
      <ScrollView nestedScrollEnabled style={{ maxHeight: 280 }}>
        {lessons.map((l, i) => {
          const st = getState(l, i);
          const isCurrent = l.id === currentId;
          const icon = st.done ? "✓" : st.locked || st.needsSubscription ? "🔒" : isCurrent ? "▶" : String(i + 1);
          return (
            <TouchableOpacity
              key={l.id}
              onPress={() => !st.locked && !isCurrent && onSelect(l.id)}
              disabled={st.locked}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 10,
                paddingVertical: 9,
                paddingHorizontal: 10,
                borderRadius: 12,
                marginBottom: 4,
                backgroundColor: isCurrent ? "white" : "transparent",
                borderWidth: isCurrent ? 2 : 0,
                borderColor: accent,
                opacity: st.locked ? 0.5 : 1,
              }}
            >
              <Text style={{ width: 24, textAlign: "center", fontWeight: "700", color: st.done ? colors.learnCurrentText : colors.ink }}>{icon}</Text>
              <Text numberOfLines={2} style={{ flex: 1, color: colors.ink, fontWeight: isCurrent ? "800" : "500" }}>
                {l.title}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
}
