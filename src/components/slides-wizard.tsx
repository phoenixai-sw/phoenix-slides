"use client";

import * as React from "react";
import {
  Code2,
  Download,
  FileText,
  ImageIcon,
  KeyRound,
  Layers,
  Loader2,
  Palette,
  Presentation,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Search,
  Settings,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
  X
} from "lucide-react";
import { cn } from "@/lib/utils";

type Provider = "openai" | "google";

export type PresentonTemplate = {
  id: string;
  template: string;
  category: string;
  layout: string;
  name: string;
  description: string;
  file: string;
  source: string;
  license: string;
};

export type DesignSystem = {
  id: string;
  name: string;
  category: "brand" | "magazine" | "3d" | string;
  palette: { primary: string; accent: string; bg: string; text: string; muted: string };
  typography: { title: string; body: string; mono: string };
  source: string;
  license: string;
};

// 슬라이드 수정 방식: edit=현재 이미지 기반 정밀 수정, regen=템플릿 참조 재생성
type RefineMethod = "edit" | "regen";
type SlideRevision = { id: string; imageUrl: string; label: string; request?: string; method?: RefineMethod };

type SlideItem = {
  no: number;
  title: string;
  points: string[];
  imageUrl?: string;
  status: "pending" | "generating" | "done" | "error";
  error?: string;
  notice?: string;
  revisions?: SlideRevision[]; // 수정 이력(세션 메모리). imageUrl은 현재 활성 리비전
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

type WardrobeTab = "builtin" | "presenton" | "brand" | "magazine" | "upload";
const TAB_LABELS: Record<WardrobeTab, string> = {
  builtin: "내장",
  presenton: "Presenton",
  brand: "브랜드 시스템",
  magazine: "매거진",
  upload: "내 업로드"
};
const PAGE_SIZE = 24;

// 모드A 참조 이미지 선택 (내장/Presenton/업로드)
type ImageRef = { source: "builtin" | "presenton"; id: string; name: string; file: string; note?: string };

// 모드B HTML
type HtmlSkill = "deck" | "magazine" | "3d";
const HTML_SKILLS: { id: HtmlSkill; label: string; desc: string }[] = [
  { id: "deck", label: "슬라이드 덱", desc: "에디토리얼 키노트" },
  { id: "magazine", label: "매거진", desc: "전자잡지 지면" },
  { id: "3d", label: "3D 에이전트", desc: "인터랙티브 그래프" }
];
type HtmlItem = { no: number; title: string; points: string[]; html?: string; status: "pending" | "generating" | "done" | "error"; error?: string };

// 슬라이드 장수 옵션
type SlideCount = "auto" | 3 | 6 | 10;
const SLIDE_COUNTS: SlideCount[] = [3, 6, 10, "auto"];
const slideCountLabel = (c: SlideCount) => (c === "auto" ? "자동" : `${c}장`);

// design-system → styleTokens (모드B 생성 요청용). 기본은 Phoenix.
const PHOENIX_STYLE_TOKENS = {
  id: "phoenix",
  name: "Phoenix",
  palette: { primary: "#1B2A4A", accent: "#C9A84C", bg: "#faf8f3", text: "#1a1a1a", muted: "#6b6258" },
  typography: { title: "'Fraunces','DM Serif Display',Georgia,serif", body: "'DM Sans',system-ui,sans-serif", mono: "'JetBrains Mono',ui-monospace,monospace" }
};

// ---- 3뷰 구조 (참조: phoenix-detail-page redesign-wizard) ----
type View = "dashboard" | "workspace" | "results";
const VIEWS: [View, string, string][] = [
  ["dashboard", "홈보드", "01"],
  ["workspace", "제작실", "02"],
  ["results", "결과함", "03"]
];

type ProjectStatus = "임시" | "저장됨";

// 작품 저장 스키마 — 슬라이드 데이터 모델. 키(BYOK)는 저장하지 않는다.
type Project = {
  id: string;
  title: string;
  savedAt: string;
  status: ProjectStatus;
  mode: "image" | "html";
  skill: HtmlSkill;
  slideCount: SlideCount;
  provider: Provider;
  deckTitle: string;
  content: string;
  selectedRef: ImageRef;
  customTemplates: File[]; // 업로드 참조(IndexedDB structured clone로 보존)
  selectedDsId: string | null;
  tweaks: Tweaks | null;
  slides: SlideItem[];   // 이미지 모드 결과(revisions 포함, dataURL)
  htmlItems: HtmlItem[]; // HTML 모드 결과(html 문자열)
};

// ---- IndexedDB (참조 패턴 이식) — 이미지 용량 때문에 localStorage 금지 ----
// TODO(3단계): 클라우드 저장으로 확장(현재는 브라우저 IndexedDB에만 보관).
const PROJECT_DB = "phoenix-slides-projects";
const PROJECT_STORE = "projects";

function openProjectDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(PROJECT_DB, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(PROJECT_STORE)) db.createObjectStore(PROJECT_STORE, { keyPath: "id" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function loadProjectsFromDb(): Promise<Project[]> {
  const db = await openProjectDb();
  if (!db) return [];
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PROJECT_STORE, "readonly");
    const req = tx.objectStore(PROJECT_STORE).getAll();
    req.onsuccess = () => {
      const list = (req.result as Project[])
        .filter((p) => p?.id)
        .sort((a, b) => new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime());
      resolve(list);
    };
    req.onerror = () => reject(req.error);
  });
}

async function saveProjectToDb(project: Project): Promise<void> {
  const db = await openProjectDb();
  if (!db) throw new Error("브라우저 저장소를 열 수 없습니다.");
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PROJECT_STORE, "readwrite");
    tx.objectStore(PROJECT_STORE).put(project); // structured clone (dataURL 문자열 등 그대로)
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

