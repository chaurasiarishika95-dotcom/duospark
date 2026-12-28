# DuoSpark — Couple Experience Upgrade

**Source baseline:** `cc2320c278f700a1e7eef26c459a79214e2f8f98` from the uploaded `duospark-main (2).zip`.

**Product direction:** DuoSpark is for couples who want to make ordinary time feel more intentional, fun and memorable — whether they live together, live apart, travel, or switch between those situations. LDR is one supported context, not the product identity.

## Agreed experience changes

### 1. Couple Settings — global context

- **Usual arrangement:** usually together, usually apart, or it varies.
- **Current situation:** together right now or apart right now.
- **Temporary return date:** optionally switch back to Together on a chosen date when the usual arrangement is Together.
- The usual arrangement is not overwritten when the current situation changes.
- Both partners see the shared setting.
- Current situation is also passed into Date Deck eligibility/ranking and local-date generation. A temporary month apart can change recommendations without rewriting the couple's original relationship profile. The dashboard and sidebar show the current situation separately from the usual arrangement.

### 2. Everyday Together — conditional feature

Visible only while Current Situation is set to **Together**. When the couple switches to Apart, the Everyday Together tab is hidden; saved data is retained.

- Shared grocery / household list.
- Meal planning.
- Weekend plans.
- Shared goals.

### 3. Couple Bucket List

An always-available shared list for travel, food, experiences, learning, home activities and celebrations. Items can be completed or removed.

### 4. Surprise Date Exchange

One partner can create a mystery date with a title, details, planned date and reveal date. The receiver sees a mystery invitation until reveal time. The current MVP hides details in the interface, but the details are stored in the shared couple JSON record; this is **not secure secret storage**. A production-grade private surprise should use a separate table/RPC with creator-only read access until reveal.

### 5. A Little Something Today

A rotating daily suggestion for a small gesture. Each partner can mark their own completion.

### 6. Couple Wrapped / Our Recap

A running recap from available DuoSpark records: completed dates, games, letters, watch sessions, completed bucket-list items and completed everyday items. It is a recap of recorded app activity, not an exhaustive measurement of the relationship.

### 7. Distance Between Us

- A visual distance card appears in Our Life.
- Each partner independently chooses **Off**, **City only**, **Approximate distance**, or **Precise map snapshot**.
- City-only mode shares city text but does not request GPS.
- Approximate mode stores rounded coordinates; precise map mode stores precise coordinates only after a user action.
- Location is captured using a one-time browser location request. There is no background GPS tracking or continuous watch-position process.
- A snapshot is displayed for up to 30 minutes. Expired coordinates are cleared by the app's cleanup the next time the app is active; this is not a server-side scheduled deletion.
- Precise map mode can open an OpenStreetMap directions link. It is optional and should be used only when both partners understand what is shared.

## Watch Together

### YouTube — plays inside DuoSpark

- The YouTube IFrame player is embedded within the DuoSpark Watch Together screen on each device.
- Each partner's device plays its own embedded copy of the selected YouTube video; DuoSpark does not relay a video stream from one partner to the other.
- Video ID, play/pause state and timestamp are synchronised through the existing private Supabase Realtime broadcast channel.
- A lightweight monitor detects larger seek jumps that the original IFrame state-change handler did not reliably detect.
- Some YouTube videos cannot be embedded because their owners disable embedding.

### Netflix — separate Chrome extension companion

- Netflix continues to play in each partner's own Netflix tab and account.
- A new Manifest V3 Chrome extension observes the exposed HTML video element's play, pause, seek, ended and playback-rate events.
- The extension reports state to the open DuoSpark web app. DuoSpark relays it through the couple's existing Realtime channel, and the other partner's extension applies it to their own Netflix tab.
- The extension does not capture, download, decrypt, record, host or retransmit Netflix video/audio and does not bypass DRM or account restrictions.
- Both partners need Chrome and the extension. Native Netflix mobile apps are not supported by this extension.
- Browser autoplay rules may prevent remote Play from starting automatically. Each partner may need to tap Play locally once.
- This is an experimental browser integration, not an official Netflix integration or approval. Netflix may change its player at any time; validate compatibility and terms before public release.
- Prime Video is **not implemented** in this version.

## Code added or changed

| File | Change |
|---|---|
| `couple-life.js` | New app layer: global Couple Settings, Our Life screen, Everyday Together, bucket list, surprise date, daily gesture, recap, opt-in location card and Netflix bridge. |
| `index.html` | Loads the new feature layer; adapts Date Deck filters / scores and AI recommendation context to the current Together/Apart state. |
| `together.js` | Clarifies embedded YouTube behaviour, improves seek synchronisation, and adds the Netflix extension sync entry point. |
| `api/recommend.js` | Passes current situation into the recommendation prompt. |
| `chrome-extension/` | New unpacked Chrome extension source for Netflix playback controls. |
| `privacy.html`, `terms.html` | Updates for optional location sharing and third-party streaming behaviour. |
| `manifest.webmanifest` | Updates the product description to cover couples together or apart. |
| `scripts/` and `package.json` | Adds local syntax and security-invariant checks. |

## Data model

No new Supabase table is used in this MVP. Data is written to the existing `couples.couple_data` JSON field under `experienceHub`:

- `preferences`
- `members`
- `everyday`
- `bucketList`
- `surprise`
- `daily`
- `watchSessions`

The existing `persistCoupleLatest()` helper fetches the latest couple JSON before updating it. This follows the existing app persistence pattern but does not provide database-level transactional merging. Before public rollout, verify that Supabase Row Level Security allows only the two linked partners to read/write their couple record and review concurrent-update behaviour.

## Local validation performed

- `node --check` passed for all modified and newly added JavaScript files.
- `chrome-extension/manifest.json` parsed successfully.
- All inline JavaScript blocks in `index.html` passed syntax compilation.
- The package check scripts are included in this ZIP and should be run with `npm run check` from the project root.

## Not verified in this environment

- Live Supabase sign-in, RLS, cross-account persistence and realtime behaviour.
- Two-device YouTube synchronisation in actual browsers.
- Netflix extension operation against the live Netflix player.
- Chrome Web Store review, listing or publication.

Do not describe this ZIP as production-tested until those checks are completed.

## Fixes made after review (28 December 2026)

- **Together / Apart:** worked out from couple type and cities until the couple saves a choice. Newly dating couples in one city start as Together.
- **Date Deck:** the couple's own type is used first; their current situation only changes the picks after they set it.
- **Saving:** the shared couple record carries a `_rev` number. If the partner saved first, the app re-reads and tries again, so list items are not overwritten.
- **Distance card:** shown at the end of the Today tab only.
- **Our Recap:** shows a starting message instead of zeros for new couples.
- **Netflix:** the Netflix / Prime countdown is the main option again. The Chrome extension is a beta option on computers, with an install page at `/netflix-sync.html`. Skipping now goes through Netflix's own player.
- **Date Room:** the "Step 3 of 7" label sits under the timer again.

- **Edit details:** everyone can edit their own profile. Changing the couple type updates both partners.
- **Temporary city:** set who is away, where and until when. Cities, together/apart status and date picks follow it, and it ends by itself.
- **Background sync:** the profile is written back only when the partner link changes, so it cannot undo a fresh edit.

Not tested: live Supabase accounts, two real devices, or the extension on Netflix.
