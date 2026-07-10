# Phoenix Slides v2 — 설치·구성 내역 & 컨펌 필요 항목

> 작성: Claude Code · 2026-07-10 · 대상 리포 `phoenixai-sw/phoenix-slides`
> 로컬 경로 `C:\codex\agent\phoenix slides` · 환경 Windows 11 / Node v24.15.0 / npm 11.12.1
> 범위: WORK_ORDER_v2 T1~T5 수행 중 설치·클론·생성한 모든 것

---

## 0. 한눈에 요약

| 구분 | 내용 |
|---|---|
| npm 의존성 추가(앱) | `html2canvas@^1.4.1` (1개) |
| npm 도구 환경(비앱) | `harvest/` 5종, `scripts/` 1종 — **앱 번들과 분리, gitignore** |
| Playwright 브라우저 | Chromium 2벌 다운로드(캐시, ~350MB) — 리포 밖 |
| 오픈소스 클론 | `_ref/` 4종 (~812MB) — **gitignore, 커밋 안 함** |
| 신규 커밋 파일 | 앱 코드/데이터/라이선스/문서 (아래 4장) |
| 푸시된 브랜치 | `feat/t1` ~ `feat/t5` (origin, 미머지) |

---

## 1. npm 의존성

### 1-A. 앱 런타임 의존성 — `package.json`에 **영구 추가** (커밋됨)
2단계에서 **딱 1개**만 추가했습니다. 나머지는 1단계 MVP부터 있던 것.

| 패키지 | 버전 | 추가 태스크 | 용도 |
|---|---|---|---|
| **html2canvas** | `^1.4.1` | T5 | 모드B PDF — HTML 슬라이드를 캔버스로 캡처해 jsPDF에 삽입 |

> 기존(1단계) 유지: `next@15.5.20`, `react@19.1.0`, `react-dom@19.1.0`, `clsx`, `jspdf@^2.5.2`, `lucide-react@^0.475.0`, `tailwind-merge`, (dev) `tailwindcss@^4`, `typescript@^5`, `@types/*`.
> ※ `pptxgenjs`는 npm 설치 아님 — 런타임에 jsDelivr CDN에서 동적 로드(기존 1단계 방식 유지).

설치 명령(참고):
```bash
npm install html2canvas@1.4.1
```

### 1-B. 수확·검증 **도구 전용** npm 환경 (앱과 분리, `node_modules` gitignore)
앱 번들에 절대 포함되지 않는 빌드타임 도구입니다. 각자 독립 `package.json` 보유.

**`harvest/package.json`** — T1 Presenton 렌더 하네스
| 패키지 | 버전 | 용도 |
|---|---|---|
| esbuild | `^0.24.2` | TSX 트랜스파일/번들 |
| react / react-dom | `^19.2.6` | SSR(renderToStaticMarkup) — presenton과 버전 일치 |
| zod | `^4.4.3` | 템플릿 Schema.parse 기본값 주입 |
| playwright | `1.49` | 1280×720 스크린샷 |

**`scripts/package.json`** — T2 design-system 파서 & 검증 도구
| 패키지 | 버전 | 용도 |
|---|---|---|
| js-yaml | `^4.3.0` | open-codesign DESIGN.md YAML frontmatter 파싱 |

설치 명령(참고):
```bash
cd harvest && npm install esbuild@0.24 react@19.2.6 react-dom@19.2.6 zod@4 playwright@1.49
cd scripts && npm install js-yaml@4
```

---

## 2. Playwright 브라우저 바이너리 (리포 밖 캐시)

