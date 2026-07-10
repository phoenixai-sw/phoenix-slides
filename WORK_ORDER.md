# WORK_ORDER v2 — Phoenix Slides 2단계 (오픈소스 이식)

> 발주: Cai (㈜피닉스에이아이) · 설계: Claude Fable 5 · 수행: **Claude Code** (리뷰: Codex)
> 기준 문서: `Phoenix_Slides_구축기획서_v2_260710.docx` · 작성: 2026-07-10
> 본 문서는 WORK_ORDER 260709(폐기)를 대체한다.

---

## 0. 미션

배포된 **phoenix-slides 웹앱(1단계 MVP)**에 오픈소스 4종의 자산을 이식해
`INPUT(옷장 230종) → FUNCTION(모드A 이미지 + 모드B HTML) → OUTPUT(PDF/이미지PPT/편집형PPTX)`
3층 구조를 완성한다.

**전체 DoD:**
- [ ] 옷장에 Presenton 렌더 템플릿 200종+ 와 DESIGN.md 브랜드 시스템이 카테고리·검색과 함께 노출
- [ ] 모드 탭 [이미지 | HTML] 전환 동작. HTML 모드에서 slide-deck/매거진/3d-agent 3스타일 생성 성공
- [ ] HTML 모드 결과에 Tweaks 색상 슬라이더 실시간 반영
- [ ] 내보내기: PDF/이미지PPT(기존) + HTML 모드 전용 "편집형 PPT" 버튼(3단계 서버 연동)
- [ ] 라이선스 고지 페이지(`/licenses`)에 MIT/Apache 원문·출처 명시

## 1. 사전 조건 / 저장소

```
작업 리포: phoenixai-sw/phoenix-slides (1단계 코드가 main에 있어야 함)
참조 클론(로컬):
  git clone --depth 1 https://github.com/presenton/presenton.git _ref/presenton
  git clone --depth 1 https://github.com/OpenCoworkAI/open-codesign.git _ref/open-codesign
  git clone --depth 1 https://github.com/nexu-io/open-design.git _ref/open-design
  git clone --depth 1 https://github.com/Op7418/guizang-ppt-skill.git _ref/guizang
_ref/ 는 .gitignore에 추가 (참조용, 커밋 금지)
```

## 2. CLAUDE.md 추가 규칙 (기존 규칙에 병합)

```markdown
## 오픈소스 이식 규칙
1. _ref/ 코드는 "복사 후 우리 스타일로 정리"가 원칙. 원 저작권 헤더는 보존.
2. 이식 파일 상단에 출처 주석: // Adapted from open-codesign (MIT) <원경로>
3. LICENSES/ 디렉토리에 각 프로젝트 LICENSE 원문 보관 + /licenses 페이지에서 링크.
4. Canva 관련 코드/자산 추가 금지 (라이선스 정책).
5. 모드B HTML 슬라이드는 1280x720 고정, 외부 CSS 금지(Tailwind CDN+인라인), 토큰은 CSS 커스텀 프로퍼티로만.
6. 새 API 라우트도 BYOK 원칙: 키는 요청 form-data로만 받고 저장·로깅 금지.
```

## 3. 태스크 (T1~T6, 순서 고정)

### T1. Presenton 226 레이아웃 → 템플릿 이미지 수확 (0.5일)
- 방법: 검증된 esbuild 렌더 하네스 사용(아래 §5-A에 전체 코드 첨부). Schema.parse({})로 기본값 주입 → SSR → Tailwind CDN HTML → Playwright 1280x720 스크린샷
- 입력: `_ref/presenton/servers/nextjs/app/presentation-templates/*/*.tsx` (13개 템플릿 폴더)
- 출력: `public/templates/presenton/{template}/{layout}.png` + `src/data/template-index.json` (id, 카테고리, 파일경로, 라이선스: "Apache-2.0/Presenton")
- 실패 레이아웃(차트 의존 등)은 스킵하고 로그. **목표 성공률 85%+ (192장+)**
- DoD: 인덱스 JSON 스키마 검증 + 무작위 10장 육안 확인 스크린샷 제출

### T2. DESIGN.md 수확 → 스타일 옷장 데이터 (1일)
- 입력: `_ref/open-codesign/apps/desktop/resources/templates/brand-refs/*/DESIGN.md` + `_ref/open-design` 내 디자인시스템(중복 병합)
- 파서: DESIGN.md의 색상 팔레트(hex)·타이포·간격·안티패턴 섹션 → `src/data/design-systems/{id}.json`
  스키마: `{ id, name, palette:{primary,accent,bg,text,muted}, typography:{title,body,mono}, grammar:string, avoid:string[] , source:"open-codesign|open-design", license:"MIT|Apache-2.0" }`
