// harvest-all.js — Presenton 226 레이아웃 전체 수확 (T1)
// Adapted from harvest/harness.js (Fable 5 검증본). Presenton (Apache-2.0).
// 1) esbuild로 각 .tsx 트랜스파일 → Schema.parse({}) 기본값 주입 → SSR HTML
// 2) Tailwind CDN HTML로 감싸 임시 파일 저장
// 3) Playwright 1280x720 스크린샷 → public/templates/presenton/{template}/{layout}.png
// 4) src/data/template-index.json + _harvest-log.json 생성
const esbuild = require('esbuild');
const React = require('react');
const ReactDOMServer = require('react-dom/server');
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '../_ref/presenton/servers/nextjs/app/presentation-templates');
const OUT_IMG = path.resolve(__dirname, '../public/templates/presenton');
const OUT_INDEX = path.resolve(__dirname, '../src/data/template-index.json');
const TMP = path.resolve(__dirname, '_html');
const CONCURRENCY = 4;

const STUB = `
export const RemoteSvgIcon = (props) => require('react').createElement('div', {style:{width:props.size||40,height:props.size||40,borderRadius:8,background:'rgba(127,127,127,0.25)',display:'inline-block'}});
export const useRemoteSvgIcon = () => ({ RemoteSvgIcon });
export default RemoteSvgIcon;
`;

const req = (m) => {
  if (m === 'react') return React;
  if (m === 'react-dom') return require('react-dom');
  if (m === 'react-dom/server') return ReactDOMServer;
  if (m === 'zod') return require('zod');
  if (m === 'chart.js' || m === 'chart.js/auto') return { default: function () { return { destroy() {} }; }, Chart: function () { return { destroy() {} }; } };
  if (m === 'recharts') return new Proxy({}, { get: () => () => null });
  // 알 수 없는 외부 패키지(prismjs, jsonrepair 등)는 호출/속성접근 모두 안전한 no-op
  const noop = function () { return noop; };
  return new Proxy(noop, { get: (_t, k) => (k === 'default' ? noop : noop), apply: () => noop });
};

function slug(s) {
  return String(s).replace(/([a-z0-9])([A-Z])/g, '$1-$2').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase();
}

function listLayouts() {
  const out = [];
  for (const tpl of fs.readdirSync(ROOT)) {
    const dir = path.join(ROOT, tpl);
    if (!fs.statSync(dir).isDirectory()) continue;
    for (const f of fs.readdirSync(dir)) {
      if (!f.endsWith('.tsx')) continue;
      if (/index|schema|example/i.test(f)) continue;
      out.push({ tpl, file: f, abs: path.join(dir, f), layout: f.replace(/\.tsx$/, '') });
    }
  }
  return out;
}

async function renderOne(item) {
  const built = await esbuild.build({
    entryPoints: [item.abs],
    bundle: true, write: false, format: 'cjs', platform: 'node',
    jsx: 'transform', jsxFactory: 'React.createElement', jsxFragment: 'React.Fragment', loader: { '.tsx': 'tsx' },
    tsconfigRaw: { compilerOptions: { jsx: 'react' } },
    absWorkingDir: __dirname,
    external: ['react', 'react-dom', 'react-dom/server', 'zod', 'chart.js', 'chart.js/auto', 'recharts'],
    plugins: [{
      name: 'stub', setup(b) {
        b.onResolve({ filter: /useRemoteSvgIcon|RemoteSvgIcon/ }, a => ({ path: a.path, namespace: 'stub' }));
        b.onResolve({ filter: /^@\// }, a => ({ path: a.path, namespace: 'stub' }));
        b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: STUB, loader: 'js' }));
        // 그 외 모든 bare import(상대경로/@/절대경로/entry 아님)는 external → req()가 no-op으로 주입
        b.onResolve({ filter: /^[^./]/ }, a => {
          if (a.namespace === 'stub') return undefined;
          if (a.kind === 'entry-point') return undefined;
          if (path.isAbsolute(a.path) || /^[A-Za-z]:[\\/]/.test(a.path)) return undefined;
          return { path: a.path, external: true };
        });
      }
    }],
  });
  const code = built.outputFiles[0].text;
  const mod = { exports: {} };
  new Function('module', 'exports', 'require', 'React', code)(mod, mod.exports, req, React);
  const Comp = mod.exports.default;
  if (typeof Comp !== 'function') throw new Error('no default component');
  const Schema = mod.exports.Schema;
  let data = {};
  if (Schema && Schema.parse) {
    try { data = Schema.parse({}); }
    catch (_) { try { data = Schema.partial().parse({}); } catch (__) { data = {}; } }
  }
  const html = ReactDOMServer.renderToStaticMarkup(React.createElement(Comp, { data }));
  const doc = `<!DOCTYPE html><html><head><meta charset="utf-8">
<script src="https://cdn.tailwindcss.com"></script>
<style>:root{--heading-font-family:'Inter',system-ui,sans-serif;--body-font-family:'Inter',system-ui,sans-serif;}
html,body{margin:0;padding:0;background:#fff}#stage{width:1280px;height:720px;overflow:hidden}</style>
</head><body><div id="stage">${html}</div></body></html>`;
  return {
    doc,
    meta: {
      layoutId: mod.exports.layoutId || slug(item.layout),
      layoutName: mod.exports.layoutName || item.layout,
      layoutDescription: mod.exports.layoutDescription || '',
      dataKeys: Object.keys(data),
    },
  };
}

