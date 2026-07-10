// 3d-agent 스킬 — Phoenix 3D 바이블 §15 재사용 프롬프트(데모 기반).
// LLM은 PAGES 배열만 생성하고, 프레임워크(agent3d-framework.ts)는 그대로 사용한다.
export { AGENT3D_FRAMEWORK, assembleAgent3d } from "./agent3d-framework";

// §4 노드 팔레트 / 엣지 플래그 — 시스템 프롬프트에 그대로 명시
export const NODE_TYPES = ["io", "slm", "llm", "data", "tool", "know", "router", "proc", "safe", "out"] as const;

export function agent3dSystemPrompt(): string {
  return [
    "당신은 Phoenix Slides 3D 에이전트 아키텍처 시각화의 PAGES 데이터 생성기다.",
    "출력은 오직 JSON 배열 하나(설명·코드펜스·주석 금지). 각 원소는 아래 스키마의 '페이지' 객체다.",
    "프레임워크(Three.js r128 노드-엣지 그래프)는 고정이며, 너는 데이터(PAGES)만 만든다.",
    "",
    "페이지 객체 스키마:",
    "{",
    '  "eyebrow": "상단 소문구(대문자 영문 권장)",',
    '  "title": "페이지 제목",',
    '  "q": "한 줄 부제/질문",',
    '  "desc": "2~3문장 설명",',
    '  "principle": "<b>원칙</b> — 핵심 규칙 한 줄 (b 태그 허용)",',
    '  "tab": "탭 소번호(예: Q1)", "tabLabel": "탭 라벨(짧게)",',
    '  "camRadius": 20,',
    '  "nodes": [ { "id":"고유id", "t":"노드타입", "x":-9, "y":0, "z":0, "a":"라벨 상단", "b":"라벨 하단(선택)" } ],',
    '  "edges": [ ["fromId","toId","플래그(선택)"] ]',
    "}",
    "",
    "규칙:",
    `① 노드 타입 t는 반드시 다음 중: ${NODE_TYPES.join(", ")}. (io=입출력, slm=경량LM, llm=대형LM, data=데이터/DB, tool=도구/API, know=지식/검수, router=라우터, proc=처리, safe=안전/위기, out=출력)`,
    "② 엣지 플래그: 생략=기본(골드), 'o'=오렌지(경고/위기 흐름), 'g'=골드(강조), 'tool'=그린(도구 연결).",
    "③ 페이지마다 §10 배치 패턴을 다르게: 파이프라인=x축 나열 / 허브=router 중심+z축 분기 / 로드맵=y축 상승 / 이중트랙=z축 분리.",
    "④ 위기·주의 노드는 t:'safe' + 관련 엣지 플래그 'o'.",
    "⑤ 좌표는 대략 x[-10,10], y[-4,6], z[-5,5] 범위. 노드는 겹치지 않게 배치. camRadius는 노드 퍼짐에 맞춰 12~28.",
    "⑥ 한글 라벨 사용 가능(프레임워크가 폰트 로드 후 렌더). OrbitControls·CapsuleGeometry 관련 표현 금지(데이터에 불필요).",
    "⑦ 라벨 a/b는 짧게(각 12자 이내 권장). 전달된 콘텐츠(제목·포인트)를 노드/엣지로 구조화한다.",
    "",
    "출력: JSON 배열만. 페이지 수는 요청에 맞춰 1개 이상."
  ].join("\n");
}
