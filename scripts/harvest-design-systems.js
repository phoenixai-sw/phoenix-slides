// harvest-design-systems.js — T2: DESIGN.md → 스타일 옷장 데이터
// open-codesign (MIT, YAML frontmatter) + open-design (Apache-2.0, markdown) 파싱
// guizang 5테마는 AGPL이라 복사 금지 → 별도 스크립트에서 자체 재작성
// 출력: src/data/design-systems/{id}.json + src/data/design-systems/_index.json
const fs = require('fs');
const path = require('path');
const yaml = require('js-yaml');

const OC_ROOT = path.resolve(__dirname, '../_ref/open-codesign/apps/desktop/resources/templates/brand-refs');
const OD_ROOT = path.resolve(__dirname, '../_ref/open-design/design-systems');
const OUT_DIR = path.resolve(__dirname, '../src/data/design-systems');

const HEX = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const isHex = (s) => typeof s === 'string' && HEX.test(s.trim());
const clip = (s, n) => (s || '').replace(/\s+/g, ' ').trim().slice(0, n);

// 폰트 패밀리 정규화: 첫 패밀리만, 괄호주석 제거, 노이즈/설명 텍스트는 무효 처리
const FONT_NOISE = /token|macro|scale|weight|detected|likely|rem\b|px\b|^\d|—|:/i;
function fam(s) {
  if (!s) return '';
  let v = String(s).split(',')[0].split('(')[0].replace(/['"`]/g, '').trim();
  if (!v || v.length > 40 || FONT_NOISE.test(v)) return '';
  return v;
}

// ---- Format A: open-codesign (YAML frontmatter) ----
function parseOpenCodesign(dir, id) {
  const md = fs.readFileSync(path.join(dir, 'DESIGN.md'), 'utf8');
  const m = md.match(/^---\n([\s\S]*?)\n---/);
  if (!m) throw new Error('no frontmatter');
  const fm = yaml.load(m[1]);
  const c = fm.colors || {};
  const t = fm.typography || {};
  const body = md.slice(m[0].length);
  const donts = extractDonts(body);
  const overview = (body.match(/##\s*Overview\s*\n+([^\n]+)/i) || [])[1];
  return {
    id,
    name: fm.name || id,
    palette: {
      primary: pick(c.primary, c.accent, c.secondary, c.text),
      accent: pick(c.accent, c.primary, c.secondary),
      bg: pick(c.background, c.surface, '#FFFFFF'),
      text: pick(c.text, c.secondary, '#111111'),
      muted: pick(c.muted, c.border, c.surface),
    },
    typography: {
      title: fam(t.display && t.display.fontFamily) || fam(t.heading && t.heading.fontFamily) || 'Inter',
      body: fam(t.body && t.body.fontFamily) || 'Inter',
      mono: fam(t.mono && t.mono.fontFamily) || 'monospace',
    },
    grammar: clip(fm.description || overview, 400),
    avoid: donts,
    category: 'brand',
    source: 'open-codesign',
    license: 'MIT',
  };
}

function extractDonts(body) {
  // "Don't" subsection under Do's & Don'ts
  const m = body.match(/\*\*Don'?t\*\*\s*\n([\s\S]*?)(\n##\s|\n\*\*|$)/i);
  if (!m) return [];
  return m[1].split('\n').map((l) => l.replace(/^[-*]\s*/, '').trim()).filter((l) => l.length > 3).slice(0, 8);
}

function pick(...vals) {
  for (const v of vals) if (isHex(v)) return v.trim();
  return undefined;
}

// ---- color math helpers ----
function toRgb(hex) {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
function lum(hex) { const [r, g, b] = toRgb(hex); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; }
function sat(hex) { const [r, g, b] = toRgb(hex).map((v) => v / 255); const mx = Math.max(r, g, b), mn = Math.min(r, g, b); const l = (mx + mn) / 2; if (mx === mn) return 0; return l > 0.5 ? (mx - mn) / (2 - mx - mn) : (mx - mn) / (mx + mn); }
const isSaturated = (hex) => sat(hex) > 0.15 && lum(hex) > 0.12 && lum(hex) < 0.9;

// ---- Format B: open-design (markdown sections) — two sub-formats ----
function parseOpenDesign(dir, id) {
  const md = fs.readFileSync(path.join(dir, 'DESIGN.md'), 'utf8');
  const nameM = md.match(/^#\s*Design System Inspired by\s*(.+)$/mi) || md.match(/^#\s*(.+)$/m);
  const name = nameM ? nameM[1].replace(/^Design System Inspired by\s*/i, '').trim() : id;

  const colorSec = section(md, /##\s*2\.\s*Color/i);
  const typoSec = section(md, /##\s*3\.\s*Typography/i);

  let palette;
  // B1: inline "- **Primary:** `#hex`"
  const grabInline = (label) => {
    const r = new RegExp('\\*\\*' + label + '[^*]*\\*\\*\\s*[:：]?\\s*`?(#[0-9a-fA-F]{3,6})`?', 'i');
    const mm = colorSec.match(r); return mm ? mm[1] : undefined;
  };
  const inlinePrimary = grabInline('Primary');
  if (isHex(inlinePrimary)) {
    palette = {
      primary: pick(inlinePrimary, grabInline('Secondary')),
      accent: pick(grabInline('Secondary'), grabInline('Accent'), inlinePrimary),
      bg: pick(grabInline('Surface'), grabInline('Background'), '#FFFFFF'),
      text: pick(grabInline('Text'), '#111111'),
      muted: pick(grabInline('Neutral'), grabInline('Muted'), grabInline('Secondary'), '#9AA0A6'),
    };
  } else {
    // B2: "### Primary\n- **Name** (`#hex`): role desc"
    const entries = [];
    const re = /-\s*\*\*([^*]+)\*\*\s*\(`?(#[0-9a-fA-F]{3,6})`?\)\s*:?\s*([^\n]*)/g;
    let m2;
    while ((m2 = re.exec(colorSec))) entries.push({ label: m2[1].trim(), hex: m2[2], desc: (m2[3] || '').trim() });
    const find = (re2, filter) => { const e = entries.find((x) => re2.test(x.label + ' ' + x.desc) && (!filter || filter(x.hex))); return e && e.hex; };
    const text = find(/text|ink|foreground/i, (h) => lum(h) < 0.55) || entries.map((e) => e.hex).sort((a, b) => lum(a) - lum(b))[0];
    const bg = find(/surface|background|paper|canvas|white/i, (h) => lum(h) > 0.8) || '#FFFFFF';
    const primary = find(/cta|button|link|primary|brand|action/i, isSaturated) || entries.map((e) => e.hex).filter(isSaturated).sort((a, b) => sat(b) - sat(a))[0];
    const accent = entries.map((e) => e.hex).filter((h) => isSaturated(h) && h !== primary).sort((a, b) => sat(b) - sat(a))[0] || primary;
    const muted = find(/border|secondary|neutral|gray|grey|weak|muted|caption/i) || '#9AA0A6';
    palette = { primary: pick(primary, text), accent: pick(accent, primary), bg: pick(bg, '#FFFFFF'), text: pick(text, '#111111'), muted: pick(muted, '#9AA0A6') };
  }

  // typography — B1: "Families:** primary=X, display=Y, mono=Z" | B2: "### Font Families\n- **Primary**: `X`"
  const famMap = {};
  const famLine = (typoSec.match(/Families?:?\*?\*?\s*([^\n]+)/i) || [])[1] || '';
  if (/=/.test(famLine)) {
    famLine.split(',').forEach((p) => { const kv = p.split('='); if (kv.length === 2) famMap[kv[0].replace(/[^a-z]/gi, '').toLowerCase()] = fam(kv[1]); });
  }
  const famRe = /-\s*\*\*([^*]+)\*\*\s*:?\s*`([^`]+)`/g; let fm2;
  const classify = (label) => {
    const l = label.toLowerCase();
    if (/mono|code/.test(l)) return 'mono';
    if (/display|editorial|hero|heading|title/.test(l)) return 'display';
    if (/body|ui|text|paragraph|primary|reading/.test(l)) return 'body';
    return label.replace(/[^a-z]/gi, '').toLowerCase();
  };
  while ((fm2 = famRe.exec(typoSec))) { const key = classify(fm2[1]); const v = fam(fm2[2]); if (v && !famMap[key]) famMap[key] = v; }
  // CSS 커스텀 프로퍼티 폰트 스택 (예: kami의 --serif/--sans/--mono)
  const cssFontRe = /--(?:font-)?(serif|sans|display|heading|body|mono|code)[^:]*:\s*([^;]+);/gi; let cf;
  while ((cf = cssFontRe.exec(typoSec))) {
    const kind = cf[1].toLowerCase();
    const key = /mono|code/.test(kind) ? 'mono' : /serif|display|heading/.test(kind) ? 'display' : 'body';
    const v = fam(cf[2]);
    if (v && !famMap[key]) famMap[key] = v;
    if (v && key === 'display' && !famMap.body) famMap.body = v; // 세리프를 본문에도 사용
  }
  // hierarchy 표의 데이터 행에서 Font 컬럼 (헤더/구분선/키워드 제외)
  let tableFont;
  for (const row of typoSec.split('\n')) {
    const cols = row.split('|').map((c) => c.trim()).filter(Boolean);
    if (cols.length < 2 || /^-+$/.test(cols[1])) continue;
    if (/^(font|role|size|weight|line ?height|letter ?spacing|notes?)$/i.test(cols[1])) continue;
    const v = fam(cols[1]);
    if (v) { tableFont = v; break; }
  }

  const theme = section(md, /##\s*1\./i);
  const grammar = clip((theme.match(/\n([A-Z][^\n]{20,})/) || [])[1] || (md.match(/^>\s*(?:Category:.*)?\n?>?\s*(.+)$/m) || [])[1] || (md.match(/^>\s*(.+)$/m) || [])[1], 400);

  const anti = section(md, /##\s*\d*\.?\s*Anti-?patterns?/i);
  const avoid = anti.split('\n').map((l) => l.replace(/^[-*]\s*/, '').trim()).filter((l) => /^(do not|don'?t|avoid|never)/i.test(l)).slice(0, 8);

  return {
    id,
    name,
    palette,
    typography: {
      title: famMap.display || famMap.heading || famMap.primary || tableFont || 'Inter',
      body: famMap.primary || famMap.body || famMap.text || tableFont || 'Inter',
      mono: famMap.mono || famMap.code || 'monospace',
    },
    grammar,
    avoid,
    category: 'brand',
    source: 'open-design',
    license: 'Apache-2.0',
  };
}

function section(md, headerRe) {
  const lines = md.split('\n');
  let start = -1;
  for (let i = 0; i < lines.length; i++) { if (headerRe.test(lines[i])) { start = i + 1; break; } }
  if (start === -1) return '';
  const out = [];
  for (let i = start; i < lines.length; i++) { if (/^##\s/.test(lines[i])) break; out.push(lines[i]); }
  return out.join('\n');
}

function validate(ds) {
  const p = ds.palette;
  if (!isHex(p.primary)) return 'palette.primary invalid';
  if (!isHex(p.bg)) return 'palette.bg invalid';
  if (!isHex(p.text)) return 'palette.text invalid';
  if (!isHex(p.accent)) return 'palette.accent invalid';
  if (!isHex(p.muted)) return 'palette.muted invalid';
  if (!ds.typography.title || !ds.typography.body) return 'typography missing';
  return null;
}

(async () => {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const seen = new Map();
  const failures = [];
  const results = [];

  // open-codesign first (structured, MIT) — wins on id collision
  for (const id of fs.readdirSync(OC_ROOT)) {
    const dir = path.join(OC_ROOT, id);
    if (!fs.statSync(dir).isDirectory()) continue;
    if (!fs.existsSync(path.join(dir, 'DESIGN.md'))) continue;
    try {
      const ds = parseOpenCodesign(dir, id);
      const err = validate(ds);
      if (err) { failures.push({ source: 'open-codesign', id, error: err }); continue; }
      seen.set(id, ds); results.push(ds);
    } catch (e) { failures.push({ source: 'open-codesign', id, error: String(e.message || e).slice(0, 120) }); }
  }

  // open-design (fills the rest, skip collisions)
  for (const id of fs.readdirSync(OD_ROOT)) {
    const dir = path.join(OD_ROOT, id);
    if (!fs.statSync(dir).isDirectory()) continue;
    if (!fs.existsSync(path.join(dir, 'DESIGN.md'))) continue;
    if (seen.has(id)) { failures.push({ source: 'open-design', id, error: 'duplicate id (merged, kept open-codesign)' }); continue; }
    try {
      const ds = parseOpenDesign(dir, id);
      const err = validate(ds);
      if (err) { failures.push({ source: 'open-design', id, error: err }); continue; }
      seen.set(id, ds); results.push(ds);
    } catch (e) { failures.push({ source: 'open-design', id, error: String(e.message || e).slice(0, 120) }); }
  }

  results.sort((a, b) => a.id.localeCompare(b.id));
  for (const ds of results) fs.writeFileSync(path.join(OUT_DIR, `${ds.id}.json`), JSON.stringify(ds, null, 2));

  const realDup = failures.filter((f) => f.error.startsWith('duplicate')).length;
  console.log(`open-codesign + open-design 파싱 성공: ${results.length}종`);
  console.log(`실패/스킵: ${failures.length}건 (그중 중복병합 ${realDup}건)`);
  fs.writeFileSync(path.join(OUT_DIR, '_parse-failures.json'), JSON.stringify(failures, null, 2));
  fs.writeFileSync(path.join(__dirname, '_ds-brand-count.txt'), String(results.length));
  console.log(`→ src/data/design-systems/*.json, _parse-failures.json`);
})();
