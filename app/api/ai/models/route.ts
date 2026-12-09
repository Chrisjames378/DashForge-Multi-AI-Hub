import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const provider = request.nextUrl.searchParams.get("provider");
  if (provider !== "google" && provider !== "xai") {
    return NextResponse.json({ error: "Choose provider=google or provider=xai." }, { status: 400 });
  }
  try {
    if (provider === "google") {
      const key = process.env.GOOGLE_AI_STUDIO_API_KEY;
      if (!key) return NextResponse.json({ error: "Google AI Studio is not configured." }, { status: 503 });
      const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models", {
        headers: { "x-goog-api-key": key }, cache: "no-store", signal: AbortSignal.timeout(15000)
      });
      const data = await response.json();
      if (!response.ok) return NextResponse.json({ error: data?.error?.message || "Could not list Gemini models." }, { status: response.status });
      const models = (data.models || [])
        .filter((item: { supportedGenerationMethods?: string[] }) => item.supportedGenerationMethods?.includes("generateContent"))
        .map((item: { name?: string; displayName?: string }) => ({
          id: (item.name || "").replace(/^models\//, ""), name: item.displayName || item.name
        })).filter((item: { id: string }) => item.id);
      return NextResponse.json({ provider, models });
    }
    if (provider === "xai") {
      const key = process.env.XAI_API_KEY;
      if (!key) return NextResponse.json({ error: "xAI Grok is not configured." }, { status: 503 });
      const response = await fetch("https://api.x.ai/v1/models", {
        headers: { Authorization: `Bearer ${key}` }, cache: "no-store", signal: AbortSignal.timeout(15000)
      });
      const data = await response.json();
      if (!response.ok) return NextResponse.json({ error: data?.error?.message || "Could not list Grok models." }, { status: response.status });
      const models = (data.data || []).map((item: { id?: string }) => ({ id: item.id, name: item.id })).filter((item: { id?: string }) => item.id);
      return NextResponse.json({ provider, models });
    }
    return NextResponse.json({ error: "Choose provider=google or provider=xai." }, { status: 400 });
  } catch (error) {
    const timedOut = error instanceof Error && error.name === "TimeoutError";
    return NextResponse.json({ error: timedOut ? "Model discovery timed out." : "Model discovery failed. Check provider connectivity." }, { status: timedOut ? 504 : 502 });
  }
}
