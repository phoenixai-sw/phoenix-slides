const esbuild = require('esbuild');
const React = require('react');
const ReactDOMServer = require('react-dom/server');
const fs = require('fs');
const path = require('path');

const ROOT = '../presenton/servers/nextjs/app/presentation-templates';

// Curated diverse layouts: [template, file, label]
const PICKS = [
  ['pitch-deck', 'CenteredCoverWithFooterMeta', 'pitch_cover'],
  ['pitch-deck', 'MarketSizeSlide', 'pitch_market'],
  ['pitch-deck', 'TractionMetricsSlide', 'pitch_traction'],
  ['modern', 'IntroSlideLayout', 'modern_intro'],
  ['Report', 'ReportCoverSlideLayout', 'report_cover'],
  ['ProductOverview', 'ProductOverviewCover', 'product_cover'],
  ['neo-modern', 'NeoModernCover', 'neo_cover'],
  ['Education', 'EducationCover', 'edu_cover'],
];

// stub for RemoteSvgIcon and hooks
const STUB = `
export const RemoteSvgIcon = (props) => require('react').createElement('div', {style:{width:props.size||40,height:props.size||40,borderRadius:8,background:'rgba(127,127,127,0.25)',display:'inline-block'}});
export const useRemoteSvgIcon = () => ({ RemoteSvgIcon });
export default RemoteSvgIcon;
`;

async function findFile(tpl, name) {
  const dir = path.join(ROOT, tpl);
  if (!fs.existsSync(dir)) return null;
  const exact = path.join(dir, name + '.tsx');
  if (fs.existsSync(exact)) return exact;
  // fuzzy: first cover-ish or first non-index/schema tsx
  const files = fs.readdirSync(dir).filter(f => f.endsWith('.tsx') && !/index|Example|Schema/i.test(f));
  const cover = files.find(f => /cover|intro|title/i.test(f));
  return path.join(dir, cover || files[0]);
}

(async () => {
  const results = [];
  for (const [tpl, name, label] of PICKS) {
    try {
      const file = await findFile(tpl, name);
      if (!file) { console.log(`SKIP ${label}: no file`); continue; }
      // bundle the component, stubbing icon hook imports
      const out = await esbuild.build({
        entryPoints: [file],
        bundle: true, write: false, format: 'cjs', platform: 'node',
        jsx: 'transform', jsxFactory: 'React.createElement', jsxFragment: 'React.Fragment', loader: { '.tsx': 'tsx' },
        tsconfigRaw: { compilerOptions: { jsx: 'react' } },
        absWorkingDir: __dirname,
        external: ['react','react-dom','zod','chart.js','chart.js/auto','recharts'],
        plugins: [{
          name: 'stub', setup(b) {
            b.onResolve({ filter: /useRemoteSvgIcon|RemoteSvgIcon/ }, a => ({ path: a.path, namespace: 'stub' }));
            b.onResolve({ filter: /^@\// }, a => ({ path: a.path, namespace: 'stub' }));
            b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: STUB, loader: 'js' }));
          }
        }],
      });
      const code = out.outputFiles[0].text;
      const mod = { exports: {} };
      const req = (m) => { if (m === 'react') return React; if (m === 'react-dom') return require('react-dom'); if (m === 'zod') return require('zod'); if (m==='chart.js'||m==='chart.js/auto') return {default:function(){return{destroy(){}}}}; if (m==='recharts') return new Proxy({},{get:()=>()=>null}); return {}; };
      new Function('module', 'exports', 'require', 'React', code)(mod, mod.exports, req, React);
      const Comp = mod.exports.default;
      const Schema = mod.exports.Schema;
      let data = {};
      if (Schema && Schema.parse) { try { data = Schema.parse({}); } catch(e){ try{ data = Schema.partial().parse({}); }catch(_){} } }
      const html = ReactDOMServer.renderToStaticMarkup(React.createElement(Comp, { data }));
      const doc = `<!DOCTYPE html><html><head><meta charset="utf-8">
<script src="https://cdn.tailwindcss.com"></script>
<style>:root{--background-color:#1B2A4A;--background-text:#F5F1E8;--body-font-family:sans-serif;} body{margin:0}</style>
</head><body>${html}</body></html>`;
      fs.writeFileSync(`slide_${label}.html`, doc);
      results.push(label);
      console.log(`OK ${label} <- ${path.basename(file)} (data keys: ${Object.keys(data).join(',')||'none'})`);
    } catch (e) { console.log(`ERR ${label}: ${String(e.message).slice(0,120)}`); }
  }
  fs.writeFileSync('_rendered.json', JSON.stringify(results));
  console.log('DONE', results.length);
})();
