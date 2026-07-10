import { NextRequest, NextResponse } from "next/server";
import { callTextLLM, stripFences } from "@/lib/llm";

export const runtime = "nodejs";
export const maxDuration = 800;

// 입력 콘텐츠를 정확히 N장 슬라이드 아웃라인(## 제목 + 포인트 3~5개)으로 재구성.
// BYOK 텍스트 LLM 재사용. 키는 저장·로깅하지 않음.
export async function POST(request: NextRequest) {
  try {
    const form = await request.formData();
    const provider = String(form.get("provider") || "openai") === "google" ? "google" : "openai";
    const openaiKey = String(form.get("openaiKey") || "");
    const googleKey = String(form.get("googleKey") || "");
    const apiKey = provider === "google" ? googleKey : openaiKey;
    const content = String(form.get("content") || "").trim();
    const count = Math.round(Number(form.get("count") || 0));

    if (!apiKey) {
      return NextResponse.json(
        { error: provider === "google" ? "Google Gemini API 키를 설정에서 입력해주세요." : "OpenAI API 키를 설정에서 입력해주세요." },
        { status: 400 }
      );
    }
    if (!content) return NextResponse.json({ error: "재구성할 콘텐츠가 비어 있습니다." }, { status: 400 });
    if (![3, 6, 10].includes(count)) return NextResponse.json({ error: "지원하지 않는 장수입니다 (3/6/10)." }, { status: 400 });

    const system = [
      "너는 프레젠테이션 아웃라인 편집기다.",
      `입력 콘텐츠를 정확히 ${count}장의 슬라이드로 재구성한다.`,
      "출력 형식(마크다운만, 그 외 설명·코드펜스 금지):",
      "- 각 슬라이드는 '## 제목' 한 줄로 시작한다.",
      "- 제목 아래에 핵심 포인트 3~5개를 각각 한 줄로 쓴다. 앞에 기호(-,*,•)나 번호를 붙이지 않는다.",
      `- 슬라이드는 정확히 ${count}개. 더도 덜도 안 된다.`,
      "규칙: 입력의 의미·핵심 정보를 보존하고 균형있게 배분한다. 없는 사실·가짜 수치를 지어내지 않는다. 입력 언어(주로 한국어)를 유지한다."
    ].join("\n");

    const outlineRaw = await callTextLLM(provider, apiKey, system, "[입력 콘텐츠]\n" + content);
    const outline = stripFences(outlineRaw);
    const headingCount = (outline.match(/^##\s+/gm) || []).length;
    if (headingCount === 0) {
      return NextResponse.json({ error: "아웃라인 재구성에 실패했습니다. 다시 시도해주세요." }, { status: 502 });
    }
    return NextResponse.json({ outline, slides: headingCount });
  } catch (error) {
    const message = error instanceof Error ? error.message : "아웃라인 재구성에 실패했습니다.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
