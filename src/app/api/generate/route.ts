import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 800;

const OPENAI_IMAGE_MODEL = process.env.OPENAI_IMAGE_MODEL || "gpt-image-2";
const OPENAI_IMAGE_SIZE = process.env.OPENAI_IMAGE_SIZE || "1536x1024";
const OPENAI_IMAGE_QUALITY = process.env.OPENAI_IMAGE_QUALITY || "high";
const OPENAI_FALLBACK_QUALITY = process.env.OPENAI_FALLBACK_QUALITY || "medium";
const GOOGLE_IMAGE_MODEL = process.env.GOOGLE_IMAGE_MODEL || "gemini-3.1-flash-image-preview";
const MAX_REFERENCE_IMAGES = 4;
// OpenAI 품질 단계별 시간 예산 (합계 최대 660s < maxDuration 800). env로 교체 가능.
const OPENAI_IMAGE_HIGH_TIMEOUT_MS = Number(process.env.OPENAI_IMAGE_HIGH_TIMEOUT_MS || 420000);
const OPENAI_IMAGE_FALLBACK_TIMEOUT_MS = Number(process.env.OPENAI_IMAGE_FALLBACK_TIMEOUT_MS || 240000);
// Google(Nano Banana)은 단일 호출·빠름 → 별도 타임아웃(OpenAI 예산과 분리)
const GOOGLE_IMAGE_TIMEOUT_MS = Number(process.env.GOOGLE_IMAGE_TIMEOUT_MS || 240000);

type Ref = { name: string; mimeType: string; buffer: Buffer };

export async function POST(request: NextRequest) {
  try {
    const form = await request.formData();
    const prompt = String(form.get("prompt") || "");
    const provider = String(form.get("provider") || "openai") === "google" ? "google" : "openai";
    const openaiKey = String(form.get("openaiKey") || "");
    const googleKey = String(form.get("googleKey") || "");
    const apiKey = provider === "google" ? googleKey : openaiKey;

    if (!apiKey) {
      return NextResponse.json(
        { error: provider === "google" ? "Google Gemini API 키를 설정에서 입력해주세요." : "OpenAI API 키를 설정에서 입력해주세요." },
        { status: 400 }
      );
    }
    if (!prompt) return NextResponse.json({ error: "프롬프트가 비어 있습니다." }, { status: 400 });

    const refs: Ref[] = [];
    for (const f of form.getAll("templates")) {
      if (f instanceof File && refs.length < MAX_REFERENCE_IMAGES) {
        refs.push({ name: f.name, mimeType: f.type || "image/png", buffer: Buffer.from(await f.arrayBuffer()) });
      }
    }
    if (refs.length === 0) return NextResponse.json({ error: "템플릿 참조 이미지가 없습니다." }, { status: 400 });

    const image =
      provider === "google"
        ? await generateGoogle(apiKey, prompt, refs)
        : await generateOpenAI(apiKey, prompt, refs);

    return NextResponse.json({ image: `data:${image.mimeType};base64,${image.buffer.toString("base64")}`, notice: image.notice || null });
  } catch (error) {
    const message = error instanceof Error ? error.message : "이미지 생성에 실패했습니다.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

async function generateOpenAI(apiKey: string, prompt: string, refs: Ref[]) {
  try {
    return await callOpenAI(apiKey, prompt, refs, OPENAI_IMAGE_QUALITY, OPENAI_IMAGE_HIGH_TIMEOUT_MS);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (OPENAI_IMAGE_QUALITY === OPENAI_FALLBACK_QUALITY) throw e;
    const img = await callOpenAI(apiKey, prompt, refs, OPENAI_FALLBACK_QUALITY, OPENAI_IMAGE_FALLBACK_TIMEOUT_MS);
    return { ...img, notice: `high 품질 응답 지연으로 ${OPENAI_FALLBACK_QUALITY} 품질로 자동 전환했습니다. (${msg.slice(0, 80)})` };
  }
}

async function callOpenAI(apiKey: string, prompt: string, refs: Ref[], quality: string, timeoutMs: number) {
  const form = new FormData();
  form.append("model", OPENAI_IMAGE_MODEL);
  form.append("prompt", prompt);
  form.append("size", OPENAI_IMAGE_SIZE);
  form.append("quality", quality);
  form.append("output_format", "png");
  for (const r of refs) {
    form.append("image[]", new Blob([new Uint8Array(r.buffer)], { type: r.mimeType }), r.name);
  }
  const res = await fetchWithTimeout(
    "https://api.openai.com/v1/images/edits",
    { method: "POST", headers: { Authorization: `Bearer ${apiKey}` }, body: form },
    timeoutMs,
    `OpenAI ${quality} 품질 요청이 ${Math.round(timeoutMs / 1000)}초를 초과했습니다.`
  );
  const data = (await res.json().catch(() => null)) as { data?: Array<{ b64_json?: string }>; error?: { message?: string } } | null;
  if (!res.ok) throw new Error(data?.error?.message || `OpenAI 이미지 생성 실패 (${res.status})`);
  const b64 = data?.data?.[0]?.b64_json;
  if (!b64) throw new Error("OpenAI 응답에 이미지 데이터가 없습니다.");
  return { mimeType: "image/png", buffer: Buffer.from(b64, "base64"), notice: undefined as string | undefined };
}

async function generateGoogle(apiKey: string, prompt: string, refs: Ref[]) {
  const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [{ text: prompt }];
  for (const r of refs) parts.push({ inlineData: { mimeType: r.mimeType, data: r.buffer.toString("base64") } });
  const res = await fetchWithTimeout(
    `https://generativelanguage.googleapis.com/v1beta/models/${GOOGLE_IMAGE_MODEL}:generateContent`,
    {
      method: "POST",
      headers: { "x-goog-api-key": apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({ contents: [{ parts }] })
    },
    GOOGLE_IMAGE_TIMEOUT_MS,
    "Google 이미지 생성 요청이 시간 초과되었습니다."
  );
  const data = (await res.json().catch(() => null)) as {
    candidates?: Array<{ content?: { parts?: Array<{ inlineData?: { mimeType?: string; data?: string } }> } }>;
    error?: { message?: string };
  } | null;
  if (!res.ok) throw new Error(data?.error?.message || `Google 이미지 생성 실패 (${res.status})`);
  const part = data?.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
  if (!part?.inlineData?.data) throw new Error("Google 응답에 이미지 데이터가 없습니다.");
  return { mimeType: part.inlineData.mimeType || "image/png", buffer: Buffer.from(part.inlineData.data, "base64"), notice: undefined as string | undefined };
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs: number, timeoutMessage: string) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (e) {
    if (e instanceof Error && e.name === "AbortError") throw new Error(timeoutMessage);
    throw e;
  } finally {
    clearTimeout(timer);
  }
}
