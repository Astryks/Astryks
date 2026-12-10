import { View, Text, Image, ScrollView, TouchableOpacity } from "react-native";
import { useVideoPlayer, VideoView } from "expo-video";
import { colors } from "@/lib/styles";
import SubscriptionDisclosure from "@/components/SubscriptionDisclosure";
import { PRICE_CURRENCY_NOTE } from "@/lib/geo";
import type { DisplayPricing } from "@/lib/pricing";
import type { PlanId } from "@/lib/purchases";

type Props = {
  name: string;
  tagline?: string;
  description?: string;
  trailerUrl?: string; // mp4 or HLS (.m3u8)
  image?: any;
  images?: string[]; // 3-4 gallery photos
  icon: string;
  accent: string;
  accentLight: string;
  pricing: DisplayPricing;
  loadingPlan: PlanId | null;
  confirming: boolean;
  error: string | null;
  onSubscribe: (plan: PlanId) => void;
  onTryPreview: () => void;
  onBack: () => void;
};

function Trailer({ url }: { url: string }) {
  const player = useVideoPlayer(url, (p) => {
    p.loop = false;
  });
  return <VideoView player={player} style={{ width: "100%", aspectRatio: 16 / 9, backgroundColor: "black" }} nativeControls contentFit="cover" allowsFullscreen />;
}

// What a non-subscriber sees after tapping a subject: hero or trailer, what's inside, and plans.
export default function SubjectDetailScreen(p: Props) {
  const busy = p.loadingPlan !== null || p.confirming;
  return (
    <ScrollView style={{ backgroundColor: colors.paper }} contentContainerStyle={{ padding: 16, paddingTop: 56, paddingBottom: 48 }}>
      <TouchableOpacity onPress={p.onBack} style={{ marginBottom: 12 }}>
        <Text style={{ color: colors.muted }}>← Subjects</Text>
      </TouchableOpacity>

      <View style={{ borderRadius: 24, overflow: "hidden", backgroundColor: p.accentLight, marginBottom: 22 }}>
        {p.trailerUrl ? (
          <Trailer url={p.trailerUrl} />
        ) : p.image ? (
          <Image source={p.image} style={{ width: "100%", aspectRatio: 16 / 9 }} resizeMode="cover" />
        ) : (
          <View style={{ width: "100%", aspectRatio: 16 / 9, backgroundColor: p.accent, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ fontSize: 72 }}>{p.icon}</Text>
          </View>
        )}
        <View style={{ padding: 20 }}>
          <Text style={{ fontSize: 30, fontWeight: "800", color: colors.ink }}>{p.name}</Text>
          {!!p.tagline && <Text style={{ fontSize: 16, color: colors.muted, marginTop: 4 }}>{p.tagline}</Text>}
          {!!p.description && <Text style={{ fontSize: 15, color: colors.ink, opacity: 0.75, marginTop: 12, lineHeight: 22 }}>{p.description}</Text>}
        </View>
      </View>

      {!!p.images && p.images.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={252} decelerationRate="fast" style={{ marginHorizontal: -16, marginBottom: 22 }} contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }}>
          {p.images.slice(0, 6).map((u, i) => (
            <Image key={i} source={{ uri: u }} style={{ width: 240, height: 300, borderRadius: 18 }} resizeMode="cover" />
          ))}
        </ScrollView>
      )}

      <Text style={{ fontSize: 22, fontWeight: "800", color: colors.ink, marginBottom: 6 }}>Sign up to unlock {p.name}</Text>
      <Text style={{ fontSize: 15, color: colors.muted, marginBottom: 14 }}>Every masterclass in every subject. Weekly or annual, cancel any time.</Text>

      {!!p.error && <Text style={{ fontSize: 14, color: "#B3261E", marginBottom: 10 }}>{p.error}</Text>}
      {p.confirming && <Text style={{ fontSize: 14, color: colors.muted, marginBottom: 10 }}>Confirming your subscription…</Text>}

      <TouchableOpacity
        onPress={() => p.onSubscribe("weekly")}
        disabled={busy}
        style={{ backgroundColor: colors.ink, borderRadius: 16, paddingVertical: 14, alignItems: "center", marginBottom: 10, opacity: busy ? 0.6 : 1 }}
      >
        <Text style={{ color: "white", fontSize: 17, fontWeight: "700" }}>{p.loadingPlan === "weekly" ? "Loading…" : "Subscribe Weekly"}</Text>
        {p.loadingPlan !== "weekly" && <Text style={{ color: "white", fontSize: 13, opacity: 0.85, marginTop: 2 }}>{p.pricing.weeklyDisplay}</Text>}
      </TouchableOpacity>
      <TouchableOpacity
        onPress={() => p.onSubscribe("annual")}
        disabled={busy}
        style={{ backgroundColor: "white", borderWidth: 1.5, borderColor: colors.ink, borderRadius: 16, paddingVertical: 14, alignItems: "center", marginBottom: 12, opacity: busy ? 0.6 : 1 }}
      >
        <Text style={{ color: colors.ink, fontSize: 17, fontWeight: "700" }}>{p.loadingPlan === "annual" ? "Loading…" : "Subscribe Annual"}</Text>
        {p.loadingPlan !== "annual" && (
          <>
            {/* Billed amount stays the most prominent price (Apple Guideline 3.1.2(c)). */}
            <Text style={{ color: colors.ink, fontSize: 14, marginTop: 2 }}>{p.pricing.annualDisplay} billed yearly</Text>
            <Text style={{ color: colors.muted, fontSize: 11, marginTop: 1 }}>({p.pricing.annualPerWeekDisplay})</Text>
          </>
        )}
      </TouchableOpacity>
      {!p.pricing.isExact && <Text style={{ fontSize: 11, color: colors.muted, textAlign: "center", marginBottom: 10 }}>{PRICE_CURRENCY_NOTE}</Text>}
      <SubscriptionDisclosure style={{ textAlign: "center", marginBottom: 12 }} />
      <TouchableOpacity onPress={p.onTryPreview}>
        <Text style={{ textAlign: "center", color: colors.muted, textDecorationLine: "underline", paddingVertical: 8 }}>Or try 10 free minutes of {p.name}</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}
