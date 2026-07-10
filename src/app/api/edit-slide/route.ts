// Adapted from phoenix-detail-page (참조) src/app/api/edit-section/route.ts
// 기존 생성된 슬라이드 이미지를 입력으로 첨부하고 수정 요청 텍스트를 적용하는 이미지 편집 라우트.
// BYOK 동일 · openai images/edits(스트리밍) + google inlineData · high→medium 폴백 · 품질별 타임아웃.
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 800;

const OPENAI_IMAGE_MODEL = process.env.OPENAI_IMAGE_MODEL || "gpt-image-2";
const OPENAI_IMAGE_SIZE = process.env.OPENAI_IMAGE_SIZE || "1536x1024";
const OPENAI_IMAGE_QUALITY = process.env.OPENAI_IMAGE_QUALITY || "high";
const OPENAI_IMAGE_FALLBACK_QUALITY = process.env.OPENAI_FALLBACK_QUALITY || "medium";
const OPENAI_IMAGE_PARTIAL_IMAGES = process.env.OPENAI_IMAGE_PARTIAL_IMAGES || "1";
const OPENAI_IMAGE_HIGH_TIMEOUT_MS = Number(process.env.OPENAI_IMAGE_HIGH_TIMEOUT_MS || 420000);
const OPENAI_IMAGE_FALLBACK_TIMEOUT_MS = Number(process.env.OPENAI_IMAGE_FALLBACK_TIMEOUT_MS || 240000);
const GOOGLE_IMAGE_TIMEOUT_MS = Number(process.env.GOOGLE_IMAGE_TIMEOUT_MS || 240000);
const GOOGLE_IMAGE_MODEL = process.env.GOOGLE_IMAGE_MODEL || "gemini-3.1-flash-image-preview";

type Provider = "openai" | "google";
type InputImage = { mimeType: string; buffer: Buffer };
type EditedImage = { mimeType: string; buffer: Buffer; notice?: string };

