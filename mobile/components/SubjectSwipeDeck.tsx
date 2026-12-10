import { useRef, useState } from "react";
import { View, Text, Image, Animated, FlatList, Pressable, TouchableOpacity, useWindowDimensions } from "react-native";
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

const AnimatedFlatList = Animated.createAnimatedComponent(FlatList<DeckSubject>);

function Backdrop({ s }: { s: DeckSubject }) {
  return s.image ? (
    <Image source={s.image} style={{ position: "absolute", width: "100%", height: "100%" }} resizeMode="cover" />
  ) : (
    <View style={{ position: "absolute", width: "100%", height: "100%", backgroundColor: s.accent, alignItems: "center", justifyContent: "center" }}>
      <View style={{ position: "absolute", top: 0, width: "100%", height: "55%", backgroundColor: s.accentLight, opacity: 0.55 }} />
      <Text style={{ fontSize: 110 }}>{s.icon}</Text>
    </View>
  );
}

// Subject picker, tuned per device:
//  - iPhone: full-screen, one subject per page, Stories-style (segmented progress at the top, tap the
//    left/right edge to go back/forward, tap the middle or the button to open, parallax photo, wraps
//    around at the ends).
//  - iPad: a rail of tall poster cards, two on screen at a time with the next one peeking in.
export default function SubjectSwipeDeck({ subjects, onOpen }: Props) {
  const { height } = useWindowDimensions();
  const [w, setW] = useState(0);
  const [page, setPage] = useState(0);
  const scrollX = useRef(new Animated.Value(0)).current;
  const list = useRef<FlatList<DeckSubject>>(null);
  const n = subjects.length;
  const tablet = w >= 600;

  if (n === 0) return null;

  const pageH = tablet ? Math.min(Math.round(height * 0.68), 640) : Math.max(480, height - 92);
  const itemW = tablet ? Math.round(w * 0.46) : w;
  const gap = tablet ? 14 : 0;
  const interval = itemW + gap;

  function goTo(i: number) {
    const t = ((i % n) + n) % n; // wraps at both ends
    list.current?.scrollToOffset({ offset: t * interval, animated: true });
  }

  return (
    <View onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))} style={{ width: "100%" }}>
      {w > 0 && (
        <View style={{ height: pageH + (tablet ? 36 : 0) }}>
          <AnimatedFlatList
            ref={list as any}
            data={subjects}
            keyExtractor={(s) => s.id}
            horizontal
            showsHorizontalScrollIndicator={false}
            decelerationRate="fast"
            snapToInterval={interval}
            snapToAlignment="start"
            disableIntervalMomentum
            contentContainerStyle={tablet ? { paddingHorizontal: 16, paddingTop: 18, gap } : undefined}
            onScroll={Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], { useNativeDriver: true })}
            scrollEventThrottle={16}
            onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / interval))}
            getItemLayout={(_, index) => ({ length: interval, offset: interval * index, index })}
            renderItem={({ item: s, index: i }) => {
              const input = [(i - 1) * interval, i * interval, (i + 1) * interval];
              const imgX = scrollX.interpolate({ inputRange: input, outputRange: [-itemW * 0.28, 0, itemW * 0.28], extrapolate: "clamp" });
              const textX = scrollX.interpolate({ inputRange: input, outputRange: [itemW * 0.12, 0, -itemW * 0.12], extrapolate: "clamp" });
              const textO = scrollX.interpolate({ inputRange: input, outputRange: [0, 1, 0], extrapolate: "clamp" });
              const scale = tablet ? scrollX.interpolate({ inputRange: input, outputRange: [0.94, 1, 0.94], extrapolate: "clamp" }) : 1;
              return (
                <Animated.View
                  style={{
                    width: itemW,
                    height: pageH,
                    overflow: "hidden",
                    borderRadius: tablet ? 28 : 0,
                    transform: [{ scale: scale as any }],
                    backgroundColor: "#222",
                  }}
                >
                  <Pressable
                    style={{ flex: 1 }}
                    accessibilityRole="button"
                    accessibilityLabel={`${s.name}. ${s.tagline}`}
                    onPress={(e) => {
                      const x = e.nativeEvent.locationX / itemW;
                      if (!tablet && x < 0.25) return goTo(i - 1);
                      if (!tablet && x > 0.75) return goTo(i + 1);
                      if (!s.comingSoon) onOpen(s.id);
                    }}
                  >
                    <Animated.View style={{ position: "absolute", top: 0, bottom: 0, left: -itemW * 0.2, right: -itemW * 0.2, transform: [{ translateX: imgX }] }}>
                      <Backdrop s={s} />
                    </Animated.View>
                    <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: "55%", backgroundColor: "rgba(10,8,6,0.6)" }} />
                    <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: "28%", backgroundColor: "rgba(10,8,6,0.3)" }} />
                    {!!s.tier && (
                      <View style={{ position: "absolute", top: tablet ? 16 : 56, right: 16, width: 36, height: 36, borderRadius: 18, backgroundColor: "white", alignItems: "center", justifyContent: "center" }}>
                        <Text style={{ fontSize: 19 }}>{s.tier.emoji}</Text>
                      </View>
                    )}
                    <Animated.View style={{ position: "absolute", left: 24, right: 24, bottom: tablet ? 28 : 36, opacity: textO, transform: [{ translateX: textX }] }}>
                      <Text style={{ color: "rgba(255,255,255,0.7)", fontSize: 12, fontWeight: "800", letterSpacing: 2.4, marginBottom: 8 }}>
                        {String(i + 1).padStart(2, "0")} / {String(n).padStart(2, "0")}
                      </Text>
                      <Text style={{ color: "white", fontSize: tablet ? 34 : 44, fontWeight: "800", lineHeight: tablet ? 38 : 48 }}>{s.name}</Text>
                      {!!s.tagline && <Text style={{ color: "rgba(255,255,255,0.88)", fontSize: 17, marginTop: 6 }}>{s.tagline}</Text>}
                      <View style={{ alignSelf: "flex-start", marginTop: 18, backgroundColor: "white", borderRadius: 999, paddingHorizontal: 22, paddingVertical: 13 }}>
                        <Text style={{ fontWeight: "700", fontSize: 16, color: colors.ink }}>{s.comingSoon ? "Coming soon" : "Watch trailer ▶"}</Text>
                      </View>
                    </Animated.View>
                  </Pressable>
                </Animated.View>
              );
            }}
          />
          {/* Stories-style segmented progress (phones) */}
          {!tablet && (
            <View pointerEvents="none" style={{ position: "absolute", top: 52, left: 12, right: 12, flexDirection: "row", gap: 5 }}>
              {subjects.map((x, i) => (
                <View key={x.id} style={{ flex: 1, height: 3, borderRadius: 2, backgroundColor: "rgba(255,255,255,0.35)", overflow: "hidden" }}>
                  <View style={{ height: 3, width: i <= page ? "100%" : "0%", backgroundColor: "white" }} />
                </View>
              ))}
            </View>
          )}
          {tablet && n > 2 && (
            <View style={{ position: "absolute", bottom: 0, left: 0, right: 0, flexDirection: "row", justifyContent: "center", gap: 6 }}>
              {subjects.map((x, i) => (
                <TouchableOpacity key={x.id} onPress={() => goTo(i)} hitSlop={8}>
                  <View style={{ height: 8, width: i === page ? 22 : 8, borderRadius: 4, backgroundColor: i === page ? colors.ink : "rgba(0,0,0,0.18)" }} />
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>
      )}
    </View>
  );
}
