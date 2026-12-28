'use strict';
// Runs in the Netflix page itself. Jumping by setting video.currentTime can make the
// Netflix player show an error, so ask Netflix's own player to seek instead.
(() => {
  window.addEventListener('message', (event) => {
    if (event.source !== window || event.origin !== location.origin) return;
    const data = event.data;
    if (!data || data.source !== 'duospark-netflix' || data.type !== 'SEEK' || !Number.isFinite(data.seconds) || data.seconds < 0) return;
    try {
      const api = window.netflix.appContext.state.playerApp.getAPI().videoPlayer;
      const ids = api.getAllPlayerSessionIds();
      const id = ids.find((x) => String(x).startsWith('watch-')) || ids[0];
      const player = id && api.getVideoPlayerBySessionId(id);
      if (player) player.seek(Math.round(data.seconds * 1000));
    } catch (_) { /* Netflix changed its player: leave playback alone. */ }
  });
})();
