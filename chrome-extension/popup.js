'use strict';
document.getElementById('ext-id').textContent = chrome.runtime.id;
chrome.tabs.query({ url: ['https://www.netflix.com/*', 'https://netflix.com/*'] }, (tabs) => {
  const status = document.getElementById('status');
  status.textContent = tabs.length ? `${tabs.length} Netflix tab(s) open. Open a title to begin.` : 'No Netflix tab detected. Open Netflix in another tab.';
});
