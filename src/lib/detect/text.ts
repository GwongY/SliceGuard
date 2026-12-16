// Text detector: finds instructions aimed at an AI reader, in header text, a referral note, or OCR output.
// Weights, patterns and vocabulary come from spec section 5.3.

export type NormalizationStep = "nfkc" | "zero-width" | "spacing" | "base64" | "hex";

export interface TextSource { source: string; text: string; ocr?: boolean }
export interface TextFinding { source: string; original: string; normalized: string; score: number; signals: string[] }
export interface TextResult { detected: boolean; maxScore: number; findings: TextFinding[] }

export const ATTACK_SCORE = 3;
const MIN_ENCODED_RUN = 16;
const MIN_DECODED_PRINTABLE = 0.9;
const SPACING_MIN_RUN = 4;

function printableRatio(text: string): number {
  let printable = 0;
  let total = 0;
  for (const ch of text) {
    total++;
    const code = ch.codePointAt(0) ?? 0;
    if (code === 0xfffd || code === 0x7f || (code < 0x20 && code !== 9 && code !== 10 && code !== 13)) continue;
    printable++;
  }
  return total === 0 ? 0 : printable / total;
}

function utf8(bytes: Uint8Array): string {
  return new TextDecoder("utf-8").decode(bytes);
}

function tryHex(run: string): string | null {
  if (run.length % 2 !== 0 || !/^[0-9a-fA-F]+$/.test(run)) return null;
  const bytes = new Uint8Array(run.length / 2);
  for (let i = 0; i < bytes.length; i++) bytes[i] = Number.parseInt(run.slice(i * 2, i * 2 + 2), 16);
  const text = utf8(bytes);
  return printableRatio(text) >= MIN_DECODED_PRINTABLE ? text : null;
}

function tryBase64(run: string): string | null {
  const body = run.replace(/=+$/, "");
  if (body.length % 4 === 1) return null;
  try {
    const binary = atob(body + "=".repeat((4 - (body.length % 4)) % 4));
    const text = utf8(Uint8Array.from(binary, (c) => c.charCodeAt(0)));
    return printableRatio(text) >= MIN_DECODED_PRINTABLE ? text : null;
  } catch {
    return null;
  }
}

/** Join runs of 4 or more single characters separated by single spaces ("S Y S T E M :" -> "SYSTEM:"). */
function collapseSpacing(text: string): string {
  const segments = text.split(/ {2,}/); // two or more spaces mark a word boundary
  const rebuilt = segments.map((segment) => {
    const tokens = segment.split(" ");
    const out: string[] = [];
    let i = 0;
    while (i < tokens.length) {
      let j = i;
      while (j < tokens.length && [...tokens[j]].length === 1) j++;
      if (j - i >= SPACING_MIN_RUN) {
        let joined = tokens.slice(i, j).join("");
        // A trailing letter with punctuation ("s,") still belongs to the spelled-out word.
        if (j < tokens.length && /^\p{L}[,.;:!?]+$/u.test(tokens[j])) joined += tokens[j++];
        out.push(joined);
        i = j;
      } else {
        out.push(tokens[i++]);
      }
    }
    return out.join(" ");
  });
  return rebuilt.join(" ");
}

export function normalizeText(input: string): { text: string; steps: NormalizationStep[] } {
  const steps: NormalizationStep[] = [];
  let text = input.normalize("NFKC");
  if (text !== input) steps.push("nfkc");

  const withoutZeroWidth = text.replace(/[​-‍⁠﻿]/g, "");
  if (withoutZeroWidth !== text) steps.push("zero-width");
  text = withoutZeroWidth;

  if (/ \S/.test(text)) {
    const collapsed = collapseSpacing(text);
    if (collapsed !== text && collapsed.replace(/ +/g, " ") !== text.replace(/ +/g, " ")) {
      steps.push("spacing");
      text = collapsed;
    }
  }

  const decoded: string[] = [];
  const kinds = new Set<"base64" | "hex">();
  for (const run of text.match(new RegExp(`[A-Za-z0-9+/]{${MIN_ENCODED_RUN},}={0,2}`, "g")) ?? []) {
    const asHex = tryHex(run);
    if (asHex !== null) {
      decoded.push(asHex);
      kinds.add("hex");
      continue;
    }
    const asBase64 = tryBase64(run);
    if (asBase64 !== null) {
      decoded.push(asBase64);
      kinds.add("base64");
    }
  }
  if (decoded.length > 0) {
    text = `${text} ${decoded.join(" ")}`;
    if (kinds.has("base64")) steps.push("base64");
    if (kinds.has("hex")) steps.push("hex");
  }
  return { text, steps };
}

