'use strict';
chrome.runtime.onMessage.addListener((message) => {
  if (!message || message.type !== 'DS_APP_EVENT' || !message.payload) return false;
  window.postMessage({ source: 'duospark-extension', payload: message.payload }, location.origin);
  return false;
});
