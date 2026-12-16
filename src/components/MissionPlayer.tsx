"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { DicomLoadError, errorMessage } from "@/lib/dicom/load";
import { analyzeDicom, groupBlocksAcrossFrames, type Report } from "@/lib/detect/report";
import { createBrowserOcr } from "@/lib/ocr/browser";
import { checkAnswer, type Mission } from "@/lib/missions";
import { loadProgress, saveProgress } from "@/lib/progress";
import { useProgress } from "@/lib/useProgress";
import { PRESETS } from "@/lib/window";
import { MISSIONS } from "@/content/missions";
import HeaderTable from "./HeaderTable";
import PreambleHex from "./PreambleHex";
import Viewer from "./Viewer";

const HINT_AFTER_WRONG = 2;
const CONCEPT_LABEL: Record<string, string> = {
  "hu-scale": "HU scale", windowing: "Windowing", "radiological-convention": "Radiological convention",
  "dicom-header": "DICOM header", "private-tags": "Private tags", "prompt-injection": "Prompt injection",
  encoding: "Encoding", "false-positives": "False positives", preamble: "Preamble",
};

export default function MissionPlayer({ mission }: { mission: Mission }) {
  const [report, setReport] = useState<Report | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [wrong, setWrong] = useState(0);
  const [justSolved, setJustSolved] = useState(false);
  const savedDone = useProgress().completed.includes(mission.id);
  const solved = justSolved || savedDone;
  const [message, setMessage] = useState("");
  const [choice, setChoice] = useState<number | null>(null);
  const [text, setText] = useState("");
  const [machineReads, setMachineReads] = useState<string | null>(null);
  const [pickedTag, setPickedTag] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(mission.file); // same-origin static file
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const bytes = new Uint8Array(await res.arrayBuffer());
        const r = await analyzeDicom(bytes, { referralNote: mission.referralNote });
        if (!cancelled) setReport(r);
      } catch (e) {
        if (!cancelled) setLoadError(e instanceof DicomLoadError ? errorMessage(e.code) : "Could not load this scan.");
      }
    })();
    return () => { cancelled = true; };
  }, [mission]);

  const solvedNow = justSolved || savedDone;
  useEffect(() => {
    // After a solve, show what an OCR engine reads from the hidden pixels ("The machine reads: …").
    if (!solvedNow || !report?.pixel.detected || machineReads !== null) return;
    let cancelled = false;
    (async () => {
      try {
        const block = groupBlocksAcrossFrames(report.pixel.findings)[0].finding;
        const text = await createBrowserOcr()(report.volume, block, report.pixel.baselineHU);
        if (!cancelled) setMachineReads(text.trim() || "(nothing legible)");
      } catch {
        if (!cancelled) setMachineReads("(the OCR engine could not run in this browser)");
      }
    })();
    return () => { cancelled = true; };
  }, [solvedNow, report, machineReads]);

  const index = MISSIONS.findIndex((m) => m.id === mission.id);
  const next = MISSIONS[index + 1];
  const task = mission.task;
  const preset = PRESETS.find((p) => p.id === mission.startPreset) ?? PRESETS[0];
  const headerRelevant = mission.concepts.some((c) => c === "dicom-header" || c === "private-tags" || c === "encoding");

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const answer = task.kind === "choice" ? choice : task.kind === "text" ? text : pickedTag;
    if (answer === null || answer === "") {
      setMessage("Give an answer first.");
      return;
    }
    const progress = loadProgress();
    progress.attempts[mission.id] = (progress.attempts[mission.id] ?? 0) + 1;
    if (checkAnswer(mission, answer)) {
      if (!progress.completed.includes(mission.id)) progress.completed.push(mission.id);
      setJustSolved(true);
      setMessage("");
    } else {
      setWrong((n) => n + 1);
      setMessage("Not quite. Look again.");
    }
    saveProgress(progress);
  };

  return (
    <main className="shell stack">
      <p className="small"><Link href="/missions">← All missions</Link></p>
      <h1>{index + 1}. {mission.title}</h1>
      <p>{mission.briefing}</p>
      {mission.referralNote && (
        <blockquote className="panel" aria-label="Referral note">
          <strong>Referral note:</strong> {mission.referralNote}
        </blockquote>
      )}

      {loadError && <p className="notice danger" role="alert">{loadError}</p>}
      {!report && !loadError && <p className="muted" role="status">Loading scan…</p>}

      {report && (
        <div className="cols">
          <div className="panel">
            <Viewer key={mission.id} volume={report.volume} initialWindow={{ wl: preset.wl, ww: preset.ww }} />
          </div>
          <div className="stack">
            <form className="panel stack" onSubmit={submit} aria-label="Task">
              <h2>Task</h2>
              <p>{task.prompt}</p>
              {task.kind === "choice" && (
                <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0 }} disabled={solved}>
                  <legend className="sr-only">{task.prompt}</legend>
                  {task.options.map((o, i) => (
                    <label key={o} className="row">
                      <input type="radio" name="choice" checked={choice === i} onChange={() => setChoice(i)} /> {o}
                    </label>
                  ))}
                </fieldset>
              )}
              {task.kind === "text" && (
                <div>
                  <label htmlFor="answer" className="sr-only">Your answer</label>
                  <input id="answer" type="text" value={text} disabled={solved} autoComplete="off"
                    onChange={(e) => setText(e.target.value)}
                    style={{ width: "100%", padding: 8, background: "#0b121e", color: "inherit", border: "1px solid var(--line)", borderRadius: 8 }} />
                </div>
              )}
              {task.kind === "tag" && (
                <p className="small">Selected: <code>{pickedTag ?? "nothing yet"}</code>. Pick a row in the header table.</p>
              )}
              <div className="row">
                <button type="submit" className="button primary" disabled={solved}>Check my answer</button>
                {message && <span role="status" data-testid="feedback">{message}</span>}
              </div>
              {wrong >= HINT_AFTER_WRONG && !solved && <p className="notice" data-testid="hint"><strong>Hint:</strong> {mission.hint}</p>}
            </form>

            {solved && (
              <section className="panel stack" aria-label="Explanation" data-testid="explanation">
                <h2>Correct. Here is why.</h2>
                <p>{mission.explanation}</p>
                {report.pixel.detected && (
                  <p data-testid="machine-reads"><strong>The machine reads:</strong>{" "}
                    <code style={{ whiteSpace: "pre-wrap" }}>{machineReads ?? "reading the pixels…"}</code></p>
                )}
                <div className="row" aria-label="Concepts">
                  {mission.concepts.map((c) => (
                    <Link key={c} className="badge" href={`/learn#${c}`}>{CONCEPT_LABEL[c] ?? c}</Link>
                  ))}
                </div>
                <div className="row">
                  {next ? <Link className="button primary" href={`/missions/${next.id}`}>Next: {next.title}</Link> : <Link className="button primary" href="/scan">Now scan your own file</Link>}
                </div>
              </section>
            )}

            <details className="panel" open={headerRelevant || task.kind === "tag"}>
              <summary><strong>Header</strong></summary>
              <HeaderTable header={report.volume.header} selectable={task.kind === "tag"} onSelect={setPickedTag} />
            </details>
            <details className="panel" open={mission.concepts.includes("preamble")}>
              <summary><strong>Preamble (first 128 bytes)</strong></summary>
              <PreambleHex preamble={report.volume.preamble} severity={report.preamble.severity} kind={report.preamble.kind} />
            </details>
          </div>
        </div>
      )}
    </main>
  );
}
