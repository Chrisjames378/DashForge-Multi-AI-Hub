import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Provider = "google" | "xai";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const provider = body.provider as Provider;
    const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
    const model = typeof body.model === "string" ? body.model : "";
    if (!prompt || prompt.length > 12000) {
      return NextResponse.json({ error: "Enter a prompt of up to 12,000 characters." }, { status: 400 });
    }
    if (provider === "google") {
      const key = process.env.GOOGLE_AI_STUDIO_API_KEY;
      if (!key) return NextResponse.json({ error: "Google AI Studio is not configured. Add GOOGLE_AI_STUDIO_API_KEY in the deployment environment." }, { status: 503 });
      const selectedModel = model || "gemini-2.5-flash";
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(selectedModel)}:generateContent?key=${encodeURIComponent(key)}`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }] }),
        cache: "no-store"
      });
      const data = await response.json();
      if (!response.ok) return NextResponse.json({ error: data?.error?.message || "Google AI request failed." }, { status: response.status });
      const text = data?.candidates?.[0]?.content?.parts?.map((part: { text?: string }) => part.text || "").join("") || "The model returned no text.";
      return NextResponse.json({ provider, model: selectedModel, text });
    }
    if (provider === "xai") {
      const key = process.env.XAI_API_KEY;
      if (!key) return NextResponse.json({ error: "xAI Grok is not configured. Add XAI_API_KEY in the deployment environment." }, { status: 503 });
      const selectedModel = model || "grok-3-mini";
      const response = await fetch("https://api.x.ai/v1/chat/completions", {
        method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
        body: JSON.stringify({ model: selectedModel, messages: [{ role: "user", content: prompt }], temperature: 0.4 }),
        cache: "no-store"
      });
      const data = await response.json();
      if (!response.ok) return NextResponse.json({ error: data?.error?.message || "xAI request failed." }, { status: response.status });
      return NextResponse.json({ provider, model: selectedModel, text: data?.choices?.[0]?.message?.content || "The model returned no text." });
    }
    return NextResponse.json({ error: "Choose Google AI Studio or xAI Grok." }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "The request could not be processed. Check the request and try again." }, { status: 500 });
  }
}