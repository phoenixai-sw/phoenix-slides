"use client";

import * as React from "react";
import {
  Download,
  FileText,
  ImageIcon,
  KeyRound,
  Loader2,
  Presentation,
  RefreshCw,
  Settings,
  Sparkles,
  Upload,
  X
} from "lucide-react";
import { cn } from "@/lib/utils";

type Provider = "openai" | "google";

type SlideItem = {
  no: number;
  title: string;
  points: string[];
  imageUrl?: string;
  status: "pending" | "generating" | "done" | "error";
  error?: string;
  notice?: string;
};

type BuiltinTemplate = { id: string; name: string; file: string; note: string };

const BUILTIN_TEMPLATES: BuiltinTemplate[] = [
  { id: "navy", name: "Phoenix Navy", file: "/templates/navy.png", note: "deep navy corporate, gold accent, confident sans-serif" },
  { id: "editorial", name: "Gold Editorial", file: "/templates/editorial.png", note: "warm paper background, elegant serif magazine editorial" },
  { id: "flame", name: "Flame Bold", file: "/templates/flame.png", note: "bold orange energy, oversized typography, startup pitch" },
  { id: "minimal", name: "Minimal Light", file: "/templates/minimal.png", note: "clean white minimal, generous whitespace, thin lines" }
];

const OPENAI_KEY_STORAGE = "phoenix-slides-openai-key";
const GOOGLE_KEY_STORAGE = "phoenix-slides-google-key";

