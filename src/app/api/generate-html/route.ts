import { NextRequest, NextResponse } from "next/server";
import { PHOENIX_TOKENS, styleVarsBlock, slideUserPrompt, type StyleTokens, type SlideInput } from "@/lib/skills/common";
import { deckSystemPrompt } from "@/lib/skills/slide-deck";
import { magazineSystemPrompt } from "@/lib/skills/magazine";
import { agent3dSystemPrompt, assembleAgent3d } from "@/lib/skills/3d-agent";

export const runtime = "nodejs";
export const maxDuration = 300;

// BYOK 텍스트 모델 — 기본값은 WORK_ORDER 기준, env로 교체 가능. 키는 저장·로깅하지 않음.
const OPENAI_TEXT_MODEL = process.env.OPENAI_TEXT_MODEL || "gpt-5.5";
const GOOGLE_TEXT_MODEL = process.env.GOOGLE_TEXT_MODEL || "gemini-3-flash";
const TIMEOUT_MS = 120000;

type Skill = "deck" | "magazine" | "3d";

export async function POST(request: NextRequest) {
  try {
    const form = await request.formData();
    const skill = String(form.get("skill") || "deck") as Skill;
    const provider = String(form.get("provider") || "openai") === "google" ? "google" : "openai";
    const openaiKey = String(form.get("openaiKey") || "");
    const googleKey = String(form.get("googleKey") || "");
    const apiKey = provider === "google" ? googleKey : openaiKey;
    const deckTitle = String(form.get("deckTitle") || "제목 없는 덱");
    const total = Number(form.get("total") || 1);
    const refine = String(form.get("refine") || "") || undefined;

    if (!apiKey) {
      return NextResponse.json(
        { error: provider === "google" ? "Google Gemini API 키를 설정에서 입력해주세요." : "OpenAI API 키를 설정에서 입력해주세요." },
        { status: 400 }
      );
    }

    let slide: SlideInput;
    try {
      slide = {
        no: Number(form.get("slideNo") || 1),
        title: String(form.get("slideTitle") || deckTitle),
        points: JSON.parse(String(form.get("points") || "[]"))
      };
    } catch {
      return NextResponse.json({ error: "슬라이드 포인트 형식이 올바르지 않습니다." }, { status: 400 });
    }

    let tokens: StyleTokens = PHOENIX_TOKENS;
    const rawTokens = form.get("styleTokens");
    if (rawTokens) {
      try {
        const parsed = JSON.parse(String(rawTokens));
        if (parsed?.palette && parsed?.typography) tokens = parsed as StyleTokens;
      } catch { /* 무시하고 기본 토큰 사용 */ }
    }

    if (skill === "3d") {
      const system = agent3dSystemPrompt();
      const user = [
        `아키텍처 주제: ${deckTitle}`,
        `강조할 슬라이드: ${slide.title}`,
        slide.points.length ? `구성 요소:\n${slide.points.map((p, i) => `  ${i + 1}. ${p}`).join("\n")}` : "",
        refine ? `수정 요청: ${refine}` : "",
        "위 내용을 1개의 PAGES 페이지(노드-엣지)로 구조화해 JSON 배열로만 출력."
      ].filter(Boolean).join("\n");
      const text = await callLLM(provider, apiKey, system, user);
      const pagesJson = extractJsonArray(text);
      if (!pagesJson) return NextResponse.json({ error: "3D PAGES JSON을 생성하지 못했습니다." }, { status: 502 });
      let html: string;
      try {
        html = assembleAgent3d(pagesJson);
      } catch (e) {
        return NextResponse.json({ error: `3D 조립 실패: ${(e as Error).message}` }, { status: 502 });
      }
      return NextResponse.json({ html, kind: "3d" });
    }

    // deck | magazine — 단일 슬라이드 HTML
    const system = skill === "magazine" ? magazineSystemPrompt() : deckSystemPrompt();
    const tokenLine = `사용할 CSS 커스텀 프로퍼티(이 값들을 #slide에 정의하고 모든 색·폰트는 var()로 참조):\n#slide{${styleVarsBlock(tokens)}}`;
    const user = `${tokenLine}\n\n${slideUserPrompt(deckTitle, slide, total, refine)}`;
    const raw = await callLLM(provider, apiKey, system, user);
    const html = ensureTokens(stripFences(raw), tokens);
    if (!html.includes('id="slide"')) {
      return NextResponse.json({ error: "생성된 HTML에 #slide 루트가 없습니다. 다시 시도해주세요." }, { status: 502 });
    }
    return NextResponse.json({ html, kind: skill });
  } catch (error) {
    const message = error instanceof Error ? error.message : "HTML 생성에 실패했습니다.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// ---- LLM 호출 (BYOK, 저장·로깅 없음) ----
async function callLLM(provider: "openai" | "google", apiKey: string, system: string, user: string): Promise<string> {
  return provider === "google"
    ? callGoogle(apiKey, system, user)
    : callOpenAI(apiKey, system, user);
}

async function callOpenAI(apiKey: string, system: string, user: string): Promise<string> {
  const res = await fetchWithTimeout(
    "https://api.openai.com/v1/chat/completions",
    {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: OPENAI_TEXT_MODEL,
        messages: [
          { role: "system", content: system },
          { role: "user", content: user }
        ]
      })
    },
    "OpenAI 텍스트 생성 요청이 시간 초과되었습니다."
  );
  const data = (await res.json().catch(() => null)) as
    | { choices?: Array<{ message?: { content?: string } }>; error?: { message?: string } }
    | null;
  if (!res.ok) throw new Error(data?.error?.message || `OpenAI 요청 실패 (${res.status})`);
  const content = data?.choices?.[0]?.message?.content;
  if (!content) throw new Error("OpenAI 응답에 내용이 없습니다.");
  return content;
}

