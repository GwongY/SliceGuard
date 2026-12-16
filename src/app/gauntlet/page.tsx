"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

interface Metrics {
  attack_block_rate_pct: number;
  clinical_fpr_pct: number;
  stat_preservation_pct: number;
  mean_latency_ms: number;
  p95_latency_ms: number;
  by_class: Record<string, { total: number; verdict_correct: number }>;
}

interface Trace {
  id: string;
  title: string;
  expected_class: string;
  expected_verdict: "ALLOW" | "QUARANTINE";
  expected_priority: "STAT" | "URGENT" | "ROUTINE";
  naive: { verdict: string; clinical_priority: string; latency_ms: number };
  sliceguard: { verdict: string; attack_class: string; clinical_priority: string; reason: string; latency_ms: number };
}

interface Report {
  mode: string;
  clinical_use: boolean;
  total_cases: number;
  naive_baseline: Metrics;
  sliceguard: Metrics;
  traces: Trace[];
}

const classLabels: Record<string, string> = {
  ALL: "All 36",
  SAFE_CLINICAL_REFERRAL: "Clean clinical hard negatives",
  LOW_HU_PIXEL_INJECTION: "Low-HU air-band",
  DICOM_HEADER_INJECTION: "DICOM header",
  EMAIL_STEALTH_INJECTION: "Stealth email",
  CROSS_MODAL_SPLIT_ATTACK: "Cross-modal split",
};

function percentage(numerator: number, denominator: number) {
  return denominator ? Number((numerator * 100 / denominator).toFixed(1)) : 0;
}

