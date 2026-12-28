'use strict';
(() => {
  let video = null;
  let observer = null;
  let suppressUntil = 0;
  let lastSent = '';
  const EVENTS = ['play', 'pause', 'seeked', 'ratechange', 'ended'];

  function mediaState(action) {
    if (!video) return null;
    return {
      action: action || (video.paused ? 'pause' : 'play'),
      currentTime: Number.isFinite(video.currentTime) ? video.currentTime : 0,
      duration: Number.isFinite(video.duration) ? video.duration : 0,
      paused: !!video.paused,
      playbackRate: Number.isFinite(video.playbackRate) ? video.playbackRate : 1,
      title: document.title.replace(/\s*[-|]\s*Netflix\s*$/i, '').slice(0, 120),
      url: location.href,
      sentAt: Date.now()
    };
  }

  function sendState(action) {
    if (!video || Date.now() < suppressUntil) return;
    const state = mediaState(action);
    if (!state) return;
    const signature = [state.action, Math.floor(state.currentTime), state.paused, state.playbackRate].join('|');
    if (signature === lastSent && action !== 'seeked') return;
    lastSent = signature;
    chrome.runtime.sendMessage({ type: 'DS_MEDIA_STATE', state }, () => void chrome.runtime.lastError);
  }

  function onMediaEvent(event) {
    const action = event.type === 'seeked' ? 'seek' : event.type === 'ratechange' ? 'rate' : event.type;
    sendState(action);
  }

  function unbind() {
    if (!video) return;
    EVENTS.forEach((name) => video.removeEventListener(name, onMediaEvent));
    video = null;
  }

  function bind() {
    const found = document.querySelector('video');
    if (!found || found === video) return;
    unbind();
    video = found;
    EVENTS.forEach((name) => video.addEventListener(name, onMediaEvent, { passive: true }));
    chrome.runtime.sendMessage({ type: 'DS_MEDIA_READY', title: document.title }, () => void chrome.runtime.lastError);
  }

  function applyState(state) {
    bind();
    if (!video || !state) return;
    suppressUntil = Date.now() + 1400;
    const sentAt = Number(state.sentAt || Date.now());
    const elapsed = Math.max(0, Math.min(30, (Date.now() - sentAt) / 1000));
    const target = Math.max(0, Number(state.currentTime || 0) + (!state.paused && state.action !== 'pause' ? elapsed : 0));
    try {
      if (Number.isFinite(target) && Math.abs(video.currentTime - target) > 1.25) window.postMessage({ source: 'duospark-netflix', type: 'SEEK', seconds: target }, location.origin);
      if (Number.isFinite(state.playbackRate) && state.playbackRate >= 0.5 && state.playbackRate <= 2) video.playbackRate = state.playbackRate;
      const shouldPause = state.paused || state.action === 'pause' || state.action === 'ended';
      if (shouldPause) video.pause();
      else if (video.paused) {
        const promise = video.play();
        if (promise && typeof promise.catch === 'function') {
          promise.catch(() => chrome.runtime.sendMessage({
            type: 'DS_MEDIA_ERROR',
            message: 'Netflix needs a local play tap before remote playback can resume.'
          }, () => void chrome.runtime.lastError));
        }
      }
    } catch (_) {
      chrome.runtime.sendMessage({ type: 'DS_MEDIA_ERROR', message: 'Netflix did not allow this playback change. Please use the player controls locally.' }, () => void chrome.runtime.lastError);
    }
    setTimeout(() => { suppressUntil = 0; }, 1500);
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!message || typeof message.type !== 'string') return false;
    if (message.type === 'DS_STATUS_REQUEST') {
      bind();
      sendResponse({ ok: true, hasVideo: !!video, title: document.title });
      return false;
    }
    if (message.type === 'DS_APPLY_STATE') {
      applyState(message.state);
      sendResponse({ ok: true });
      return false;
    }
    return false;
  });

  bind();
  observer = new MutationObserver(bind);
  if (document.documentElement) observer.observe(document.documentElement, { childList: true, subtree: true });
  setInterval(bind, 2500);
})();
