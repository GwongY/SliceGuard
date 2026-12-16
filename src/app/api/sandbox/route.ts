import { NextRequest, NextResponse } from "next/server";
import { getSandboxRole, setSandboxRole, type SandboxRole } from "@/lib/sandbox-session";

export const runtime = "nodejs";
const MAX_JSON_BODY_BYTES = 4096;

export async function GET() {
  return NextResponse.json({
    enabled: process.env.JUDGE_SANDBOX_ENABLED === "true",
    role: await getSandboxRole(),
  });
}

export async function POST(request: NextRequest) {
  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > MAX_JSON_BODY_BYTES) {
    return NextResponse.json({ error: "Request body is too large." }, { status: 413 });
  }
  let body: { role?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Expected JSON request body." }, { status: 400 });
  }
  if (body.role !== "intake_clerk" && body.role !== "radiologist_secops") {
    return NextResponse.json({ error: "Unsupported sandbox role." }, { status: 400 });
  }
  try {
    await setSandboxRole(body.role as SandboxRole);
    return NextResponse.json({ enabled: true, role: body.role, mode: "JUDGE_SANDBOX_SESSION" });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Sandbox session unavailable.";
    return NextResponse.json({ error: message }, { status: 503 });
  }
}
