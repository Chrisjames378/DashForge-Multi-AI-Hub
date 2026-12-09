import { NextRequest, NextResponse } from "next/server";
import { accessCookieName, isAccessConfigured, verifyAccessToken } from "@/lib/access";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Provider = "google" | "xai" | "gateway";

export async function POST(request: NextRequest) {
  if (!isAccessConfigured()) return NextResponse.json({ error: "AI access is locked until DASHFORGE_ACCESS_PASSWORD and DASHFORGE_ACCESS_SECRET are configured." }, { status: 503 });
  if (!verifyAccessToken(request.cookies.get(accessCookieName)?.value)) return NextResponse.json({ error: "Sign in to the protected workspace before running AI requests." }, { status: 401 });
  try {
    const contentLength = Number(request.headers.get("content-length") || 0);
    if (contentLength > 64_000) {
      return NextResponse.json({ error: "Request body is too large." }, { status: 413 });
    }
    const body = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "Request body must be a JSON object." }, { status: 400 });
    }
    const provider = body.provider as Provider;
    const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
    const requestedModel = typeof body.model === "string" ? body.model.trim() : "";
    if (provider !== "google" && provider !== "xai" && provider !== "gateway") {
      return NextResponse.json({ error: "Choose Google AI Studio, xAI Grok or Vercel AI Gateway." }, { status: 400 });
    }
    if (requestedModel.length > 120 || (requestedModel && !/^[a-zA-Z0-9._:/-]+$/.test(requestedModel))) {
      return NextResponse.json({ error: "Model identifier is invalid." }, { status: 400 });
    }
    if (!prompt || prompt.length > 12000) {
      return NextResponse.json({ error: "Enter a prompt of up to 12,000 characters." }, { status: 400 });
    }
    if (provider === "google") {
      const key = process.env.GOOGLE_AI_STUDIO_API_KEY;
      if (!key) return NextResponse.json({ error: "Google AI Studio is not configured. Add GOOGLE_AI_STUDIO_API_KEY in the deployment environment." }, { status: 503 });
      const selectedModel = requestedModel || process.env.GOOGLE_AI_MODEL || "gemini-2.5-flash";
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(selectedModel)}:generateContent`, {
        method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }] }),
        cache: "no-store", signal: AbortSignal.timeout(45000)
      });
      const data = await response.json();
      if (!response.ok) return NextResponse.json({ error: data?.error?.message || "Google AI request failed." }, { status: response.status });
      const text = data?.candidates?.[0]?.content?.parts?.map((part: { text?: string }) => part.text || "").join("") || "The model returned no text.";
      return NextResponse.json({ provider, model: selectedModel, text });
    }
    if (provider === "gateway") {
      const token = process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN;
      if (!token) return NextResponse.json({ error: "Vercel AI Gateway is not configured. Add AI_GATEWAY_API_KEY or enable Vercel OIDC." }, { status: 503 });
      const selectedModel = requestedModel || process.env.AI_GATEWAY_MODEL || "";
      if (!selectedModel || !selectedModel.includes("/")) {
        return NextResponse.json({ error: "Select a model from the live AI Gateway catalog." }, { status: 400 });
      }
      const response = await fetch("https://ai-gateway.vercel.sh/v1/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ model: selectedModel, messages: [{ role: "user", content: prompt }] }),
        cache: "no-store", signal: AbortSignal.timeout(45000)
      });
      const data = await response.json();
      if (!response.ok) return NextResponse.json({ error: data?.error?.message || "Vercel AI Gateway request failed." }, { status: response.status });
      const text = data?.choices?.[0]?.message?.content || "The model returned no text.";
      return NextResponse.json({ provider, model: data?.model || selectedModel, text, usage: data?.usage || null });
    }
    if (provider === "xai") {
      const key = process.env.XAI_API_KEY;
      if (!key) return NextResponse.json({ error: "xAI Grok is not configured. Add XAI_API_KEY in the deployment environment." }, { status: 503 });
      const selectedModel = requestedModel || process.env.XAI_MODEL || "grok-3-mini";
      const response = await fetch("https://api.x.ai/v1/chat/completions", {
        method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
        body: JSON.stringify({ model: selectedModel, messages: [{ role: "user", content: prompt }], temperature: 0.4 }),
        cache: "no-store", signal: AbortSignal.timeout(45000)
      });
      const data = await response.json();
      if (!response.ok) return NextResponse.json({ error: data?.error?.message || "xAI request failed." }, { status: response.status });
      return NextResponse.json({ provider, model: selectedModel, text: data?.choices?.[0]?.message?.content || "The model returned no text." });
    }
    return NextResponse.json({ error: "Choose Google AI Studio or xAI Grok." }, { status: 400 });
  } catch (error) {
    const timedOut = error instanceof Error && error.name === "TimeoutError";
    return NextResponse.json({ error: timedOut ? "The AI provider timed out. Try again." : "The request could not be processed. Check the request and try again." }, { status: timedOut ? 504 : 500 });
  }
}