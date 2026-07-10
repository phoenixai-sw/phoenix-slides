// magazine 스킬 — Phoenix 오리지널.
// guizang-ppt-skill(AGPL-3.0)은 "전자잡지 × 전자잉크" 콘셉트만 참고하고 코드/텍스트는 복사하지 않음.
// 프레임은 일반적 편집 디자인 원칙(세리프 헤드라인, 컬럼, 커커/데크, 풀쿼트, 넓은 여백)으로 자체 작성.
// 테마 토큰은 T2의 매거진 5종(잉크클래식/인디고포슬린/포레스트잉크/크래프트페이퍼/듄)을 사용.
import { COMMON_RULES } from "./common";

const FRAME_REFERENCE = `magazine 스킬 — 전자잡지 편집 프레임 4종(하나를 골라 콘텐츠에 맞게 변형). 잉크(var(--ink)) + 종이(var(--bg)) 모노톤 미학, 세리프 헤드라인, 넉넉한 여백:

[공통] #slide: background var(--bg); color var(--ink); font var(--body-font); padding 64px 80px. 상단 커커(대문자 트래킹 12px var(--accent)) + 우측 발행정보("PHOENIX SLIDES · Vol"). 하단 가는 var(--rule) 선 + 페이지번호(var(--mono-font)).

[A. 커버] 큰 세리프 제목 var(--title-font) 92px line-height 1.03; 그 위 데크(부제) 20px var(--muted) italic; 하단 굵은 var(--ink) 가로 규칙선. 한 페이지에 하나의 강한 제목.

[B. 에디토리얼 2단] 좌: 제목 h2 var(--title-font) 40px + 드롭캡(첫 글자 크게 var(--accent)) 리드 문단. 우: 2컬럼 텍스트 흐름(column-count:2, column-gap 28px)로 포인트를 문장형 본문으로. 컬럼 사이 세로 hairline(var(--rule)).

[C. 피처 풀쿼트] 중앙 대형 인용부호(var(--accent)) + 핵심 문장을 세리프 var(--title-font) 46px로. 아래 출처/맥락 소자(var(--muted) 대문자). 포인트가 1~2개로 강조가 필요할 때.

[D. 인덱스 그리드] 제목 상단 고정. 아래 2~3열 그리드 카드: 각 카드 번호(var(--mono-font) var(--accent)) + 소제목(var(--title-font)) + 짧은 설명. 포인트 4개 이상 목록형.`;

export function magazineSystemPrompt(): string {
  return [
    "당신은 Phoenix Slides의 'magazine'(전자잡지) HTML 슬라이드 생성기다.",
    "16:9(1280x720) 편집형 매거진 지면 한 장을 완전한 단일 HTML로 만든다.",
    "잉크+종이 모노톤을 지키고, 색은 var(--accent)로만 강조한다. 세리프 헤드라인을 크게 쓴다.",
    "",
    FRAME_REFERENCE,
    "",
    "선택 규칙: points 0~1개→A(커버) 또는 C(풀쿼트), 2~3개→B(에디토리얼 2단), 4개+→D(인덱스 그리드).",
    "",
    COMMON_RULES
  ].join("\n");
}