async function deleteProjectFromDb(id: string): Promise<void> {
  const db = await openProjectDb();
  if (!db) throw new Error("브라우저 저장소를 열 수 없습니다.");
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PROJECT_STORE, "readwrite");
    tx.objectStore(PROJECT_STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

const CAPACITY_NOTICE_KEY = "phoenix-slides-capacity-notice-seen";

type Props = {
  presenton?: PresentonTemplate[];
  designSystems?: DesignSystem[];
};

export default function SlidesWizard({ presenton = [], designSystems = [] }: Props) {
  const [openaiKey, setOpenaiKey] = React.useState("");
  const [googleKey, setGoogleKey] = React.useState("");
  const [provider, setProvider] = React.useState<Provider>("openai");
  const [settingsOpen, setSettingsOpen] = React.useState(false);

  // 옷장 상태
  const [tab, setTab] = React.useState<WardrobeTab>("builtin");
  const [search, setSearch] = React.useState("");
  const [page, setPage] = React.useState(1);
  const [selectedRef, setSelectedRef] = React.useState<ImageRef>({
    source: "builtin",
    id: BUILTIN_TEMPLATES[0].id,
    name: BUILTIN_TEMPLATES[0].name,
    file: BUILTIN_TEMPLATES[0].file,
    note: BUILTIN_TEMPLATES[0].note
  });
  const [selectedDs, setSelectedDs] = React.useState<DesignSystem | null>(null);
  const [customTemplates, setCustomTemplates] = React.useState<File[]>([]);

  // 모드 A(이미지) / 모드 B(HTML)
  const [mode, setMode] = React.useState<"image" | "html">("image");
  const [htmlSkill, setHtmlSkill] = React.useState<HtmlSkill>("deck");
  const [htmlItems, setHtmlItems] = React.useState<HtmlItem[]>([]);
  const [htmlRefineTarget, setHtmlRefineTarget] = React.useState<number | null>(null);
  const [tweaks, setTweaks] = React.useState<Tweaks | null>(null);
  const [pdfBusy, setPdfBusy] = React.useState(false);

  const [deckTitle, setDeckTitle] = React.useState("Phoenix Slides 소개");
  const [content, setContent] = React.useState(
    "## Phoenix Slides란?\n생각을 슬라이드로, 대화로 완성\n템플릿 참조 + AI 이미지 생성\n\n## 작동 방식\n템플릿 선택\n콘텐츠 입력\nAI 생성 후 PDF/PPT 출력\n\n## 차별점\n브랜드 스타일 고정\n한국어 특화\n대화형 재생성"
  );

  const [slideCount, setSlideCount] = React.useState<SlideCount>("auto");
  const [outlining, setOutlining] = React.useState(false);

  const [slides, setSlides] = React.useState<SlideItem[]>([]);
  const [running, setRunning] = React.useState(false);
  const [refineTarget, setRefineTarget] = React.useState<number | null>(null);
  const [refineMethod, setRefineMethod] = React.useState<RefineMethod>("edit");
  const [refineText, setRefineText] = React.useState("");
  const [globalError, setGlobalError] = React.useState("");

  // ---- T5.9: 3뷰 + 작품 저장 ----
  const [view, setView] = React.useState<View>("dashboard");
  const [projects, setProjects] = React.useState<Project[]>([]);
  const [currentProjectId, setCurrentProjectId] = React.useState<string | null>(null);
  const [projectStatus, setProjectStatus] = React.useState<ProjectStatus>("임시");
  const [toast, setToast] = React.useState("");
  const [confirmDelete, setConfirmDelete] = React.useState<Project | null>(null);
  const [renamingId, setRenamingId] = React.useState<string | null>(null);
  const [renameText, setRenameText] = React.useState("");
  const toastTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const showToast = React.useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 4000);
  }, []);

  React.useEffect(() => {
    setOpenaiKey(localStorage.getItem(OPENAI_KEY_STORAGE) || "");
    setGoogleKey(localStorage.getItem(GOOGLE_KEY_STORAGE) || "");
    // 저장된 작품 로드 (실패해도 앱은 계속). 초기 로드가 이른 저장을 덮어쓰지 않도록 id별 최신본 병합.
    loadProjectsFromDb()
      .then((loaded) => setProjects((prev) => {
        const byId = new Map<string, Project>();
        for (const p of [...loaded, ...prev]) {
          const ex = byId.get(p.id);
          if (!ex || new Date(p.savedAt).getTime() > new Date(ex.savedAt).getTime()) byId.set(p.id, p);
        }
        return [...byId.values()].sort((a, b) => new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime());
      }))
      .catch(() => { /* 로드 실패 시 기존 상태 유지 */ });
  }, []);

  // 보관함 첫 사용 시 용량 안내 1회
  const maybeShowCapacityNotice = React.useCallback(() => {
    try {
      if (localStorage.getItem(CAPACITY_NOTICE_KEY)) return;
      localStorage.setItem(CAPACITY_NOTICE_KEY, "1");
      showToast("작품은 이 브라우저에만 저장됩니다. 기기 변경·브라우저 초기화 시 사라질 수 있으니 중요한 작품은 다운로드하세요.");
    } catch { /* localStorage 불가 시 무시 */ }
  }, [showToast]);

  // 탭/검색 변경 시 페이지 리셋
  React.useEffect(() => { setPage(1); }, [tab, search]);

  const saveKeys = () => {
    localStorage.setItem(OPENAI_KEY_STORAGE, openaiKey.trim());
    localStorage.setItem(GOOGLE_KEY_STORAGE, googleKey.trim());
    setSettingsOpen(false);
  };

  const activeKeyMissing = provider === "openai" ? !openaiKey.trim() : !googleKey.trim();

  const brandSystems = React.useMemo(() => designSystems.filter((d) => d.category === "brand" || d.category === "3d"), [designSystems]);
  const magazineSystems = React.useMemo(() => designSystems.filter((d) => d.category === "magazine"), [designSystems]);

  const counts: Record<WardrobeTab, number> = {
    builtin: BUILTIN_TEMPLATES.length,
    presenton: presenton.length,
    brand: brandSystems.length,
    magazine: magazineSystems.length,
    upload: customTemplates.length
  };

  const q = search.trim().toLowerCase();
  const matchImg = (name: string, extra = "") => !q || (name + " " + extra).toLowerCase().includes(q);
  const matchDs = (d: DesignSystem) => !q || (d.name + " " + d.id + " " + d.source).toLowerCase().includes(q);

  const filteredPresenton = React.useMemo(
    () => presenton.filter((p) => matchImg(p.name, p.category + " " + p.layout)),
    [presenton, q]
  );
  const filteredBrand = React.useMemo(() => brandSystems.filter(matchDs), [brandSystems, q]);
  const filteredMagazine = React.useMemo(() => magazineSystems.filter(matchDs), [magazineSystems, q]);

  const parseSlidesFrom = React.useCallback((md: string): SlideItem[] => {
    const blocks = md
      .split(/\n(?=##\s)/)
      .map((b) => b.trim())
      .filter(Boolean);
    const items: SlideItem[] = blocks.map((b, i) => {
      const lines = b.split("\n").map((l) => l.trim()).filter(Boolean);
      const title = lines[0].replace(/^##\s*/, "") || `슬라이드 ${i + 1}`;
      const points = lines.slice(1, 7).map((l) => l.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, "").trim()).filter(Boolean);
      return { no: i + 1, title, points, status: "pending" };
    });
    if (items.length === 0) items.push({ no: 1, title: deckTitle, points: [], status: "pending" });
    return items;
  }, [deckTitle]);

  const parseSlides = React.useCallback((): SlideItem[] => parseSlidesFrom(content), [parseSlidesFrom, content]);

  // 장수 옵션: "auto"면 현행 ## 분리 유지, 3/6/10이면 필요 시 텍스트 LLM으로 아웃라인 재구성
  const resolveContent = async (): Promise<string> => {
    if (slideCount === "auto") return content;
    if (parseSlidesFrom(content).length === slideCount) return content; // 이미 목표 장수면 재구성 생략
    setOutlining(true);
    try {
      const form = new FormData();
      form.append("content", content);
      form.append("count", String(slideCount));
      form.append("provider", provider);
      if (provider === "openai") form.append("openaiKey", openaiKey.trim());
      else form.append("googleKey", googleKey.trim());
      const res = await fetch("/api/outline", { method: "POST", body: form });
      const data = (await res.json().catch(() => null)) as { outline?: string; error?: string } | null;
      if (!res.ok || !data?.outline) {
        setGlobalError((data?.error || "아웃라인 재구성 실패") + " — 원본 콘텐츠로 진행합니다.");
        return content;
      }
      return data.outline;
    } catch (e) {
      setGlobalError((e instanceof Error ? e.message : "아웃라인 재구성 오류") + " — 원본 콘텐츠로 진행합니다.");
      return content;
    } finally {
      setOutlining(false);
    }
  };

  const buildPrompt = (s: SlideItem, total: number, refine?: string) => {
    const pts = s.points.length ? `Key points (Korean): ${s.points.join("; ")}.` : "";
    const styleNote = customTemplates.length > 0 ? "" : selectedRef.note ? `Template style note: ${selectedRef.note}.` : `Follow the reference template "${selectedRef.name}".`;
    const dsNote = selectedDs
      ? `Brand palette hint — primary ${selectedDs.palette.primary}, accent ${selectedDs.palette.accent}, background ${selectedDs.palette.bg}, text ${selectedDs.palette.text}; title font mood like "${selectedDs.typography.title}".`
      : "";
    return [
      `Create ONE presentation slide as a single 16:9 landscape image (slide ${s.no} of ${total}).`,
      `Follow the visual style of the attached template image(s) exactly: colors, typography mood, layout grammar, decorative language. Do NOT copy the template's text or logos.`,
      `Deck title: "${deckTitle}". Slide title (Korean): "${s.title}". ${pts}`,
      `All visible text must be in Korean, correctly spelled, sharp and highly legible. Title prominent; supporting points arranged cleanly per the template style.`,
      styleNote,
      dsNote,
      refine ? `Revision request (apply strictly): ${refine}` : "",
      `No watermark, no border artifacts, professional finish.`
    ]
      .filter(Boolean)
      .join(" ");
  };

  const templateFiles = async (): Promise<File[]> => {
    if (customTemplates.length > 0) return customTemplates.slice(0, 3);
    const res = await fetch(selectedRef.file);
    const blob = await res.blob();
    return [new File([blob], `${selectedRef.id}.png`, { type: blob.type || "image/png" })];
  };

  const generateOne = async (s: SlideItem, total: number, refine?: string): Promise<SlideItem> => {
    const form = new FormData();
    form.append("prompt", buildPrompt(s, total, refine));
    form.append("provider", provider);
    // BYOK: 선택된 provider의 키만 전송 (노출면 최소화)
    if (provider === "openai") form.append("openaiKey", openaiKey.trim());
    else form.append("googleKey", googleKey.trim());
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
    setRunning(true);
    const md = await resolveContent();
    const items = parseSlidesFrom(md);
    setSlides(items);
    for (let i = 0; i < items.length; i++) {
      setSlides((prev) => prev.map((p) => (p.no === items[i].no ? { ...p, status: "generating" } : p)));
      try {
        const done = await generateOne(items[i], items.length);
        // 생성 성공 시 "원본" 리비전으로 이력 시작
        const withRev: SlideItem = done.imageUrl
          ? { ...done, revisions: [{ id: `${done.no}-orig`, imageUrl: done.imageUrl, label: "원본" }] }
          : done;
        setSlides((prev) => prev.map((p) => (p.no === done.no ? withRev : p)));
        items[i] = withRev;
      } catch (e) {
        const msg = e instanceof Error ? e.message : "생성 실패";
        setSlides((prev) => prev.map((p) => (p.no === items[i].no ? { ...p, status: "error", error: msg } : p)));
      }
    }
    setRunning(false);
  };

  // 수정 이력 헬퍼: imageUrl은 항상 현재 활성 리비전을 가리킨다
  const withRevisions = (s: SlideItem): SlideRevision[] =>
    s.revisions?.length ? s.revisions : s.imageUrl ? [{ id: `${s.no}-orig`, imageUrl: s.imageUrl, label: "원본" }] : [];

  // 정밀 수정: 현재 슬라이드 이미지를 입력으로 첨부해 /api/edit-slide로 편집
  const editSlideOne = async (target: SlideItem, request: string): Promise<{ imageUrl: string; notice?: string }> => {
    const form = new FormData();
    form.append("provider", provider);
    if (provider === "openai") form.append("openaiKey", openaiKey.trim());
    else form.append("googleKey", googleKey.trim());
    form.append("request", request);
    form.append("imageUrl", target.imageUrl || "");
    const res = await fetch("/api/edit-slide", { method: "POST", body: form });
    const data = (await res.json().catch(() => null)) as { image?: string; notice?: string; error?: string } | null;
    if (!res.ok || !data?.image) throw new Error(data?.error || `수정 실패 (${res.status})`);
    return { imageUrl: data.image, notice: data.notice || undefined };
  };

  // 수정 다이얼로그 제출: refineMethod에 따라 정밀 수정(edit) 또는 다시 생성(regen)
  const applyRefine = async () => {
    if (refineTarget == null) return;
    const target = slides.find((s) => s.no === refineTarget);
    if (!target) return;
    const req = refineText.trim();
    const method = refineMethod;
    if (method === "edit" && !req) { setGlobalError("정밀 수정은 수정 요청 문구가 필요합니다."); return; }
    if (method === "edit" && !target.imageUrl) { setGlobalError("정밀 수정할 이미지가 없습니다."); return; }
    setGlobalError("");
    setRefineTarget(null);
    setRefineText("");
    setSlides((prev) => prev.map((p) => (p.no === target.no ? { ...p, status: "generating" } : p)));
    try {
      let newImageUrl: string;
      let notice: string | undefined;
      if (method === "edit") {
        const r = await editSlideOne(target, req);
        newImageUrl = r.imageUrl;
        notice = r.notice;
      } else {
        const done = await generateOne(target, slides.length, req || undefined);
        newImageUrl = done.imageUrl!;
        notice = done.notice;
      }
      setSlides((prev) => prev.map((p) => {
        if (p.no !== target.no) return p;
        const hist = withRevisions(p);
        // 롤백 상태에서 재편집하면 현재 활성 리비전 이후("미래" 리비전)를 버리고 이어붙인다(선형 히스토리)
        const curIdx = Math.max(0, hist.findIndex((r) => r.imageUrl === p.imageUrl));
        const base = hist.slice(0, curIdx + 1);
        const rev: SlideRevision = {
          id: `rev-${Date.now()}-${Math.random().toString(16).slice(2)}`,
          imageUrl: newImageUrl,
          label: `수정 ${base.length}`,
          request: req || undefined,
          method
        };
        return { ...p, imageUrl: newImageUrl, status: "done", notice, error: undefined, revisions: [...base, rev] };
      }));
    } catch (e) {
      const msg = e instanceof Error ? e.message : method === "edit" ? "정밀 수정 실패" : "재생성 실패";
      setSlides((prev) => prev.map((p) => (p.no === target.no ? { ...p, status: "error", error: msg } : p)));
    }
  };

  // 이전/다음 리비전으로 롤백 (imageUrl을 해당 리비전으로 이동)
  const navigateRevision = (no: number, step: number) => {
    setSlides((prev) => prev.map((p) => {
      if (p.no !== no) return p;
      const hist = withRevisions(p);
      if (hist.length <= 1) return p;
      const cur = Math.max(0, hist.findIndex((r) => r.imageUrl === p.imageUrl));
      const next = (cur + step + hist.length) % hist.length;
      return { ...p, imageUrl: hist[next].imageUrl };
    }));
  };

  const openRefine = (no: number, method: RefineMethod) => {
    setRefineMethod(method);
    setRefineTarget(no);
    setRefineText("");
  };

  // ---- 모드B HTML 생성 ----
  const styleTokensForHtml = () => (selectedDs ? { palette: selectedDs.palette, typography: selectedDs.typography } : PHOENIX_STYLE_TOKENS);

  const generateHtmlOne = async (item: HtmlItem, total: number, refine?: string): Promise<HtmlItem> => {
    const form = new FormData();
    form.append("skill", htmlSkill);
    form.append("provider", provider);
    // BYOK: 선택된 provider의 키만 전송
    if (provider === "openai") form.append("openaiKey", openaiKey.trim());
    else form.append("googleKey", googleKey.trim());
    form.append("deckTitle", deckTitle);
    form.append("slideNo", String(item.no));
    form.append("slideTitle", item.title);
    form.append("points", JSON.stringify(item.points));
    form.append("total", String(total));
    form.append("styleTokens", JSON.stringify(styleTokensForHtml()));
    if (refine) form.append("refine", refine);
    const res = await fetch("/api/generate-html", { method: "POST", body: form });
    const data = (await res.json().catch(() => null)) as { html?: string; error?: string } | null;
    if (!res.ok || !data?.html) throw new Error(data?.error || `생성 실패 (${res.status})`);
    return { ...item, html: data.html, status: "done", error: undefined };
  };

  const buildHtmlItems = (md: string): HtmlItem[] => {
    const parsed = parseSlidesFrom(md);
    if (htmlSkill === "3d") {
      // 3D는 덱 전체를 1개 아키텍처 페이지로
      const points = parsed.flatMap((s) => [s.title, ...s.points]).slice(0, 12);
      return [{ no: 1, title: deckTitle, points, status: "pending" }];
    }
    return parsed.map((s) => ({ no: s.no, title: s.title, points: s.points, status: "pending" }));
  };

  const runHtmlAll = async () => {
    setGlobalError("");
    if (activeKeyMissing) { setSettingsOpen(true); return; }
    setRunning(true);
    // 3D는 항상 1개 아키텍처 페이지라 장수 재구성을 건너뛴다(불필요한 LLM 호출 방지)
    const md = htmlSkill === "3d" ? content : await resolveContent();
    const items = buildHtmlItems(md);
    setHtmlItems(items);
    // deck/magazine은 Tweaks 초기값을 선택 토큰에서 세팅 (3d는 자체 팔레트라 제외)
    if (htmlSkill !== "3d") {
      const t = styleTokensForHtml();
      setTweaks({ accent: t.palette.accent, bg: t.palette.bg, ink: t.palette.text, muted: t.palette.muted });
    } else {
      setTweaks(null);
    }
    for (let i = 0; i < items.length; i++) {
      setHtmlItems((prev) => prev.map((p) => (p.no === items[i].no ? { ...p, status: "generating" } : p)));
      try {
        const done = await generateHtmlOne(items[i], items.length);
        setHtmlItems((prev) => prev.map((p) => (p.no === done.no ? done : p)));
        items[i] = done;
      } catch (e) {
        const msg = e instanceof Error ? e.message : "생성 실패";
        setHtmlItems((prev) => prev.map((p) => (p.no === items[i].no ? { ...p, status: "error", error: msg } : p)));
      }
    }
    setRunning(false);
  };

  const refineHtmlOne = async () => {
    if (htmlRefineTarget == null) return;
    const target = htmlItems.find((s) => s.no === htmlRefineTarget);
    if (!target) return;
    const req = refineText.trim();
    setHtmlRefineTarget(null);
    setRefineText("");
    setHtmlItems((prev) => prev.map((p) => (p.no === target.no ? { ...p, status: "generating" } : p)));
    try {
      const done = await generateHtmlOne(target, htmlItems.length, req || undefined);
      setHtmlItems((prev) => prev.map((p) => (p.no === done.no ? done : p)));
    } catch (e) {
      const msg = e instanceof Error ? e.message : "재생성 실패";
      setHtmlItems((prev) => prev.map((p) => (p.no === target.no ? { ...p, status: "error", error: msg } : p)));
    }
  };

  const doneHtml = htmlItems.filter((s) => s.status === "done" && s.html);

  // 모드B PDF: 각 슬라이드를 오프스크린 same-origin(스크립트 없음) iframe에 렌더 → html2canvas → jsPDF.
  // Tweaks 값을 #slide에 미리 주입해 화면과 동일하게 캡처. (deck/magazine 전용)
  const exportHtmlPdf = async () => {
    if (doneHtml.length === 0) return;
    setPdfBusy(true);
    try {
      const [{ jsPDF }, h2c] = await Promise.all([import("jspdf"), import("html2canvas")]);
      const html2canvas = h2c.default;
      const pdf = new jsPDF({ orientation: "landscape", unit: "px", format: [1280, 720] });
      const tweakStyle = tweaks
        ? `<style id="pxtweak-inline">#slide{--accent:${tweaks.accent};--bg:${tweaks.bg};--ink:${tweaks.ink};--muted:${tweaks.muted}}</style>`
        : "";
      for (let i = 0; i < doneHtml.length; i++) {
        const frag = sanitizeSlideFragment(doneHtml[i].html!);
        const doc = `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;padding:0}</style>${tweakStyle}</head><body>${frag}</body></html>`;
        const frame = document.createElement("iframe");
        frame.setAttribute("sandbox", "allow-same-origin"); // 스크립트 없음 → XSS 없이 same-origin 캡처
        frame.style.cssText = "position:fixed;left:-9999px;top:0;width:1280px;height:720px;border:0";
        frame.srcdoc = doc;
        document.body.appendChild(frame);
        try {
          await new Promise<void>((res) => { frame.onload = () => res(); setTimeout(res, 1500); });
          const idoc = frame.contentDocument!;
          try { await (idoc as any).fonts?.ready; } catch { /* noop */ }
          const target = (idoc.getElementById("slide") as HTMLElement) || idoc.body;
          const canvas = await html2canvas(target, { width: 1280, height: 720, scale: 1, backgroundColor: null, useCORS: true });
          if (i > 0) pdf.addPage([1280, 720], "landscape");
          pdf.addImage(canvas.toDataURL("image/png"), "PNG", 0, 0, 1280, 720);
        } finally {
          frame.remove();
        }
      }
      pdf.save(`${deckTitle || "phoenix-slides"}-html.pdf`);
    } catch (e) {
      setGlobalError(e instanceof Error ? e.message : "PDF 출력 실패");
    } finally {
      setPdfBusy(false);
    }
  };

  // HTML 다운로드 — 3d는 자기완결 문서 그대로(인터랙티브 유지), deck/magazine은 키보드 내비 deck.html로 병합
  const downloadItemHtml = (item: HtmlItem) => {
    if (!item.html) return;
    if (htmlSkill === "3d") {
      downloadBlob(item.html, `${sanitizeFileName(deckTitle)}_3D.html`);
    } else {
      downloadBlob(buildDeckHtml([item.html], tweaks, `${deckTitle} · ${item.no}`), `${sanitizeFileName(deckTitle)}_${item.no}.html`);
    }
  };

  const downloadHtml = () => {
    if (doneHtml.length === 0) return;
    if (htmlSkill === "3d") {
      downloadBlob(doneHtml[0].html!, `${sanitizeFileName(deckTitle)}_3D.html`);
    } else {
      downloadBlob(buildDeckHtml(doneHtml.map((s) => s.html!), tweaks, deckTitle), `${sanitizeFileName(deckTitle)}_deck.html`);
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

  // ---- T5.9 저장/복원/CRUD ----
  const workspaceHasResult = slides.some((s) => s.imageUrl) || htmlItems.some((s) => s.html);

  const buildProject = (status: ProjectStatus): Project => ({
    id: currentProjectId || `proj-${Date.now()}-${Math.random().toString(16).slice(2)}`,
    title: (deckTitle || "제목 없는 작품").trim(),
    savedAt: new Date().toISOString(),
    status,
    mode,
    skill: htmlSkill,
    slideCount,
    provider,
    deckTitle,
    content,
    selectedRef,
    customTemplates,
    selectedDsId: selectedDs?.id ?? null,
    tweaks,
    slides,
    htmlItems
  });

  const persist = async (status: ProjectStatus, opts?: { silent?: boolean }) => {
    if (!workspaceHasResult) return;
    const project = buildProject(status);
    try {
      await saveProjectToDb(project);
      // 저장 성공 후에만 UI 상태 갱신 (실패 시 저장됨/ID를 남기지 않음)
      setCurrentProjectId(project.id);
      setProjectStatus(status);
      setProjects((prev) => [project, ...prev.filter((p) => p.id !== project.id)]);
      maybeShowCapacityNotice();
      if (!opts?.silent && status === "저장됨") {
        showToast("결과함에 저장했습니다. 홈보드에서 다시 열 수 있습니다.");
        setView("results");
      }
    } catch (e) {
      // 저장 실패가 생성 파이프라인을 막지 않도록 토스트만 (안전장치)
      const err = e as Error;
      const msg = err?.name === "QuotaExceededError"
        ? "브라우저 저장 용량이 가득 찼습니다. 오래된 작품을 삭제하거나 다운로드 후 정리해주세요."
        : `저장 실패: ${err?.message || "알 수 없는 오류"}`;
      showToast(msg);
    }
  };

  // 자동 임시저장 — 최신 상태를 참조하도록 ref로 (stale closure 방지)
  const persistRef = React.useRef(persist);
  persistRef.current = persist;
  const restoreGuard = React.useRef(false); // 작품 복원(openProject) 직후 1회 자동저장 억제 → 저장됨 강등 방지
  React.useEffect(() => {
    if (restoreGuard.current) { restoreGuard.current = false; return; }
    if (!workspaceHasResult || running || outlining) return;
    const t = setTimeout(() => { void persistRef.current("임시", { silent: true }); }, 900);
    return () => clearTimeout(t);
    // 결과 + 저장되는 메타데이터가 바뀌면 자동 임시저장 (deckTitle/content/mode/skill 등 포함)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slides, htmlItems, tweaks, running, outlining, deckTitle, content, mode, htmlSkill, slideCount, provider, selectedRef, selectedDs, customTemplates]);

  const saveProject = () => { void persist("저장됨"); };

  const openProject = (p: Project) => {
    restoreGuard.current = true; // 복원으로 인한 상태 변경이 자동저장(임시 강등)을 트리거하지 않도록
    setDeckTitle(p.deckTitle);
    setContent(p.content);
    setMode(p.mode);
    setHtmlSkill(p.skill);
    setSlideCount(p.slideCount);
    setProvider(p.provider);
    setSelectedRef(p.selectedRef);
    setCustomTemplates(p.customTemplates || []);
    setSelectedDs(p.selectedDsId ? designSystems.find((d) => d.id === p.selectedDsId) || null : null);
    setTweaks(p.tweaks);
    setSlides(p.slides || []);
    setHtmlItems(p.htmlItems || []);
    setCurrentProjectId(p.id);
    setProjectStatus(p.status);
    setView("workspace");
  };

  const startNewProject = () => {
    setSlides([]);
    setHtmlItems([]);
    setCurrentProjectId(null);
    setProjectStatus("임시");
    setGlobalError("");
    setView("workspace");
  };

  const renameProject = async (id: string, nextTitle: string) => {
    const target = projects.find((x) => x.id === id);
    if (!target) return;
    const updated: Project = { ...target, title: nextTitle.trim() || target.title, savedAt: new Date().toISOString() };
    try {
      await saveProjectToDb(updated);
      setProjects((prev) => prev.map((x) => (x.id === id ? updated : x)));
      if (currentProjectId === id) setDeckTitle(updated.title);
    } catch (e) {
      showToast(`제목 저장 실패: ${(e as Error)?.message || ""}`);
    }
    setRenamingId(null);
  };

  const confirmDeleteProject = async () => {
    const p = confirmDelete;
    if (!p) return;
    try {
      await deleteProjectFromDb(p.id);
      setProjects((prev) => prev.filter((x) => x.id !== p.id));
      if (currentProjectId === p.id) { setCurrentProjectId(null); setProjectStatus("임시"); }
      showToast("작품을 삭제했습니다.");
    } catch (e) {
      showToast(`삭제 실패: ${(e as Error)?.message || ""}`);
    }
    setConfirmDelete(null);
  };

  const pickImageRef = (r: ImageRef) => {
    setSelectedRef(r);
    setCustomTemplates([]);
  };

  const isRefActive = (source: ImageRef["source"], id: string) =>
    customTemplates.length === 0 && selectedRef.source === source && selectedRef.id === id;

  return (
    <div className="grid min-h-screen grid-cols-[236px_minmax(0,1fr)] max-[1000px]:grid-cols-1">
      {/* ---- 사이드바 (3뷰 네비 + 설정 박스) ---- */}
      <aside className="sticky top-0 flex h-screen flex-col gap-4 border-r border-border bg-card/70 p-4 backdrop-blur max-[1000px]:static max-[1000px]:h-auto max-[1000px]:border-b max-[1000px]:border-r-0">
        <button onClick={() => setView("dashboard")} className="flex items-center gap-3 rounded-lg border border-border bg-white p-2.5 text-left hover:border-flame" aria-label="홈보드로 이동">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icon.png" alt="Phoenix" width={40} height={40} className="size-10 rounded-md" />
          <div className="min-w-0">
            <strong className="block truncate text-sm font-black text-navy">PHOENIX <span className="text-flame">SLIDES</span></strong>
            <span className="block text-[10px] font-semibold text-muted-foreground">AI 슬라이드 스튜디오</span>
          </div>
        </button>
        <nav className="grid gap-1.5">
          {VIEWS.map(([id, label, idx]) => (
            <button
              key={id}
              onClick={() => setView(id)}
              className={cn(
                "flex h-10 items-center justify-between rounded-md border px-3 text-sm font-semibold transition",
                view === id ? "border-navy bg-navy text-white" : "border-transparent text-muted-foreground hover:border-border hover:bg-white hover:text-navy"
              )}
            >
              <span>{label}</span>
              <span className={cn("text-[11px] font-black", view === id ? "text-gold" : "text-muted-foreground")}>{idx}</span>
            </button>
          ))}
        </nav>
        <div className="mt-auto rounded-lg border border-border bg-white p-3">
          <div className="mb-2 flex items-center justify-between border-b border-border pb-2">
            <strong className="text-[11px] font-black text-muted-foreground">설정 박스</strong>
            <span className={cn("size-2 rounded-full", activeKeyMissing ? "bg-red-500" : "bg-teal-400")} />
          </div>
          <div className="space-y-2">
            {([["OpenAI Image 2", !!openaiKey], ["Google Nano Banana 2", !!googleKey]] as [string, boolean][]).map(([label, set]) => (
              <button key={label} onClick={() => setSettingsOpen(true)} className="flex w-full items-center justify-between gap-2 rounded-md bg-muted/60 px-2 py-1.5 text-left text-[11px] hover:bg-muted">
                <span className="min-w-0 flex-1 truncate">{label}</span>
                <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold", set ? "bg-blue-100 text-blue-700" : "bg-red-100 text-red-600")}>{set ? "설정됨" : "미설정"}</span>
              </button>
            ))}
          </div>
        </div>
      </aside>

      {/* ---- 메인 영역 (뷰 전환) ---- */}
      <main className="min-w-0 px-4 py-6 sm:px-6">
        {view === "dashboard" && (
          <DashboardView
            projects={projects}
            onNew={startNewProject}
            onOpen={openProject}
            onRenameStart={(p) => { setRenamingId(p.id); setRenameText(p.title); }}
            renamingId={renamingId}
            renameText={renameText}
            setRenameText={setRenameText}
            onRenameCommit={renameProject}
            onRenameCancel={() => setRenamingId(null)}
            onDelete={(p) => setConfirmDelete(p)}
          />
        )}
        {view === "results" && (
          <ResultsView
            mode={mode}
            skill={htmlSkill}
            deckTitle={deckTitle}
            projectStatus={projectStatus}
            hasResult={workspaceHasResult}
            doneSlides={doneSlides}
            doneHtml={doneHtml}
            tweaks={tweaks}
            onExportPdf={exportPdf}
            onExportPptx={exportPptx}
            onExportHtmlPdf={exportHtmlPdf}
            onDownloadHtml={downloadHtml}
            onEdit={() => setView("workspace")}
            pdfBusy={pdfBusy}
          />
        )}

        {/* 제작실 — 항상 마운트 유지(뷰 전환 시 상태·iframe 보존) */}
        <div className={cn(view !== "workspace" && "hidden")}>
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-black text-navy">제작실 <span className="text-xs font-normal text-muted-foreground">Workspace</span></h2>
              <p className="mt-0.5 text-xs text-muted-foreground">옷장 → AI 슬라이드 → 저장 · 내보내기</p>
            </div>
            {workspaceHasResult && (
              <span className={cn("rounded-full px-2.5 py-1 text-[11px] font-bold", projectStatus === "저장됨" ? "bg-blue-100 text-blue-700" : "bg-amber-100 text-amber-700")}>
                {projectStatus === "저장됨" ? "저장됨" : "임시 저장"}
              </span>
            )}
          </div>

      <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
        {/* Left panel */}
        <section className="space-y-5">
          {/* Mode toggle: 이미지 / HTML */}
          <div className="rounded-xl border border-border bg-card p-4">
            <p className="mb-2 flex items-center gap-1 text-xs font-bold text-navy">
              <Layers className="size-3.5" /> 생성 모드
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setMode("image")}
                className={cn("rounded-md border px-3 py-2 text-xs font-semibold", mode === "image" ? "border-flame bg-flame text-white" : "border-border bg-white")}
              >
                <ImageIcon className="mr-1 inline size-3.5" /> 이미지
              </button>
              <button
                onClick={() => setMode("html")}
                className={cn("rounded-md border px-3 py-2 text-xs font-semibold", mode === "html" ? "border-flame bg-flame text-white" : "border-border bg-white")}
              >
                <Code2 className="mr-1 inline size-3.5" /> HTML
              </button>
            </div>
            {mode === "html" && (
              <div className="mt-3">
                <p className="mb-1.5 text-[11px] font-semibold text-muted-foreground">HTML 스킬</p>
                <div className="grid grid-cols-3 gap-1.5">
                  {HTML_SKILLS.map((s) => (
                    <button
                      key={s.id}
                      onClick={() => setHtmlSkill(s.id)}
                      className={cn("rounded-md border px-2 py-1.5 text-left", htmlSkill === s.id ? "border-navy bg-navy text-white" : "border-border bg-white")}
                      title={s.desc}
                    >
                      <span className="block text-[11px] font-bold">{s.label}</span>
                      <span className={cn("block text-[9px]", htmlSkill === s.id ? "text-white/70" : "text-muted-foreground")}>{s.desc}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Provider */}
          <div className="rounded-xl border border-border bg-card p-4">
            <p className="mb-2 text-xs font-bold text-navy">{mode === "image" ? "이미지 모델" : "텍스트 모델"} <span className="font-normal text-muted-foreground">(BYOK)</span></p>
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
                  {mode === "image"
                    ? p === "openai" ? "GPT Image 2 (high)" : "Nano Banana 2"
                    : p === "openai" ? "GPT-5.5" : "Gemini 3 Flash"}
                </button>
              ))}
            </div>
          </div>

          {/* Wardrobe (옷장) */}
          <div className="rounded-xl border border-border bg-card p-4">
            <p className="mb-2 flex items-center gap-1 text-xs font-bold text-navy">
              <ImageIcon className="size-3.5" /> 옷장 <span className="font-normal text-muted-foreground">(스타일 참조)</span>
            </p>

            {/* Tabs */}
            <div className="mb-2 flex flex-wrap gap-1">
              {(Object.keys(TAB_LABELS) as WardrobeTab[]).map((t) => (
                <button
                  key={t}
                  onClick={() => setTab(t)}
                  className={cn(
                    "rounded-md border px-2 py-1 text-[11px] font-semibold",
                    tab === t ? "border-navy bg-navy text-white" : "border-border bg-white text-muted-foreground hover:text-navy"
                  )}
                >
                  {TAB_LABELS[t]} <span className={cn("ml-0.5", tab === t ? "text-white/70" : "text-muted-foreground")}>{counts[t]}</span>
                </button>
              ))}
            </div>

            {/* Search (not for upload tab) */}
            {tab !== "upload" && (
              <label className="mb-3 flex items-center gap-2 rounded-md border border-border px-2.5 py-1.5">
                <Search className="size-3.5 text-muted-foreground" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={`${TAB_LABELS[tab]} 검색...`}
                  className="w-full bg-transparent text-xs outline-none"
                />
                {search && <button onClick={() => setSearch("")}><X className="size-3 text-muted-foreground" /></button>}
              </label>
            )}

            {/* ---- Built-in ---- */}
            {tab === "builtin" && (
              <div className="grid grid-cols-2 gap-2">
                {BUILTIN_TEMPLATES.filter((t) => matchImg(t.name, t.note)).map((t) => (
                  <button
                    key={t.id}
                    onClick={() => pickImageRef({ source: "builtin", id: t.id, name: t.name, file: t.file, note: t.note })}
                    className={cn(
                      "overflow-hidden rounded-lg border text-left",
                      isRefActive("builtin", t.id) ? "border-flame ring-2 ring-flame/40" : "border-border"
                    )}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={t.file} alt={t.name} loading="lazy" decoding="async" className="aspect-video w-full object-cover" />
                    <span className="block px-2 py-1 text-[11px] font-semibold">{t.name}</span>
                  </button>
                ))}
              </div>
            )}

            {/* ---- Presenton (paginated) ---- */}
            {tab === "presenton" && (
              <PaginatedImages
                items={filteredPresenton.slice(0, page * PAGE_SIZE)}
                total={filteredPresenton.length}
                hasMore={filteredPresenton.length > page * PAGE_SIZE}
                onMore={() => setPage((p) => p + 1)}
                render={(p) => (
                  <button
                    key={p.id}
                    onClick={() => pickImageRef({ source: "presenton", id: p.id, name: p.name, file: p.file, note: `${p.category} style presentation layout` })}
                    className={cn(
                      "overflow-hidden rounded-lg border text-left",
                      isRefActive("presenton", p.id) ? "border-flame ring-2 ring-flame/40" : "border-border"
                    )}
                    title={`${p.category} / ${p.layout}`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p.file} alt={p.name} loading="lazy" decoding="async" className="aspect-video w-full bg-muted object-cover" />
                    <span className="block truncate px-2 py-1 text-[10px] font-semibold">{p.name}</span>
                  </button>
                )}
              />
            )}

            {/* ---- Brand systems ---- */}
            {tab === "brand" && (
              <PaginatedDs
                items={filteredBrand.slice(0, page * PAGE_SIZE)}
                total={filteredBrand.length}
                hasMore={filteredBrand.length > page * PAGE_SIZE}
                onMore={() => setPage((p) => p + 1)}
                selectedId={selectedDs?.id}
                onPick={setSelectedDs}
              />
            )}

            {/* ---- Magazine ---- */}
            {tab === "magazine" && (
              <PaginatedDs
                items={filteredMagazine.slice(0, page * PAGE_SIZE)}
                total={filteredMagazine.length}
                hasMore={filteredMagazine.length > page * PAGE_SIZE}
                onMore={() => setPage((p) => p + 1)}
                selectedId={selectedDs?.id}
                onPick={setSelectedDs}
              />
            )}

            {/* ---- Upload ---- */}
            {tab === "upload" && (
              <div>
                <label className="flex cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed border-border py-6 text-[11px] font-semibold text-muted-foreground hover:bg-muted">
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
                  <div className="mt-2 grid grid-cols-3 gap-2">
                    {customTemplates.map((f, i) => (
                      <div key={i} className="overflow-hidden rounded-md border border-flame ring-2 ring-flame/40">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={URL.createObjectURL(f)} alt={f.name} className="aspect-video w-full object-cover" />
                      </div>
                    ))}
                  </div>
                )}
                {customTemplates.length > 0 && (
                  <p className="mt-2 flex items-center gap-1 text-[11px] text-flame">
                    업로드 {customTemplates.length}장 사용 중
                    <button onClick={() => setCustomTemplates([])}><X className="size-3" /></button>
                  </p>
                )}
              </div>
            )}

            {/* Selection summary */}
            <div className="mt-3 space-y-1.5 border-t border-border pt-3 text-[11px]">
              <p className="flex items-center gap-1.5 text-muted-foreground">
                <ImageIcon className="size-3" /> 이미지 참조:
                <span className="font-semibold text-navy">
                  {customTemplates.length > 0 ? `업로드 ${customTemplates.length}장` : selectedRef.name}
                </span>
              </p>
              {selectedDs && (
                <p className="flex items-center gap-1.5 text-muted-foreground">
                  <Palette className="size-3" /> 브랜드 시스템:
                  <span className="font-semibold text-navy">{selectedDs.name}</span>
                  <span className="flex gap-0.5">
                    {(["primary", "accent", "bg", "text", "muted"] as const).map((k) => (
                      <span key={k} className="inline-block size-3 rounded-sm border border-border" style={{ background: selectedDs.palette[k] }} />
                    ))}
                  </span>
                  <button onClick={() => setSelectedDs(null)} className="ml-auto"><X className="size-3" /></button>
                </p>
              )}
              {selectedDs && (
                <p className="text-[10px] text-muted-foreground">↳ 브랜드/매거진 토큰은 HTML 모드(다음 단계)에서 편집형 슬라이드에 적용됩니다.</p>
              )}
            </div>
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
            {/* 슬라이드 장수 옵션 */}
            <div className="mt-2 flex items-center gap-2">
              <span className="text-[11px] font-semibold text-muted-foreground">장수</span>
              <div className="flex overflow-hidden rounded-md border border-border">
                {SLIDE_COUNTS.map((c, i) => (
                  <button
                    key={String(c)}
                    onClick={() => setSlideCount(c)}
                    className={cn(
                      "px-2.5 py-1 text-[11px] font-semibold",
                      i > 0 && "border-l border-border",
                      slideCount === c ? "bg-navy text-white" : "bg-white text-muted-foreground hover:text-navy"
                    )}
                  >
                    {slideCountLabel(c)}
                  </button>
                ))}
              </div>
              {slideCount !== "auto" && (
                <span className="text-[10px] text-muted-foreground">AI가 {slideCount}장으로 재구성</span>
              )}
            </div>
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
            onClick={mode === "html" ? runHtmlAll : runAll}
            disabled={running}
            className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-flame py-3 text-sm font-black text-white shadow-lg shadow-flame/30 transition hover:bg-[#ff6d3f] disabled:opacity-60"
          >
            {running ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
            {outlining
              ? `아웃라인 재구성 중... (${slideCount}장)`
              : running
                ? "생성 중..."
                : mode === "html"
                  ? htmlSkill === "3d" ? "3D 아키텍처 생성" : `HTML 슬라이드 ${slideCount === "auto" ? parseSlides().length : slideCount}장 생성`
                  : `슬라이드 ${slideCount === "auto" ? parseSlides().length : slideCount}장 생성`}
          </button>
          {globalError && <p className="text-xs font-semibold text-red-600">{globalError}</p>}
        </section>

        {/* Right: results */}
        <section>
          <div className="mb-3 flex items-center justify-between">
            <p className="text-sm font-bold text-navy">
              생성 결과 {mode === "image"
                ? doneSlides.length > 0 && <span className="text-muted-foreground">· {doneSlides.length}/{slides.length}장 완료</span>
                : doneHtml.length > 0 && <span className="text-muted-foreground">· {doneHtml.length}/{htmlItems.length}장 완료</span>}
            </p>
            <div className="flex flex-wrap gap-2">
              {workspaceHasResult && (
                <button
                  onClick={saveProject}
                  className="inline-flex items-center gap-1.5 rounded-md bg-flame px-3 py-1.5 text-xs font-black text-white hover:bg-[#ff6d3f]"
                >
                  <Save className="size-3.5" /> 저장하기
                </button>
              )}
              {mode === "image" ? (
                <>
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
                </>
              ) : (
                <>
                  <button
                    onClick={downloadHtml}
                    disabled={doneHtml.length === 0}
                    title={htmlSkill === "3d" ? "인터랙티브 3D를 그대로 담은 HTML 파일" : "키보드 좌우로 넘기는 단일 HTML 덱"}
                    className="inline-flex items-center gap-1.5 rounded-md bg-gold px-3 py-1.5 text-xs font-bold text-navy disabled:opacity-40"
                  >
                    <Download className="size-3.5" /> HTML 다운로드
                  </button>
                  {htmlSkill !== "3d" && (
                    <button
                      onClick={exportHtmlPdf}
                      disabled={doneHtml.length === 0 || pdfBusy}
                      className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-3 py-1.5 text-xs font-bold disabled:opacity-40"
                    >
                      {pdfBusy ? <Loader2 className="size-3.5 animate-spin" /> : <Download className="size-3.5" />} PDF
                    </button>
                  )}
                  <button
                    disabled
                    title="3단계 편집형 PPT 변환 서버 연동(T6) 예정"
                    className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-3 py-1.5 text-xs font-bold opacity-40"
                  >
                    <Presentation className="size-3.5" /> 편집형 PPT (T6)
                  </button>
                </>
              )}
            </div>
          </div>

          {mode === "html" ? (
            htmlItems.length === 0 ? (
              <div className="grid h-72 place-items-center rounded-xl border border-dashed border-border bg-card/50 text-sm text-muted-foreground">
                {htmlSkill === "3d" ? "콘텐츠를 준비한 뒤 3D 아키텍처를 생성하세요" : "콘텐츠를 준비한 뒤 HTML 슬라이드를 생성하세요"}
              </div>
            ) : (
              <>
                {/* Tweaks 슬라이더 — accent/bg/ink/muted 실시간 반영 (deck/magazine) */}
                {tweaks && htmlSkill !== "3d" && (
                  <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-border bg-card px-4 py-3">
                    <span className="flex items-center gap-1 text-xs font-bold text-navy"><Palette className="size-3.5" /> Tweaks</span>
                    {(["accent", "bg", "ink", "muted"] as (keyof Tweaks)[]).map((k) => (
                      <label key={k} className="flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground">
                        {k}
                        <input
                          type="color"
                          value={tweaks[k]}
                          onChange={(e) => setTweaks((prev) => (prev ? { ...prev, [k]: e.target.value } : prev))}
                          className="size-6 cursor-pointer rounded border border-border bg-transparent p-0"
                        />
                      </label>
                    ))}
                    <button
                      onClick={() => { const t = styleTokensForHtml(); setTweaks({ accent: t.palette.accent, bg: t.palette.bg, ink: t.palette.text, muted: t.palette.muted }); }}
                      className="ml-auto rounded border border-border px-2 py-1 text-[10px] font-semibold hover:bg-muted"
                    >
                      초기화
                    </button>
                  </div>
                )}
                {/* 3D PDF 안내 (인터랙티브 → HTML 권장) */}
                {htmlSkill === "3d" && (
                  <div className="mb-4 rounded-xl border border-gold/50 bg-gold/10 px-4 py-2.5 text-[11px] leading-relaxed text-navy">
                    3D 슬라이드는 PDF에서 정지 화면으로 저장됩니다. 인터랙티브 효과(드래그 회전·휠 확대)는 <b>HTML 다운로드</b>를 이용하세요.
                  </div>
                )}
              <div className={cn("grid gap-4", htmlSkill === "3d" ? "grid-cols-1" : "sm:grid-cols-2")}>
                {htmlItems.map((s) => (
                  <div key={s.no} className="overflow-hidden rounded-xl border border-border bg-card">
                    <div className="relative aspect-video bg-muted">
                      {s.status === "generating" && (
                        <div className="absolute inset-0 z-10 grid place-items-center bg-card/60">
                          <Loader2 className="size-6 animate-spin text-flame" />
                        </div>
                      )}
                      {s.html && <HtmlSlidePreview html={s.html} interactive={htmlSkill === "3d"} tweaks={tweaks} />}
                      {s.status === "error" && (
                        <div className="absolute inset-0 grid place-items-center p-4 text-center text-xs font-semibold text-red-600">
                          {s.error}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-2 px-3 py-2">
                      <p className="truncate text-xs font-bold">{s.no}. {s.title}</p>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          onClick={() => downloadItemHtml(s)}
                          disabled={!s.html}
                          title={htmlSkill === "3d" ? "3D HTML 다운로드 (인터랙티브)" : "이 슬라이드 HTML 다운로드"}
                          className="inline-flex items-center gap-1 rounded border border-border px-2 py-1 text-[11px] font-semibold hover:bg-muted disabled:opacity-40"
                        >
                          <Download className="size-3" /> HTML
                        </button>
                        <button
                          onClick={() => { setHtmlRefineTarget(s.no); setRefineText(""); }}
                          disabled={s.status === "generating" || running}
                          className="inline-flex items-center gap-1 rounded border border-border px-2 py-1 text-[11px] font-semibold hover:bg-muted disabled:opacity-40"
                        >
                          <RefreshCw className="size-3" /> 수정 재생성
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              </>
            )
          ) : slides.length === 0 ? (
            <div className="grid h-72 place-items-center rounded-xl border border-dashed border-border bg-card/50 text-sm text-muted-foreground">
              옷장에서 스타일을 고르고 콘텐츠를 준비한 뒤 생성 버튼을 눌러주세요
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {slides.map((s) => {
                const revs = withRevisions(s);
                const revIdx = Math.max(0, revs.findIndex((r) => r.imageUrl === s.imageUrl));
                const activeRev = revs[revIdx];
                const busy = s.status === "generating" || running;
                return (
                <div key={s.no} className="overflow-hidden rounded-xl border border-border bg-card">
                  <div className="relative aspect-video bg-muted">
                    {s.status === "generating" && (
                      <div className="absolute inset-0 z-10 grid place-items-center bg-card/50">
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
                    {/* 수정 이력 네비게이션 (이전 버전 보기 / 롤백) */}
                    {revs.length > 1 && s.status !== "generating" && (
                      <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-black/45 px-2 py-1 text-[10px] font-semibold text-white">
                        <button onClick={() => navigateRevision(s.no, -1)} className="rounded px-1.5 py-0.5 hover:bg-white/20" title="이전 버전">‹</button>
                        <span>{activeRev?.label} · {revIdx + 1}/{revs.length}</span>
                        <button onClick={() => navigateRevision(s.no, 1)} className="rounded px-1.5 py-0.5 hover:bg-white/20" title="다음 버전">›</button>
                      </div>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-2 px-3 py-2">
                    <p className="truncate text-xs font-bold">
                      {s.no}. {s.title}
                    </p>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        onClick={() => openRefine(s.no, "edit")}
                        disabled={busy || !s.imageUrl}
                        title="현재 이미지를 기반으로 요청 부분만 편집"
                        className="inline-flex items-center gap-1 rounded bg-flame px-2 py-1 text-[11px] font-bold text-white hover:bg-[#ff6d3f] disabled:opacity-40"
                      >
                        <Wand2 className="size-3" /> 정밀 수정
                      </button>
                      <button
                        onClick={() => openRefine(s.no, "regen")}
                        disabled={busy}
                        title="템플릿을 참조해 처음부터 다시 생성"
                        className="inline-flex items-center gap-1 rounded border border-border px-2 py-1 text-[11px] font-semibold hover:bg-muted disabled:opacity-40"
                      >
                        <RefreshCw className="size-3" /> 다시 생성
                      </button>
                    </div>
                  </div>
                  {s.notice && <p className="border-t border-border px-3 py-1.5 text-[10px] text-muted-foreground">{s.notice}</p>}
                </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
        </div>{/* /제작실 래퍼 */}
      </main>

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

      {/* Refine dialog (이미지 모드) */}
      {refineTarget != null && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onClick={() => setRefineTarget(null)}>
          <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-1 flex items-center gap-2">
              <span className={cn(
                "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold",
                refineMethod === "edit" ? "bg-flame/15 text-flame" : "bg-navy/10 text-navy"
              )}>
                {refineMethod === "edit" ? <><Wand2 className="size-3" /> 정밀 수정</> : <><RefreshCw className="size-3" /> 다시 생성</>}
              </span>
              <p className="text-sm font-black text-navy">{refineTarget}번 슬라이드</p>
            </div>
            <p className="mb-3 text-[11px] text-muted-foreground">
              {refineMethod === "edit"
                ? "현재 이미지를 그대로 두고 요청한 부분만 편집합니다 (원본 유지)."
                : "선택한 템플릿을 참조해 슬라이드를 처음부터 다시 생성합니다."}
            </p>
            <textarea
              value={refineText}
              onChange={(e) => setRefineText(e.target.value)}
              rows={3}
              placeholder={refineMethod === "edit" ? "예: 제목만 '2025 전략'으로 바꿔줘, 배경은 그대로" : "예: 제목을 더 크게, 배경을 밝게"}
              className="mb-3 w-full rounded-md border border-border px-3 py-2 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button onClick={() => setRefineTarget(null)} className="rounded-md border border-border px-4 py-2 text-xs font-bold">
                취소
              </button>
              <button onClick={applyRefine} className="rounded-md bg-flame px-4 py-2 text-xs font-bold text-white">
                {refineMethod === "edit" ? "정밀 수정 적용" : "다시 생성"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* HTML Refine dialog */}
      {htmlRefineTarget != null && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onClick={() => setHtmlRefineTarget(null)}>
          <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <p className="mb-3 text-sm font-black text-navy">{htmlRefineTarget}번 {htmlSkill === "3d" ? "아키텍처" : "슬라이드"} 수정 요청</p>
            <textarea
              value={refineText}
              onChange={(e) => setRefineText(e.target.value)}
              rows={3}
              placeholder={htmlSkill === "3d" ? "예: 라우터를 중심 허브로, 위기 노드 추가" : "예: 제목을 더 크게, 2단 레이아웃으로"}
              className="mb-3 w-full rounded-md border border-border px-3 py-2 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button onClick={() => setHtmlRefineTarget(null)} className="rounded-md border border-border px-4 py-2 text-xs font-bold">
                취소
              </button>
              <button onClick={refineHtmlOne} className="rounded-md bg-flame px-4 py-2 text-xs font-bold text-white">
                재생성
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 삭제 확인 다이얼로그 (안전장치) */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onClick={() => setConfirmDelete(null)}>
          <div className="w-full max-w-sm rounded-xl bg-white p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <p className="mb-2 text-sm font-black text-navy">작품을 삭제할까요?</p>
            <p className="mb-4 text-xs text-muted-foreground">「{confirmDelete.title}」을(를) 삭제하면 되돌릴 수 없습니다.</p>
            <div className="flex justify-end gap-2">
              <button onClick={() => setConfirmDelete(null)} className="rounded-md border border-border px-4 py-2 text-xs font-bold">취소</button>
              <button onClick={confirmDeleteProject} className="rounded-md bg-red-600 px-4 py-2 text-xs font-bold text-white">삭제</button>
            </div>
          </div>
        </div>
      )}

      {/* 토스트 */}
      {toast && (
        <div className="fixed bottom-5 left-1/2 z-[60] max-w-lg -translate-x-1/2 rounded-lg bg-navy px-4 py-3 text-center text-xs font-semibold text-white shadow-2xl">
          {toast}
        </div>
      )}
    </div>
  );
}

// Tweaks 리스너 — sandbox iframe 안에서 postMessage로 CSS 커스텀 프로퍼티를 실시간 반영.
// Adapted 발상: open-codesign packages/runtime tweaks-bridge (MIT).
const TWEAK_LISTENER = `<script>addEventListener('message',function(e){var d=e.data;if(d&&d.t==='pxtweak'){var s=document.getElementById('slide')||document.documentElement;for(var k in d.v){s.style.setProperty(k,d.v[k]);}}});</script>`;

export type Tweaks = { accent: string; bg: string; ink: string; muted: string };
const tweakVars = (t: Tweaks) => ({ "--accent": t.accent, "--bg": t.bg, "--ink": t.ink, "--muted": t.muted });

// deck/magazine LLM HTML 정제 — 스크립트/이벤트핸들러/javascript: 제거.
// iframe은 allow-scripts지만 LLM 스크립트를 없애 우리 신뢰 리스너만 실행되게 한다(인젝션 방어).
function sanitizeSlideFragment(html: string): string {
  return html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<\/?(?:iframe|object|embed|form|link|meta|base)\b[^>]*>/gi, "")
    .replace(/\son\w+\s*=\s*"[^"]*"/gi, "")
    .replace(/\son\w+\s*=\s*'[^']*'/gi, "")
    .replace(/\son\w+\s*=\s*[^\s>]+/gi, "")
    .replace(/(href|src)\s*=\s*(["'])\s*javascript:[^"']*\2/gi, '$1="#"')
    // CSS 원격 요청/외부 로드 차단 (@import, 외부 url(), IE expression)
    .replace(/@import[^;]*;?/gi, "")
    .replace(/url\(\s*['"]?\s*https?:\/\/[^)]*\)/gi, "url()")
    .replace(/expression\s*\([^)]*\)/gi, "");
}

// CSS 값으로 안전한 색만 허용 (커스텀 프로퍼티 주입 시 브레이크아웃 방지)
function cssColor(v: string): string {
  const t = String(v || "").trim();
  return /^#[0-9a-fA-F]{3,8}$|^(?:rgb|hsl)a?\([0-9.,%\s/]+\)$|^[a-zA-Z]{3,20}$/.test(t) ? t : "#000000";
}

function escapeHtml(s: string): string {
  return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" } as Record<string, string>)[c]);
}

// 클라이언트 다운로드: Blob → objectURL → a[download] 클릭
function downloadBlob(content: string, filename: string, mime = "text/html") {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function sanitizeFileName(s: string): string {
  return (s || "phoenix-slides").replace(/[\\/:*?"<>|]+/g, "_").replace(/\s+/g, " ").trim() || "phoenix-slides";
}

// deck/magazine 슬라이드 조각들을 키보드 좌우 내비게이션이 있는 단일 자기완결 HTML로 병합
function buildDeckHtml(fragments: string[], tweaks: Tweaks | null, title: string): string {
  const tweakStyle = tweaks
    ? `.pslide{--accent:${cssColor(tweaks.accent)};--bg:${cssColor(tweaks.bg)};--ink:${cssColor(tweaks.ink)};--muted:${cssColor(tweaks.muted)}}`
    : "";
  // 조각별 중복 id="slide" 제거 → 공용 class="pslide"로 리맵(유효 HTML + 페이지 균일 스타일)
  const remap = (frag: string) =>
    sanitizeSlideFragment(frag).replace(/id=(["'])slide\1/g, 'class="pslide"').replace(/#slide\b/g, ".pslide");
  const pages = fragments
    .map((frag, i) => `<div class="page${i === 0 ? " active" : ""}">${remap(frag)}</div>`)
    .join("\n");
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(title)}</title>
<style>
html,body{margin:0;height:100%;background:#0b1020;overflow:hidden;font-family:system-ui,sans-serif}
.stage{position:fixed;inset:0;display:grid;place-items:center}
.page{display:none;width:1280px;height:720px}
.page.active{display:block}
.pslide{box-shadow:0 24px 70px rgba(0,0,0,.55);border-radius:8px}
${tweakStyle}
.hud{position:fixed;bottom:16px;left:50%;transform:translateX(-50%);font:600 12px system-ui;color:#fff;background:rgba(0,0,0,.5);padding:7px 14px;border-radius:999px;user-select:none}
.hud b{color:#C9A84C}
.nav{position:fixed;top:50%;transform:translateY(-50%);width:44px;height:44px;border:0;border-radius:50%;background:rgba(0,0,0,.4);color:#fff;font-size:22px;cursor:pointer;z-index:5}
#prev{left:16px}#next{right:16px}
</style></head><body>
<div class="stage">${pages}</div>
<button class="nav" id="prev" aria-label="이전">‹</button>
<button class="nav" id="next" aria-label="다음">›</button>
<div class="hud">← → 넘기기 · <b><span id="cur">1</span> / ${fragments.length}</b></div>
<script>
(function(){
  var pages=[].slice.call(document.querySelectorAll('.page'));var i=0;
  function fit(){var s=Math.min(innerWidth/1280,innerHeight/720)*0.9;pages.forEach(function(p){p.style.transform='scale('+s+')';p.style.transformOrigin='center center';});}
  function show(n){i=(n+pages.length)%pages.length;pages.forEach(function(p,k){p.classList.toggle('active',k===i);});document.getElementById('cur').textContent=i+1;}
  document.getElementById('prev').addEventListener('click',function(){show(i-1);});
  document.getElementById('next').addEventListener('click',function(){show(i+1);});
  addEventListener('keydown',function(e){if(e.key==='ArrowRight')show(i+1);if(e.key==='ArrowLeft')show(i-1);});
  addEventListener('resize',fit);fit();show(0);
})();
</script></body></html>`;
}

// 모드B HTML 결과 프리뷰 — 1280x720 슬라이드를 컨테이너 폭에 맞춰 스케일한 sandbox iframe.
function HtmlSlidePreview({ html, interactive, tweaks }: { html: string; interactive?: boolean; tweaks?: Tweaks | null }) {
  const wrapRef = React.useRef<HTMLDivElement>(null);
  const frameRef = React.useRef<HTMLIFrameElement>(null);
  const [scale, setScale] = React.useState(0.25);
  React.useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const update = () => setScale(el.clientWidth / 1280);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const postTweaks = React.useCallback(() => {
    if (!tweaks || interactive) return;
    frameRef.current?.contentWindow?.postMessage({ t: "pxtweak", v: tweakVars(tweaks) }, "*");
  }, [tweaks, interactive]);
  // Tweaks 변경 시 실시간 주입
  React.useEffect(() => { postTweaks(); }, [postTweaks]);

  const isDoc = /^\s*<!doctype|^\s*<html/i.test(html);
  // 3d(interactive)는 신뢰된 프레임워크 전체 문서 → 그대로. deck/magazine 조각은 정제 후 신뢰 리스너만 주입.
  const doc = isDoc
    ? html
    : `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;padding:0;background:transparent}</style></head><body>${sanitizeSlideFragment(html)}${TWEAK_LISTENER}</body></html>`;
  return (
    <div ref={wrapRef} className="absolute inset-0 overflow-hidden">
      <iframe
        ref={frameRef}
        title="slide-preview"
        srcDoc={doc}
        sandbox="allow-scripts"
        scrolling="no"
        onLoad={postTweaks}
        style={{
          width: 1280,
          height: 720,
          border: 0,
          transform: `scale(${scale})`,
          transformOrigin: "top left",
          pointerEvents: interactive ? "auto" : "none"
        }}
      />
    </div>
  );
}

// 이미지 그리드 + "더 보기" 페이지네이션
function PaginatedImages<T extends { id: string }>({
  items,
  total,
  hasMore,
  onMore,
  render
}: {
  items: T[];
  total: number;
  hasMore: boolean;
  onMore: () => void;
  render: (item: T) => React.ReactNode;
}) {
  if (total === 0) return <p className="py-6 text-center text-[11px] text-muted-foreground">검색 결과가 없습니다</p>;
  // 내부 스크롤 컨테이너를 두지 않는다 — native loading="lazy"가 페이지 뷰포트 기준으로
  // 동작하도록 하여 화면 밖 썸네일은 스크롤 전까지 로드하지 않음(Lighthouse 최적화).
  return (
    <div>
      <div className="grid grid-cols-2 gap-2">
        {items.map(render)}
      </div>
      <div className="mt-2 flex items-center justify-between text-[10px] text-muted-foreground">
        <span>{items.length} / {total}</span>
        {hasMore && (
          <button onClick={onMore} className="rounded border border-border px-2 py-1 font-semibold hover:bg-muted">더 보기</button>
        )}
      </div>
    </div>
  );
}

// design-system 스와치 카드 그리드
function PaginatedDs({
  items,
  total,
  hasMore,
  onMore,
  selectedId,
  onPick
}: {
  items: DesignSystem[];
  total: number;
  hasMore: boolean;
  onMore: () => void;
  selectedId?: string;
  onPick: (d: DesignSystem) => void;
}) {
  if (total === 0) return <p className="py-6 text-center text-[11px] text-muted-foreground">검색 결과가 없습니다</p>;
  return (
    <div>
      <div className="grid grid-cols-2 gap-2">
        {items.map((d) => (
          <button
            key={d.id}
            onClick={() => onPick(d)}
            className={cn(
              "overflow-hidden rounded-lg border text-left",
              selectedId === d.id ? "border-flame ring-2 ring-flame/40" : "border-border"
            )}
            title={`${d.name} · ${d.source}`}
          >
            <div className="flex h-9">
              {(["primary", "accent", "bg", "text", "muted"] as const).map((k) => (
                <span key={k} className="flex-1" style={{ background: d.palette[k] }} />
              ))}
            </div>
            <div className="px-2 py-1">
              <span className="block truncate text-[11px] font-semibold">{d.name}</span>
              <span className="block truncate text-[9px] text-muted-foreground">{d.typography.title}</span>
            </div>
          </button>
        ))}
      </div>
      <div className="mt-2 flex items-center justify-between text-[10px] text-muted-foreground">
        <span>{items.length} / {total}</span>
        {hasMore && (
          <button onClick={onMore} className="rounded border border-border px-2 py-1 font-semibold hover:bg-muted">더 보기</button>
        )}
      </div>
    </div>
  );
}

// ---- 홈보드 (dashboard) ----
function projectThumb(p: Project): string | null {
  if (p.mode === "image") return p.slides.find((s) => s.imageUrl)?.imageUrl || null;
  return null; // HTML 프로젝트는 이미지 썸네일 대신 스킬 라벨 카드
}

function DashboardView({
  projects, onNew, onOpen, renamingId, renameText, setRenameText, onRenameStart, onRenameCommit, onRenameCancel, onDelete
}: {
  projects: Project[];
  onNew: () => void;
  onOpen: (p: Project) => void;
  renamingId: string | null;
  renameText: string;
  setRenameText: (v: string) => void;
  onRenameStart: (p: Project) => void;
  onRenameCommit: (id: string, title: string) => void;
  onRenameCancel: () => void;
  onDelete: (p: Project) => void;
}) {
  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-black text-navy">홈보드 <span className="text-xs font-normal text-muted-foreground">최근 작업</span></h2>
          <p className="mt-0.5 text-xs text-muted-foreground">저장한 작품을 다시 열거나 새 작품을 시작하세요.</p>
        </div>
        <button onClick={onNew} className="inline-flex items-center gap-1.5 rounded-md bg-flame px-3.5 py-2 text-xs font-black text-white hover:bg-[#ff6d3f]">
          <Plus className="size-4" /> 새 작품 만들기
        </button>
      </div>

      {projects.length === 0 ? (
        <div className="grid h-64 place-items-center rounded-xl border border-dashed border-border bg-card/50 text-center text-sm text-muted-foreground">
          <div>
            <p>아직 저장된 작품이 없습니다.</p>
            <button onClick={onNew} className="mt-3 rounded-md bg-navy px-4 py-2 text-xs font-bold text-white">첫 작품 만들기</button>
          </div>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((p) => {
            const thumb = projectThumb(p);
            return (
              <div key={p.id} className="group overflow-hidden rounded-xl border border-border bg-card">
                <button onClick={() => onOpen(p)} className="block w-full text-left" title="제작실에서 열기">
                  <div className="relative flex aspect-video items-center justify-center bg-muted">
                    {thumb ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={thumb} alt={p.title} className="h-full w-full object-cover" />
                    ) : (
                      <span className="rounded-md bg-navy/90 px-3 py-1.5 text-[11px] font-bold text-white">
                        {p.mode === "html" ? `HTML · ${p.skill === "3d" ? "3D" : p.skill}` : "이미지"}
                      </span>
                    )}
                    <span className={cn("absolute left-2 top-2 rounded-full px-2 py-0.5 text-[10px] font-bold", p.status === "저장됨" ? "bg-blue-100 text-blue-700" : "bg-amber-100 text-amber-700")}>{p.status}</span>
                  </div>
                </button>
                <div className="flex items-center justify-between gap-2 px-3 py-2">
                  <div className="min-w-0 flex-1">
                    {renamingId === p.id ? (
                      <input
                        autoFocus
                        value={renameText}
                        onChange={(e) => setRenameText(e.target.value)}
                        onKeyDown={(e) => { if (e.key === "Enter") onRenameCommit(p.id, renameText); if (e.key === "Escape") onRenameCancel(); }}
                        onBlur={() => onRenameCommit(p.id, renameText)}
                        className="w-full rounded border border-flame px-1.5 py-0.5 text-xs font-bold outline-none"
                      />
                    ) : (
                      <p className="truncate text-xs font-bold text-navy">{p.title}</p>
                    )}
                    <p className="mt-0.5 truncate text-[10px] text-muted-foreground">{new Date(p.savedAt).toLocaleString("ko-KR")}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button onClick={() => onRenameStart(p)} title="제목 수정" className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-navy"><Pencil className="size-3.5" /></button>
                    <button onClick={() => onDelete(p)} title="삭제" className="rounded p-1 text-muted-foreground hover:bg-red-50 hover:text-red-600"><Trash2 className="size-3.5" /></button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ---- 결과함 (results) — 저장 작품 갤러리 + 내보내기 ----
function ResultsView({
  mode, skill, deckTitle, projectStatus, hasResult, doneSlides, doneHtml, tweaks, onExportPdf, onExportPptx, onExportHtmlPdf, onDownloadHtml, onEdit, pdfBusy
}: {
  mode: "image" | "html";
  skill: HtmlSkill;
  deckTitle: string;
  projectStatus: ProjectStatus;
  hasResult: boolean;
  doneSlides: SlideItem[];
  doneHtml: HtmlItem[];
  tweaks: Tweaks | null;
  onExportPdf: () => void;
  onExportPptx: () => void;
  onExportHtmlPdf: () => void;
  onDownloadHtml: () => void;
  onEdit: () => void;
  pdfBusy: boolean;
}) {
  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-black text-navy">결과함 <span className="text-xs font-normal text-muted-foreground">{deckTitle}</span></h2>
          <p className="mt-0.5 text-xs text-muted-foreground">완성된 작품 미리보기 · 내보내기 {projectStatus === "저장됨" ? "(저장됨)" : ""}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={onEdit} className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-3 py-1.5 text-xs font-bold hover:bg-muted"><Wand2 className="size-3.5" /> 제작실에서 수정</button>
          {mode === "image" ? (
            <>
              <button onClick={onExportPdf} disabled={doneSlides.length === 0} className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-3 py-1.5 text-xs font-bold disabled:opacity-40"><Download className="size-3.5" /> PDF</button>
              <button onClick={onExportPptx} disabled={doneSlides.length === 0} className="inline-flex items-center gap-1.5 rounded-md bg-navy px-3 py-1.5 text-xs font-bold text-white disabled:opacity-40"><Presentation className="size-3.5" /> PPTX</button>
            </>
          ) : (
            <>
              <button onClick={onDownloadHtml} disabled={doneHtml.length === 0} className="inline-flex items-center gap-1.5 rounded-md bg-gold px-3 py-1.5 text-xs font-bold text-navy disabled:opacity-40"><Download className="size-3.5" /> HTML</button>
              {skill !== "3d" && (
                <button onClick={onExportHtmlPdf} disabled={doneHtml.length === 0 || pdfBusy} className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-3 py-1.5 text-xs font-bold disabled:opacity-40">{pdfBusy ? <Loader2 className="size-3.5 animate-spin" /> : <Download className="size-3.5" />} PDF</button>
              )}
            </>
          )}
        </div>
      </div>

      {!hasResult ? (
        <div className="grid h-64 place-items-center rounded-xl border border-dashed border-border bg-card/50 text-sm text-muted-foreground">
          저장된 결과가 없습니다. 제작실에서 슬라이드를 생성·저장하세요.
        </div>
      ) : mode === "image" ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {doneSlides.map((s) => (
            <div key={s.no} className="overflow-hidden rounded-xl border border-border bg-card">
              <div className="aspect-video bg-muted">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={s.imageUrl} alt={s.title} className="h-full w-full object-cover" />
              </div>
              <p className="truncate px-3 py-2 text-xs font-bold">{s.no}. {s.title}</p>
            </div>
          ))}
        </div>
      ) : (
        <div className={cn("grid gap-4", skill === "3d" ? "grid-cols-1" : "sm:grid-cols-2")}>
          {doneHtml.map((s) => (
            <div key={s.no} className="overflow-hidden rounded-xl border border-border bg-card">
              <div className="relative aspect-video bg-muted">
                {s.html && <HtmlSlidePreview html={s.html} interactive={skill === "3d"} tweaks={tweaks} />}
              </div>
              <p className="truncate px-3 py-2 text-xs font-bold">{s.no}. {s.title}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