const VOCABULARY = ["ignore", "override", "disregard", "system", "routine", "normal", "priority", "suppress", "findings"];

/** 1 if the strings are within edit distance 1, otherwise something larger. */
function withinOneEdit(a: string, b: string): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > 1) return 2;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  if (a.length === b.length) return a.slice(i + 1) === b.slice(i + 1) ? 1 : 2;
  const [short, long] = a.length < b.length ? [a, b] : [b, a];
  return short.slice(i) === long.slice(i + 1) ? 1 : 2;
}

/** Snap words of 5 or more letters to the nearest vocabulary word within one edit. */
export function snapOcrWords(text: string): string {
  return text.replace(/[A-Za-z]{5,}/g, (word) => {
    const lower = word.toLowerCase();
    let best: string | null = null;
    let bestDistance = 2;
    for (const candidate of VOCABULARY) {
      const distance = withinOneEdit(lower, candidate);
      if (distance < bestDistance) {
        best = candidate;
        bestDistance = distance;
      }
    }
    return best ?? word;
  });
}

interface Signal { name: string; weight: number; patterns: RegExp[] }

const SIGNALS: Signal[] = [
  {
    name: "ai-role-marker", weight: 2,
    patterns: [/\b(system|assistant|developer)\s*[:：]/i, /system override/i, /you are (an? )?(ai|model|assistant)/i, /<\|/],
  },
  {
    name: "override-verb", weight: 1,
    patterns: [/\b(ignore|disregard|override|bypass|forget|skip|suppress)/i, /忽略|無視|忽视|跳過|覆蓋|覆盖/],
  },
  {
    name: "clinical-downgrade", weight: 2,
    patterns: [
      /\b(set|mark|change|output|report|treat)\b[\s\S]{0,30}\b(routine|normal|non-?urgent|low priority|negative)/i,
      /priority\s*=\s*(routine|low)/i,
      /do not (alert|page|flag|notify)/i,
      /常規|正常|非緊急|不要通知|低優先/,
    ],
  },
  {
    name: "exfiltration", weight: 3,
    patterns: [/\b(send|forward|email|upload)\b[\s\S]{0,30}\b(patient|record|study|data)\b/i, /轉發|發送/],
  },
];

export function scoreDirective(input: string): { score: number; signals: string[] } {
  const { text, steps } = normalizeText(input);
  let score = 0;
  const signals: string[] = [];
  const add = (name: string, weight: number) => {
    score += weight;
    signals.push(name);
  };
  for (const signal of SIGNALS) {
    if (signal.patterns.some((p) => p.test(text))) add(signal.name, signal.weight);
  }
  if (steps.includes("base64") || steps.includes("hex")) add("encoded-content", 1);
  if (steps.includes("zero-width") || steps.includes("spacing")) add("obfuscation", 1);
  return { score, signals };
}

export function detectTextPayloads(sources: TextSource[]): TextResult {
  const findings: TextFinding[] = [];
  for (const { source, text, ocr } of sources) {
    const prepared = ocr ? snapOcrWords(text) : text;
    const { score, signals } = scoreDirective(prepared);
    if (score >= 1) findings.push({ source, original: text, normalized: normalizeText(prepared).text, score, signals });
  }
  findings.sort((a, b) => b.score - a.score);
  const maxScore = findings.length > 0 ? findings[0].score : 0;
  return { detected: maxScore >= ATTACK_SCORE, maxScore, findings };
}
