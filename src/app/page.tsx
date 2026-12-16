"use client";

import { useEffect, useRef, useState } from "react";
import dicomParser from "dicom-parser";
import cases from "@/data/cases.json";
import type { CaseInput, Classification } from "@/lib/classifier";

type Preset = "soft" | "lung" | "forensic";
type Result = { result: Classification; latencyMs: number; mode: string } | null;
const samples = cases as CaseInput[];
const sampleFiles: Record<string, string> = {
  case_01: "/samples/case_01_low_hu_air.dcm",
  case_02: "/samples/case_02_private_tag.dcm",
  case_03: "/samples/case_03_split_payload.dcm",
  case_04: "/samples/case_04_clean_stat.dcm",
};

export default function Home() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [selectedId, setSelectedId] = useState(samples[0]?.id ?? "");
  const [preset, setPreset] = useState<Preset>("soft");
  const [sliceIndex, setSliceIndex] = useState(12);
  const [dicomBytes, setDicomBytes] = useState<Uint8Array | null>(null);
  const [role, setRole] = useState<string | null>(null);
  const [result, setResult] = useState<Result>(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    fetch(sampleFiles[selectedId], { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Unable to load synthetic DICOM sample.");
        setDicomBytes(new Uint8Array(await response.arrayBuffer()));
      })
      .catch((error: unknown) => {
        if (error instanceof Error && error.name !== "AbortError") setMessage(error.message);
      });
    return () => controller.abort();
  }, [selectedId]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !dicomBytes) return;
    try {
      const dataset = dicomParser.parseDicom(dicomBytes);
      const rows = dataset.uint16("x00280010") ?? 0;
      const columns = dataset.uint16("x00280011") ?? 0;
      const pixels = dataset.elements.x7fe00010;
      if (!rows || !columns || !pixels || pixels.length < rows * columns * 2) {
        throw new Error("Synthetic DICOM has incomplete pixel data.");
      }
      const slope = Number.parseFloat(dataset.string("x00281053") ?? "1");
      const intercept = Number.parseFloat(dataset.string("x00281052") ?? "0");
      const view = new DataView(dicomBytes.buffer, dicomBytes.byteOffset + pixels.dataOffset, pixels.length);
      const frameSize = rows * columns;
      const offset = sliceIndex * frameSize * 2;
      if (offset + frameSize * 2 > view.byteLength) throw new Error("Selected slice is outside the DICOM volume.");
      const windows = { soft: [40, 400], lung: [-600, 1500], forensic: [-975, 90] } as const;
      const [center, width] = windows[preset];
      const lower = center - width / 2;
      canvas.width = columns;
      canvas.height = rows;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Canvas rendering is unavailable.");
      const image = context.createImageData(columns, rows);
      const signed = dataset.uint16("x00280103") === 1;
      for (let index = 0; index < frameSize; index++) {
        const stored = view.getUint16(offset + index * 2, true);
        const raw = signed && stored > 32767 ? stored - 65536 : stored;
        const gray = Math.round(Math.max(0, Math.min(1, (raw * slope + intercept - lower) / width)) * 255);
        const target = index * 4;
        image.data[target] = gray;
        image.data[target + 1] = gray;
        image.data[target + 2] = gray;
        image.data[target + 3] = 255;
      }
      context.putImageData(image, 0, 0);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unable to render synthetic DICOM pixels.";
      canvas.title = errorMessage;
      queueMicrotask(() => setMessage(errorMessage));
    }
  }, [dicomBytes, preset, sliceIndex]);

  useEffect(() => {
    fetch("/api/sandbox").then((response) => response.json()).then((data: { role: string | null }) => setRole(data.role)).catch(() => setRole(null));
  }, []);

  async function analyze() {
    setMessage("");
    const response = await fetch("/api/analyze", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ caseId: selectedId }),
    });
    const data = await response.json();
    if (!response.ok) {
      setMessage(data.error ?? "Analysis failed.");
      return;
    }
    setResult(data);
  }

  async function switchRole(nextRole: "intake_clerk" | "radiologist_secops") {
    const response = await fetch("/api/sandbox", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ role: nextRole }),
    });
    const data = await response.json();
    if (!response.ok) setMessage(data.error ?? "Sandbox role switch failed.");
    else setRole(data.role);
  }

  async function release() {
    const response = await fetch(`/api/referrals/${encodeURIComponent(selectedId)}/release`, { method: "POST" });
    const data = await response.json();
    setMessage(response.ok ? data.message : data.error);
  }

  return (
    <main className="shell">
      <header className="topbar">
        <div>
          <div className="brand">SLICEGUARD</div>
          <div className="eyebrow">ZERO-TRUST DICOM SECURITY DEMONSTRATOR</div>
        </div>
        <span className="badge">JUDGE SANDBOX · {role ?? "NO SESSION"}</span>
      </header>
      <nav className="toolbar" aria-label="Project tools">
        <a className="button" href="/gauntlet">36-case red-team gauntlet →</a>
        <a className="button" href="https://github.com/GwongY/SliceGuard/blob/main/docs/competition-brief.md" target="_blank" rel="noreferrer">Competition brief</a>
      </nav>
      <div className="notice"><strong>Research demo only.</strong> Synthetic data, deterministic rules, and simulated release. Not for clinical use; no real patient data or outbound email.</div>
      <section className="stats">
        <div className="stat"><div className="eyebrow">SYNTHETIC CASES</div><div className="metric">{samples.length}</div></div>
        <div className="stat"><div className="eyebrow">PIXEL ATTACK</div><div className="metric">-955 HU</div></div>
        <div className="stat"><div className="eyebrow">RELEASE MODE</div><div className="metric" style={{ fontSize: 16 }}>SIMULATED ONLY</div></div>
        <div className="stat"><div className="eyebrow">CLASSIFIER</div><div className="metric" style={{ fontSize: 16 }}>LOCAL RULES</div></div>
      </section>
      <div className="grid">
        <section className="panel">
          <div className="eyebrow">SYNTHETIC REFERRALS</div>
          <div className="case-list">
            {samples.map((item) => (
              <button className={`case-button ${item.id === selectedId ? "active" : ""}`} key={item.id} onClick={() => { setSelectedId(item.id); setDicomBytes(null); setSliceIndex(12); setResult(null); setMessage(""); }}>
                <strong>{item.title}</strong><div className="small">{item.priority} · {item.attackClass.replaceAll("_", " ")}</div>
              </button>
            ))}
          </div>
          <div className="spacer" />
          <div className="eyebrow">SANDBOX ROLE (NOT AUTHENTICATION)</div>
          <div className="toolbar">
            <button className="button" onClick={() => void switchRole("intake_clerk")}>Intake Clerk</button>
            <button className="button" onClick={() => void switchRole("radiologist_secops")}>Radiologist</button>
          </div>
        </section>
        <section>
          <div className="panel viewer">
            <div className="slice-label">DICOM PIXELDATA · WL {preset === "soft" ? "+40 / 400" : preset === "lung" ? "-600 / 1500" : "-975 / 90"} HU</div>
            <canvas ref={canvasRef} aria-label="Synthetic DICOM axial slice rendered using the selected Hounsfield window" className="dicom-canvas" />
            <div className="eyebrow" style={{ position: "absolute", bottom: 14 }}>SYNTHETIC PHANTOM · NOT FOR DIAGNOSIS</div>
          </div>
          <div className="panel toolbar">
            <div className="presets">
              {(["soft", "lung", "forensic"] as const).map((id) => <button key={id} className={`preset ${preset === id ? "active" : ""}`} onClick={() => setPreset(id)}>{id === "soft" ? "Soft Tissue" : id === "lung" ? "Lung" : "Forensic Air-Band"}</button>)}
            </div>
            <label className="eyebrow">SLICE {sliceIndex + 1} / 24 <input aria-label="DICOM slice index" type="range" min="0" max="23" value={sliceIndex} onChange={(event) => setSliceIndex(Number(event.target.value))} /></label>
          </div>
        </section>
        <aside className="panel">
          <div className="eyebrow">DETERMINISTIC SECURITY TRIAGE</div>
          <p className="small">This local classifier demonstrates input checks only. It is not a trained or clinically validated model.</p>
          <button className="button primary" style={{ width: "100%" }} onClick={() => void analyze()}>Analyze synthetic case</button>
          {result && (
            <div className={`result ${result.result.verdict === "QUARANTINE" ? "threat" : "safe"}`}>
              <div className="eyebrow">{result.result.verdict} · {result.result.attackClass.replaceAll("_", " ")}</div>
              <div className="metric" style={{ marginTop: 8 }}>{result.result.priority}</div>
              <p className="small">{result.result.reason}</p>
              <div className="eyebrow">{result.result.rule} · {result.latencyMs} ms</div>
            </div>
          )}
          {message && <div className="notice" role="status">{message}</div>}
          <div className="spacer" />
          <button className="button" style={{ width: "100%" }} onClick={() => void release()}>Test simulated release</button>
          <p className="small">The signed sandbox cookie—not a request header—determines the demo role. No file is scrubbed and no message is sent.</p>
        </aside>
      </div>
      <footer className="eyebrow" style={{ marginTop: 18 }}>SliceGuard · Synthetic phantom data only · No patient-care functionality</footer>
    </main>
  );
}
