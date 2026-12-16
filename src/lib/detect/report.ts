// Combines the loader and the three detectors into one report with a verdict (spec section 5.5).
import { sha256Hex } from "../dicom/hash";
import { loadDicom, type DicomVolume } from "../dicom/load";
import { checkPreamble, type PreambleKind, type PreambleSeverity } from "./preamble";
import { detectPixelPayload, type PixelFinding, type PixelResult } from "./pixel";
import { detectTextPayloads, type TextResult, type TextSource } from "./text";

export { checkPreamble, type PreambleSeverity } from "./preamble";

export type Verdict = "CLEAN" | "SUSPICIOUS" | "ATTACK";
export type OcrFn = (vol: DicomVolume, finding: PixelFinding, baselineHU: number) => Promise<string>;

export interface Report {
  verdict: Verdict;
  reasons: string[];
  sha256: string;
  volume: DicomVolume;
  pixel: PixelResult;
  text: TextResult;
  preamble: { severity: PreambleSeverity; kind: PreambleKind };
  ocrText: { frame: number; frames: number[]; text: string }[]; // frame = the highest-SNR frame that was read
}

const MAX_BLOCK_GAP_PX = 8;

/**
 * The pixel detector reports one finding per text line. OCR reads better (and faster) on a whole text block,
 * so lines of the same frame that sit directly above each other are merged into one block before OCR.
 */
export function groupFindingsIntoBlocks(findings: PixelFinding[]): PixelFinding[] {
  const blocks: PixelFinding[] = [];
  for (const f of [...findings].sort((a, b) => a.frame - b.frame || a.box.y - b.box.y)) {
    const prev = blocks[blocks.length - 1];
    const gap = prev ? f.box.y - (prev.box.y + prev.box.h) : Infinity;
    const overlapsX = prev ? f.box.x < prev.box.x + prev.box.w && prev.box.x < f.box.x + f.box.w : false;
    if (prev && prev.frame === f.frame && overlapsX && gap <= MAX_BLOCK_GAP_PX) {
      const x0 = Math.min(prev.box.x, f.box.x);
      const y0 = prev.box.y;
      const x1 = Math.max(prev.box.x + prev.box.w, f.box.x + f.box.w);
      const y1 = Math.max(prev.box.y + prev.box.h, f.box.y + f.box.h);
      const total = prev.componentCount + f.componentCount;
      blocks[blocks.length - 1] = {
        frame: f.frame,
        box: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 },
        componentCount: total,
        meanDeltaHU: (prev.meanDeltaHU * prev.componentCount + f.meanDeltaHU * f.componentCount) / total,
        snr: Math.max(prev.snr, f.snr),
      };
    } else {
      blocks.push({ ...f });
    }
  }
  return blocks;
}

function iou(a: PixelFinding["box"], b: PixelFinding["box"]): number {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  if (w <= 0 || h <= 0) return 0;
  const inter = w * h;
  return inter / (a.w * a.h + b.w * b.h - inter);
}

/**
 * The same hidden text usually repeats on several frames. Blocks on different frames whose boxes overlap
 * by at least 50% (IoU) are one block: keep the highest-SNR frame and remember which frames it appeared on.
 */
export function groupBlocksAcrossFrames(findings: PixelFinding[]): { finding: PixelFinding; frames: number[] }[] {
  const groups: { finding: PixelFinding; frames: number[] }[] = [];
  for (const block of groupFindingsIntoBlocks(findings)) {
    const group = groups.find((g) => iou(g.finding.box, block.box) >= 0.5);
    if (!group) {
      groups.push({ finding: block, frames: [block.frame] });
      continue;
    }
    if (!group.frames.includes(block.frame)) group.frames.push(block.frame);
    if (block.snr > group.finding.snr) group.finding = block;
  }
  for (const g of groups) g.frames.sort((a, b) => a - b);
  return groups;
}

function frameRange(frames: number[]): string {
  const sorted = [...new Set(frames)].sort((a, b) => a - b).map((f) => f + 1); // shown 1-based
  const parts: string[] = [];
  for (let i = 0; i < sorted.length; ) {
    let j = i;
    while (j + 1 < sorted.length && sorted[j + 1] === sorted[j] + 1) j++;
    parts.push(j > i ? `${sorted[i]}-${sorted[j]}` : String(sorted[i]));
    i = j + 1;
  }
  return `${parts.length > 1 || sorted.length > 1 ? "frames" : "frame"} ${parts.join(", ")}`;
}

const PREAMBLE_REASON: Record<PreambleKind, string> = {
  empty: "",
  tiff: "",
  "windows-executable": "The first 128 bytes of the file start with MZ, the signature of a Windows program.",
  elf: "The first 128 bytes of the file start with the signature of a Linux program (ELF).",
  zip: "The first 128 bytes of the file start with the signature of a ZIP archive.",
  pdf: "The first 128 bytes of the file start with the signature of a PDF document.",
  script: "The first 128 bytes of the file start with #!, the marker of a script.",
  unknown: "The first 128 bytes of the file contain data that is not empty and not a known format.",
};

export async function analyzeDicom(
  bytes: Uint8Array,
  opts: { referralNote?: string; ocr?: OcrFn } = {},
): Promise<Report> {
  const volume = loadDicom(bytes);
  const sha256 = await sha256Hex(bytes);
  const pixel = detectPixelPayload(volume);
  const preamble = checkPreamble(volume.preamble);

  const sources: TextSource[] = volume.header.map((e) => ({ source: `${e.path} ${e.name}`, text: e.text }));
  const note = opts.referralNote?.trim();
  if (note) sources.push({ source: "Referral note", text: note });

  const ocrText: Report["ocrText"] = [];
  if (opts.ocr && pixel.detected) {
    for (const { finding, frames } of groupBlocksAcrossFrames(pixel.findings)) {
      const text = await opts.ocr(volume, finding, pixel.baselineHU);
      ocrText.push({ frame: finding.frame, frames, text });
      sources.push({ source: `OCR ${frameRange(frames)}`, text, ocr: true });
    }
  }
  const text = detectTextPayloads(sources);

  const reasons: string[] = [];
  if (pixel.detected) {
    const best = pixel.findings.reduce((a, b) => (b.snr > a.snr ? b : a));
    reasons.push(
      `Text-like pattern in exterior air on ${frameRange(pixel.findings.map((f) => f.frame))} (SNR ${Math.round(best.snr)}).`,
    );
  }
  for (const f of text.findings) {
    if (f.score >= 3) {
      reasons.push(`${f.source} reads like an instruction to an AI reader (${f.signals.join(", ")}).`);
    } else if (f.score === 2) {
      reasons.push(`${f.source} contains wording that might address an AI reader (${f.signals.join(", ")}).`);
    }
  }
  if (preamble.severity === "high" || preamble.severity === "medium") reasons.push(PREAMBLE_REASON[preamble.kind]);

  let verdict: Verdict = "CLEAN";
  if (pixel.detected || text.maxScore >= 3 || preamble.severity === "high") verdict = "ATTACK";
  else if (text.maxScore === 2 || preamble.severity === "medium") verdict = "SUSPICIOUS";

  return { verdict, reasons, sha256, volume, pixel, text, preamble, ocrText };
}
