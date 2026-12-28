import fs from 'node:fs';
import vm from 'node:vm';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
let checked = 0;
for (const [_, attrs, body] of scripts) {
  if (/\bsrc\s*=/.test(attrs) || /\btype\s*=\s*["'](?:application\/json|application\/ld\+json)/i.test(attrs)) continue;
  if (!body.trim()) continue;
  new vm.Script(body, { filename: `index-inline-${checked + 1}.js` });
  checked++;
}
console.log(`Checked ${checked} inline script block(s).`);
