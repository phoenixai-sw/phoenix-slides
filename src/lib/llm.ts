// 공유 텍스트 LLM 호출 (BYOK) — generate-html·outline 라우트 공통.
// 키는 요청 시에만 사용하며 저장·로깅하지 않는다.

export type TextProvider = "openai" | "google";

export const OPENAI_TEXT_MODEL = process.env.OPENAI_TEXT_MODEL || "gpt-5.5";
export const GOOGLE_TEXT_MODEL = process.env.GOOGLE_TEXT_MODEL || "gemini-3-flash";
const DEFAULT_TIMEOUT_MS = 120000;

export async function callTextLLM(
  provider: TextProvider,
  apiKey: string,
  system: string,
  user: string,
  timeoutMs: number = DEFAULT_TIMEOUT_MS
): Promise<string> {
  return provider === "google"
    ? callGoogle(apiKey, system, user, timeoutMs)
    : callOpenAI(apiKey, system, user, timeoutMs);
}

async function callOpenAI(apiKey: string, system: string, user: string, timeoutMs: number): Promise<string> {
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
    timeoutMs,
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

async function callGoogle(apiKey: string, system: string, user: string, timeoutMs: number): Promise<string> {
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
    timeoutMs,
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

// 코드펜스 제거
export function stripFences(s: string): string {
  const m = s.match(/```(?:html|markdown|md)?\s*([\s\S]*?)```/i);
  return (m ? m[1] : s).trim();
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
