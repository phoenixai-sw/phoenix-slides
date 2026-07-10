# AGENTS.md — Phoenix Slides

젠스파크 스타일 슬라이드 웹앱 (Next.js 15 / React 19 / Tailwind v4). 1단계 MVP(모드A 이미지 생성)에
오픈소스 4종 자산을 이식해 `INPUT(옷장) → FUNCTION(모드A 이미지 + 모드B HTML) → OUTPUT(PDF/PPT)` 3층 구조를 완성한다.

## 브랜드 토큰
- Navy `#1B2A4A` / Gold `#C9A84C` / Flame `#F1592A` (globals.css `@theme`에 정의됨)
- 모드B HTML 슬라이드는 **1280x720 고정**

## 오픈소스 이식 규칙
1. `_ref/` 코드는 "복사 후 우리 스타일로 정리"가 원칙. 원 저작권 헤더는 보존.
2. 이식 파일 상단에 출처 주석: `// Adapted from open-codesign (MIT) <원경로>`
3. `LICENSES/` 디렉토리에 각 프로젝트 LICENSE 원문 보관 + `/licenses` 페이지에서 링크.
4. Canva 관련 코드/자산 추가 금지 (라이선스 정책).
5. 모드B HTML 슬라이드는 1280x720 고정, 외부 CSS 금지(Tailwind CDN+인라인), 토큰은 CSS 커스텀 프로퍼티로만.
6. 새 API 라우트도 BYOK 원칙: 키는 요청 form-data로만 받고 저장·로깅 금지.
7. **guizang-ppt-skill은 AGPL-3.0** — 소스 복사 금지. 매거진 스킬/테마는 구조만 참고해 자체 재작성.

## 라이선스 현황 (`_ref/*/LICENSE` 실측 2026-07-10)
| 프로젝트 | 라이선스 | 이식 방침 |
|---|---|---|
| presenton | Apache-2.0 | 렌더 이미지 수확·고지 보존 |
| open-codesign | MIT | 복사+고지 보존 |
| open-design | Apache-2.0 | 복사+고지+NOTICE 보존 |
| guizang-ppt-skill | **AGPL-3.0** | 구조만 참고, 자체 재작성 (복사 금지) |

## 디렉토리
```
src/app/page.tsx                  # 랜딩
src/app/studio/page.tsx           # 작업 화면
src/components/slides-wizard.tsx  # 옷장·생성·수정·내보내기
src/app/api/generate/route.ts     # 모드A 이미지 프록시 (키 미저장)
public/templates/*.png            # 내장 템플릿 4종
public/templates/presenton/       # T1 수확 이미지 (레이아웃별 PNG)
src/data/                         # template-index.json, design-systems/*.json
harvest/                          # T1 렌더 하네스 (esbuild+playwright)
LICENSES/                         # 오픈소스 원문
_ref/                             # 참조 클론 (gitignore, 커밋 금지)
```

## 진행·검증 규칙
- 태스크 단위 PR → Codex 리뷰(버그·보안·키 로깅 여부) → 머지
- 각 태스크 완료 시 스크린샷/측정치 포함 요약 보고
- 막히면 임의 우회 금지: 대안 2개 + 권고 1개로 질의
- 배포: main 머지 시 Vercel 자동 배포
