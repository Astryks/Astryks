import { useEffect, useRef, useState } from "react";
import { View, Text, Image, TouchableOpacity, Animated, PanResponder, Dimensions } from "react-native";
import { colors } from "@/lib/styles";

export type DeckLessonState = { done: boolean; locked: boolean; needsSubscription: boolean };

type Props = {
  lessons: any[];
  initialIndex?: number;
  accent: string;
  accentLight: string;
  icon: string;
  image?: any;
  getState: (lesson: any, index: number) => DeckLessonState;
  onPlay: (lessonId: string) => void;
  onMarkDone: (lessonId: string) => void;
  // Fired whenever the top card changes, so the parent can stop a video that was playing on the
  // card that just swiped away.
  onIndexChange?: () => void;
  // The lesson currently open in the player panel above the deck (if any).
  playingId: string | null;
};

const SCREEN_W = Dimensions.get("window").width;
const CARD_W = Math.min(SCREEN_W - 32, 520);
const CARD_H = 400;
const FLY_OUT = SCREEN_W * 1.3;
const SWIPE_DISTANCE = SCREEN_W * 0.22;
const SWIPE_VELOCITY = 0.8;

// Tinder-style stack of lesson cards for one subject. Swiping the top card away (either
// direction) brings up the next lesson; after the last lesson the deck wraps back to the first,
// so it keeps going like a carousel. Built on RN's own PanResponder + Animated so it needs no
// extra native dependency (and can ship as an OTA update).
export default function LessonSwipeDeck({
  lessons,
  initialIndex = 0,
  accent,
  accentLight,
  icon,
  image,
  getState,
  onPlay,
  onMarkDone,
  onIndexChange,
  playingId,
}: Props) {
  const n = lessons.length;
  const [index, setIndex] = useState(Math.min(Math.max(initialIndex, 0), Math.max(n - 1, 0)));
  const pos = useRef(new Animated.ValueXY()).current;

  // PanResponder is created once, so its handlers read the latest values through refs.
  const nRef = useRef(n);
  const onIndexChangeRef = useRef(onIndexChange);
  useEffect(() => {
    nRef.current = n;
    onIndexChangeRef.current = onIndexChange;
  }, [n, onIndexChange]);

  // If the lesson list shrinks under us (e.g. a lesson was removed), keep the index valid.
  useEffect(() => {
    if (index >= n && n > 0) setIndex(0);
  }, [n, index]);

  function springBack() {
    Animated.spring(pos, { toValue: { x: 0, y: 0 }, friction: 6, useNativeDriver: false }).start();
  }

  function goTo(updater: (i: number) => number) {
    pos.setValue({ x: 0, y: 0 });
    setIndex((i) => updater(i));
    onIndexChangeRef.current?.();
  }

  function flyOut(direction: 1 | -1) {
    if (nRef.current <= 1) {
      springBack();
      return;
    }
    Animated.timing(pos, { toValue: { x: direction * FLY_OUT, y: 0 }, duration: 220, useNativeDriver: false }).start(() => {
      // Wraps from the last lesson back to the first.
      goTo((i) => (i + 1) % nRef.current);
    });
  }

  const flyOutRef = useRef(flyOut);
  flyOutRef.current = flyOut;
  const springBackRef = useRef(springBack);
  springBackRef.current = springBack;

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy) * 1.2,
      onPanResponderMove: (_, g) => pos.setValue({ x: g.dx, y: g.dy * 0.15 }),
      onPanResponderRelease: (_, g) => {
        if (Math.abs(g.dx) > SWIPE_DISTANCE || Math.abs(g.vx) > SWIPE_VELOCITY) {
          flyOutRef.current(g.dx >= 0 ? 1 : -1);
        } else {
          springBackRef.current();
        }
      },
      onPanResponderTerminate: () => springBackRef.current(),
    })
  ).current;

  if (n === 0) return null;

  const rotate = pos.x.interpolate({ inputRange: [-SCREEN_W, 0, SCREEN_W], outputRange: ["-12deg", "0deg", "12deg"] });
  const nextScale = pos.x.interpolate({ inputRange: [-SCREEN_W, 0, SCREEN_W], outputRange: [1, 0.94, 1] });
  const stampOpacity = pos.x.interpolate({
    inputRange: [-SWIPE_DISTANCE * 1.5, -SWIPE_DISTANCE * 0.4, 0, SWIPE_DISTANCE * 0.4, SWIPE_DISTANCE * 1.5],
    outputRange: [1, 0, 0, 0, 1],
    extrapolate: "clamp",
  });

  const lesson = lessons[index];
  const state = getState(lesson, index);
  const isLast = index === n - 1;

  function renderCardBody(l: any, i: number, interactive: boolean) {
    const st = getState(l, i);
    const playing = interactive && playingId === l.id;
    const statusLabel = st.done ? "✓ Completed" : st.locked ? "🔒 Locked" : st.needsSubscription ? "Subscribe to unlock" : "▶ Up next";
    return (
      <>
        <Text
          pointerEvents="none"
          style={{ position: "absolute", right: 6, top: -18, fontSize: 170, fontWeight: "900", color: accent, opacity: 0.08 }}
        >
          {i + 1}
        </Text>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <Text style={{ fontSize: 12, fontWeight: "800", letterSpacing: 1.2, color: colors.ink, opacity: 0.55 }}>
            LESSON {i + 1} OF {n}
          </Text>
          <View style={{ backgroundColor: "rgba(255,255,255,0.75)", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
            <Text style={{ fontSize: 12, fontWeight: "700", color: st.done ? colors.learnCurrentText : colors.ink }}>{statusLabel}</Text>
          </View>
        </View>

        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <View
            style={{
              width: 128,
              height: 128,
              borderRadius: 64,
              backgroundColor: "rgba(255,255,255,0.78)",
              alignItems: "center",
              justifyContent: "center",
              borderWidth: 6,
              borderColor: accent + "40",
              overflow: "hidden",
            }}
          >
            {image ? (
              <Image source={image} style={{ width: "100%", height: "100%" }} resizeMode="cover" />
            ) : (
              <Text style={{ fontSize: 58 }}>{icon}</Text>
            )}
          </View>
          {st.done && (
            <View style={{ position: "absolute", bottom: 40, right: "50%", marginRight: -62, width: 34, height: 34, borderRadius: 17, backgroundColor: "white", alignItems: "center", justifyContent: "center" }}>
              <Text style={{ fontSize: 20 }}>✅</Text>
            </View>
          )}
        </View>

        <Text numberOfLines={3} style={{ fontSize: 25, fontWeight: "800", color: colors.ink, lineHeight: 30 }}>
          {l.pinned ? "📌 " : ""}
          {l.title}
        </Text>
        <Text style={{ fontSize: 13, color: colors.muted, marginTop: 4 }}>{l.viewCount ?? 0} views</Text>

        {interactive && (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 14, marginTop: 14 }}>
            <TouchableOpacity
              onPress={() => !st.locked && !playing && onPlay(l.id)}
              disabled={st.locked}
              accessibilityLabel={playing ? "Now playing" : "Play lesson"}
              style={{ flex: 1, backgroundColor: st.locked ? "rgba(0,0,0,0.12)" : colors.ink, borderRadius: 14, paddingVertical: 15, alignItems: "center", shadowColor: "#000", shadowOpacity: 0.2, shadowRadius: 8, shadowOffset: { width: 0, height: 4 } }}
            >
              <Text style={{ color: st.locked ? colors.muted : "white", fontWeight: "700", fontSize: 16 }}>
                {st.locked ? "Finish the previous lesson first" : playing ? "Now playing ↑" : st.done ? "Watch again" : "Play lesson"}
              </Text>
            </TouchableOpacity>
            {!st.locked && !st.needsSubscription && !st.done && (
              <TouchableOpacity onPress={() => onMarkDone(l.id)}>
                <Text style={{ fontSize: 14, color: colors.ink, textDecorationLine: "underline" }}>Mark done</Text>
              </TouchableOpacity>
            )}
          </View>
        )}
      </>
    );
  }

  const cardBase = {
    position: "absolute" as const,
    width: CARD_W,
    height: CARD_H,
    borderRadius: 28,
    padding: 22,
    overflow: "hidden" as const,
    backgroundColor: accentLight,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.7)",
    shadowColor: accent,
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.28,
    shadowRadius: 22,
    elevation: 8,
  };

  const peek1 = n > 1 ? (index + 1) % n : null;
  const peek2 = n > 2 ? (index + 2) % n : null;

  return (
    <View style={{ marginBottom: 20 }}>
      <View style={{ height: CARD_H + 22, alignItems: "center" }}>
        {peek2 !== null && (
          <View style={[cardBase, { top: 20, transform: [{ scale: 0.88 }], opacity: 0.55 }]}>
            <Text style={{ fontSize: 12, fontWeight: "800", letterSpacing: 1.2, color: colors.ink, opacity: 0.4 }}>
              LESSON {peek2 + 1} OF {n}
            </Text>
          </View>
        )}
        {peek1 !== null && (
          <Animated.View style={[cardBase, { top: 10, transform: [{ scale: nextScale }], opacity: 0.8 }]}>
            <Text style={{ fontSize: 12, fontWeight: "800", letterSpacing: 1.2, color: colors.ink, opacity: 0.5 }}>
              LESSON {peek1 + 1} OF {n}
            </Text>
            <Text numberOfLines={2} style={{ fontSize: 18, fontWeight: "800", color: colors.ink, marginTop: 10, opacity: 0.6 }}>
              {lessons[peek1].title}
            </Text>
          </Animated.View>
        )}

        <Animated.View
          {...panResponder.panHandlers}
          style={[cardBase, { top: 0, transform: [{ translateX: pos.x }, { translateY: pos.y }, { rotate }] }]}
        >
          {renderCardBody(lesson, index, true)}
          <Animated.View
            pointerEvents="none"
            style={{ position: "absolute", top: 54, right: 18, opacity: stampOpacity, transform: [{ rotate: "10deg" }], borderWidth: 3, borderColor: accent, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 2 }}
          >
            <Text style={{ color: accent, fontSize: 22, fontWeight: "900", letterSpacing: 2 }}>NEXT</Text>
          </Animated.View>
        </Animated.View>
      </View>

      <View style={{ width: CARD_W, alignSelf: "center", height: 6, borderRadius: 3, backgroundColor: "rgba(0,0,0,0.08)", marginTop: 8, overflow: "hidden" }}>
        <View style={{ width: `${((index + 1) / n) * 100}%`, height: 6, borderRadius: 3, backgroundColor: accent }} />
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 8, paddingHorizontal: 8 }}>
        <TouchableOpacity onPress={() => n > 1 && goTo((i) => (i - 1 + nRef.current) % nRef.current)} accessibilityLabel="Previous lesson" style={{ padding: 8 }}>
          <Text style={{ fontSize: 15, fontWeight: "700", color: n > 1 ? colors.ink : colors.muted }}>‹ Back</Text>
        </TouchableOpacity>
        <View style={{ alignItems: "center" }}>
          <Text style={{ fontSize: 14, fontWeight: "700", color: colors.ink }}>
            {index + 1} / {n}
          </Text>
          <Text style={{ fontSize: 12, color: colors.muted, marginTop: 2 }}>
            {isLast && n > 1 ? "🔁 Next swipe starts over at lesson 1" : "Swipe a card to see the next lesson"}
          </Text>
        </View>
        <TouchableOpacity onPress={() => flyOut(-1)} accessibilityLabel="Next lesson" style={{ padding: 8 }}>
          <Text style={{ fontSize: 15, fontWeight: "700", color: n > 1 ? colors.ink : colors.muted }}>Next ›</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
