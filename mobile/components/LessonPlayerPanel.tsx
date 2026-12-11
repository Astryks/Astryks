import { useRef, useState } from "react";
import { View, Text, TouchableOpacity, ScrollView, Modal, SafeAreaView, useWindowDimensions } from "react-native";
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
  // Theatre: a full-screen view with the video and the lesson timeline side by side (iPad and
  // landscape iPhone) or stacked (portrait iPhone). The same lesson resumes where it left off.
  const [theatre, setTheatre] = useState(false);
  const [resumeAt, setResumeAt] = useState(0);
  const timeRef = useRef(0);
  const { width: winW } = useWindowDimensions();
  const wide = winW >= 700;

  const index = lessons.findIndex((l) => l.id === currentId);
  const lesson = lessons[index];
  const next = index >= 0 && index < lessons.length - 1 ? lessons[index + 1] : null;
  const nextState = next ? getState(next, index + 1) : null;
  const canPlayNext = !!next && !!nextState && !nextState.locked;
  if (!lesson) return null;

  const select = (id: string) => {
    setResumeAt(0);
    onSelect(id);
  };
  const toggleTheatre = () => {
    setResumeAt(timeRef.current);
    setTheatre((v) => !v);
  };
  const playerEl = embedUrl ? (
    <BunnyPlayer
      key={`${currentId}-${theatre ? "t" : "i"}`}
      ref={player}
      embedUrl={embedUrl}
      startAt={resumeAt}
      onReady={() => setEnded(false)}
      onTime={(seconds, duration) => {
        timeRef.current = seconds;
        setTime({ seconds, duration });
      }}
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
  );

  const ctrl = (label: string, onPress: () => void, disabled = false) => (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled}
      style={{ flex: 1, alignItems: "center", paddingVertical: 10, borderRadius: 12, backgroundColor: disabled ? "rgba(0,0,0,0.05)" : "white", marginHorizontal: 3, opacity: disabled ? 0.5 : 1 }}
    >
      <Text style={{ fontSize: 15, fontWeight: "700", color: colors.ink }}>{label}</Text>
    </TouchableOpacity>
  );

  const theatreBtn = (label: string, onPress: () => void, disabled = false) => (
    <TouchableOpacity onPress={onPress} disabled={disabled} style={{ flex: 1, alignItems: "center", paddingVertical: 10, borderRadius: 12, backgroundColor: "rgba(255,255,255,0.12)", marginHorizontal: 3, opacity: disabled ? 0.4 : 1 }}>
      <Text style={{ fontSize: 15, fontWeight: "700", color: "white" }}>{label}</Text>
    </TouchableOpacity>
  );

  return (
    <View style={{ marginBottom: 20, backgroundColor: accentLight, borderRadius: 20, padding: 12, borderWidth: 2, borderColor: accent }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
        <Text style={{ fontSize: 12, fontWeight: "800", letterSpacing: 1.2, color: colors.ink, opacity: 0.55 }}>
          NOW PLAYING · LESSON {index + 1} OF {lessons.length}
        </Text>
        <View style={{ flexDirection: "row", gap: 16 }}>
          <TouchableOpacity onPress={toggleTheatre} accessibilityLabel="Theatre mode" hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Text style={{ fontSize: 15, fontWeight: "700", color: colors.ink }}>▭ Theatre</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={onClose} accessibilityLabel="Close player" hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Text style={{ fontSize: 15, fontWeight: "700", color: colors.ink }}>✕ Close</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={{ borderRadius: 14, overflow: "hidden", backgroundColor: "#000" }}>
        {theatre ? (
          <View style={{ width: "100%", aspectRatio: 16 / 9, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ color: "#bbb" }}>Playing in theatre mode</Text>
          </View>
        ) : (
          playerEl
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
        {ctrl("Next ⏭", () => next && select(next.id), !canPlayNext)}
      </View>

      {ended && (
        <View style={{ marginTop: 10, backgroundColor: "white", borderRadius: 12, padding: 10 }}>
          <Text style={{ fontWeight: "700", color: colors.learnCurrentText }}>✓ Lesson complete</Text>
          {next ? (
            <TouchableOpacity onPress={() => canPlayNext && select(next.id)} disabled={!canPlayNext} style={{ marginTop: 6 }}>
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
              onPress={() => !st.locked && !isCurrent && select(l.id)}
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

      <Modal visible={theatre} animationType="fade" presentationStyle="fullScreen" supportedOrientations={["portrait", "landscape", "landscape-left", "landscape-right"]} onRequestClose={toggleTheatre}>
        <SafeAreaView style={{ flex: 1, backgroundColor: "#0E0C0A" }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingVertical: 10 }}>
            <Text numberOfLines={1} style={{ flex: 1, color: "white", fontSize: 16, fontWeight: "800" }}>{lesson.title}</Text>
            <TouchableOpacity onPress={toggleTheatre} accessibilityLabel="Exit theatre mode" hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <Text style={{ color: "white", fontSize: 16, fontWeight: "700" }}>⤡ Exit</Text>
            </TouchableOpacity>
          </View>
          <View style={{ flex: 1, flexDirection: wide ? "row" : "column" }}>
            <View style={{ flex: wide ? 1 : undefined, justifyContent: wide ? "center" : "flex-start", backgroundColor: "#000" }}>
              {theatre ? playerEl : null}
              {!wide && (
                <View style={{ flexDirection: "row", padding: 8 }}>
                  {theatreBtn("⏪ 10s", () => player.current?.seekBy(-10), !embedUrl)}
                  {theatreBtn(playing ? "⏸ Pause" : "▶ Play", () => (playing ? player.current?.pause() : player.current?.play()), !embedUrl)}
                  {theatreBtn("10s ⏩", () => player.current?.seekBy(10), !embedUrl)}
                  {theatreBtn("Next ⏭", () => next && select(next.id), !canPlayNext)}
                </View>
              )}
            </View>
            <View style={{ width: wide ? 340 : "100%", flex: wide ? undefined : 1, borderLeftWidth: wide ? 1 : 0, borderTopWidth: wide ? 0 : 1, borderColor: "rgba(255,255,255,0.12)" }}>
              <Text style={{ color: "rgba(255,255,255,0.55)", fontSize: 12, fontWeight: "800", letterSpacing: 1.4, padding: 14, paddingBottom: 6 }}>
                TIMELINE · {lessons.length} LESSON{lessons.length === 1 ? "" : "S"}
              </Text>
              <ScrollView contentContainerStyle={{ paddingHorizontal: 10, paddingBottom: 24 }}>
                {lessons.map((l, i) => {
                  const st = getState(l, i);
                  const isCurrent = l.id === currentId;
                  return (
                    <TouchableOpacity
                      key={l.id}
                      onPress={() => !st.locked && !isCurrent && select(l.id)}
                      disabled={st.locked}
                      style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderRadius: 14, marginBottom: 4, backgroundColor: isCurrent ? "rgba(224,184,58,0.22)" : "transparent", opacity: st.locked ? 0.4 : 1 }}
                    >
                      <View style={{ width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: st.done ? colors.learnWatched : isCurrent ? colors.learnCurrent : "transparent", borderWidth: st.done || isCurrent ? 0 : 1.5, borderColor: "rgba(255,255,255,0.3)" }}>
                        <Text style={{ color: "white", fontWeight: "800", fontSize: 12 }}>{st.done ? "✓" : st.locked ? "🔒" : isCurrent ? "▶" : i + 1}</Text>
                      </View>
                      <Text numberOfLines={2} style={{ flex: 1, color: "white", fontWeight: isCurrent ? "800" : "500", fontSize: 15 }}>{l.title}</Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          </View>
        </SafeAreaView>
      </Modal>
    </View>
  );
}
