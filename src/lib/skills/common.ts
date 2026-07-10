// 모드B HTML 생성 스킬 공통 계약 (WORK_ORDER §5-B)
// 스킬별 프레임 참조 + 공통 규칙 + styleTokens → CSS 커스텀 프로퍼티 매핑

export type StyleTokens = {
  id?: string;
  name?: string;
  palette: { primary: string; accent: string; bg: string; text: string; muted: string };
  typography: { title: string; body: string; mono: string };
};

export type SlideInput = { no: number; title: string; points: string[] };

export const PHOENIX_TOKENS: StyleTokens = {
  id: "phoenix",
  name: "Phoenix",
  palette: { primary: "#1B2A4A", accent: "#C9A84C", bg: "#faf8f3", text: "#1a1a1a", muted: "#6b6258" },
  typography: { title: "'Fraunces','DM Serif Display',Georgia,serif", body: "'DM Sans',system-ui,sans-serif", mono: "'JetBrains Mono',ui-monospace,monospace" }
};

// styleTokens → Tweaks가 실시간 주입하는 4개 코어 CSS 커스텀 프로퍼티(+ 파생 --rule).
// 모든 슬라이드 색은 반드시 이 var()들을 경유한다.
export function styleVarsBlock(tokens: StyleTokens): string {
  const p = tokens.palette;
  return [
    `--primary:${p.primary};`,
    `--accent:${p.accent};`,
    `--bg:${p.bg};`,
    `--ink:${p.text};`,
    `--muted:${p.muted};`,
    `--rule:rgba(0,0,0,0.14);`,
    `--title-font:${tokens.typography.title};`,
    `--body-font:${tokens.typography.body};`,
    `--mono-font:${tokens.typography.mono};`
  ].join("");
}

// §5-B 공통 규칙 — 모든 스킬 시스템 프롬프트에 포함
export const COMMON_RULES = `공통 출력 규칙(반드시 준수):
1. 출력은 완전한 단일 HTML 조각 하나뿐. 설명·마크다운 코드펜스 금지. 루트는 반드시:
   <div id="slide" style="width:1280px;height:720px;position:relative;overflow:hidden">
2. <style> 태그를 슬라이드 안에 인라인으로 둔다. 외부 CSS/폰트 import 금지(폰트는 시스템/제공 var만).
3. :root 또는 #slide에 전달된 CSS 커스텀 프로퍼티(--primary,--accent,--bg,--ink,--muted,--rule,--title-font,--body-font,--mono-font)를 그대로 재정의해 넣고, 모든 색·폰트는 var()로만 참조한다. 하드코딩 색상 금지.
4. 프레임의 구조·문법만 모방한다. 프레임의 더미 텍스트를 복사하지 말 것.
5. 전달된 콘텐츠(title/points)만 사용한다. 장식용 가짜 수치·가짜 출처 금지.
6. points 개수에 따라 프레임 선택·변형: 0~1개→타이틀/빅넘버, 2~4개→2단 또는 빅카드, 5개+→2단 리스트.
7. 하단에 페이지 번호와 "PHOENIX SLIDES" 워드마크(var(--muted), 작게)를 넣는다.
8. 모든 텍스트는 전달된 언어(주로 한국어) 그대로, 오타 없이 또렷하게.`;

export function slideUserPrompt(deckTitle: string, slide: SlideInput, total: number, refine?: string): string {
  const pts = slide.points.length ? slide.points.map((p, i) => `  ${i + 1}. ${p}`).join("\n") : "  (없음)";
  return [
    `덱 제목: ${deckTitle}`,
    `슬라이드 번호: ${slide.no} / ${total}`,
    `슬라이드 제목: ${slide.title}`,
    `핵심 포인트(${slide.points.length}개):`,
    pts,
    refine ? `\n수정 요청(반드시 반영): ${refine}` : ""
  ].filter(Boolean).join("\n");
}
