import Link from "next/link";

export default function Page() {
  return (
    <main className="relative min-h-screen overflow-hidden bg-[#0b1226] text-white">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_10%,rgba(241,89,42,0.22),transparent_36rem),radial-gradient(circle_at_85%_20%,rgba(201,168,76,0.2),transparent_30rem)]" />
      <header className="relative z-10 flex h-20 items-center justify-between px-6">
        <span className="text-lg font-black tracking-tight">
          PHOENIX <span className="text-[#F1592A]">SLIDES</span>
        </span>
        <span className="text-xs text-white/60">by Phoenix AI</span>
      </header>
      <section className="relative z-10 grid min-h-[calc(100vh-10rem)] place-items-center px-5 text-center">
        <div className="grid justify-items-center gap-6">
          <h1 className="max-w-3xl text-4xl font-black leading-tight sm:text-5xl">
            템플릿을 고르고, 내용을 넣으면
            <br />
            <span className="text-[#C9A84C]">AI가 슬라이드를 그립니다</span>
          </h1>
          <p className="max-w-xl text-sm leading-relaxed text-white/70">
            gpt-image-2 · Nano Banana 2 기반. 템플릿 이미지를 참조로 슬라이드를 통이미지로 생성하고
            PDF / PPTX로 내보냅니다. API 키는 브라우저에만 저장됩니다.
          </p>
          <Link
            href="/studio"
            className="inline-flex min-h-12 items-center justify-center rounded-md bg-[#F1592A] px-7 text-sm font-black text-white shadow-[0_18px_45px_rgba(241,89,42,0.35)] transition hover:bg-[#ff6d3f]"
          >
            Phoenix Slides 시작하기
          </Link>
        </div>
      </section>
      <footer className="relative z-10 flex min-h-16 items-center justify-center gap-4 border-t border-white/10 text-xs font-semibold text-white/60">
        <span>© Phoenix AI · phoenixai.kr</span>
        <span className="text-white/25">·</span>
        <Link href="/licenses" className="hover:text-white">오픈소스 라이선스</Link>
      </footer>
    </main>
  );
}
