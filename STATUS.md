# Astryks — Status

_Last updated: 2026-12-12._

**Live:** [astryks.com](https://astryks.com) — Firebase App Hosting `apphosting:astryks-web`, project `astryks-5f31c`
**Repo:** [Astryks/Astryks](https://github.com/Astryks/Astryks) · default branch `main`


## 2026-12-12: subject carousels per device, drag-and-drop uploads, theatre lesson viewer

- **Subject picker, built per device** (design borrowed from the common Stories / MasterClass patterns, not copied from any app): **phone (web + iOS)** is a full-screen carousel, one subject per screen, with segmented progress at the top, tap the left/right edge to go back/forward, tap the middle or "Watch trailer" to open, a parallax photo and wrap-around at the ends; **desktop/tablet web** is a gallery of tall image panels where the hovered panel expands; **iPad** is a rail of tall poster cards, two on screen. Tapping a subject opens its detail page: trailer, optional 3-4 photo gallery (`images` array on the `subjects` doc), description, Weekly/Annual plans (subscribers skip straight to the masterclasses).
- **Drag-and-drop lesson upload** (astryks.com/learn/upload): drop one video or a whole folder; each file becomes a lesson, titled from its filename and numbered after the subject's highest order, uploaded one after another to Bunny with a progress bar each.
- **Theatre lesson viewer** (web): the Learn player gains Theatre mode (fills the window, video left, numbered lesson timeline on the right, hide/show the timeline, Esc to exit) plus the existing video-only full screen. Keyboard: T theatre, F full screen, space play/pause, arrows seek 10s. **iOS now has Theatre too** ("▭ Theatre" in the player panel): full-screen, video with the lesson timeline beside it on iPad and landscape iPhone, stacked on portrait iPhone, resumes at the same point, ⤡ Exit to return.
- **Fixes found while testing:** landing hero headline overflowed phones and clipped on tablets; the live site was missing /videos, /creative-learning, /art-and-music because App Hosting had not redeployed since 12-06 (rolled out manually; pushes to main may not auto-deploy, so run `firebase apphosting:rollouts:create astryks-web --git-branch main --project astryks-5f31c --force` after web pushes and check).
- **Not verified:** nothing here has been seen signed in on a real iPhone/iPad (simulator build downloaded, access pending); the upload page and subject screens were only compiled/mock-tested.

## 2026-12-06 → 12-11: billing outage fixed; subject deck; layouts; security pass

**Outage and billing.** On 2026-12-06 the backend went down (functions returned 500, astryks.com 404) because the Google Cloud free trial ended and both billing accounts were closed. Fixed: new billing account "Astryks" (AUD), project `astryks-5f31c` upgraded to Blaze, site and functions back. A **$30/month alert-only budget** emails billing admins at 50/90/100/150%. A hard spend cap was deliberately not used because it pauses services. Keep the card valid so billing is never disabled again.

**Learn (web + iOS).**
- Learn opens on a Tinder-style **subject swipe deck** (one card per subject, image + name + tagline, loops). Tapping a card: subscribers go straight to the masterclasses; non-subscribers see a **detail page** (trailer, description, Weekly/Annual plans, plus a "try 10 free minutes" link). On iOS, buying there goes into the lessons via the existing Apple purchase flow.
- Lesson **swipe cards** redesigned (subject photo instead of emoji, progress bar, swipe stamps); **timeline is gold** for every subject; now-playing player with playlist (from earlier).
- Subject docs (`subjects/<id>`) now also read: `description`, `trailerUrl` (mp4 or HLS; web also takes a Bunny embed URL), `posterUrl`. Card image comes from `thumbnailUrl`, else `/subjects/<id>.jpg` on web, else the Music/Art photos bundled in the app, else a gradient + emoji.

**Layouts.** Web: sidebar is an icon rail on tablets and full on desktop; the shell is wider only on browse screens (Learn, Me, profiles, post, Home, conversation list) and keeps a reading column elsewhere; profile grids gain columns; conversation list is two columns on desktop; post page is two columns (media | details + comments) on desktop; Home has a side rail on wide screens; fixed the desktop message composer being centred on the window instead of the content. iOS: **iPad enabled** (`supportsTablet`, all orientations) with screens in a centred column. Layouts have been type-checked and built but **not yet looked at signed in on tablet/desktop or on a real iPhone/iPad**.

**Security.** Functions redeployed with the lesson-playback caps (80 opens/24h per account, 150/24h per network for free previews), email log masking and content filters. Live checks without signing in: private collections return 403, `getLessonPlayback` requires login, Storage can't be listed, CSP/HSTS/frame headers present, no secrets in tracked files. Web and functions dependencies patched with non-breaking updates (critical advisories: 0). Mobile still has 48 advisories (3 critical) that need an Expo SDK upgrade; an automatic fix was tried and reverted because it broke the iOS bundle.

**iOS 1.2.0.** Builds 23 and 24 (version 1.2.0: iPad, new black-on-cream icon, subject deck, photo cards) finished on EAS. **Not submitted to App Review** (1.1.0, build 22, was submitted 2026-10-28; its current review status was not re-checked).

### Pending (outside git)

- Send subject images and trailer videos (`thumbnailUrl` / `/subjects/<id>.jpg`, `trailerUrl`).
- Create Firestore `subjects` docs `share-market`, `open-source-coding`, `ecommerce-launch` (suggest `hidden: true` until lessons exist).
- Apply Bunny dashboard settings when uploading: token authentication, allowed domains astryks.com/www.astryks.com, block direct file access, MP4 fallback off.
- Install build 24 on a device and review the iOS/iPad screens; review signed-in tablet/desktop layouts. Then decide when to submit 1.2.0.
- Not built yet: two-pane Messages, quizzes, native Piano/Guitar, Expo SDK upgrade for mobile dependency advisories, App Check enforcement on `getLessonPlayback`.

## 2026-10-28: iOS 1.0 released; subjects now come from Firestore

- **iOS 1.0 released** on the App Store (175 countries), 28 Oct 2026.
- **New subjects without an app update.** The Learn picker (mobile and web) now shows Music and Art as before, plus every other doc in Firestore `subjects`, sorted by `order`. To add a subject, create a doc in the Firebase console (`subjects/<id>`) with `name`, `order`, and optionally `tagline`, `icon` (an emoji) and `thumbnailUrl`. Set `hidden: true` to keep it off the picker until its lessons are uploaded. The admin upload page (astryks.com/learn/upload) lists subjects from Firestore too.
- **Videos** for any subject are uploaded at astryks.com/learn/upload (Bunny), with no app update.
- **iOS 1.1.0 (build 22)** contains this change. **Submitted to App Review 2026-10-28 2:28 PM AEDT**, What's New text set (en-AU). Once approved, press Release (or set automatic release); after that, new subjects and lessons need no App Store update.

## 2026-09-28 — removed "kids" framing, fixed per-page metadata

A prior push (2026-09-23, PRs #2–#11) added genuinely useful SEO infrastructure — Google/Bing
site verification, IndexNow, `llms.txt`, a sitemap, and a set of organic "hub" pages — but wrote
nearly all of it framed around Astryks being an edtech product **for kids and families**, and
added several speculative "coming soon" pages for subjects Astryks doesn't teach (investing,
finance, game-building). That directly conflicted with Astryks' own Terms of Service and Privacy
Policy, which require users to be 18+. Reconciled as follows:

- **Removed all "for kids" / "families" framing** from every page, the shared `HubPage`
  component, `layout.tsx`'s FAQ JSON-LD, `llms.txt`/`llms-full.txt`, and this README — reworded
  to "anyone" / "anyone who wants to learn real life skills", matching the homepage's own tagline.
- **Removed 5 off-topic "coming soon" pages** (`/investing-for-kids`, `/finance-for-kids`,
  `/how-to-invest-in-the-share-market`, `/how-to-build-games`, `/game-building-for-kids`) —
  these promoted subjects with no roadmap commitment, purely to capture unrelated search terms.
- **Renamed the remaining "-for-kids" hub routes** to drop the suffix now that the framing is
  general: `/videos-for-kids` → `/videos`, `/creative-learning-for-kids` → `/creative-learning`,
  `/art-and-music-for-kids` → `/art-and-music`. `/edtech`, `/learn-art`, `/learn-music` kept their
  URLs (already generic) with kids-only copy reworded.
- **Updated the age policy**: Terms §2 and Privacy §8 now allow use by anyone 18+, or by someone
  under 18 together with, and supervised by, a parent/guardian who is 18+ (previously stated flatly
  "not directed at, and not intended for use by, anyone under 18").
- **Fixed the same client-component metadata bug this session already found**: `/`, `/login`,
  `/signup`, `/support`, `/terms`, `/privacy` were still all client components sharing one
  generic title — split each into a server-component `page.tsx` (metadata + canonical) wrapping
  the existing UI (renamed to e.g. `HomeClient.tsx`), no behavior change.
- Kept: Google/Bing verification, IndexNow key, sitemap/robots infrastructure, the four essay
  pages (`/everyone-should-make-art`, `/everyone-should-make-music`,
  `/inspiration-can-strike-anywhere`, `/just-start`) with their factual external citations
  (Met Copyist Program, GarageBand trademark disclaimer, Welles/Tarantino) intact.

Verified with `next build` and a production `next start` — all pages build, FAQ accordions and
hub pages render correctly, no remaining "kids"/"family" references anywhere in `web/`.

## Product truth

- Anyone can learn art & music; community posting; subscription learning/social app (`web/` + `mobile/`).
- Users must be 18+, or under 18 accompanied by a parent/guardian who is 18+.
- No claims that investing/share-market, open-source coding, e-commerce, piano or guitar lessons exist until they are uploaded — they are planned subjects only (keep new subjects `hidden: true` until then).

## Pending (outside git)

See the 2026-12-11 section above. Web redeploy triggers on push to `main`; functions need `firebase deploy --only functions --project astryks-5f31c`.