export async function POST(request: NextRequest) {
  try {
    const form = await request.formData();
    const provider: Provider = String(form.get("provider") || "openai") === "google" ? "google" : "openai";
    const openaiKey = String(form.get("openaiKey") || "");
    const googleKey = String(form.get("googleKey") || "");
    const apiKey = provider === "google" ? googleKey : openaiKey;
    const requestText = String(form.get("request") || "");
    const image = await readInputImage(form);

    if (!apiKey) {
      return NextResponse.json(
        { error: provider === "google" ? "Google Gemini API 키를 설정에서 입력해주세요." : "OpenAI API 키를 설정에서 입력해주세요." },
        { status: 400 }
      );
    }
    if (!image) return NextResponse.json({ error: "수정할 슬라이드 이미지가 없습니다." }, { status: 400 });
    if (!requestText.trim()) return NextResponse.json({ error: "수정 요청사항을 입력해주세요." }, { status: 400 });

    const prompt = buildSlideEditPrompt(requestText);
    const edited = provider === "google"
      ? await editWithGoogle(apiKey, prompt, image)
      : await editWithOpenAI(apiKey, prompt, image);

    return NextResponse.json({
      image: `data:${edited.mimeType};base64,${edited.buffer.toString("base64")}`,
      notice: edited.notice || null
    });
  } catch (error) {
    const message = error instanceof Error ? humanizeProviderError(error.message) : "슬라이드 수정 중 오류가 발생했습니다.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

async function readInputImage(form: FormData): Promise<InputImage | null> {
  const file = form.get("image");
  if (file instanceof File) {
    return { mimeType: file.type || "image/png", buffer: Buffer.from(await file.arrayBuffer()) };
  }
  const dataUrl = String(form.get("imageUrl") || "");
  const m = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (m) return { mimeType: m[1], buffer: Buffer.from(m[2], "base64") };
  return null;
}

function buildSlideEditPrompt(requestText: string) {
  return [
    "너는 프레젠테이션 슬라이드 이미지 편집 디렉터다.",
    "첨부된 16:9 슬라이드 이미지를 기반으로 전체 레이아웃·색상·타이포·구도는 유지하되, 유저가 요청한 부분만 자연스럽게 편집한다.",
    `유저 수정 요청: ${requestText}`,
    "편집 규칙:",
    "- 요청과 무관한 제목·본문·수치·구성 요소는 그대로 보존한다.",
    "- 모든 한국어 텍스트는 또렷하고 정확한 맞춤법으로 유지한다. 근거 없는 가짜 수치·문구를 새로 만들지 않는다.",
    "- 슬라이드의 브랜드 톤과 스타일 일관성을 유지한다.",
    "RATIO_RULE: keep the edited image as a 16:9 landscape presentation slide.",
    "출력: 편집된 단일 슬라이드 이미지."
  ].join("\n");
}

// ---- OpenAI (images/edits, 스트리밍, high→medium 폴백) ----
async function editWithOpenAI(apiKey: string, prompt: string, image: InputImage): Promise<EditedImage> {
  try {
    return await editWithOpenAIQuality(apiKey, prompt, image, OPENAI_IMAGE_QUALITY, OPENAI_IMAGE_HIGH_TIMEOUT_MS);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (!shouldFallbackOpenAIQuality(message) || OPENAI_IMAGE_QUALITY === OPENAI_IMAGE_FALLBACK_QUALITY) throw error;
    const fallback = await editWithOpenAIQuality(apiKey, prompt, image, OPENAI_IMAGE_FALLBACK_QUALITY, OPENAI_IMAGE_FALLBACK_TIMEOUT_MS);
    return { ...fallback, notice: `high 품질 응답 지연으로 ${OPENAI_IMAGE_FALLBACK_QUALITY} 품질로 자동 전환해 편집했습니다.` };
  }
}

async function editWithOpenAIQuality(apiKey: string, prompt: string, image: InputImage, quality: string, timeoutMs: number): Promise<EditedImage> {
  const form = new FormData();
  form.append("model", OPENAI_IMAGE_MODEL);
  form.append("prompt", prompt);
  form.append("size", OPENAI_IMAGE_SIZE);
  form.append("quality", quality);
  form.append("output_format", "png");
  form.append("stream", "true");
  form.append("partial_images", OPENAI_IMAGE_PARTIAL_IMAGES);
  form.append("image[]", new Blob([new Uint8Array(image.buffer)], { type: image.mimeType }), "slide.png");

  const res = await fetchWithTimeout(
    "https://api.openai.com/v1/images/edits",
    { method: "POST", headers: { Authorization: `Bearer ${apiKey}` }, body: form },
    timeoutMs,
    `OpenAI ${quality} 품질 요청이 ${Math.round(timeoutMs / 1000)}초를 초과했습니다.`
  );
  const b64 = await readOpenAIImageResponse(res, "OpenAI 슬라이드 수정 실패");
  if (!b64) throw new Error("OpenAI 응답에 이미지 데이터가 없습니다.");
  return { mimeType: "image/png", buffer: Buffer.from(b64, "base64") };
}

// ---- Google (inlineData) ----
async function editWithGoogle(apiKey: string, prompt: string, image: InputImage): Promise<EditedImage> {
  const res = await fetchWithTimeout(
    `https://generativelanguage.googleapis.com/v1beta/models/${GOOGLE_IMAGE_MODEL}:generateContent`,
    {
      method: "POST",
      headers: { "x-goog-api-key": apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [
          { text: prompt },
          { inlineData: { mimeType: image.mimeType, data: image.buffer.toString("base64") } }
        ] }]
      })
    },
    GOOGLE_IMAGE_TIMEOUT_MS,
    "Google 이미지 수정 요청이 시간 초과되었습니다."
  );
  const data = (await res.json().catch(() => null)) as {
    candidates?: Array<{ content?: { parts?: Array<{ inlineData?: { mimeType?: string; data?: string } }> } }>;
    error?: { message?: string };
  } | null;
  if (!res.ok) throw new Error(data?.error?.message || `Google 이미지 수정 실패 (${res.status})`);
  const part = data?.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
  if (!part?.inlineData?.data) throw new Error("Google 응답에 이미지 데이터가 없습니다.");
  return { mimeType: part.inlineData.mimeType || "image/png", buffer: Buffer.from(part.inlineData.data, "base64") };
}

