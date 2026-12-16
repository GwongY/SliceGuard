import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

export type SandboxRole = "intake_clerk" | "radiologist_secops";
const COOKIE_NAME = "sg_judge_sandbox";

function sessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret && process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET must be configured in production.");
  }
  return secret ?? "local-only-sliceguard-sandbox-secret";
}

function signature(role: SandboxRole): Buffer {
  return createHmac("sha256", sessionSecret()).update(role).digest();
}

export async function setSandboxRole(role: SandboxRole): Promise<void> {
  if (process.env.JUDGE_SANDBOX_ENABLED !== "true") {
    throw new Error("Judge sandbox is disabled.");
  }
  const jar = await cookies();
  const token = `${role}.${signature(role).toString("hex")}`;
  jar.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 8,
  });
}

export async function getSandboxRole(): Promise<SandboxRole | null> {
  const raw = (await cookies()).get(COOKIE_NAME)?.value;
  if (!raw) return null;
  const [role, suppliedHex, extra] = raw.split(".");
  if (extra || (role !== "intake_clerk" && role !== "radiologist_secops") || !suppliedHex || !/^[a-f0-9]{64}$/i.test(suppliedHex)) {
    return null;
  }
  const supplied = Buffer.from(suppliedHex, "hex");
  const expected = signature(role);
  return supplied.length === expected.length && timingSafeEqual(supplied, expected) ? role : null;
}
