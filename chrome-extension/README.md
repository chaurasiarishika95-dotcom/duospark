# DuoSpark Netflix Sync — developer preview

This is a Manifest V3 Chrome extension companion for DuoSpark's existing Watch Together screen.

## What it does

- Each partner watches the title in their own Netflix browser session.
- The extension observes the exposed HTML video element's play, pause, seek, and playback-rate events.
- It forwards playback state to the DuoSpark web app, which relays it through the couple's existing private Supabase Realtime channel.
- The receiving partner's extension applies the corresponding player state to their own Netflix tab.

It does **not** capture, download, record, decrypt, re-host or retransmit Netflix video or audio. It does not bypass DRM, subscription, household, region, device or other Netflix restrictions. Compatibility depends on Netflix's current player implementation and browser behaviour. Netflix can change its player at any time.

## Install for local testing

1. Extract the DuoSpark ZIP.
2. Open `chrome://extensions` in Chrome.
3. Turn on **Developer mode**.
4. Choose **Load unpacked** and select the `chrome-extension` folder.
5. Repeat on the other partner's Chrome browser.
6. Open `https://duosparks.vercel.app/` and sign in to DuoSpark.
7. Open a Netflix title in another tab on both devices.
8. In DuoSpark, open **Watch Together → Netflix / Prime night → Netflix sync for Chrome (beta)** and press **Connect extension** on both devices.
9. Start a shared countdown. Each partner should press Play locally once; then try play/pause/seek synchronisation.

The development manifest pins the unpacked extension ID (`mcefhalnjoildcomdiobnkeabgkdlipo`) so the web app can message it. When publishing to the Chrome Web Store, check the final store ID and update `CoupleLife.extensionId` in `couple-life.js` and the `externally_connectable` origins in the manifest.

## Important limitations

- This is an experimental MVP, not a Netflix-approved integration.
- Playback start may be blocked by browser autoplay rules. Each person may need to tap Play locally before remote Play can work.
- Netflix DOM/player changes can break the observer; this must be tested against current Netflix versions before release.
- The app only syncs the active Netflix tab(s) in the same Chrome profile.
- Both partners need the extension and their own lawful Netflix access.
- Browser extensions do not work inside the native Netflix mobile app. This integration is desktop Chrome-focused.
- No background location tracking is included in the DuoSpark app. The separate location feature is user-triggered and expires after 30 minutes.

## Permissions

The extension requests tab access and host access only for Netflix and DuoSpark. It does not request microphone, camera, browsing-history export, downloads, cookies or webRequest permissions.
