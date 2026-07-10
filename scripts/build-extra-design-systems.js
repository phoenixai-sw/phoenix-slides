// build-extra-design-systems.js — T2 보강
// (1) 매거진 5테마: guizang(AGPL) 구조만 참고, Phoenix 자체 재작성 (오리지널 팔레트/이름)
// (2) 3D 카테고리: 대표 보유 3D 바이블 §4 노드 팔레트 (docs/phoenix_slides_3d_demo.html 기준)
// (3) 전체 design-systems 통합 _index.json 생성 (T3 옷장 UI 소비용)
const fs = require('fs');
const path = require('path');
const OUT_DIR = path.resolve(__dirname, '../src/data/design-systems');

// (1) Phoenix 오리지널 매거진 테마 5종 — "전자잡지 × 전자잉크" 콘셉트를 자체 팔레트로 재해석
const magazine = [
  {
    id: 'phoenix-mag-ink', name: '잉크 클래식',
    palette: { primary: '#0A0A0B', accent: '#C9A84C', bg: '#F1EFEA', text: '#0A0A0B', muted: '#6E6A61' },
    typography: { title: 'Playfair Display', body: 'Noto Serif KR', mono: 'IBM Plex Mono' },
    grammar: '순 잉크블랙 + 웜 미백. 잡지 표지처럼 강한 대비, 넓은 여백, 세리프 헤드라인. 어떤 주제에도 안전한 기본 매거진.',
  },
  {
    id: 'phoenix-mag-indigo', name: '인디고 포슬린',
    palette: { primary: '#0A1F3D', accent: '#4E82C8', bg: '#F1F3F5', text: '#0A1F3D', muted: '#5A6B82' },
    typography: { title: 'Playfair Display', body: 'Noto Serif KR', mono: 'IBM Plex Mono' },
    grammar: '심 인디고 + 자기(瓷) 화이트. 차분하고 이지적. 학술지·기술 발표에 어울리는 냉정한 톤.',
  },
  {
    id: 'phoenix-mag-forest', name: '포레스트 잉크',
    palette: { primary: '#1A2E1F', accent: '#5F8A5A', bg: '#F5F1E8', text: '#1A2E1F', muted: '#6C7A66' },
    typography: { title: 'Playfair Display', body: 'Noto Serif KR', mono: 'IBM Plex Mono' },
    grammar: '딥 포레스트 그린 + 아이보리. 안정적이고 호흡이 있는, 구 내셔널지오그래픽 톤. 자연·지속가능성 주제.',
  },
  {
    id: 'phoenix-mag-kraft', name: '크래프트 페이퍼',
    palette: { primary: '#2A1E13', accent: '#B07A3C', bg: '#EEDFC7', text: '#2A1E13', muted: '#8A7355' },
    typography: { title: 'Playfair Display', body: 'Noto Serif KR', mono: 'IBM Plex Mono' },
    grammar: '딥 브라운 + 웜 크림. 크래프트 봉투·노트 같은 온기와 연대감. 인문·독서·역사 주제.',
  },
  {
    id: 'phoenix-mag-dune', name: '듄',
    palette: { primary: '#1F1A14', accent: '#B99770', bg: '#F0E6D2', text: '#1F1A14', muted: '#7E7461' },
    typography: { title: 'Playfair Display', body: 'Noto Serif KR', mono: 'IBM Plex Mono' },
    grammar: '차콜 + 샌드. 절제되고 중성적인 고급감, 사막 황혼·건축 도판 같은 심미. 디자인·예술·패션 주제.',
  },
].map((t) => ({
  ...t,
  avoid: [
    '한 덱 안에서 두 테마를 섞지 말 것 (ink/paper 혼용 금지)',
    '팔레트 밖의 임의 hex 색상 추가 금지',
    '장식 효과로 가독성을 해치지 말 것',
  ],
  category: 'magazine',
  source: 'phoenix-original',
  license: 'Phoenix',
}));

// (2) 3D 노드 팔레트 (3D 바이블 §4 — Phoenix 보유 자산)
const threeD = {
  id: 'phoenix-3d-agent', name: '3D 에이전트 그래프',
  palette: { primary: '#C9A84C', accent: '#F1592A', bg: '#0A0F1C', text: '#F5F3EC', muted: '#8896B0' },
  typography: { title: 'Pretendard', body: 'Pretendard', mono: 'IBM Plex Mono' },
  grammar: 'Three.js r128 다크 네이비 캔버스에 노드-엣지 그래프로 에이전트 아키텍처를 시각화. 노드 팔레트와 엣지 플래그(오렌지/골드/그린) 준수.',
  avoid: [
    'OrbitControls·CapsuleGeometry 사용 금지',
    '노드 팔레트 밖 임의 색상 사용 금지',
    '한글 라벨은 document.fonts.ready 후 생성 (미준수 시 깨짐)',
  ],
  nodes: {
    io: '#8896B0', slm: '#C9A84C', llm: '#4E82C8', data: '#2FB6B0', tool: '#43C06B',
    know: '#D9B26A', router: '#C9A84C', proc: '#5AA0D8', safe: '#F1592A', out: '#E7E2D2',
  },
  edgeFlags: { o: '#F1592A', g: '#C9A84C', tool: '#43C06B' },
  category: '3d',
  source: 'phoenix-3d-bible',
  license: 'Phoenix',
};

for (const ds of [...magazine, threeD]) {
  fs.writeFileSync(path.join(OUT_DIR, `${ds.id}.json`), JSON.stringify(ds, null, 2));
}

// (3) 통합 인덱스: 모든 design-system JSON을 하나로 (카테고리·검색 소비용)
const files = fs.readdirSync(OUT_DIR).filter((f) => f.endsWith('.json') && !f.startsWith('_'));
const index = files.map((f) => {
  const ds = JSON.parse(fs.readFileSync(path.join(OUT_DIR, f), 'utf8'));
  return { id: ds.id, name: ds.name, category: ds.category, palette: ds.palette, typography: ds.typography, source: ds.source, license: ds.license };
}).sort((a, b) => (a.category + a.id).localeCompare(b.category + b.id));
fs.writeFileSync(path.join(OUT_DIR, '_index.json'), JSON.stringify(index, null, 2));

const byCat = {};
index.forEach((x) => (byCat[x.category] = (byCat[x.category] || 0) + 1));
console.log(`매거진 5 + 3D 1 추가 완료`);
console.log(`통합 인덱스: ${index.length}종`);
console.log(`카테고리:`, JSON.stringify(byCat));
