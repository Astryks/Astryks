import { useEffect, useRef, useState } from "react";
import { View, Text, Image, Animated, PanResponder, Dimensions, TouchableOpacity } from "react-native";
import { colors } from "@/lib/styles";

export type DeckSubject = {
  id: string;
  name: string;
  tagline: string;
  image?: any; // require()d asset or { uri }
  icon: string;
  accent: string;
  accentLight: string;
  comingSoon?: boolean;
  tier?: { emoji: string; label: string } | null;
};

type Props = { subjects: DeckSubject[]; onOpen: (id: string) => void };

const SCREEN_W = Dimensions.get("window").width;
const CARD_W = Math.min(SCREEN_W - 40, 460);
const CARD_H = Math.min(Math.round(CARD_W * 1.28), 560);
const FLY_OUT = SCREEN_W * 1.3;
const SWIPE_DISTANCE = SCREEN_W * 0.2;
const SWIPE_VELOCITY = 0.8;

// Tinder-style carousel: each card is a subject. Swipe either way to move to the next subject
// (the deck loops); tap a card to open it.
export default function SubjectSwipeDeck({ subjects, onOpen }: Props) {
  const n = subjects.length;
  const [index, setIndex] = useState(0);
  const pos = useRef(new Animated.ValueXY()).current;
  const nRef = useRef(n);
  const subjectsRef = useRef(subjects);
  const onOpenRef = useRef(onOpen);
  const indexRef = useRef(0);
  useEffect(() => {
    nRef.current = n;
    subjectsRef.current = subjects;
    onOpenRef.current = onOpen;
    indexRef.current = index;
  });
  useEffect(() => {
    if (index >= n && n > 0) setIndex(0);
  }, [n, index]);

  function springBack() {
    Animated.spring(pos, { toValue: { x: 0, y: 0 }, friction: 6, useNativeDriver: false }).start();
  }
  function goTo(updater: (i: number) => number) {
    pos.setValue({ x: 0, y: 0 });
    setIndex((i) => updater(i));
  }
  function flyOut(direction: 1 | -1) {
    if (nRef.current <= 1) return springBack();
    Animated.timing(pos, { toValue: { x: direction * FLY_OUT, y: 0 }, duration: 230, useNativeDriver: false }).start(() =>
      goTo((i) => (i + 1) % nRef.current)
    );
  }
  const flyOutRef = useRef(flyOut);
  flyOutRef.current = flyOut;
  const springRef = useRef(springBack);
  springRef.current = springBack;

  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy) * 1.2,
      onPanResponderMove: (_, g) => pos.setValue({ x: g.dx, y: g.dy * 0.15 }),
      onPanResponderRelease: (_, g) => {
        if (Math.abs(g.dx) > SWIPE_DISTANCE || Math.abs(g.vx) > SWIPE_VELOCITY) flyOutRef.current(g.dx >= 0 ? 1 : -1);
        else springRef.current();
      },
      onPanResponderTerminate: () => springRef.current(),
    })
  ).current;

  if (n === 0) return null;

  const rotate = pos.x.interpolate({ inputRange: [-SCREEN_W, 0, SCREEN_W], outputRange: ["-12deg", "0deg", "12deg"] });
  const nextScale = pos.x.interpolate({ inputRange: [-SCREEN_W, 0, SCREEN_W], outputRange: [1, 0.94, 1] });
  const s = subjects[index];
  const peek1 = n > 1 ? subjects[(index + 1) % n] : null;
  const peek2 = n > 2 ? subjects[(index + 2) % n] : null;

  const cardBase = {
    position: "absolute" as const,
    width: CARD_W,
    height: CARD_H,
    borderRadius: 28,
    overflow: "hidden" as const,
    backgroundColor: "#222",
  };

  function Face({ sub, big }: { sub: DeckSubject; big?: boolean }) {
    return (
      <>
        {sub.image ? (
          <Image source={sub.image} style={{ position: "absolute", width: "100%", height: "100%" }} resizeMode="cover" />
        ) : (
          <View style={{ position: "absolute", width: "100%", height: "100%", backgroundColor: sub.accent, alignItems: "center", justifyContent: "center" }}>
            <View style={{ position: "absolute", width: "100%", height: "55%", top: 0, backgroundColor: sub.accentLight, opacity: 0.55 }} />
            <Text style={{ fontSize: 96 }}>{sub.icon}</Text>
          </View>
        )}
        {/* darkening scrim so the title stays readable on any photo */}
        <View style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: "46%", backgroundColor: "rgba(10,8,6,0.62)" }} />
        <View style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: "22%", backgroundColor: "rgba(10,8,6,0.3)" }} />
        {big && sub.tier && (
          <View style={{ position: "absolute", top: 16, right: 16, width: 36, height: 36, borderRadius: 18, backgroundColor: "white", alignItems: "center", justifyContent: "center" }}>
            <Text style={{ fontSize: 19 }}>{sub.tier.emoji}</Text>
          </View>
        )}
        <View style={{ position: "absolute", left: 22, right: 22, bottom: 22 }}>
          <Text style={{ color: "white", fontSize: 32, fontWeight: "800" }}>{sub.name}</Text>
          {!!sub.tagline && <Text style={{ color: "rgba(255,255,255,0.85)", fontSize: 16, marginTop: 4 }}>{sub.tagline}</Text>}
          {big && (
            <View style={{ alignSelf: "flex-start", marginTop: 14, backgroundColor: "rgba(255,255,255,0.95)", borderRadius: 999, paddingHorizontal: 16, paddingVertical: 9 }}>
              <Text style={{ fontWeight: "700", color: colors.ink }}>{sub.comingSoon ? "Coming soon" : "Tap to explore →"}</Text>
            </View>
          )}
        </View>
      </>
    );
  }

  return (
    <View style={{ alignItems: "center" }}>
      <View style={{ width: CARD_W, height: CARD_H + 30 }}>
        {peek2 && (
          <View style={[cardBase, { top: 28, transform: [{ scale: 0.86 }], opacity: 0.5 }]}>
            <Face sub={peek2} />
          </View>
        )}
        {peek1 && (
          <Animated.View style={[cardBase, { top: 14, transform: [{ scale: nextScale }], opacity: 0.9 }]}>
            <Face sub={peek1} />
          </Animated.View>
        )}
        <Animated.View
          {...pan.panHandlers}
          style={[
            cardBase,
            { top: 0, transform: [{ translateX: pos.x }, { translateY: pos.y }, { rotate }], shadowColor: s.accent, shadowOpacity: 0.4, shadowRadius: 24, shadowOffset: { width: 0, height: 16 }, elevation: 10 },
          ]}
        >
          <TouchableOpacity
            activeOpacity={0.95}
            style={{ flex: 1 }}
            disabled={s.comingSoon}
            onPress={() => onOpenRef.current(subjectsRef.current[indexRef.current].id)}
            accessibilityRole="button"
            accessibilityLabel={`${s.name}. ${s.tagline}`}
          >
            <Face sub={s} big />
          </TouchableOpacity>
        </Animated.View>
      </View>

      <View style={{ width: CARD_W, flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 8 }}>
        <TouchableOpacity
          onPress={() => n > 1 && goTo((i) => (i - 1 + nRef.current) % nRef.current)}
          accessibilityLabel="Previous subject"
          style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: "white", alignItems: "center", justifyContent: "center", shadowColor: "#000", shadowOpacity: 0.12, shadowRadius: 6, elevation: 3 }}
        >
          <Text style={{ fontSize: 22, fontWeight: "700", color: colors.ink }}>‹</Text>
        </TouchableOpacity>
        <View style={{ flexDirection: "row", gap: 6, alignItems: "center" }}>
          {subjects.map((x, i) => (
            <View key={x.id} style={{ height: 8, width: i === index ? 22 : 8, borderRadius: 4, backgroundColor: i === index ? s.accent : "rgba(0,0,0,0.15)" }} />
          ))}
        </View>
        <TouchableOpacity
          onPress={() => flyOut(-1)}
          accessibilityLabel="Next subject"
          style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: colors.ink, alignItems: "center", justifyContent: "center" }}
        >
          <Text style={{ fontSize: 22, fontWeight: "700", color: "white" }}>›</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