- guizang 5테마도 동일 스키마로 추가: `_ref/guizang/references/themes.md`의 --ink/--paper 토큰 5세트
- 3D 카테고리 추가: 바이블2 §4 노드 팔레트를 design-system JSON으로, 바이블1(docs/에이전트_3D_시각화_바이블.docx)의 아이소메트릭 5뷰 이미지를 모드A 참조 카드로 등록
- 3D 카테고리 추가: 바이블2 §4 노드 팔레트를 design-system JSON으로, 바이블1(docs/에이전트_3D_시각화_바이블.docx)의 아이소메트릭 5뷰 이미지를 모드A 참조 카드로 등록
- DoD: 100종+ 파싱 성공, 스키마 검증 통과, 파싱 실패 목록 리포트

### T3. 옷장 UI 확장 (1일)
- 기존 템플릿 갤러리(4종)를 확장: 탭 [내장 | Presenton | 브랜드 시스템 | 매거진 | 내 업로드] + 검색 + 무한스크롤(또는 페이지네이션)
- 동작: 모드A에서 선택 시 → 해당 PNG를 참조 이미지로 첨부(기존 로직 재사용) / 모드B에서 선택 시 → design-system JSON 토큰을 생성 요청에 포함
- 브랜드 시스템 카드에는 팔레트 스와치 5색 + 이름 표시(이미지 없어도 됨)
- DoD: 4개 탭 전환·검색·선택 상태 유지, 라이트하우스 성능 80+ (이미지 lazy load)

### T4. 모드B HTML 생성 엔진 (2일) ★핵심
- 새 라우트: `POST /api/generate-html`
  - form-data: `{ prompt 구성요소(deckTitle, slide{no,title,points}), styleTokens(JSON), skill:"deck"|"magazine", provider:"openai"|"google", openaiKey, googleKey }`
  - 텍스트 LLM 호출(BYOK): openai `gpt-5.5`(기본, env로 교체 가능) / google `gemini-3-flash`
  - 시스템 프롬프트에 스킬 프레임 포함(§5-B): 출력은 완전한 단일 HTML만
