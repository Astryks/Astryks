# Astryks Security Posture

Last updated: 2026-09-18 AEST. This document is the single source of truth for what's protected, what's deliberately deferred (and why), and what to check before shipping anything that touches user data, money, or auth.

## 2026-09-18 AEST — H2 legacy Storage world-read closed

- **What changed:** `web/storage.rules` legacy match `posts/{userId}/{fileName}` no longer uses
  `allow read: if true`. Reads are **owner-only**
  (`request.auth != null && request.auth.uid == userId`). Writes were already denied
  (`allow write: if false`) and stay denied. The visibility-aware
  `posts/{userId}/{postId}/{fileName}` rules are unchanged.
- **Why:** Anonymous/cross-user clients could still fetch private/flagged media that remained on
  the pre-postId flat path. Owner-only read stops that exfiltration while owners can still load
  their own files during migration.
- **Ops (Sid):** Finish / re-run the admin callable `migratePrivatePostMedia` (Firebase console
  or authenticated callable) so remaining private legacy objects move to the postId-scoped path.
  `securePostMediaOnHide` continues to migrate on hide/flag (Admin SDK; unaffected by Storage
  rules). Once legacy is empty, follow-up: flip legacy read to `allow read: if false`.

## Lesson video & transcript scraping protection

**Goal:** a bot must not be able to pull the whole lesson library (videos or transcripts).

