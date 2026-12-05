import * as SecureStore from "expo-secure-store";
import * as Crypto from "expo-crypto";

// Two manual locks for the Home feed and Messages (see PrivacyLockContext), started from buttons
// on the Home screen:
//   - Learning Mode: a 24-hour "scrolling lock" that can't be undone early — it ends by itself.
//   - Password lock: stays locked until the password chosen when it was started is entered.
// Masterclasses (Learn tab) and the member's own profile (Me tab) are never locked by either.
//
// Unlike the PIN-based Privacy Lock (lib/privacyLock.ts, keyed per account), these are
// DEVICE-WIDE: the whole point is a lock the person can't walk around, and signing out and into
// another account (the app creates a fresh guest account automatically) would otherwise lift a
// per-account lock instantly. SecureStore is the iOS Keychain / Android Keystore.
export const LEARNING_MODE_MS = 24 * 60 * 60 * 1000;

const LEARNING_KEY = "astryks_learning_mode_until";
const PASSWORD_ACTIVE_KEY = "astryks_password_lock_active";
const PASSWORD_HASH_KEY = "astryks_lock_password_hash";
const PASSWORD_SALT_KEY = "astryks_lock_password_salt";

// Best-effort server clock: the HTTP Date header from our own site, so putting the phone's clock
// forward doesn't end a 24-hour lock early. If we're offline the device clock is used.
let serverOffsetMs = 0;

export async function syncServerTime(): Promise<void> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    const res = await fetch("https://astryks.com", { method: "HEAD", signal: controller.signal });
    clearTimeout(timer);
    const header = res.headers.get("date");
    const server = header ? Date.parse(header) : NaN;
    if (!Number.isNaN(server)) serverOffsetMs = server - Date.now();
  } catch {
    // Offline or slow — keep whatever offset we already had.
  }
}

export function trustedNow(): number {
  return Date.now() + serverOffsetMs;
}

// Time left on a Learning Mode lock, never more than 24 hours — so a phone clock rolled back
// after the lock started can't turn it into a multi-day lock.
export function learningRemainingMs(until: number | null): number {
  if (!until) return 0;
  return Math.max(0, Math.min(until - trustedNow(), LEARNING_MODE_MS));
}

export async function getLearningUntil(): Promise<number | null> {
  const raw = await SecureStore.getItemAsync(LEARNING_KEY);
  const until = raw ? Number(raw) : NaN;
  return Number.isFinite(until) ? until : null;
}

export async function startLearningMode(): Promise<number> {
  await syncServerTime();
  const until = trustedNow() + LEARNING_MODE_MS;
  await SecureStore.setItemAsync(LEARNING_KEY, String(until));
  return until;
}

export async function clearLearningMode(): Promise<void> {
  await SecureStore.deleteItemAsync(LEARNING_KEY);
}

async function hashPassword(salt: string, password: string): Promise<string> {
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${salt}:${password}`);
}

export async function startPasswordLock(password: string): Promise<void> {
  const bytes = await Crypto.getRandomBytesAsync(16);
  const salt = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  await SecureStore.setItemAsync(PASSWORD_SALT_KEY, salt);
  await SecureStore.setItemAsync(PASSWORD_HASH_KEY, await hashPassword(salt, password));
  await SecureStore.setItemAsync(PASSWORD_ACTIVE_KEY, "1");
}

// Active only if a password hash exists too — a half-written state must never lock someone out
// with no way to enter a password.
export async function isPasswordLockActive(): Promise<boolean> {
  const [active, hash] = await Promise.all([
    SecureStore.getItemAsync(PASSWORD_ACTIVE_KEY),
    SecureStore.getItemAsync(PASSWORD_HASH_KEY),
  ]);
  return active === "1" && !!hash;
}

export async function verifyLockPassword(password: string): Promise<boolean> {
  const [salt, stored] = await Promise.all([
    SecureStore.getItemAsync(PASSWORD_SALT_KEY),
    SecureStore.getItemAsync(PASSWORD_HASH_KEY),
  ]);
  if (!salt || !stored) return false;
  return (await hashPassword(salt, password)) === stored;
}

export async function clearPasswordLock(): Promise<void> {
  await Promise.all([
    SecureStore.deleteItemAsync(PASSWORD_ACTIVE_KEY),
    SecureStore.deleteItemAsync(PASSWORD_HASH_KEY),
    SecureStore.deleteItemAsync(PASSWORD_SALT_KEY),
  ]);
}
