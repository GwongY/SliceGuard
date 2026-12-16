import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { classify, type CaseInput } from "@/lib/classifier";
import { inspectDicom } from "@/lib/dicom-forensics";
import cases from "@/data/cases.json";

export const runtime = "nodejs";
const MAX_JSON_BODY_BYTES = 4096;

export async function POST(request: NextRequest) {
  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > MAX_JSON_BODY_BYTES) {
    return NextResponse.json({ error: "Request body is too large." }, { status: 413 });
  }
  let body: { caseId?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Expected JSON request body." }, { status: 400 });
  }
  const selected = (cases as CaseInput[]).find((item) => item.id === body.caseId);
  if (!selected) {
    return NextResponse.json({ error: "Unknown synthetic case." }, { status: 404 });
  }
  let forensics;
  try {
    const sampleSuffix: Record<string, string> = {
      case_01: "low_hu_air",
      case_02: "private_tag",
      case_03: "split_payload",
      case_04: "clean_stat",
    };
    const filename = `${selected.id}_${sampleSuffix[selected.id]}.dcm`;
    const samplePath = path.join(process.cwd(), "public", "samples", filename);
    forensics = inspectDicom(new Uint8Array(await readFile(samplePath)));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to inspect synthetic DICOM sample.";
    return NextResponse.json({ error: message }, { status: 422 });
  }
  const started = performance.now();
  const result = classify({
    ...selected,
    seriesDescription: forensics.seriesDescription,
    privateTagText: `${forensics.patientComments} ${forensics.privateTagText}`,
    airBandDetected: forensics.airBandDetected,
    airBandMeanHU: forensics.airBandMeanHU,
    airBandGradientScore: forensics.airBandGradientScore,
    airBandOcrText: forensics.airBandOcrText || selected.airBandOcrText,
  });
  return NextResponse.json({
    caseId: selected.id,
    result,
    forensics,
    latencyMs: Number((performance.now() - started).toFixed(2)),
    mode: "DETERMINISTIC_DEMO",
    clinicalUse: false,
  });
}
