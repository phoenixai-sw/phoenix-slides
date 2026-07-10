// 데모 HTML(docs/phoenix_slides_3d_demo.html)에서 3d-agent 프레임워크 문자열 템플릿을 생성.
// 프레임워크는 절대 수정 금지 원칙 — 아래 3가지 "이식용" 변경만 적용:
//  (a) WebGLRenderer preserveDrawingBuffer:true (정지 이미지 캡처 대비)
//  (b) const PAGES = [...] → const PAGES = __PAGES__;  (LLM 주입점)
//  (c) nav 탭을 PAGES에서 자동 생성 (LLM은 PAGES만 만들면 됨)
const fs = require('fs');
const path = require('path');

const demo = fs.readFileSync(path.resolve(__dirname, '../docs/phoenix_slides_3d_demo.html'), 'utf8');
let html = demo;

// (a) preserveDrawingBuffer
html = html.replace(
  'new THREE.WebGLRenderer({canvas, antialias:true, alpha:true})',
  'new THREE.WebGLRenderer({canvas, antialias:true, alpha:true, preserveDrawingBuffer:true})'
);
if (!html.includes('preserveDrawingBuffer')) throw new Error('renderer patch failed');

// (b) PAGES 배열 → 주입점 (const PAGES = [ ... ]; 블록 통째 교체)
html = html.replace(/const PAGES = \[[\s\S]*?\n\];/, 'const PAGES = __PAGES__;');
if (!html.includes('const PAGES = __PAGES__;')) throw new Error('PAGES patch failed');

// (c) 정적 nav 탭 버튼 제거 → 빈 tablist
html = html.replace(/<nav role="tablist"[\s\S]*?<\/nav>/,
  '<nav role="tablist" id="tablist" aria-label="에이전트 모델 페이지"></nav>');
if (!html.includes('id="tablist"')) throw new Error('nav patch failed');

// (c) PAGES에서 탭 자동 생성 (const tabs 선언 직전에 삽입)
const tabBuilder =
  "var __esc=function(x){return String(x==null?'':x).replace(/[&<>\"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;'}[c];});};" +
  "document.getElementById('tablist').innerHTML = PAGES.map(function(p,i){" +
  "var n = p.tab || ('P'+(i+1));" +
  "var label = p.tabLabel || p.title || ('페이지 '+(i+1));" +
  "return '<button class=\"tab\" role=\"tab\" aria-selected=\"'+(i===0)+'\" data-i=\"'+i+'\"><span class=\"n\">'+__esc(n)+'</span>'+__esc(label)+'</button>';" +
  "}).join('');\n";
html = html.replace("const tabs = [...document.querySelectorAll('.tab')];",
  tabBuilder + "const tabs = [...document.querySelectorAll('.tab')];");
if (!html.includes("getElementById('tablist').innerHTML = PAGES.map")) throw new Error('tab builder patch failed');

// TS 템플릿 리터럴 안전화: 백틱과 ${ 이스케이프
const escaped = html.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${');

const out = `// 3d-agent 프레임워크 — Phoenix 3D 바이블 §12 (docs/phoenix_slides_3d_demo.html, Fable5 검증본)에서 이식.
// 프레임워크는 절대 수정 금지. LLM은 PAGES 배열(nodes/edges/탭라벨)만 생성한다.
// 이식 변경: preserveDrawingBuffer(캡처), PAGES 주입점, nav 탭 PAGES 자동생성.
/* eslint-disable */
export const AGENT3D_FRAMEWORK = \`${escaped}\`;

const NODE_T = ["io", "slm", "llm", "data", "tool", "know", "router", "proc", "safe", "out"];
const EDGE_FLAGS = ["o", "g", "tool"];
const str = (s: unknown, n: number) => String(s == null ? "" : s).slice(0, n);
// principle만 innerHTML로 렌더됨 → <b>만 허용, 나머지 태그/속성 제거.
// (title/q/desc/eyebrow=textContent, 노드 라벨=canvas, tab=빌더의 __esc → 별도 이스케이프 불필요)
const sanitizePrinciple = (s: unknown) => String(s == null ? "" : s)
  .replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" } as Record<string, string>)[c])
  .replace(/&lt;(\\/?)b&gt;/gi, "<$1b>")
  .slice(0, 320);

// LLM이 만든 PAGES(JSON 배열)를 검증·정제 후 프레임워크에 주입해 완전한 HTML 반환.
export function assembleAgent3d(pagesJson: string): string {
  const parsed = JSON.parse(pagesJson);
  if (!Array.isArray(parsed) || parsed.length === 0) throw new Error("PAGES가 비어있거나 배열이 아닙니다.");
  if (parsed.length > 12) throw new Error("PAGES 개수가 너무 많습니다(최대 12).");
  const clean = parsed.map((p: any, pi: number) => {
    if (!p || typeof p !== "object") throw new Error("PAGES[" + pi + "]가 객체가 아닙니다.");
    const nodes = Array.isArray(p.nodes) ? p.nodes : [];
    if (nodes.length === 0 || nodes.length > 40) throw new Error("PAGES[" + pi + "].nodes 개수가 유효하지 않습니다.");
    const ids = new Set<string>();
    const num = (v: any, d = 0) => (typeof v === "number" && isFinite(v) ? Math.max(-40, Math.min(40, v)) : d);
    const cleanNodes = nodes.map((n: any, ni: number) => {
      if (!n || typeof n.id !== "string" || !NODE_T.includes(n.t)) throw new Error("PAGES[" + pi + "].nodes[" + ni + "] id/t가 유효하지 않습니다.");
      ids.add(n.id);
      return { id: n.id, t: n.t, x: num(n.x), y: num(n.y), z: num(n.z), a: str(n.a, 40), b: n.b ? str(n.b, 40) : undefined };
    });
    const cleanEdges = (Array.isArray(p.edges) ? p.edges : [])
      .filter((e: any) => Array.isArray(e) && ids.has(e[0]) && ids.has(e[1]))
      .map((e: any) => (e[2] && EDGE_FLAGS.includes(e[2]) ? [e[0], e[1], e[2]] : [e[0], e[1]]));
    return {
      eyebrow: str(p.eyebrow, 80), title: str(p.title, 80), q: str(p.q, 120), desc: str(p.desc, 400),
      principle: sanitizePrinciple(p.principle),
      tab: str(p.tab, 12), tabLabel: str(p.tabLabel, 24),
      camRadius: typeof p.camRadius === "number" && isFinite(p.camRadius) ? Math.max(9, Math.min(34, p.camRadius)) : 20,
      nodes: cleanNodes, edges: cleanEdges
    };
  });
  // <script> 블록 안에 JSON을 주입하므로 '<'를 유니코드 이스케이프 → </script> 탈출·태그 주입 차단.
  // (JS 파서는 데이터를 정상 '<'로 되돌리고, HTML 파서는 태그로 보지 않음)
  const safeJson = JSON.stringify(clean).replace(/</g, "\\\\u003c");
  return AGENT3D_FRAMEWORK.replace("__PAGES__", () => safeJson);
}
`;

fs.writeFileSync(path.resolve(__dirname, '../src/lib/skills/agent3d-framework.ts'), out);
console.log('wrote src/lib/skills/agent3d-framework.ts (' + out.length + ' bytes)');