- **No public path to the files.** Bunny video/library IDs live only in the server-only `lessonPlayback` collection (clients can't read it); the public `lessons` docs hold titles/order only. **Never store transcripts or captions text in `lessons` or any other client-readable doc** — if transcripts are added, put them in a server-only collection and serve them through a gated callable like `getLessonPlayback`.
- **Signed, expiring playback.** `getLessonPlayback` requires a signed-in account, applies the subscription / free-preview gate, signs a short-lived Bunny token, and fails closed if the signing key is missing.
- **Rate limits (`functions/index.js`):** 30 calls / 10 min and **80 lesson opens / 24 h per account**; free-preview playback is additionally capped at **150 / 24 h per network address** (salted hash only, no raw IPs stored) so throwaway guest accounts can't each farm a fresh preview.
- **Terms:** Section 10 forbids scraping/recording and automated access, and reserves the right to suspend accounts.
- **robots.txt** already disallows `/learn` and the other signed-in areas.

**Bunny dashboard settings (cannot be set from code — owner applies when uploading):** Stream library → Security: keep *Token Authentication* ON; add *Allowed domains* `astryks.com` and `www.astryks.com`; turn ON *Block Direct URL File Access*; turn OFF *MP4 Fallback* and any public *Original file* access; keep captions behind token auth (no public caption URLs); consider *MediaCage DRM* for the paid library. After changing them, play a lesson on web and in the iOS app to confirm both still load.

**Still to do:** enforce Firebase App Check on `getLessonPlayback` once the mobile app sends App Check tokens (enforcing earlier would block the app).

## User data protection & encryption

- **In transit:** everything is HTTPS (HSTS on the web app; Firebase/Stripe/Bunny SDKs use TLS).
- **At rest:** Firestore, Storage, Auth and Secret Manager data are AES-256 encrypted by Google Cloud automatically. Secrets (Stripe, Bunny, email, Qonversion) live in Secret Manager, not in code.
- **Credentials:** passwords are hashed by Firebase Auth; card/bank details never touch our servers (Stripe/Apple/Google); the Privacy Lock PIN is hashed on-device in the iOS Keychain / Android Keystore (`expo-secure-store`) and never leaves the phone.
- **Access control:** Firestore/Storage rules are owner-only for personal data; sensitive collections (`payoutAccounts`, `prizePayouts`, `refundRequests`, `rateLimits`, `lessonPlayback`, …) are denied to clients entirely.
- **Data minimisation:** no raw IP addresses are stored (the per-IP limits keep only a salted hash); member emails are masked in server logs (`maskEmail`).
- **Deliberately NOT end-to-end encrypted: direct messages.** Apple Guideline 1.2 requires us to filter objectionable content and act on reports within 24 hours; E2EE would make that impossible, and would lose messages on a lost/new device. DMs are protected by rules + at-rest encryption instead. Revisit only with a design that keeps moderation (e.g. client-side scanning on report).
- **Legacy cash-prize payout details:** `submitPrizePayoutDetails` is disabled (`_legacy_`, not exported), so nothing new is collected, but old `prizePayouts` docs may still hold bank/PayID text. Once past payouts are reconciled, delete that collection (data minimisation) — or application-encrypt it if it must be kept.
- **Open items:** retention rule for stale anonymous guest accounts; a "download my data" export; Firebase App Check enforcement once mobile sends tokens.

## What's protected today

**Data isolation & privacy**
- Firestore and Storage security rules enforce per-user ownership on sensitive reads/writes (posts, profiles, messages, payout details, refund requests). Legacy flat post media (`posts/{uid}/{fileName}`) is owner-read / write-denied as of H2 2026-09-18; new post media is visibility-aware via postId-in-path. Avatars remain publicly readable by design.
- Post media (web and mobile) is written under a path keyed by the post's own document ID (`posts/{uid}/{postId}/...`), not a flat public path — so a post marked "Private" can't be reached by guessing a URL.
- No financial detail (card numbers, bank details) ever touches our own servers or database — Stripe Checkout/Billing Portal handles all of that via full-page redirect; Qonversion handles mobile in-app-purchase receipts. We only ever store Stripe/Qonversion customer + subscription IDs.

**Abuse & rate limiting**
- A Firestore-transaction-based rate limiter (`enforceRateLimit`) caps calls per account on: link-preview fetches, report submissions, payout-detail submissions, message-suggestion requests, referral-code validation, checkout-session creation, and refund requests.
- Likes are deduplicated and validated server-side (one like per user per post, enforced by security rules — not just client-side UI state), so leaderboard/prize standings can't be inflated by replaying a like request.

**Network-facing code**
- `fetchLinkPreview` (the one endpoint that fetches an arbitrary user-supplied URL) resolves the hostname via DNS first, validates every resolved IP isn't private/loopback/link-local, and connects directly to that pinned IP — closing both direct SSRF and DNS-rebinding races.
- Content-Security-Policy on the web app is built from an actual audit of every external domain the app calls (Firebase, Bunny video, Google sign-in) — not a guessed/broad policy. Full reasoning is in the comment block at the top of `next.config.js`.
- Standard security headers (X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy, HSTS) are set on every response.

**Dependencies (as of this doc)**
- Web (`astryks-app`): Next.js 15.5.23 (fully patched line — no known CVEs), React 18.3.1, firebase 12.x. `npm audit`: 0 findings.
- Functions (`astryks-app/functions`): firebase-admin 13.10.0, with `uuid` force-overridden to a patched version. `npm audit`: 0 findings.
- Mobile (`astryks-mobile`): Expo SDK 54, React Native 0.81.5, React 19.1.0. `npm audit`: findings remain, but see "Deferred" below — they're confined to build-time tooling (Metro bundler, Expo config-plugins), not code that ships in the app binary.

## Deliberately deferred (and why)

**Mobile npm audit — Metro/Expo CLI tooling vulnerabilities.** `image-size`, `postcss`, and `uuid` findings inside Metro and `@expo/config-plugins` all require jumping the Expo SDK forward 3 versions (54 → 57) to close. These packages run at build/bundle time on a developer's machine or in EAS Build's cloud service — they never ship inside the actual app binary a user installs, so the real-world exploit surface is low. A 3-SDK-version jump risks breaking native module compatibility in ways only discoverable with a real device build, so this is left for a deliberate, tested SDK upgrade later rather than a blind force-fix.

**Firebase App Check — registered for web, still in Monitor mode (intentionally).** As of 2026-08-12, the web app ("Astryks Web" in Firebase Console) is registered with reCAPTCHA v3 in App Check, and `NEXT_PUBLIC_RECAPTCHA_SITE_KEY` is set both locally (`.env.local`) and in production (`apphosting.yaml`, deployed via the `Astryks-GitHub` repo). App Check is now actively attaching tokens to web requests. Do NOT flip any Firestore/Storage/Functions product to "Enforce" in the App Check console until mobile also sends App Check tokens — otherwise real mobile users will get blocked, since mobile has no App Check integration yet (see below).

**Mobile native App Check — investigated, needs a decision before real code changes.** Astryks mobile talks to Firebase entirely through the plain `firebase` JS SDK (same package as web), not `@react-native-firebase`. Native App Check attestation (App Attest on iOS, Play Integrity on Android) only exists in `@react-native-firebase/app-check`, and — this is the important part — installing that package alone would NOT protect any of the app's real Firestore/Storage/Functions traffic, because those calls all go through the JS SDK, and the JS SDK has no built-in bridge to a native-attested token on React Native. Adding the native package would just be inert weight without also either (a) migrating every Firestore/Storage/Functions/Auth call on mobile to the native `@react-native-firebase/*` modules (a large, real migration — touches most files in `app/` and `lib/`), or (b) manually fetching a native App Check token and attaching it to each JS-SDK call by hand (fragile, easy to miss a call site). Given App Check stays in Monitor-only mode for a long time regardless (see above), this is left as a deliberate future decision rather than a half-integration that would give false confidence. Revisit when ready to commit to the full native-SDK migration.

**Mobile app icon fix — committed but not shipped.** The corrected black-background home-screen icon and Android adaptive-icon color are in git, but native icons can't be pushed via `eas update` (OTA) — they only reach a real installed app via a new EAS Build + App Store/Play Store submission. Shipping this to a real device or either store requires a paid developer account: Apple Developer Program ($99/year) for a physical-iPhone build or App Store submission, and/or Google Play Console ($25 one-time) for Play Store submission (a sideloaded Android APK doesn't need the Play Console account). As of this doc, it hasn't been confirmed whether either account exists yet — check before running `eas build --profile production`.

