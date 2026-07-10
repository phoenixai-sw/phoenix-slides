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
  "document.getElementById('tablist').innerHTML = PAGES.map(function(p,i){" +
  "var n = p.tab || ('P'+(i+1));" +
  "var label = p.tabLabel || p.title || ('페이지 '+(i+1));" +
  "return '<button class=\"tab\" role=\"tab\" aria-selected=\"'+(i===0)+'\" data-i=\"'+i+'\"><span class=\"n\">'+n+'</span>'+label+'</button>';" +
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

// LLM이 만든 PAGES(JSON 배열)를 프레임워크에 주입해 완전한 HTML 반환.
export function assembleAgent3d(pagesJson: string): string {
  // 안전: JSON 파싱 검증 후 그대로 삽입 (실패 시 데모 기본 페이지로 폴백은 route에서 처리)
  const parsed = JSON.parse(pagesJson);
  if (!Array.isArray(parsed) || parsed.length === 0) throw new Error("PAGES가 비어있거나 배열이 아닙니다.");
  return AGENT3D_FRAMEWORK.replace("__PAGES__", JSON.stringify(parsed));
}
`;

fs.writeFileSync(path.resolve(__dirname, '../src/lib/skills/agent3d-framework.ts'), out);
console.log('wrote src/lib/skills/agent3d-framework.ts (' + out.length + ' bytes)');
