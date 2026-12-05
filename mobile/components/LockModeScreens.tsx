import { useEffect, useState } from "react";
import { View, Text, TextInput, TouchableOpacity, Modal, Pressable } from "react-native";
import { router } from "expo-router";
import { usePrivacyLock } from "@/contexts/PrivacyLockContext";
import { trustedNow } from "@/lib/lockModes";
import { vintage, serif } from "@/lib/vintage";
import PinPad from "@/components/PinPad";

// Full-screen replacements for Home / Messages while a Learning Mode or password lock is active
// (PrivacyLockScreen picks between these and the PIN pad). Masterclasses (Learn tab) and the
// member's own profile (Me tab) are never gated, so both screens point people there.

export function Ornament() {
  return (
    <Text style={{ fontFamily: serif, color: vintage.brass, fontSize: 18, letterSpacing: 6, marginBottom: 14 }}>✦ ✦ ✦</Text>
  );
}

// Double-ruled parchment card: a 2px brass outline with a thin inner line, like an old certificate.
export function Frame({ children }: { children: React.ReactNode }) {
  return (
    <View style={{ borderWidth: 2, borderColor: vintage.brass, borderRadius: 6, padding: 4, width: "100%", maxWidth: 380, backgroundColor: vintage.parchment }}>
      <View style={{ borderWidth: 1, borderColor: vintage.brass, borderRadius: 3, padding: 22, alignItems: "center" }}>{children}</View>
    </View>
  );
}

export function VintageAction({ label, onPress, primary, disabled }: { label: string; onPress: () => void; primary?: boolean; disabled?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => ({
        alignSelf: "stretch",
        alignItems: "center",
        paddingVertical: 12,
        marginTop: 10,
        borderRadius: 4,
        borderWidth: 1.5,
        borderColor: vintage.ink,
        backgroundColor: primary ? vintage.ink : vintage.parchmentDark,
        opacity: disabled ? 0.5 : 1,
        transform: [{ translateY: pressed ? 1 : 0 }],
      })}
    >
      <Text style={{ fontFamily: serif, fontWeight: "700", fontSize: 14, letterSpacing: 1.2, textTransform: "uppercase", color: primary ? vintage.parchment : vintage.ink }}>
        {label}
      </Text>
    </Pressable>
  );
}