**Two Firebase Web App registrations in the console — expected, not a bug.** Firebase Console → Project Settings → General → "Your apps" lists both "Astryks Web" (App ID `1:501557403940:web:f2b9102db97b46d0c4d3b1` — the real one, matches `.env.local`/`apphosting.yaml`/App Check registration) and "astryks-web" (auto-created by Firebase App Hosting when the backend was set up, tied to the `astryks-web` backend ID in `firebase.json`). Only "Astryks Web" is actually used by the app's code. Leave "astryks-web" alone — it's harmless, and App Hosting may depend on it existing internally.

**Two local folders, one real remote — easy to mix up.** `astryks-app` (this folder) is a local-only git repo with no configured remote — commits here are just local history, they never reach GitHub or trigger a deploy on their own. `Astryks-GitHub` (a sibling folder, remote: `https://github.com/Astryks/Astryks.git`, web app under its `web/` subfolder) is the repo Firebase App Hosting actually watches and deploys from. Any change that needs to go live must be mirrored into `Astryks-GitHub` and pushed from there — pushing from `astryks-app` alone does nothing.

## Review checklist before shipping anything security-sensitive

Run through this before merging/deploying a change that touches auth, billing, user-generated content, or any endpoint that calls out to a URL:

1. Does this new Cloud Function need a rate limit? If it's callable by any authenticated user and does meaningful work (writes, external calls, sends email), add an `enforceRateLimit` call.
2. Does this touch Firestore/Storage rules? Re-read the affected `match` block and confirm it can't be reached by a user who isn't the owner/admin.
3. Does this add a new external domain the app calls? Update the CSP in `next.config.js` — don't just widen a directive to `*`.
4. Does this touch anything Stripe/Qonversion-related? Confirm no card/bank detail is ever received or logged by our own code.
5. Did `npm install` change anything? Run `npm audit` before committing the lockfile — if it flags something, check whether the fix is safe (patch/minor) or a forced major bump (needs a deliberate decision, not `--force` on autopilot).
6. Mobile-only: did a native dependency change? That needs a fresh EAS Build to actually test — an OTA `eas update` alone won't catch native-side breakage.

## Recommended cadence

A scheduled task runs periodically (see the Astryks security check-in task) to re-run `npm audit` on all three package.json files and flag anything new. Beyond that, re-read this document before any release that touches billing, auth, or user data structure.
