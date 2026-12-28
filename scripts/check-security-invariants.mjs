import fs from 'node:fs';
import assert from 'node:assert/strict';

const root = new URL('..', import.meta.url);
const read = (p) => fs.readFileSync(new URL(p, root), 'utf8');
const manifest = JSON.parse(read('chrome-extension/manifest.json'));
const extensionCode = read('chrome-extension/netflix-content.js');
const bridge = read('chrome-extension/service-worker.js');
const appCode = read('couple-life.js');

assert.deepEqual(manifest.permissions, ['tabs'], 'Extension should request only the tabs permission.');
assert.ok(manifest.host_permissions.every((h) => h.includes('netflix.com') || h.includes('duosparks.vercel.app') || h.includes('localhost')), 'Extension host permissions should remain narrowly scoped.');
assert.ok(manifest.externally_connectable.matches.includes('https://duosparks.vercel.app/*'), 'DuoSpark production origin must be explicitly allow-listed.');
assert.ok(!/getDisplayMedia|MediaRecorder|captureVisibleTab|downloads\./.test(extensionCode), 'Netflix content script must not capture or download protected media.');
assert.ok(!/cookies|webRequest|history|scripting/.test(JSON.stringify(manifest.permissions)), 'Extension must not request cookies, webRequest, history or scripting permissions.');
assert.ok(!/watchPosition\s*\(/.test(appCode), 'Location feature must not start continuous/background GPS tracking.');
assert.ok(/getCurrentPosition\s*\(/.test(appCode), 'Location sharing should use an explicit one-time location request.');
assert.ok(/onMessageExternal/.test(bridge), 'Extension external messages must be handled through an explicit allow-listed listener.');
console.log('Security invariants passed.');