function formatRemaining(ms: number): string {
  const total = Math.ceil(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return [h, m, s].map((n) => String(n).padStart(2, "0")).join(":");
}

export function LearningModeScreen({ label }: { label: string }) {
  const { learningRemainingMs } = usePrivacyLock();
  const unlocksAt = new Date(trustedNow() + learningRemainingMs);
  return (
    <View style={{ flex: 1, backgroundColor: vintage.parchmentDark, alignItems: "center", justifyContent: "center", padding: 24 }}>
      <Frame>
        <Ornament />
        <Text style={{ fontFamily: serif, fontSize: 12, letterSpacing: 3, textTransform: "uppercase", color: vintage.inkSoft }}>Learning Mode</Text>
        <Text style={{ fontFamily: serif, fontSize: 24, fontWeight: "700", color: vintage.ink, marginTop: 6, marginBottom: 14, textAlign: "center" }}>
          {label} is resting
        </Text>
        <Text style={{ fontFamily: serif, fontSize: 40, color: vintage.burgundy, letterSpacing: 2 }}>{formatRemaining(learningRemainingMs)}</Text>
        <Text style={{ fontFamily: serif, fontSize: 13, color: vintage.inkSoft, marginTop: 4, marginBottom: 16, textAlign: "center" }}>
          Unlocks on its own at {unlocksAt.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
          {unlocksAt.toDateString() !== new Date().toDateString() ? `, ${unlocksAt.toLocaleDateString([], { weekday: "long" })}` : ""}
        </Text>
        <Text style={{ fontFamily: serif, fontSize: 14, lineHeight: 20, color: vintage.ink, textAlign: "center" }}>
          Your 24-hour scrolling lock is on: Home and Messages stay closed so you can focus. It can't be undone early. Every masterclass is still open to you, and you can still post from your profile.
        </Text>
        <VintageAction label="Go to masterclasses" primary onPress={() => router.navigate("/(tabs)/learn")} />
        <VintageAction label="My profile" onPress={() => router.navigate("/(tabs)/me")} />
      </Frame>
    </View>
  );
}

const MAX_ATTEMPTS = 5;
const COOLDOWN_MS = 30 * 1000;

export function PasswordLockScreen({ label }: { label: string }) {
  const { unlockPasswordLock } = usePrivacyLock();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [attempts, setAttempts] = useState(0);
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [resetOpen, setResetOpen] = useState(false);

  useEffect(() => {
    if (cooldownUntil <= Date.now()) return;
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, [cooldownUntil]);

  const coolingDown = cooldownUntil > now;

  async function handleUnlock() {
    if (!password || coolingDown) return;
    const ok = await unlockPasswordLock(password);
    if (ok) return;
    const next = attempts + 1;
    setPassword("");
    if (next >= MAX_ATTEMPTS) {
      setAttempts(0);
      setCooldownUntil(Date.now() + COOLDOWN_MS);
      setNow(Date.now());
      setError("Too many tries — please wait 30 seconds.");
    } else {
      setAttempts(next);
      setError("Incorrect password");
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: vintage.parchmentDark, alignItems: "center", justifyContent: "center", padding: 24 }}>
      <Frame>
        <Ornament />
        <Text style={{ fontFamily: serif, fontSize: 12, letterSpacing: 3, textTransform: "uppercase", color: vintage.inkSoft }}>Locked with password</Text>
        <Text style={{ fontFamily: serif, fontSize: 24, fontWeight: "700", color: vintage.ink, marginTop: 6, marginBottom: 8, textAlign: "center" }}>
          {label} is locked
        </Text>
        <Text style={{ fontFamily: serif, fontSize: 14, color: vintage.inkSoft, marginBottom: 16, textAlign: "center" }}>
          Enter your password to open it. Masterclasses and your profile stay open.
        </Text>
        <TextInput
          value={password}
          onChangeText={(t) => {
            setPassword(t);
            if (error) setError(null);
          }}
          placeholder="Password"
          placeholderTextColor={vintage.inkSoft}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          onSubmitEditing={handleUnlock}
          style={{ alignSelf: "stretch", fontFamily: serif, fontSize: 17, color: vintage.ink, borderWidth: 1.5, borderColor: vintage.ink, borderRadius: 4, paddingHorizontal: 12, paddingVertical: 10, backgroundColor: "#FBF5E4" }}
        />
        {error && <Text style={{ fontFamily: serif, color: vintage.error, fontSize: 13, marginTop: 8, textAlign: "center" }}>{error}</Text>}
        <VintageAction label="Unlock" primary onPress={handleUnlock} disabled={!password || coolingDown} />
        <TouchableOpacity onPress={() => setResetOpen(true)} style={{ marginTop: 16 }}>
          <Text style={{ fontFamily: serif, fontSize: 13, color: vintage.ink, textDecorationLine: "underline" }}>Forgot password?</Text>
        </TouchableOpacity>
      </Frame>
      <PasswordResetModal visible={resetOpen} onClose={() => setResetOpen(false)} />
    </View>
  );
}

// "Forgot password?" — emails a one-time 6-digit code to the account's own registered address
// (the same callables as "Forgot PIN"); a valid code lifts the password lock. Guest accounts have
// no email, so for them the request fails and we say so plainly.
function PasswordResetModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { requestReset, resetPasswordLock } = usePrivacyLock();
  const [sending, setSending] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [codeSentTo, setCodeSentTo] = useState<string | null>(null);
  const [resetKey, setResetKey] = useState(0);

  async function sendCode() {
    setSending(true);
    setError(null);
    const result = await requestReset();
    setSending(false);
    if (!result.ok) {
      setError(
        (result.error ?? "Couldn't send a reset code.") +
          " Guest accounts have no email on file, so a forgotten password can't be reset for them."
      );
      return;
    }
    setCodeSentTo(result.email ?? null);
  }

  async function handleCode(code: string) {
    const ok = await resetPasswordLock(code);
    if (!ok) {
      setError("That code is incorrect or expired");
      setResetKey((k) => k + 1);
    } else {
      onClose();
    }
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onShow={() => { setResetKey((k) => k + 1); sendCode(); }} onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: "rgba(40,28,16,0.55)", alignItems: "center", justifyContent: "center", padding: 20 }}>
        <Frame>
          <Text style={{ fontFamily: serif, fontSize: 20, fontWeight: "700", color: vintage.ink, marginBottom: 6, textAlign: "center" }}>Reset your password</Text>
          <Text style={{ fontFamily: serif, fontSize: 14, color: vintage.inkSoft, marginBottom: error ? 8 : 18, textAlign: "center" }}>
            {sending ? "Sending a code to your email…" : codeSentTo ? `We sent a 6-digit code to ${codeSentTo}` : ""}
          </Text>
          {error && <Text style={{ fontFamily: serif, color: vintage.error, fontSize: 13, marginBottom: 14, textAlign: "center" }}>{error}</Text>}
          {!sending && codeSentTo && <PinPad length={6} error={!!error} resetKey={resetKey} onComplete={handleCode} />}
          {!sending && codeSentTo && (
            <TouchableOpacity onPress={sendCode} style={{ marginTop: 12 }}>
              <Text style={{ fontFamily: serif, fontSize: 13, color: vintage.ink, textDecorationLine: "underline" }}>Resend code</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity onPress={onClose} style={{ marginTop: 12 }}>
            <Text style={{ fontFamily: serif, fontSize: 13, color: vintage.inkSoft, textDecorationLine: "underline" }}>Cancel</Text>
          </TouchableOpacity>
        </Frame>
      </View>
    </Modal>
  );
}
