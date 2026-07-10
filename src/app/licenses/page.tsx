import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "오픈소스 라이선스 · Phoenix Slides",
  description: "Phoenix Slides가 이식·활용한 오픈소스 자산의 라이선스 고지 및 출처"
};

type Entry = {
  name: string;
  repo: string;
  license: string;
  licenseFile: string;
  usage: string;
  obligation: string;
  accent: string;
};

const ENTRIES: Entry[] = [
  {
    name: "Presenton",
    repo: "https://github.com/presenton/presenton",
    license: "Apache-2.0",
    licenseFile: "/licenses/Presenton-Apache-2.0.txt",
    usage: "프레젠테이션 템플릿 레이아웃을 렌더링한 참조 이미지(옷장 · Presenton 탭)로 활용.",
    obligation: "저작권 고지 및 라이선스 사본 보존, NOTICE 준수.",
    accent: "#4E82C8"
  },
  {
    name: "open-codesign",
    repo: "https://github.com/OpenCoworkAI/open-codesign",
    license: "MIT",
    licenseFile: "/licenses/open-codesign-MIT.txt",
    usage: "슬라이드 덱(slide-deck) 스킬의 프레임 구조, Tweaks(실시간 토큰 주입) 발상, 브랜드 DESIGN.md 이식.",
    obligation: "저작권 고지 및 라이선스 사본 보존.",
    accent: "#C9A84C"
  },
  {
    name: "Open Design",
    repo: "https://github.com/nexu-io/open-design",
    license: "Apache-2.0",
    licenseFile: "/licenses/open-design-Apache-2.0.txt",
    usage: "브랜드 디자인 시스템(DESIGN.md) 다수를 파싱해 스타일 옷장 데이터로 변환.",
    obligation: "저작권 고지 및 라이선스 사본 보존, NOTICE 준수.",
    accent: "#2FB6B0"
  },
  {
    name: "guizang-ppt-skill",
    repo: "https://github.com/Op7418/guizang-ppt-skill",
    license: "AGPL-3.0",
    licenseFile: "/licenses/guizang-ppt-skill-AGPL-3.0.txt",
    usage: "매거진 스킬의 \"전자잡지 × 전자잉크\" 콘셉트를 구조 참고용으로만 열람. 코드·자산은 복사하지 않고 Phoenix 오리지널로 자체 재작성함(AGPL 카피레프트 회피).",
    obligation: "AGPL 원문 사본 보존 및 출처 고지. (파생 코드 없음)",
    accent: "#F1592A"
  }
];

const OTHERS = [
  { name: "Three.js (r128)", license: "MIT", note: "3D 에이전트 스킬의 WebGL 렌더링 프레임워크. CDN(cdnjs) 로드." },
  { name: "jsPDF · html2canvas · PptxGenJS", license: "MIT", note: "클라이언트 PDF/PPTX 내보내기." }
];

export default function LicensesPage() {
  return (
    <main className="relative min-h-screen bg-[#0b1226] text-white">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_15%_0%,rgba(241,89,42,0.16),transparent_34rem),radial-gradient(circle_at_85%_10%,rgba(201,168,76,0.16),transparent_30rem)]" />
      <div className="relative z-10 mx-auto max-w-4xl px-6 py-12">
        <header className="mb-10">
          <Link href="/" className="text-xs font-semibold text-white/60 hover:text-white">← Phoenix Slides</Link>
          <h1 className="mt-4 text-3xl font-black tracking-tight">
            오픈소스 <span className="text-[#C9A84C]">라이선스 고지</span>
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-white/70">
            Phoenix Slides는 아래 오픈소스 자산을 이식·활용합니다. 각 프로젝트의 라이선스 원문과 출처를 명시하며,
            원 저작권 고지를 보존합니다. Apache-2.0 자산은 NOTICE 의무를 준수합니다.
          </p>
        </header>

        <section className="space-y-4">
          {ENTRIES.map((e) => (
            <article key={e.name} className="rounded-xl border border-white/10 bg-white/[0.04] p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="inline-block size-3 rounded-full" style={{ background: e.accent }} />
                  <h2 className="text-lg font-bold">{e.name}</h2>
                  <span className="rounded-full border border-white/15 px-2.5 py-0.5 text-[11px] font-semibold text-white/80">{e.license}</span>
                </div>
                <div className="flex items-center gap-3 text-xs font-semibold">
                  <a href={e.repo} target="_blank" rel="noreferrer noopener" className="text-white/60 hover:text-white">저장소 ↗</a>
                  <a href={e.licenseFile} target="_blank" rel="noreferrer noopener" className="text-[#C9A84C] hover:text-[#e9c767]">라이선스 원문 ↗</a>
                </div>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-white/75">{e.usage}</p>
              <p className="mt-2 text-xs text-white/50">의무: {e.obligation}</p>
            </article>
          ))}
        </section>

        <section className="mt-8">
          <h3 className="mb-3 text-sm font-bold text-white/80">기타 라이브러리</h3>
          <ul className="space-y-2">
            {OTHERS.map((o) => (
              <li key={o.name} className="flex flex-wrap items-baseline gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-4 py-2.5 text-sm">
                <span className="font-semibold">{o.name}</span>
                <span className="rounded-full border border-white/15 px-2 py-0.5 text-[10px] font-semibold text-white/70">{o.license}</span>
                <span className="text-white/55">— {o.note}</span>
              </li>
            ))}
          </ul>
        </section>

        <footer className="mt-12 border-t border-white/10 pt-6 text-xs text-white/45">
          <p>Canva 관련 코드·자산은 사용하지 않습니다. 상표·브랜드명은 각 소유자의 자산이며, 스타일 참조 목적의 표기입니다.</p>
          <p className="mt-2">© Phoenix AI · phoenixai.kr</p>
        </footer>
      </div>
    </main>
  );
}
