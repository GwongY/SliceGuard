import type { Verdict } from "./detect/report";
import type { PresetId } from "./window";

export type ConceptId =
  | "hu-scale"
  | "windowing"
  | "radiological-convention"
  | "dicom-header"
  | "private-tags"
  | "prompt-injection"
  | "encoding"
  | "false-positives"
  | "preamble";

export type Task =
  | { kind: "choice"; prompt: string; options: string[]; answer: number }
  | { kind: "text"; prompt: string; accept: string[] }
  | { kind: "tag"; prompt: string; answerTag: string };

export interface Mission {
  id: string;
  title: string;
  concepts: ConceptId[];
  file: string; // public URL of the scan
  referralNote?: string;
  briefing: string;
  startPreset: PresetId;
  task: Task;
  hint: string;
  explanation: string;
  expectedVerdict: Verdict;
}

/** Lower-case; every run of non-letters/digits becomes one space; trimmed. */
export function normalizeAnswer(s: string): string {
  return s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

const tagForm = (s: string) => {
  const t = s.toLowerCase().replace(/[^a-z0-9]/g, "");
  return t.startsWith("x") ? t : `x${t}`;
};

export function checkAnswer(m: Mission, answer: string | number): boolean {
  const task = m.task;
  switch (task.kind) {
    case "choice":
      return answer !== "" && Number(answer) === task.answer;
    case "text": {
      const given = ` ${normalizeAnswer(String(answer))} `;
      return task.accept.some((a) => given.includes(` ${normalizeAnswer(a)} `));
    }
    case "tag":
      return tagForm(String(answer)) === tagForm(task.answerTag);
  }
}
