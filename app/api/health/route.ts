import { NextResponse } from "next/server";
import { isAccessConfigured } from "@/lib/access";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({
    status: "ok",
    accessControl: isAccessConfigured(),
    service: "dashforge-multi-ai-hub",
    version: process.env.npm_package_version ?? "1.0.0",
    timestamp: new Date().toISOString(),
    integrations: {
      googleAIStudio: Boolean(process.env.GOOGLE_AI_STUDIO_API_KEY),
      xaiGrok: Boolean(process.env.XAI_API_KEY),
      vercelAIGateway: Boolean(process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN),
      supabase: Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY),
      paypal: Boolean(process.env.PAYPAL_CLIENT_ID && process.env.PAYPAL_CLIENT_SECRET)
    }
  }, { headers: { "Cache-Control": "no-store" } });
}