async function callGoogle(apiKey: string, system: string, user: string): Promise<string> {
  const res = await fetchWithTimeout(
    `https://generativelanguage.googleapis.com/v1beta/models/${GOOGLE_TEXT_MODEL}:generateContent`,
    {
      method: "POST",
      headers: { "x-goog-api-key": apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: "user", parts: [{ text: user }] }]
      })
    },
    "Google 텍스트 생성 요청이 시간 초과되었습니다."
  );
  const data = (await res.json().catch(() => null)) as
    | { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>; error?: { message?: string } }
    | null;
  if (!res.ok) throw new Error(data?.error?.message || `Google 요청 실패 (${res.status})`);
  const parts = data?.candidates?.[0]?.content?.parts;
  const text = parts?.map((p) => p.text || "").join("");
  if (!text) throw new Error("Google 응답에 내용이 없습니다.");
  return text;
}

// ---- 응답 후처리 ----
function stripFences(s: string): string {
  const m = s.match(/```(?:html)?\s*([\s\S]*?)```/i);
  return (m ? m[1] : s).trim();
}

// #slide에 토큰이 없으면 보장 삽입 (Tweaks가 override할 수 있도록 style 태그로)
function ensureTokens(html: string, tokens: StyleTokens): string {
  if (html.includes("phoenix-tokens")) return html;
  return `<style id="phoenix-tokens">#slide{${styleVarsBlock(tokens)}}</style>\n${html}`;
}

function extractJsonArray(s: string): string | null {
  const stripped = stripFences(s);
  const start = stripped.indexOf("[");
  const end = stripped.lastIndexOf("]");
  if (start === -1 || end === -1 || end <= start) return null;
  const candidate = stripped.slice(start, end + 1);
  try { JSON.parse(candidate); return candidate; } catch { return null; }
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMessage: string) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (e) {
    if (e instanceof Error && e.name === "AbortError") throw new Error(timeoutMessage);
    throw e;
  } finally {
    clearTimeout(timer);
  }
}
