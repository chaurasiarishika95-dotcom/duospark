'use strict';
const ALLOWED_ORIGINS = new Set(['https://duosparks.vercel.app', 'http://localhost']);
const NETFLIX_MATCHES = ['https://www.netflix.com/*', 'https://netflix.com/*'];
const APP_MATCHES = ['https://duosparks.vercel.app/*', 'http://localhost/*'];

function originAllowed(sender) {
  try {
    const origin = sender.origin || new URL(sender.url || '').origin;
    return ALLOWED_ORIGINS.has(origin) || origin.startsWith('http://localhost:');
  } catch (_) {
    return false;
  }
}

async function tabsFor(patterns) {
  return chrome.tabs.query({ url: patterns });
}

async function sendToTabs(tabs, message) {
  const results = await Promise.all(tabs.map(async (tab) => {
    if (!tab.id) return false;
    try {
      await chrome.tabs.sendMessage(tab.id, message);
      return true;
    } catch (_) {
      return false;
    }
  }));
  return results.filter(Boolean).length;
}

async function notifyApp(payload) {
  const tabs = await tabsFor(APP_MATCHES);
  await sendToTabs(tabs, { type: 'DS_APP_EVENT', payload });
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || typeof message.type !== 'string') return false;

  if (message.type === 'DS_MEDIA_STATE' || message.type === 'DS_MEDIA_READY' || message.type === 'DS_MEDIA_ERROR') {
    const senderUrl = sender.url || '';
    if (!senderUrl.startsWith('https://www.netflix.com/') && !senderUrl.startsWith('https://netflix.com/')) {
      sendResponse({ ok: false, error: 'untrusted-tab' });
      return false;
    }
    notifyApp({ type: message.type.replace('DS_', ''), state: message.state || null, title: message.title || '', message: message.message || '' })
      .then((count) => sendResponse({ ok: true, appTabs: count }))
      .catch(() => sendResponse({ ok: false, error: 'app-not-open' }));
    return true;
  }
  return false;
});

chrome.runtime.onMessageExternal.addListener((message, sender, sendResponse) => {
  if (!originAllowed(sender)) {
    sendResponse({ ok: false, error: 'origin-not-allowed' });
    return false;
  }
  if (!message || typeof message.type !== 'string') {
    sendResponse({ ok: false, error: 'invalid-message' });
    return false;
  }

  if (message.type === 'DS_PING') {
    tabsFor(NETFLIX_MATCHES).then(async (tabs) => {
      const count = await sendToTabs(tabs, { type: 'DS_STATUS_REQUEST' });
      sendResponse({ ok: true, netflixTabs: tabs.length, responsiveTabs: count });
    }).catch(() => sendResponse({ ok: false, error: 'tab-query-failed' }));
    return true;
  }

  if (message.type === 'DS_APPLY') {
    const state = message.state;
    if (!state || typeof state !== 'object') {
      sendResponse({ ok: false, error: 'invalid-state' });
      return false;
    }
    tabsFor(NETFLIX_MATCHES).then(async (tabs) => {
      const count = await sendToTabs(tabs, { type: 'DS_APPLY_STATE', state });
      sendResponse({ ok: count > 0, netflixTabs: tabs.length, responsiveTabs: count });
    }).catch(() => sendResponse({ ok: false, error: 'tab-query-failed' }));
    return true;
  }

  sendResponse({ ok: false, error: 'unknown-message' });
  return false;
});