export default function SlidesWizard() {
  const [openaiKey, setOpenaiKey] = React.useState("");
  const [googleKey, setGoogleKey] = React.useState("");
  const [provider, setProvider] = React.useState<Provider>("openai");
  const [settingsOpen, setSettingsOpen] = React.useState(false);

  const [templateId, setTemplateId] = React.useState<string>("navy");
  const [customTemplates, setCustomTemplates] = React.useState<File[]>([]);

  const [deckTitle, setDeckTitle] = React.useState("Phoenix Slides 소개");
  const [content, setContent] = React.useState(
    "## Phoenix Slides란?\n생각을 슬라이드로, 대화로 완성\n템플릿 참조 + AI 이미지 생성\n\n## 작동 방식\n템플릿 선택\n콘텐츠 입력\nAI 생성 후 PDF/PPT 출력\n\n## 차별점\n브랜드 스타일 고정\n한국어 특화\n대화형 재생성"
  );

  const [slides, setSlides] = React.useState<SlideItem[]>([]);
  const [running, setRunning] = React.useState(false);
  const [refineTarget, setRefineTarget] = React.useState<number | null>(null);
  const [refineText, setRefineText] = React.useState("");
  const [globalError, setGlobalError] = React.useState("");

  React.useEffect(() => {
    setOpenaiKey(localStorage.getItem(OPENAI_KEY_STORAGE) || "");
    setGoogleKey(localStorage.getItem(GOOGLE_KEY_STORAGE) || "");
  }, []);

  const saveKeys = () => {
    localStorage.setItem(OPENAI_KEY_STORAGE, openaiKey.trim());
    localStorage.setItem(GOOGLE_KEY_STORAGE, googleKey.trim());
    setSettingsOpen(false);
  };

  const activeKeyMissing = provider === "openai" ? !openaiKey.trim() : !googleKey.trim();

  const parseSlides = React.useCallback((): SlideItem[] => {
    const blocks = content
      .split(/\n(?=##\s)/)
      .map((b) => b.trim())
      .filter(Boolean);
    const items: SlideItem[] = blocks.map((b, i) => {
      const lines = b.split("\n").map((l) => l.trim()).filter(Boolean);
      const title = lines[0].replace(/^##\s*/, "") || `슬라이드 ${i + 1}`;
      return { no: i + 1, title, points: lines.slice(1, 7), status: "pending" };
    });
    if (items.length === 0) items.push({ no: 1, title: deckTitle, points: [], status: "pending" });
    return items;
  }, [content, deckTitle]);

  const buildPrompt = (s: SlideItem, refine?: string) => {
    const tpl = BUILTIN_TEMPLATES.find((t) => t.id === templateId);
    const pts = s.points.length ? `Key points (Korean): ${s.points.join("; ")}.` : "";
    return [
      `Create ONE presentation slide as a single 16:9 landscape image (slide ${s.no} of ${slides.length || parseSlides().length}).`,
      `Follow the visual style of the attached template image(s) exactly: colors, typography mood, layout grammar, decorative language. Do NOT copy the template's text or logos.`,
      `Deck title: "${deckTitle}". Slide title (Korean): "${s.title}". ${pts}`,
      `All visible text must be in Korean, correctly spelled, sharp and highly legible. Title prominent; supporting points arranged cleanly per the template style.`,
      tpl ? `Template style note: ${tpl.note}.` : "",
      refine ? `Revision request (apply strictly): ${refine}` : "",
      `No watermark, no border artifacts, professional finish.`
    ]
      .filter(Boolean)
      .join(" ");
  };

  const templateFiles = async (): Promise<File[]> => {
    if (customTemplates.length > 0) return customTemplates.slice(0, 3);
    const tpl = BUILTIN_TEMPLATES.find((t) => t.id === templateId) || BUILTIN_TEMPLATES[0];
    const res = await fetch(tpl.file);
    const blob = await res.blob();
    return [new File([blob], `${tpl.id}.png`, { type: "image/png" })];
  };

  const generateOne = async (s: SlideItem, refine?: string): Promise<SlideItem> => {
    const form = new FormData();
    form.append("prompt", buildPrompt(s, refine));
    form.append("provider", provider);
    form.append("openaiKey", openaiKey.trim());
    form.append("googleKey", googleKey.trim());
    for (const f of await templateFiles()) form.append("templates", f, f.name);
    const res = await fetch("/api/generate", { method: "POST", body: form });
    const data = (await res.json().catch(() => null)) as { image?: string; notice?: string; error?: string } | null;
    if (!res.ok || !data?.image) throw new Error(data?.error || `생성 실패 (${res.status})`);
    return { ...s, imageUrl: data.image, status: "done", notice: data.notice || undefined, error: undefined };
  };

  const runAll = async () => {
    setGlobalError("");
    if (activeKeyMissing) {
      setSettingsOpen(true);
      return;
    }
    const items = parseSlides();
    setSlides(items);
    setRunning(true);
    for (let i = 0; i < items.length; i++) {
      setSlides((prev) => prev.map((p) => (p.no === items[i].no ? { ...p, status: "generating" } : p)));
      try {
        const done = await generateOne(items[i]);
        setSlides((prev) => prev.map((p) => (p.no === done.no ? done : p)));
        items[i] = done;
      } catch (e) {
        const msg = e instanceof Error ? e.message : "생성 실패";
        setSlides((prev) => prev.map((p) => (p.no === items[i].no ? { ...p, status: "error", error: msg } : p)));
      }
    }
    setRunning(false);
  };

  const refineOne = async () => {
    if (refineTarget == null) return;
    const target = slides.find((s) => s.no === refineTarget);
    if (!target) return;
    const req = refineText.trim();
    setRefineTarget(null);
    setRefineText("");
    setSlides((prev) => prev.map((p) => (p.no === target.no ? { ...p, status: "generating" } : p)));
    try {
      const done = await generateOne(target, req || undefined);
      setSlides((prev) => prev.map((p) => (p.no === done.no ? done : p)));
    } catch (e) {
      const msg = e instanceof Error ? e.message : "재생성 실패";
      setSlides((prev) => prev.map((p) => (p.no === target.no ? { ...p, status: "error", error: msg } : p)));
    }
  };

  const doneSlides = slides.filter((s) => s.status === "done" && s.imageUrl);

  const exportPdf = async () => {
    const { jsPDF } = await import("jspdf");
    const pdf = new jsPDF({ orientation: "landscape", unit: "px", format: [1280, 720] });
    doneSlides.forEach((s, i) => {
      if (i > 0) pdf.addPage([1280, 720], "landscape");
      pdf.addImage(s.imageUrl!, "PNG", 0, 0, 1280, 720);
    });
    pdf.save(`${deckTitle || "phoenix-slides"}.pdf`);
  };

  const loadPptxGen = (): Promise<any> =>
    new Promise((resolve, reject) => {
      const w = window as any;
      if (w.PptxGenJS) return resolve(w.PptxGenJS);
      const s = document.createElement("script");
      s.src = "https://cdn.jsdelivr.net/npm/pptxgenjs@4.0.1/dist/pptxgen.bundle.js";
      s.onload = () => (w.PptxGenJS ? resolve(w.PptxGenJS) : reject(new Error("pptxgenjs 로드 실패")));
      s.onerror = () => reject(new Error("pptxgenjs CDN 로드 실패"));
      document.head.appendChild(s);
    });

  const exportPptx = async () => {
    const PptxGenJS = await loadPptxGen();
    const pres = new PptxGenJS();
    pres.defineLayout({ name: "W169", width: 13.333, height: 7.5 });
    pres.layout = "W169";
    for (const s of doneSlides) {
      const slide = pres.addSlide();
      slide.addImage({ data: s.imageUrl!, x: 0, y: 0, w: 13.333, h: 7.5 });
    }
    await pres.writeFile({ fileName: `${deckTitle || "phoenix-slides"}.pptx` });
  };

  return (
    <main className="mx-auto min-h-screen max-w-6xl px-4 py-6">
      {/* Header */}
      <header className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-black tracking-tight text-navy">
            PHOENIX <span className="text-flame">SLIDES</span> <span className="ml-2 rounded bg-gold/20 px-2 py-0.5 text-[10px] font-bold text-navy align-middle">MVP</span>
          </h1>
          <p className="mt-1 text-xs text-muted-foreground">템플릿 참조 → AI 통이미지 슬라이드 → PDF / PPTX</p>
        </div>
        <button
          onClick={() => setSettingsOpen(true)}
          className={cn(
            "inline-flex items-center gap-2 rounded-md border px-3 py-2 text-xs font-semibold",
            activeKeyMissing ? "border-flame bg-flame/10 text-flame" : "border-border bg-card"
          )}
        >
          <KeyRound className="size-4" /> API 키 설정 {activeKeyMissing && "· 필요"}
        </button>
      </header>

      <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
        {/* Left panel */}
        <section className="space-y-5">
          {/* Provider */}
          <div className="rounded-xl border border-border bg-card p-4">
            <p className="mb-2 text-xs font-bold text-navy">생성 모델</p>
            <div className="grid grid-cols-2 gap-2">
              {(["openai", "google"] as Provider[]).map((p) => (
                <button
                  key={p}
                  onClick={() => setProvider(p)}
                  className={cn(
                    "rounded-md border px-3 py-2 text-xs font-semibold",
                    provider === p ? "border-navy bg-navy text-white" : "border-border bg-white"
                  )}
                >
                  {p === "openai" ? "GPT Image 2 (high)" : "Nano Banana 2"}
                </button>
              ))}
            </div>
          </div>

          {/* Template gallery */}
          <div className="rounded-xl border border-border bg-card p-4">
            <p className="mb-2 flex items-center gap-1 text-xs font-bold text-navy">
              <ImageIcon className="size-3.5" /> 템플릿 선택 <span className="font-normal text-muted-foreground">(스타일 참조로 첨부됩니다)</span>
            </p>
            <div className="grid grid-cols-2 gap-2">
              {BUILTIN_TEMPLATES.map((t) => (
                <button
                  key={t.id}
                  onClick={() => { setTemplateId(t.id); setCustomTemplates([]); }}
                  className={cn(
                    "overflow-hidden rounded-lg border text-left",
                    templateId === t.id && customTemplates.length === 0 ? "border-flame ring-2 ring-flame/40" : "border-border"
                  )}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={t.file} alt={t.name} className="aspect-video w-full object-cover" />
                  <span className="block px-2 py-1 text-[11px] font-semibold">{t.name}</span>
                </button>
              ))}
            </div>
            <label className="mt-3 flex cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed border-border py-2 text-[11px] font-semibold text-muted-foreground hover:bg-muted">
              <Upload className="size-3.5" /> 내 템플릿 이미지 업로드 (최대 3장)
              <input
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => setCustomTemplates(Array.from(e.target.files || []).slice(0, 3))}
              />
            </label>
            {customTemplates.length > 0 && (
              <p className="mt-2 flex items-center gap-1 text-[11px] text-flame">
                업로드 템플릿 {customTemplates.length}장 사용 중
                <button onClick={() => setCustomTemplates([])}><X className="size-3" /></button>
              </p>
            )}
          </div>

          {/* Content */}
          <div className="rounded-xl border border-border bg-card p-4">
            <p className="mb-2 flex items-center gap-1 text-xs font-bold text-navy">
              <FileText className="size-3.5" /> 콘텐츠 <span className="font-normal text-muted-foreground">(## 제목 단위로 슬라이드 분리)</span>
            </p>
            <input
              value={deckTitle}
              onChange={(e) => setDeckTitle(e.target.value)}
              placeholder="덱 제목"
              className="mb-2 w-full rounded-md border border-border px-3 py-2 text-sm"
            />
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={10}
              className="w-full rounded-md border border-border px-3 py-2 font-mono text-xs leading-relaxed"
            />
            <label className="mt-2 flex cursor-pointer items-center gap-2 text-[11px] font-semibold text-muted-foreground hover:text-navy">
              <Upload className="size-3.5" /> .txt / .md 업로드
              <input
                type="file"
                accept=".txt,.md"
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (f) setContent(await f.text());
                }}
              />
            </label>
          </div>

          <button
            onClick={runAll}
            disabled={running}
            className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-flame py-3 text-sm font-black text-white shadow-lg shadow-flame/30 transition hover:bg-[#ff6d3f] disabled:opacity-60"
          >
            {running ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
            {running ? "생성 중..." : `슬라이드 ${parseSlides().length}장 생성`}
          </button>
          {globalError && <p className="text-xs font-semibold text-red-600">{globalError}</p>}
        </section>

        {/* Right: results */}
        <section>
          <div className="mb-3 flex items-center justify-between">
            <p className="text-sm font-bold text-navy">
              생성 결과 {doneSlides.length > 0 && <span className="text-muted-foreground">· {doneSlides.length}/{slides.length}장 완료</span>}
            </p>
            <div className="flex gap-2">
              <button
                onClick={exportPdf}
                disabled={doneSlides.length === 0}
                className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-3 py-1.5 text-xs font-bold disabled:opacity-40"
              >
                <Download className="size-3.5" /> PDF
              </button>
              <button
                onClick={exportPptx}
                disabled={doneSlides.length === 0}
                className="inline-flex items-center gap-1.5 rounded-md bg-navy px-3 py-1.5 text-xs font-bold text-white disabled:opacity-40"
              >
                <Presentation className="size-3.5" /> PPTX
              </button>
            </div>
          </div>

          {slides.length === 0 ? (
            <div className="grid h-72 place-items-center rounded-xl border border-dashed border-border bg-card/50 text-sm text-muted-foreground">
              템플릿과 콘텐츠를 준비한 뒤 생성 버튼을 눌러주세요
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {slides.map((s) => (
                <div key={s.no} className="overflow-hidden rounded-xl border border-border bg-card">
                  <div className="relative aspect-video bg-muted">
                    {s.status === "generating" && (
                      <div className="absolute inset-0 grid place-items-center">
                        <Loader2 className="size-6 animate-spin text-flame" />
                      </div>
                    )}
                    {s.imageUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={s.imageUrl} alt={s.title} className="h-full w-full object-cover" />
                    )}
                    {s.status === "error" && (
                      <div className="absolute inset-0 grid place-items-center p-4 text-center text-xs font-semibold text-red-600">
                        {s.error}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center justify-between px-3 py-2">
                    <p className="truncate text-xs font-bold">
                      {s.no}. {s.title}
                    </p>
                    <button
                      onClick={() => { setRefineTarget(s.no); setRefineText(""); }}
                      disabled={s.status === "generating" || running}
                      className="inline-flex items-center gap-1 rounded border border-border px-2 py-1 text-[11px] font-semibold hover:bg-muted disabled:opacity-40"
                    >
                      <RefreshCw className="size-3" /> 수정 재생성
                    </button>
                  </div>
                  {s.notice && <p className="border-t border-border px-3 py-1.5 text-[10px] text-muted-foreground">{s.notice}</p>}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Settings dialog */}
      {settingsOpen && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onClick={() => setSettingsOpen(false)}>
          <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between">
              <p className="flex items-center gap-2 text-sm font-black text-navy">
                <Settings className="size-4" /> API 키 설정
              </p>
              <button onClick={() => setSettingsOpen(false)}><X className="size-4" /></button>
            </div>
            <p className="mb-4 rounded-md bg-muted px-3 py-2 text-[11px] leading-relaxed text-muted-foreground">
              키는 <b>이 브라우저(localStorage)에만 저장</b>되며 서버에 저장되지 않습니다. 생성 요청 시에만 사용됩니다.
            </p>
            <label className="mb-1 block text-xs font-bold">OpenAI API Key (GPT Image 2)</label>
            <input
              type="password"
              value={openaiKey}
              onChange={(e) => setOpenaiKey(e.target.value)}
              placeholder="sk-..."
              className="mb-3 w-full rounded-md border border-border px-3 py-2 text-sm"
            />
            <label className="mb-1 block text-xs font-bold">Google Gemini API Key (Nano Banana 2)</label>
            <input
              type="password"
              value={googleKey}
              onChange={(e) => setGoogleKey(e.target.value)}
              placeholder="AIza..."
              className="mb-4 w-full rounded-md border border-border px-3 py-2 text-sm"
            />
            <button onClick={saveKeys} className="w-full rounded-md bg-navy py-2.5 text-sm font-bold text-white">
              저장
            </button>
          </div>
        </div>
      )}

      {/* Refine dialog */}
      {refineTarget != null && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onClick={() => setRefineTarget(null)}>
          <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <p className="mb-3 text-sm font-black text-navy">{refineTarget}번 슬라이드 수정 요청</p>
            <textarea
              value={refineText}
              onChange={(e) => setRefineText(e.target.value)}
              rows={3}
              placeholder="예: 제목을 더 크게, 배경을 밝게"
              className="mb-3 w-full rounded-md border border-border px-3 py-2 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button onClick={() => setRefineTarget(null)} className="rounded-md border border-border px-4 py-2 text-xs font-bold">
                취소
              </button>
              <button onClick={refineOne} className="rounded-md bg-flame px-4 py-2 text-xs font-bold text-white">
                재생성
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
