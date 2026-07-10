import SlidesWizard, { type PresentonTemplate, type DesignSystem } from "@/components/slides-wizard";
import presentonData from "@/data/template-index.json";
import designSystemsData from "@/data/design-systems/_index.json";

// 서버에서 옷장 카탈로그(Presenton 이미지 + design-system 토큰)를 로드해 props로 전달.
// src/data를 단일 소스로 유지하고, 클라이언트 JS 청크가 아닌 RSC 페이로드로 내려간다.
export default function StudioPage() {
  return (
    <SlidesWizard
      presenton={presentonData as PresentonTemplate[]}
      designSystems={designSystemsData as DesignSystem[]}
    />
  );
}