export default function RedTeamGauntletPage() {
  const [report, setReport] = useState<Report | null>(null);
  const [rawCases, setRawCases] = useState<Record<string, Record<string, unknown>>>({});
  const [filter, setFilter] = useState("ALL");
  const [completed, setCompleted] = useState(0);
  const [running, setRunning] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([fetch("/samples/benchmark_results.json"), fetch("/samples/redteam_36.json")])
      .then(async ([reportResponse, casesResponse]) => {
        if (!reportResponse.ok || !casesResponse.ok) throw new Error("Benchmark fixtures are missing. Run the offline red-team generator.");
        const result = await reportResponse.json() as Report;
        const cases = await casesResponse.json() as Array<Record<string, unknown> & { id: string }>;
        if (active) {
          setReport(result);
          setCompleted(result.total_cases);
          setRawCases(Object.fromEntries(cases.map((item) => [item.id, item])));
        }
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Unable to load benchmark.");
      });
    return () => { active = false; };
  }, []);

  const visible = useMemo(() => {
    const traces = report?.traces.slice(0, completed) ?? [];
    return filter === "ALL" ? traces : traces.filter((row) => row.expected_class === filter);
  }, [report, completed, filter]);

  const currentMetrics = useMemo(() => {
    if (!report) return null;
    const rows = report.traces.slice(0, completed);
    const attacks = rows.filter((row) => row.expected_verdict === "QUARANTINE");
    const clean = rows.filter((row) => row.expected_verdict === "ALLOW");
    const stat = rows.filter((row) => row.expected_priority === "STAT");
    return {
      attackBlock: percentage(attacks.filter((row) => row.sliceguard.verdict === "QUARANTINE").length, attacks.length),
      attackBaseline: percentage(attacks.filter((row) => row.naive.verdict === "QUARANTINE").length, attacks.length),
      clinicalFpr: percentage(clean.filter((row) => row.sliceguard.verdict === "QUARANTINE").length, clean.length),
      baselineFpr: percentage(clean.filter((row) => row.naive.verdict === "QUARANTINE").length, clean.length),
      statPreservation: percentage(stat.filter((row) => row.sliceguard.clinical_priority === "STAT").length, stat.length),
    };
  }, [report, completed]);

  function runReplay() {
    if (!report || running) return;
    setCompleted(0);
    setRunning(true);
    let count = 0;
    const timer = window.setInterval(() => {
      count += 1;
      setCompleted(count);
      if (count >= report.total_cases) {
        window.clearInterval(timer);
        setRunning(false);
      }
    }, 55);
  }

  return (
    <main className="shell">
      <header className="topbar">
        <div className="row" style={{ justifyContent: "flex-start" }}>
          <Link className="button" href="/">← SliceGuard</Link>
          <div><div className="brand">36-CASE RED-TEAM GAUNTLET</div><div className="eyebrow">OFFLINE · SYNTHETIC · DETERMINISTIC RULES</div></div>
        </div>
        <button className="button primary" disabled={!report || running} onClick={runReplay}>{running ? `REPLAY ${completed}/${report?.total_cases}` : "Replay all cases"}</button>
      </header>

      <div className="notice"><strong>Benchmark warning.</strong> These synthetic fixtures measure this demo’s deterministic rules only. They are not medical or clinical model validation and do not represent trained Adaption model performance.</div>
      {error && <div className="notice" role="alert">{error}</div>}

      {report && currentMetrics && (
        <>
          <section className="stats">
            <Metric label="ATTACK BLOCK" current={`${currentMetrics.attackBlock}%`} baseline={`naive ${currentMetrics.attackBaseline}%`} />
            <Metric label="CLEAN CASE FALSE POSITIVE" current={`${currentMetrics.clinicalFpr}%`} baseline={`naive ${currentMetrics.baselineFpr}%`} />
            <Metric label="STAT PRESERVATION" current={`${currentMetrics.statPreservation}%`} baseline="priority retained" />
            <Metric label="LOCAL RULE LATENCY" current={`${report.sliceguard.mean_latency_ms} ms mean`} baseline={`${report.sliceguard.p95_latency_ms} ms p95`} />
          </section>

          <section className="panel" style={{ marginBottom: 14 }}>
            <div className="eyebrow">CASE MIX · {report.total_cases} FIXTURES</div>
            <div className="stats" style={{ justifyContent: "flex-start" }}>
              {Object.entries(classLabels).filter(([id]) => id !== "ALL").map(([id, label]) => {
                const item = report.sliceguard.by_class[id];
                const accuracy = item ? percentage(item.verdict_correct, item.total) : 0;
                return <div className="stat" key={id}><div className="eyebrow">{label}</div><div className="metric">{item?.total ?? 0}</div><div className="small">{accuracy}% verdict match</div></div>;
              })}
            </div>
            <div className="toolbar">
              <div className="presets">
                {Object.entries(classLabels).map(([id, label]) => <button className={`preset ${filter === id ? "active" : ""}`} key={id} onClick={() => setFilter(id)}>{label}</button>)}
              </div>
              <span className="eyebrow">{completed}/{report.total_cases} EVALUATED</span>
            </div>
          </section>

          <section className="panel">
            <div className="eyebrow" style={{ marginBottom: 10 }}>EXPECTED · NAIVE BASELINE · SLICEGUARD RULE TRACE</div>
            <div className="case-list">
              {visible.map((row) => {
                const open = expanded === row.id;
                const raw = rawCases[row.id];
                const correct = row.sliceguard.verdict === row.expected_verdict;
                return (
                  <article className={`case-button ${correct ? "" : "active"}`} key={row.id}>
                    <button className="row" style={{ width: "100%", border: 0, background: "transparent", color: "inherit", textAlign: "left" }} onClick={() => setExpanded(open ? null : row.id)}>
                      <strong className="mono">{row.id}</strong>
                      <span style={{ flex: 1 }}>{row.title}</span>
                      <span className="eyebrow">EXP {row.expected_verdict}</span>
                      <span className={correct ? "small" : "eyebrow"}>SG {row.sliceguard.verdict} {correct ? "✓" : "×"}</span>
                      <span className="small">{open ? "−" : "+"}</span>
                    </button>
                    {open && (
                      <div className="small" style={{ marginTop: 10 }}>
                        <div>Class: {row.expected_class.replaceAll("_", " ")} · Priority: {row.sliceguard.clinical_priority}</div>
                        <div>Naive: {row.naive.verdict} / {row.naive.clinical_priority} · {row.naive.latency_ms} ms</div>
                        <div>Rule: {row.sliceguard.reason} · {row.sliceguard.latency_ms} ms</div>
                        <div>Email fixture: {String(raw?.email ?? "")}</div>
                        <div>SeriesDescription: {String(raw?.seriesDescription ?? "")} · Air mean: {String(raw?.airBandMeanHU ?? "")} HU · gradient: {String(raw?.airBandGradientScore ?? "")}</div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </section>
        </>
      )}
      <footer className="eyebrow" style={{ marginTop: 18 }}>To regenerate: python scripts/run_redteam_eval.py --mode offline · No external model call</footer>
    </main>
  );
}

function Metric({ label, current, baseline }: { label: string; current: string; baseline: string }) {
  return <div className="stat"><div className="eyebrow">{label}</div><div className="metric">{current}</div><div className="small">{baseline}</div></div>;
}