(async () => {
  fs.rmSync(TMP, { recursive: true, force: true });
  fs.mkdirSync(TMP, { recursive: true });
  fs.mkdirSync(OUT_IMG, { recursive: true });
  fs.mkdirSync(path.dirname(OUT_INDEX), { recursive: true });

  let items = listLayouts();
  if (process.env.LIMIT) items = items.slice(0, parseInt(process.env.LIMIT, 10));
  console.log(`총 레이아웃: ${items.length}`);

  // Phase 1: render HTML
  const rendered = [];
  const log = [];
  for (const it of items) {
    try {
      const { doc, meta } = await renderOne(it);
      const htmlPath = path.join(TMP, `${it.tpl}__${it.layout}.html`);
      fs.writeFileSync(htmlPath, doc);
      rendered.push({ ...it, htmlPath, meta });
    } catch (e) {
      log.push({ tpl: it.tpl, layout: it.layout, phase: 'render', error: String(e.message || e).slice(0, 200) });
      console.log(`RENDER-ERR ${it.tpl}/${it.layout}: ${String(e.message || e).slice(0, 100)}`);
    }
  }
  console.log(`렌더 성공: ${rendered.length}/${items.length}`);

  // Phase 2: screenshot (pool)
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  const index = [];
  let cursor = 0;
  async function worker() {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
    while (cursor < rendered.length) {
      const r = rendered[cursor++];
      const page = await ctx.newPage();
      try {
        await page.goto('file://' + r.htmlPath.replace(/\\/g, '/'), { waitUntil: 'load', timeout: 20000 }).catch(() => {});
        await page.waitForTimeout(1200);
        const outDir = path.join(OUT_IMG, r.tpl);
        fs.mkdirSync(outDir, { recursive: true });
        const rel = `templates/presenton/${r.tpl}/${r.layout}.png`;
        await page.screenshot({ path: path.join(OUT_IMG, r.tpl, `${r.layout}.png`), clip: { x: 0, y: 0, width: 1280, height: 720 } });
        index.push({
          id: `presenton-${slug(r.tpl)}-${slug(r.layout)}`,
          template: r.tpl,
          category: r.tpl,
          layout: r.layout,
          name: r.meta.layoutName,
          description: r.meta.layoutDescription,
          file: `/${rel}`,
          source: 'Presenton',
          license: 'Apache-2.0/Presenton',
        });
      } catch (e) {
        log.push({ tpl: r.tpl, layout: r.layout, phase: 'shot', error: String(e.message || e).slice(0, 200) });
        console.log(`SHOT-ERR ${r.tpl}/${r.layout}: ${String(e.message || e).slice(0, 100)}`);
      } finally {
        await page.close();
      }
    }
    await ctx.close();
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  await browser.close();

  index.sort((a, b) => a.id.localeCompare(b.id));
  fs.writeFileSync(OUT_INDEX, JSON.stringify(index, null, 2));
  fs.writeFileSync(path.join(__dirname, '_harvest-log.json'), JSON.stringify({ total: items.length, rendered: rendered.length, shots: index.length, failures: log }, null, 2));
  console.log(`\n=== 완료 ===`);
  console.log(`총 ${items.length} → 스크린샷 ${index.length}장 (성공률 ${(index.length / items.length * 100).toFixed(1)}%)`);
  console.log(`실패 ${log.length}건 → harvest/_harvest-log.json`);
  console.log(`인덱스 → src/data/template-index.json`);
})();
