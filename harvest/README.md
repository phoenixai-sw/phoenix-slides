# harvest/ — Presenton 템플릿 렌더 하네스 (T1용)

Fable 5가 2026-07-09 실측 검증한 하네스입니다 (8/8 레이아웃 렌더 성공).

## 사용법
```bash
cd harvest
npm init -y && npm install esbuild react react-dom zod playwright
# _ref/presenton 클론 후 harness.js의 ROOT 경로를 ../_ref/presenton/... 으로 수정
# PICKS 배열을 226개 전체 순회로 확장 (fs.readdirSync로 템플릿 폴더 순회)
node harness.js   # slide_*.html 생성
node shot.js      # 1280x720 스크린샷 → shot_*.jpg
```

## 핵심 포인트 (harness.js에 이미 반영됨)
- esbuild: jsx:'transform' + tsconfigRaw {jsx:'react'} (자동 jsx-runtime 차단)
- external: react, react-dom, zod, chart.js, chart.js/auto, recharts (chart는 스텁)
- RemoteSvgIcon·"@/" 임포트 → 회색 박스 스텁
- new Function(..., 'React', code)로 React 스코프 주입
- Schema.parse({})로 기본 데이터 추출 → renderToStaticMarkup → Tailwind CDN
- 차트 의존 레이아웃은 실패 시 스킵·로그 (목표 성공률 85%+)

출력 목적지: public/templates/presenton/{template}/{layout}.png + src/data/template-index.json
