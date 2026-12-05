import { useState } from "react";
import { View, Text, Modal, Pressable, TextInput, TouchableOpacity } from "react-native";
import { usePrivacyLock } from "@/contexts/PrivacyLockContext";
import { vintage, serif } from "@/lib/vintage";
import { Frame, Ornament, VintageAction } from "@/components/LockModeScreens";

// The two buttons on the Home screen that lock Home + Messages (the "scrolling" tabs) so a person
// can focus on learning: Learning Mode (24 hours, can't be undone early) and Lock with Password
// (stays locked until the chosen password is entered). Masterclasses and the member's own
// profile (where they can still post) are never locked — see PrivacyLockContext / lib/lockModes.ts.

function VintageButton({ title, subtitle, onPress }: { title: string; subtitle: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={{ flex: 1 }} accessibilityRole="button" accessibilityLabel={`${title}. ${subtitle}`}>
      {({ pressed }) => (
        <View
          style={{
            borderWidth: 2,
            borderColor: vintage.brass,
            borderRadius: 6,
            padding: 3,
            backgroundColor: vintage.parchment,
            shadowColor: vintage.ink,
            shadowOffset: { width: pressed ? 1 : 3, height: pressed ? 1 : 3 },
            shadowOpacity: 0.35,
            shadowRadius: 0,
            elevation: pressed ? 1 : 3,
            transform: [{ translateX: pressed ? 2 : 0 }, { translateY: pressed ? 2 : 0 }],
          }}
        >
          <View style={{ borderWidth: 1, borderColor: vintage.brass, borderRadius: 3, paddingVertical: 11, paddingHorizontal: 8, alignItems: "center" }}>
            <Text style={{ fontFamily: serif, color: vintage.brass, fontSize: 12, letterSpacing: 4, marginBottom: 4 }}>✦ ✦ ✦</Text>
            <Text style={{ fontFamily: serif, fontWeight: "700", fontSize: 13, letterSpacing: 1.6, textTransform: "uppercase", color: vintage.ink, textAlign: "center" }}>
              {title}
            </Text>
            <Text style={{ fontFamily: serif, fontStyle: "italic", fontSize: 12, color: vintage.inkSoft, marginTop: 3, textAlign: "center" }}>{subtitle}</Text>
          </View>
        </View>
      )}
    </Pressable>
  );
}

function Bullet({ children }: { children: string }) {
  return (
    <View style={{ flexDirection: "row", gap: 8, marginBottom: 6, alignSelf: "stretch" }}>
      <Text style={{ fontFamily: serif, color: vintage.brass, fontSize: 14 }}>✦</Text>
      <Text style={{ flex: 1, fontFamily: serif, fontSize: 14, lineHeight: 20, color: vintage.ink }}>{children}</Text>
    </View>
  );
}

function ModalShell({ visible, onClose, children }: { visible: boolean; onClose: () => void; children: React.ReactNode }) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: "rgba(40,28,16,0.55)", alignItems: "center", justifyContent: "center", padding: 20 }}>
        <Frame>{children}</Frame>
      </View>
    </Modal>
  );
}

const inputStyle = {
  alignSelf: "stretch" as const,
  fontFamily: serif,
  fontSize: 16,
  color: vintage.ink,
  borderWidth: 1.5,
  borderColor: vintage.ink,
  borderRadius: 4,
  paddingHorizontal: 12,
  paddingVertical: 10,
  backgroundColor: "#FBF5E4",
  marginTop: 8,
};

export default function LockModeButtons() {
  const { startLearningMode, startPasswordLock } = usePrivacyLock();
  const [learningOpen, setLearningOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");

  function closeAll() {
    setLearningOpen(false);
    setPasswordOpen(false);
    setError(null);
    setPassword("");
    setConfirm("");
  }

  async function confirmLearning() {
    setBusy(true);
    setError(null);
    try {
      await startLearningMode();
      closeAll();
    } catch {
      setError("Couldn't start Learning Mode — please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function confirmPassword() {
    if (password.length < 4) return setError("Use at least 4 characters.");
    if (password !== confirm) return setError("The two passwords don't match.");
    setBusy(true);
    setError(null);
    try {
      await startPasswordLock(password);
      closeAll();
    } catch {
      setError("Couldn't lock — please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <View style={{ flexDirection: "row", gap: 12, paddingHorizontal: 16, marginTop: 14 }}>
        <VintageButton title="Learning Mode" subtitle="24-hour scrolling lock" onPress={() => setLearningOpen(true)} />
        <VintageButton title="Lock with Password" subtitle="Opens only with your password" onPress={() => setPasswordOpen(true)} />
      </View>

      <ModalShell visible={learningOpen} onClose={closeAll}>
        <Ornament />
        <Text style={{ fontFamily: serif, fontSize: 22, fontWeight: "700", color: vintage.ink, textAlign: "center" }}>Learning Mode</Text>
        <Text style={{ fontFamily: serif, fontStyle: "italic", fontSize: 14, color: vintage.inkSoft, marginTop: 2, marginBottom: 14, textAlign: "center" }}>
          the 24-hour scrolling lock
        </Text>
        <Bullet>Home and Messages lock for the next 24 hours, so there's nothing to scroll.</Bullet>
        <Bullet>It can't be undone early — it opens by itself when the 24 hours are up.</Bullet>
        <Bullet>Every masterclass stays open, so you can keep learning.</Bullet>
        <Bullet>You can still post from your profile (the Me tab).</Bullet>
        {error && <Text style={{ fontFamily: serif, color: vintage.error, fontSize: 13, marginTop: 4 }}>{error}</Text>}
        <VintageAction label={busy ? "Starting…" : "Start 24-hour lock"} primary onPress={confirmLearning} disabled={busy} />
        <VintageAction label="Not now" onPress={closeAll} disabled={busy} />
      </ModalShell>

      <ModalShell visible={passwordOpen} onClose={closeAll}>
        <Ornament />
        <Text style={{ fontFamily: serif, fontSize: 22, fontWeight: "700", color: vintage.ink, textAlign: "center" }}>Lock with Password</Text>
        <Text style={{ fontFamily: serif, fontSize: 14, lineHeight: 20, color: vintage.inkSoft, marginTop: 6, marginBottom: 6, textAlign: "center" }}>
          Home and Messages stay locked until you enter this password. Masterclasses and your profile stay open.
        </Text>
        <TextInput value={password} onChangeText={setPassword} placeholder="Choose a password" placeholderTextColor={vintage.inkSoft} secureTextEntry autoCapitalize="none" autoCorrect={false} style={inputStyle} />
        <TextInput value={confirm} onChangeText={setConfirm} placeholder="Type it again" placeholderTextColor={vintage.inkSoft} secureTextEntry autoCapitalize="none" autoCorrect={false} style={inputStyle} />
        <Text style={{ fontFamily: serif, fontSize: 12, lineHeight: 17, color: vintage.inkSoft, marginTop: 8, textAlign: "center" }}>
          Forgot it? We can email a reset code to your account's email — guest accounts can't be reset, so write it down.
        </Text>
        {error && <Text style={{ fontFamily: serif, color: vintage.error, fontSize: 13, marginTop: 6 }}>{error}</Text>}
        <VintageAction label={busy ? "Locking…" : "Lock now"} primary onPress={confirmPassword} disabled={busy} />
        <VintageAction label="Cancel" onPress={closeAll} disabled={busy} />
      </ModalShell>
    </>
  );
}