// ---- OpenAI 응답(스트리밍/JSON) 파서 ----
async function readOpenAIImageResponse(response: Response, fallbackMessage: string): Promise<string> {
  const contentType = response.headers.get("content-type") || "";
  if (!response.ok) {
    const text = await response.text();
    let msg = fallbackMessage;
    try { msg = JSON.parse(text)?.error?.message || fallbackMessage; } catch { msg = text.slice(0, 200) || fallbackMessage; }
    throw new Error(withRequestId(msg, response));
  }
  if (contentType.includes("text/event-stream")) return readOpenAIImageStream(response);
  const data = (await response.json().catch(() => null)) as { data?: Array<{ b64_json?: string }> } | null;
  return data?.data?.[0]?.b64_json || "";
}

async function readOpenAIImageStream(response: Response): Promise<string> {
  if (!response.body) return "";
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let finalBase64 = ""; // 완료(completed) 이벤트의 이미지만 최종으로 채택
  const consumeLine = (line: string) => {
    const trimmed = line.trim();
    if (!trimmed.startsWith("data:")) return;
    const payload = trimmed.slice(5).trim();
    if (!payload || payload === "[DONE]") return;
    try {
      const event = JSON.parse(payload);
      const type = String(event.type || "");
      const b64 = event.b64_json || event.data?.[0]?.b64_json;
      if (!b64) return;
      // partial_images 프리뷰는 keep-alive용으로만 흘려보내고 최종 결과로 쓰지 않는다.
      if (type.includes("partial")) return;
      // completed 이벤트 또는 타입 없는 단순 응답만 최종으로 채택
      if (type.includes("completed") || !type) finalBase64 = b64;
    } catch { /* SSE 메타데이터 라인 무시 */ }
  };
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() || "";
    for (const line of lines) consumeLine(line);
  }
  if (buffer) consumeLine(buffer);
  // 완료 이미지가 없으면 빈 값 → 상위에서 "이미지 데이터 없음"으로 폴백 트리거
  return finalBase64;
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs: number, timeoutMessage: string) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") throw new Error(timeoutMessage);
    if (e instanceof Error && e.name === "AbortError") throw new Error(timeoutMessage);
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

function withRequestId(message: string, response: Response) {
  const id = response.headers.get("x-request-id");
  return id ? `${message} (request_id: ${id})` : message;
}

function humanizeProviderError(message: string) {
  const n = message.toLowerCase();
  if (n.includes("incorrect api key") || n.includes("invalid_api_key")) return "API 키가 올바르지 않습니다. 설정에서 최신 키를 다시 입력해주세요.";
  if (n.includes("must be verified") && n.includes("gpt-image")) return "OpenAI 이미지 모델 사용 권한이 없습니다. 조직 인증 후 다시 시도해주세요.";
  if (n.includes("<html") || n.includes("gateway timeout") || n.includes("inactivity timeout")) return "이미지 편집 응답 시간이 초과되었습니다. 잠시 후 다시 시도해주세요.";
  return message;
}

function shouldFallbackOpenAIQuality(message: string) {
  const n = message.toLowerCase();
  if (n.includes("incorrect api key") || n.includes("invalid_api_key") || n.includes("must be verified") || n.includes("content_policy") || n.includes("invalid image") || n.includes("unsupported")) {
    return false;
  }
  return (
    n.includes("<html") || n.includes("timeout") || n.includes("timed out") || n.includes("rate limit") ||
    n.includes("server_error") || n.includes("temporarily unavailable") || n.includes("overloaded") ||
    n.includes("upstream") || n.includes("응답에 이미지 데이터가 없습니다")
  );
}
