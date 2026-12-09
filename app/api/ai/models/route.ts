import { NextRequest, NextResponse } from "next/server";
import { accessCookieName, isAccessConfigured, verifyAccessToken } from "@/lib/access";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  if (!isAccessConfigured()) return NextResponse.json({ error: "AI access is locked until DASHFORGE_ACCESS_PASSWORD and DASHFORGE_ACCESS_SECRET are configured." }, { status: 503 });
  if (!verifyAccessToken(request.cookies.get(accessCookieName)?.value)) return NextResponse.json({ error: "Sign in to the protected workspace before discovering models." }, { status: 401 });
  const provider = request.nextUrl.searchParams.get("provider");
  if (provider !== "google" && provider !== "xai" && provider !== "gateway") {
    return NextResponse.json({ error: "Choose provider=google, xai or gateway." }, { status: 400 });
  }
  try {
    if (provider === "gateway") {
      const token = process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN;
      if (!token) return NextResponse.json({ error: "Vercel AI Gateway is not configured. Add AI_GATEWAY_API_KEY or enable Vercel OIDC for this deployment." }, { status: 503 });
      const response = await fetch("https://ai-gateway.vercel.sh/v1/models", {
        headers: { Authorization: `Bearer ${token}` }, cache: "no-store", signal: AbortSignal.timeout(15000)
      });
      const data = await response.json();
      if (!response.ok) return NextResponse.json({ error: data?.error?.message || "Could not list AI Gateway models." }, { status: response.status });
      const models = (data.data || [])
        .filter((item: { id?: string; type?: string }) => typeof item.id === "string" && item.id.includes("/") && (!item.type || item.type === "language"))
        .map((item: { id: string }) => ({ id: item.id, name: item.id }));
      return NextResponse.json({ provider, models });
    }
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
