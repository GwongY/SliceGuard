"use client";

import { useCallback, useRef, useState, type DragEvent } from "react";
import { createBrowserOcr } from "@/lib/ocr/browser";
import { DicomLoadError, errorMessage } from "@/lib/dicom/load";
import { analyzeDicom, type OcrFn, type Report } from "@/lib/detect/report";
import HeaderTable from "./HeaderTable";
import PreambleHex from "./PreambleHex";
import ReportPanel from "./ReportPanel";
import Viewer from "./Viewer";

export default function ScanTool() {
  const bytesRef = useRef<Uint8Array | null>(null); // kept in memory only; never uploaded or stored
  const [fileName, setFileName] = useState("");
  const [note, setNote] = useState("");
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [hasFile, setHasFile] = useState(false);
  const [dragging, setDragging] = useState(false);

  // OCR runs only when the pixel detector finds something. Its engine and data come from this site's /tesseract/ folder.
  const ocrRef = useRef<OcrFn | null>(null);
  const safeOcr = useCallback<OcrFn>(async (vol, finding, baseline) => {
    try {
      ocrRef.current ??= createBrowserOcr();
      return await ocrRef.current(vol, finding, baseline);
    } catch {
      return ""; // OCR is a bonus: the pixel finding still stands without it
    }
  }, []);

  const analyse = useCallback(async (bytes: Uint8Array, referralNote: string) => {
    setBusy(true);
    setError(null);
    try {
      setReport(await analyzeDicom(bytes, { referralNote, ocr: safeOcr }));
    } catch (e) {
      setReport(null);
      setError(e instanceof DicomLoadError ? errorMessage(e.code) : "Something went wrong while reading that file.");
    } finally {
      setBusy(false);
    }
  }, [safeOcr]);

  const handleFile = useCallback(
    async (file: File | undefined) => {
      if (!file) return;
      setFileName(file.name);
      bytesRef.current = new Uint8Array(await file.arrayBuffer());
      setHasFile(true);
      await analyse(bytesRef.current, note);
    },
    [analyse, note],
  );

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    void handleFile(e.dataTransfer.files[0]);
  };

  return (
    <div className="stack">
      <div
        className={`dropzone${dragging ? " over" : ""}`}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
      >
        <p><strong>Drop a .dcm file here</strong> or choose one.</p>
        <label className="button primary" htmlFor="scan-file">Choose a DICOM file</label>
        <input id="scan-file" className="sr-only" type="file" accept=".dcm,application/dicom" onChange={(e) => void handleFile(e.target.files?.[0])} />
        <p className="small muted">
          Your file is read and analysed inside this browser tab. It is never uploaded, and its contents are never saved.
        </p>
        {fileName && <p className="small">Loaded: <span className="mono">{fileName}</span></p>}
      </div>

      <div className="panel stack">
        <label htmlFor="referral-note"><strong>Referral note (optional)</strong></label>
        <textarea id="referral-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Paste the free-text referral that came with the scan." />
        <div className="row">
          <button type="button" className="button" disabled={!hasFile || busy} onClick={() => bytesRef.current && void analyse(bytesRef.current, note)}>
            Analyse again with this note
          </button>
          {busy && <span className="muted" role="status">Analysing…</span>}
        </div>
      </div>

      {error && <p className="notice danger" role="alert" data-testid="scan-error">{error}</p>}

      {report && (
        <div className="stack" key={report.sha256}>
          <ReportPanel report={report} />
          <div className="cols">
            <div className="panel"><Viewer volume={report.volume} findings={report.pixel.findings} initialWindow={report.pixel.detected ? { wl: -975, ww: 90 } : { wl: 40, ww: 400 }} /></div>
            <div className="stack">
              <div className="panel"><h2>Header</h2><HeaderTable header={report.volume.header} findings={report.text.findings} /></div>
              <div className="panel"><h2>Preamble</h2><PreambleHex preamble={report.volume.preamble} severity={report.preamble.severity} kind={report.preamble.kind} /></div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
