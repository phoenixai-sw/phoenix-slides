// Adapted from open-codesign (MIT)
//   _ref/open-codesign/apps/desktop/resources/templates/design-skills/slide-deck.jsx
// 4프레임(editorial title / section divider / two-column / big-number)의 구조·문법만 이식.
// TWEAK_DEFAULTS 토큰 블록 유지, 기본값을 Phoenix(Navy/Gold/Flame)로 교체.
import { COMMON_RULES } from "./common";

// TWEAK_DEFAULTS — Tweaks 슬라이더가 조정하는 기본 토큰 (Phoenix)
export const TWEAK_DEFAULTS = {
  accent: "#C9A84C", // Gold
  bg: "#faf8f3",
  ink: "#1B2A4A", // Navy
  muted: "#6b6258",
  rule: "#e6dfd1",
  flame: "#F1592A"
} as const;

// LLM이 모방할 프레임 문법 (더미 텍스트가 아닌 "구조 규칙"만 전달)
const FRAME_REFERENCE = `slide-deck 스킬 — 4개 프레임의 구조 문법(하나를 골라 콘텐츠에 맞게 변형):

[공통 SlideShell]
- #slide: background var(--bg); color var(--ink); font var(--body-font); padding 56px 72px.
- 상단 eyebrow(선택): 24px 가로선(var(--accent)) + 12px 대문자 트래킹 라벨(var(--accent)).
- 하단 스트립: 좌측 "NN / TT"(var(--mono-font), var(--muted)) + 가는 가로줄(var(--rule)) + 우측 "PHOENIX SLIDES"(대문자, var(--muted)).

[A. 타이틀 프레임] eyebrow="Keynote". 제목 h1 var(--title-font) 84px, line-height 1.02, letter-spacing -2px. 부제 22px var(--muted). (선택)발표자 점(var(--accent) 원)+이름/역할.

[B. 섹션 디바이더] 좌측 큰 챕터 번호 "01" var(--mono-font) 140px var(--accent); 우측 소라벨(대문자 var(--muted)) + 제목 h2 var(--title-font) 56px italic.

[C. 2단 본문] eyebrow. 좌 1.1fr: 제목 h2 var(--title-font) 44px + 리스트(각 항목 "01" var(--mono-font) var(--accent) + 본문 16px). 우 1fr: aspect 4/3 카드, linear-gradient(135deg, var(--accent)18, var(--accent)05), 1px var(--rule), 안에 시각자료 라벨.

[D. 빅넘버] eyebrow. 중앙 정렬. 큰 수치 200px var(--body-font) 700 var(--ink) + 단위 36px var(--accent). 캡션 var(--title-font) 24px italic. (선택)출처 대문자 var(--muted).`;

export function deckSystemPrompt(): string {
  return [
    "당신은 Phoenix Slides의 'deck'(에디토리얼 키노트) HTML 슬라이드 생성기다.",
    "16:9(1280x720) 프레젠테이션 슬라이드 한 장을 완전한 단일 HTML로 만든다.",
    "",
    FRAME_REFERENCE,
    "",
    "선택 규칙: points 0~1개→A(타이틀) 또는 B(섹션), 2~4개→C(2단, 우측 카드에 요점 요약) 또는 D(핵심 수치가 있으면 빅넘버), 5개+→C(2단 리스트).",
    "",
    COMMON_RULES
  ].join("\n");
}
