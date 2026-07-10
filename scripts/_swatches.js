const fs = require('fs'), path = require('path');
const { chromium } = require('../harvest/node_modules/playwright');
const dir = path.resolve(__dirname, '../src/data/design-systems');
const idx = JSON.parse(fs.readFileSync(path.join(dir, '_index.json'), 'utf8'));
// pick spread: all magazine+3d + a sample of brand
const mag = idx.filter(x => x.category !== 'brand');
const brand = idx.filter(x => x.category === 'brand').filter((_, i) => i % 6 === 0).slice(0, 18);
const pick = [...mag, ...brand];
const card = (x) => {
  const p = x.palette;
  const sw = ['primary', 'accent', 'bg', 'text', 'muted'].map(k => `<div style="flex:1;height:34px;background:${p[k]}" title="${k} ${p[k]}"></div>`).join('');
  return `<div style="border:1px solid #ddd;border-radius:8px;overflow:hidden;font-family:sans-serif">
    <div style="display:flex">${sw}</div>
    <div style="padding:6px 8px"><div style="font-weight:700;font-size:13px">${x.name}</div>
    <div style="font-size:10px;color:#888">${x.category} · ${x.source} · title:${x.typography.title}</div></div></div>`;
};
fs.writeFileSync(path.join(__dirname, '_swatches.html'),
  `<html><body style="margin:0;background:#fff"><div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px;padding:12px;width:1180px">${pick.map(card).join('')}</div></body></html>`);
(async () => {
  const b = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  const pg = await b.newPage({ viewport: { width: 1204, height: 100 } });
  await pg.goto('file://' + path.join(__dirname, '_swatches.html').replace(/\\/g, '/'), { waitUntil: 'load' });
  await pg.waitForTimeout(400);
  await pg.screenshot({ path: path.join(__dirname, '_swatches.png'), fullPage: true });
  await b.close();
  console.log('wrote scripts/_swatches.png with', pick.length, 'systems');
})();
