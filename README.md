# Phoenix Slides (MVP)

젠스파크 슬라이드 스타일 — **템플릿 이미지 참조 + AI 통이미지 생성** 슬라이드 서비스.
템플릿을 고르면 그 이미지가 스타일 참조로 첨부되고, 입력한 콘텐츠로 슬라이드를 통이미지로 생성한 뒤 **PDF / PPTX**로 내보냅니다.

## 특징
- **BYOK**: OpenAI(GPT Image 2) / Google(Nano Banana 2) API 키를 유저가 직접 입력, **브라우저 localStorage에만 저장** (서버 미저장, 요청 시에만 전달)
- 내장 템플릿 4종 + 내 템플릿 이미지 업로드(최대 3장)
- `## 제목` 단위로 콘텐츠를 슬라이드로 자동 분리, .txt/.md 업로드 지원
- 슬라이드별 "수정 재생성" (자연어 지시)
- 클라이언트 사이드 PDF(jsPDF) / PPTX(pptxgenjs, 16:9 풀블리드) 내보내기

## 로컬 실행
```bash
npm install
npm run dev   # http://localhost:3000
```

## Vercel 배포
```bash
git init && git add -A && git commit -m "phoenix slides mvp"
git remote add origin https://github.com/phoenixai-sw/phoenix-slides.git
git push -u origin main
```
Vercel에서 저장소 Import → 그대로 Deploy (환경변수 불필요 — 키는 유저가 UI에서 입력).

## 환경변수(선택)
| 변수 | 기본값 | 설명 |
|---|---|---|
| OPENAI_IMAGE_MODEL | gpt-image-2 | 이미지 모델 |
| OPENAI_IMAGE_SIZE | 1536x1024 | 생성 크기 |
| OPENAI_IMAGE_QUALITY | high | 품질(지연 시 medium 자동 폴백) |
| GOOGLE_IMAGE_MODEL | gemini-3.1-flash-image-preview | 나노바나나 2 |

## 구조
```
src/app/page.tsx            # 랜딩
src/app/studio/page.tsx     # 작업 화면
src/components/slides-wizard.tsx  # 갤러리·생성·수정·내보내기
src/app/api/generate/route.ts     # gpt-image-2 / 나노바나나2 프록시 (키 미저장)
public/templates/*.png      # 내장 템플릿 참조 이미지
```

## 주의
- 통이미지 방식이라 PPTX는 **이미지 삽입형**(텍스트 편집 불가)입니다. 편집형 PPTX는 v2 과제.
- 이미지 내 한글 오타 가능성 존재 → "수정 재생성"으로 교정.

© Phoenix AI