- 스킬 1 "deck": `_ref/open-codesign/.../design-skills/slide-deck.jsx`의 4프레임(타이틀/디바이더/2단/빅넘버)을 `src/lib/skills/slide-deck.ts`로 이식. TWEAK_DEFAULTS 토큰 블록 유지하되 기본값을 Phoenix(Navy #1B2A4A/Gold #C9A84C/Flame #F1592A)로
- 스킬 2 "magazine": `_ref/guizang/assets/template.html` + `references/layouts.md` 요약을 `src/lib/skills/magazine.ts`로. 테마는 T2의 guizang 5종 토큰 사용
- **스킬 3 "3d-agent" (신규 · +1일)**: 대표 보유 자산 `docs/에이전트_3D_인터랙티브_시각화_바이블.docx`(리포 docs/에 커밋할 것)의 Three.js r128 프레임워크 이식
  - 이식: 바이블 §12 전체 프레임워크(단일 HTML 445줄)를 `src/lib/skills/3d-agent.ts`에 문자열 템플릿으로 보관. **프레임워크는 절대 수정 금지, LLM은 PAGES 배열(nodes/edges/탭라벨)만 생성**
  - 시스템 프롬프트 = 바이블 §15 재사용 프롬프트 그대로: ①§4 노드 팔레트(io/slm/llm/data/tool/know/router/proc/safe/out)와 엣지 플래그('o'오렌지/'g'골드/'tool'그린) 준수 ②페이지마다 §10 패턴 상이(파이프라인=x나열/허브=router+z분기/로드맵=y상승/이중트랙=z분리) ③위기·주의는 safe+'o' ④한글 라벨은 document.fonts.ready 후 생성 ⑤OrbitControls·CapsuleGeometry 사용 금지
  - 프리뷰: 결과 HTML을 sandbox iframe에 로드(스크립트 실행 허용 필요: sandbox="allow-scripts")
  - 정지 이미지: 클라이언트 캡처 불가(WebGL canvas) 대비 — preserveDrawingBuffer:true 옵션 추가 후 toDataURL 캡처, 실패 시 3단계 VPS 헤드리스 캡처로 폴백
  - **Fable 5 사전 검증 완료(2026-07-10)**: 데모 `docs/phoenix_slides_3d_demo.html` — swiftshader 헤드리스 렌더, THREE 오류 0건, 유채색 픽셀 8.3% PASS. 이 데모가 스킬 3의 레퍼런스 구현
- 프론트: 모드 탭 [이미지|HTML]. HTML 모드 결과는 sandbox iframe(1280x720 스케일)로 프리뷰, 슬라이드별 "수정 재생성"은 기존 패턴 재사용(지시문을 프롬프트에 추가)
- DoD: 'Phoenix Slides 소개' 10장을 deck·magazine 스타일 각각 생성, 한글 오타 0 확인, 프리뷰 정상. **3d-agent: "Phoenix Slides 아키텍처" 1페이지 생성 → 데모와 동급 렌더 + 마우스 드래그 회전 동작**

### T5. Tweaks 슬라이더 + PDF 출력(모드B) (0.5일)
- HTML 결과의 CSS 커스텀 프로퍼티(accent/bg/ink/muted)를 iframe에 postMessage로 실시간 주입 — `_ref/open-codesign/packages/runtime/src/tweaks-bridge.ts` 발상 이식
- 모드B PDF: 각 슬라이드 iframe을 html2canvas 캡처 → jsPDF (기존 함수 재사용)
- DoD: 슬라이더 조작 시 300ms 내 반영, PDF 10장 출력 정상

### T6. (3단계 예약) 편집형 PPTX 변환 서버
- 별도 리포 `phoenix-export-server`: Node + `_ref/open-codesign/packages/exporters/src/pptx.ts`(CJK 검증본) + puppeteer-core, Dockerfile 포함
- 웹앱: 내보내기에 "편집형 PPT" 버튼(모드B 전용) → `EXPORT_SERVER_URL` env로 POST
- 배치: Cafe24 VPS 또는 Oracle ARM, docker compose + basic auth
- DoD: 한글 10장 덱을 편집형 PPT로 받아 PowerPoint에서 글자 수정 가능 확인
- **주의: T1~T5 완료·대표 승인 후 착수**

## 4. 진행·검증 규칙
- 태스크 단위 PR → **Codex 리뷰**(버그·보안·키 로깅 여부 중점) → 머지
- 각 태스크 완료 시 스크린샷/측정치 포함 요약을 대표에게 보고
- 막히면 임의 우회 금지: 대안 2개 + 권고 1개로 질의
- 배포: main 머지 시 Vercel 자동 배포. T6만 VPS 수동 배포

## 5. 첨부

### §5-A. Presenton 렌더 하네스 (검증 완료본 — 그대로 사용)
```js
// harvest/harness.js — esbuild로 TSX 트랜스파일, Schema 기본값 주입, SSR
// (Fable 5가 2026-07-09 실측 검증: 8/8 렌더 성공)
// jsx:'transform', jsxFactory:'React.createElement', tsconfigRaw:{compilerOptions:{jsx:'react'}}
// external: react,react-dom,zod,chart.js,chart.js/auto,recharts (chart는 스텁)
// RemoteSvgIcon·@/ 임포트는 회색 박스 스텁으로 치환
// new Function('module','exports','require','React',code) 로 React 스코프 주입
// Schema.parse({}) → 기본 데이터 → renderToStaticMarkup → Tailwind CDN HTML → Playwright 1280x720
```
(검증본이 리포 `harvest/` 디렉토리에 동봉되어 있음 — harvest/README.md의 사용법 참조)

### §5-B. 모드B 시스템 프롬프트 규칙 (스킬 공통)
1. 출력은 완전한 단일 HTML만. 루트 `<div id="slide" style="width:1280px;height:720px">`
2. 스킬 프레임의 구조·문법만 모방, 프레임의 더미 텍스트 복사 금지
3. styleTokens 팔레트·폰트 외 사용 금지. 모든 색은 var(--accent) 등 커스텀 프로퍼티 경유
4. 텍스트는 전달된 콘텐츠만, 장식용 가짜 수치 금지
5. points 수에 따라 프레임 선택·변형 (3개→빅카드, 5개+→2단)
6. 하단 페이지번호 + "PHOENIX SLIDES" 워드마크(muted)

### §5-C. 라이선스 표
| 자산 | 원 프로젝트 | 라이선스 | 의무 |
|---|---|---|---|
| slide-deck 스킬, Tweaks, exporters | open-codesign | MIT | 저작권 고지 보존 |
| DESIGN.md 다수, 덱 스킬 구조 | Open Design | Apache 2.0 | 고지 + NOTICE 보존 |
| 템플릿 렌더 이미지 226종 | Presenton | Apache 2.0 | 고지 보존 |
| 매거진 템플릿·5테마 | guizang-ppt-skill | 원 라이선스 확인 후 이식 (불명확 시 구조만 참고·자체 재작성) |
