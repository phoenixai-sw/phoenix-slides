const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const idx = require('../src/data/template-index.json');
const shuffled = [...idx].sort(() => Math.random() - 0.5);
const seen = new Set(), pick = [];
for (const x of shuffled) { if (pick.length >= 10) break; if (seen.has(x.category) && pick.length < 8) continue; seen.add(x.category); pick.push(x); }
while (pick.length < 10) pick.push(shuffled[pick.length]);
const cells = pick.map(x => {
  const abs = path.resolve(__dirname, '..', 'public', x.file.replace(/^\//, ''));
  const b64 = fs.readFileSync(abs).toString('base64');
  return `<div style="border:1px solid #ccc"><img src="data:image/png;base64,${b64}" style="width:100%;display:block"/><div style="font:13px sans-serif;padding:5px 8px;background:#111;color:#fff">${x.category} / ${x.layout}</div></div>`;
}).join('');
fs.writeFileSync(path.join(__dirname, '_contact.html'), `<html><body style="margin:0;background:#fff"><div style="display:grid;grid-template-columns:repeat(2,1fr);gap:8px;padding:8px;width:1200px">${cells}</div></body></html>`);
console.log('picked:\n' + pick.map(x => ' - ' + x.category + '/' + x.layout).join('\n'));
(async () => {
  const b = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 1216, height: 100 } });
  await p.goto('file://' + path.join(__dirname, '_contact.html').replace(/\\/g, '/'), { waitUntil: 'load' });
  await p.waitForTimeout(400);
  await p.screenshot({ path: path.join(__dirname, '_contact.png'), fullPage: true });
  await b.close();
  console.log('wrote harvest/_contact.png');
})();