`npx playwright install chromium` 으로 다운로드. 위치: `C:\Users\naraj\AppData\Local\ms-playwright\`
- `chromium-1148`, `chromium-1208` (풀 Chromium — 3D WebGL 렌더·스크린샷·Lighthouse용)
- `chromium_headless_shell-1148/1208`, `ffmpeg-*`, `winldd-*`
- 총 ~350MB, **사용자 홈 캐시**(리포에 포함 안 됨)

---

## 3. 오픈소스 참조 클론 — `_ref/` (gitignore, **커밋 안 함**)

WORK_ORDER §1대로 `--depth 1` 클론. `.gitignore`에 `_ref/` 추가되어 커밋되지 않습니다.

| 디렉토리 | 원본 | 라이선스 | 크기 | 용도 |
|---|---|---|---|---|
| `_ref/presenton` | github.com/presenton/presenton | Apache-2.0 | 277M | T1 템플릿 226 레이아웃 |
| `_ref/open-codesign` | github.com/OpenCoworkAI/open-codesign | MIT | 84M | T2 브랜드 DESIGN.md 26종, T4 deck 스킬, Tweaks 발상 |
| `_ref/open-design` | github.com/nexu-io/open-design | Apache-2.0 | 447M | T2 DESIGN.md 다수 |
| `_ref/guizang` | github.com/Op7418/guizang-ppt-skill | **AGPL-3.0** | 4.4M | T4 매거진 **구조만 참고**(복사 금지, 자체 재작성) |

> ⚠️ 총 ~812MB. 참조가 끝나면 `_ref/` 삭제 가능(재클론 언제든 가능). 커밋에는 영향 없음.

라이선스 원문은 `LICENSES/`에 보관(커밋됨): `Presenton-Apache-2.0.txt`, `open-codesign-MIT.txt`, `open-design-Apache-2.0.txt`, `guizang-ppt-skill-AGPL-3.0.txt`.

---

## 4. 신규 생성/커밋 파일 (태스크별)

### 셋업(T0)
- `CLAUDE.md` — 오픈소스 이식 규칙(출처 주석·라이선스·BYOK·guizang AGPL 금지)
- `LICENSES/` — 원문 4종
- `.gitignore` — `_ref/`, 도구 `node_modules`, 도구 임시 산출물(`harvest/_*`, `scripts/_*`) 추가

### T1 — Presenton 수확
- `harvest/harvest-all.js` — esbuild SSR + Playwright 렌더 하네스(226 전체 순회)
- `public/templates/presenton/{template}/{layout}.png` — **217장**(96%), 24MB
- `src/data/template-index.json` — 217 엔트리

### T2 — 스타일 옷장 데이터
- `scripts/harvest-design-systems.js` — open-codesign/open-design 파서
- `scripts/build-extra-design-systems.js` — 매거진 5종(자체) + 3D 1종 + 통합 인덱스
- `src/data/design-systems/*.json` — **142종** + `_index.json` + `_parse-failures.json`

### T3 — 옷장 UI
- `src/app/studio/page.tsx` — 인덱스 서버 로드 → props 전달
- `src/components/slides-wizard.tsx` — 5탭·검색·페이지네이션(대폭 확장)
- `tsconfig.json` — `_ref/harvest/scripts` 타입체크 제외
- `.claude/launch.json` — dev 서버 프리뷰 설정(팀 공용)

### T4 — 모드B HTML 엔진
- `src/app/api/generate-html/route.ts` — BYOK 텍스트 LLM 라우트
- `src/lib/skills/common.ts` — §5-B 공통 규칙 + 토큰→CSS 변수
- `src/lib/skills/slide-deck.ts` — open-codesign(MIT) 4프레임 이식
- `src/lib/skills/magazine.ts` — 자체 재작성(guizang 구조 참고)
- `src/lib/skills/3d-agent.ts` + `agent3d-framework.ts` — 3D 데모 프레임워크 이식
- `scripts/build-3d-framework.js` — 데모 HTML→프레임워크 문자열 생성 도구

### T5 — Tweaks + PDF
- `src/components/slides-wizard.tsx` — Tweaks 패널·postMessage·모드B PDF
- `src/lib/skills/common.ts` — `--rule`을 html2canvas 호환 rgba로

### 문서
- `docs/SETUP_INSTALL_LOG_260710.md` — (본 문서)

---

## 5. 푸시된 브랜치 (origin, **미머지**)

| 브랜치 | 커밋 | 태스크 |
|---|---|---|
| `feat/t1-presenton-harvest` | `022320f` | T1 (+T0 셋업 동반) |
| `feat/t2-design-systems` | `99809ee` | T2 |
| `feat/t3-wardrobe-ui` | `db0c362` | T3 |
| `feat/t4-html-engine` | `6e1bcc5` | T4 |
| `feat/t5-tweaks-pdf` | `ca7a6b1` | T5 |

> **머지 순서 주의**: T3/T4/T5는 `slides-wizard.tsx`를 확장하는 **순차 스택**입니다.
> **T1 → T2 → T3 → T4 → T5 순서로 머지**해야 각 PR 디프가 깨끗하게 정리됩니다.
> 로컬 `main`에는 개발 편의상 T1+T2만 병합해둔 상태(origin/main은 원본 그대로).

---

## 6. ✅ 컨펌 / 결정 필요 항목

### 🔴 즉시 결정 필요
1. **머지 진행 방식**
   - (a) 대표가 GitHub에서 T1→T5 순서대로 직접 머지, 또는
   - (b) Codex 리뷰 먼저 돌린 뒤 머지
   - **권고**: T1·T2(독립적)부터 머지 → 이후 스택 순차 머지.

2. **`gh` CLI 설치 여부**
   - 현재 미설치라 PR을 URL로 수동 생성해야 함(위 브랜치별 `/pull/new/...`).
   - 설치(`winget install GitHub.cli`) 시 이후 제가 PR 생성·Codex 리뷰 요청까지 자동 처리.

### 🟡 자산·키 제공 필요 (대표만 가능)
3. **BYOK 테스트 키** — T4 최종 DoD "10장 생성·한글오타 0" 실측용
   - 파이프라인·프레임·프리뷰·토큰은 전부 검증 완료(가짜 키로 provider 도달 확인).
   - 유효한 OpenAI 또는 Google 키만 넣으면 즉시 생성됨. **키는 서버에 저장·로깅 안 함(BYOK)**.

4. **3D 바이블 docx & 아이소메트릭 5뷰 이미지**
   - 리포에 없어 `docs/phoenix_slides_3d_demo.html`(Fable5 검증본)로 **대체 이식**함.
   - 원본 docx(`에이전트_3D_인터랙티브_시각화_바이블.docx`)와 아이소메트릭 5뷰 이미지를 `docs/`에 주시면:
     - §12 프레임워크·§15 프롬프트 **원문 대조 보강**
     - 모드A **3D 참조 카드**(이미지) 등록 (현재 이연 상태)

### 🟢 기본 모델·정책 확인
5. **텍스트 LLM 기본 모델** — 현재 `gpt-5.5` / `gemini-3-flash` (WORK_ORDER 기본값, env로 교체 가능)
   - 이 모델 ID가 실제 계정에서 유효한지 확인 필요. 다르면 `OPENAI_TEXT_MODEL` / `GOOGLE_TEXT_MODEL` env로 교체.

6. **guizang(AGPL) 처리** — 승인받은 대로 "구조만 참고·자체 재작성" 적용함. (재확인용 기록)

### ⚪ 미구현 (전체 DoD 잔여 — 지시 대기)
7. **`/licenses` 라이선스 고지 페이지** — 아직 미구현. T6와 함께 만들지, 지금 별도로 만들지 지시 필요.
8. **T6 편집형 PPTX 변환 서버** — 별도 리포 `phoenix-export-server` + VPS. **T1~T5 완료·대표 승인 후 착수** 조건.

---

## 7. 로컬 재현/정리 참고

```bash
# 앱 실행
npm install && npm run dev            # http://localhost:3000

# _ref 정리(선택, 재클론 가능)
rm -rf _ref                            # ~812MB 회수

# 도구 재설치(필요 시)
cd harvest && npm install
cd scripts && npm install
npx playwright install chromium
```

> 도구 임시 산출물(`harvest/_*`, `scripts/_*`, `_html/`, `*.png` 검증본 등)은 gitignore 처리되어 커밋되지 않습니다.
