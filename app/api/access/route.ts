import { NextRequest, NextResponse } from "next/server";
import { accessCookieMaxAge, accessCookieName, createAccessToken, isAccessConfigured, verifyAccessPassword, verifyAccessToken } from "@/lib/access";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  return NextResponse.json({
    configured: isAccessConfigured(),
    authenticated: verifyAccessToken(request.cookies.get(accessCookieName)?.value)
  }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  if (!isAccessConfigured()) {
    return NextResponse.json({ error: "Access protection is not configured. Set DASHFORGE_ACCESS_PASSWORD and DASHFORGE_ACCESS_SECRET." }, { status: 503 });
  }
  try {
    const body = await request.json();
    const candidate = typeof body?.password === "string" ? body.password : "";
    if (!candidate || candidate.length > 256 || !verifyAccessPassword(candidate)) {
      return NextResponse.json({ error: "Access password is incorrect." }, { status: 401 });
    }
    const response = NextResponse.json({ authenticated: true });
    response.cookies.set(accessCookieName, createAccessToken(), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
      maxAge: accessCookieMaxAge
    });
    response.headers.set("Cache-Control", "no-store");
    return response;
  } catch {
    return NextResponse.json({ error: "Invalid access request." }, { status: 400 });
  }
}

export async function DELETE() {
  const response = NextResponse.json({ authenticated: false });
  response.cookies.set(accessCookieName, "", {
    httpOnly: true, secure: process.env.NODE_ENV === "production",
    sameSite: "strict", path: "/", maxAge: 0
  });
  response.headers.set("Cache-Control", "no-store");
  return response;
}
