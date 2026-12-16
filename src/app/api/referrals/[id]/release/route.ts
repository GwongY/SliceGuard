import { NextResponse } from "next/server";
import { getSandboxRole } from "@/lib/sandbox-session";

export const runtime = "nodejs";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const role = await getSandboxRole();
  if (!role) {
    return NextResponse.json({ error: "Create a judge sandbox session before testing release." }, { status: 401 });
  }
  if (role !== "radiologist_secops") {
    return NextResponse.json(
      { error: "403 Forbidden: sandbox release requires radiologist_secops.", role, provenance: "JUDGE_SANDBOX_SESSION" },
      { status: 403 },
    );
  }
  return NextResponse.json({
    ok: true,
    referralId: id,
    status: "SIMULATED_RELEASE",
    delivery: "DISABLED",
    message: "No DICOM was modified and no outbound email was sent. This endpoint is a UI/security demonstration only.",
  });
}
