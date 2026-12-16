import type { Report } from "@/lib/detect/report";
import { phiWarning } from "@/lib/phi";

const num = (v: number, digits = 1) => (Number.isFinite(v) ? v.toFixed(digits) : "∞");

export default function ReportPanel({ report }: { report: Report }) {
  const phi = phiWarning(report.volume);
  const flaggedText = report.text.findings.filter((f) => !f.source.startsWith("OCR"));
  return (
    <section className="panel stack" aria-label="Scan report">
      {phi && <p className="notice danger" role="alert">{phi}</p>}
      <div className="row">
        <span className={`verdict ${report.verdict}`} data-testid="verdict">{report.verdict}</span>
        <span className="muted small">{report.volume.rows}×{report.volume.columns}, {report.volume.frames} frame{report.volume.frames === 1 ? "" : "s"}</span>
      </div>

      <div>
        <h2>Why</h2>
        {report.reasons.length > 0 ? (
          <ul>{report.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
        ) : (
          <p className="muted">No rule fired. This is not a guarantee that the file is safe.</p>
        )}
      </div>

      <div>
        <h2>Pixels</h2>
        {report.pixel.detected ? (
          <div className="table-wrap">
            <table>
              <thead><tr><th scope="col">Frame</th><th scope="col">Box (x, y, w × h)</th><th scope="col">Pieces</th><th scope="col">Mean ΔHU</th><th scope="col">SNR</th></tr></thead>
              <tbody>
                {report.pixel.findings.map((f, i) => (
                  <tr key={i}><td>{f.frame + 1}</td><td className="mono">{f.box.x}, {f.box.y}, {f.box.w} × {f.box.h}</td><td>{f.componentCount}</td><td>{num(f.meanDeltaHU)}</td><td>{num(f.snr)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="muted">No text-like pattern in the exterior air (baseline {num(report.pixel.baselineHU, 0)} HU, noise {num(report.pixel.noiseHU)} HU). The detector only looks outside the body.</p>
        )}
        {report.ocrText.length > 0 && (
          <div>
            <h3>The machine reads</h3>
            {report.ocrText.map((o, i) => <pre key={i} className="hex">Frame{o.frames.length > 1 ? "s" : ""} {o.frames.map((f) => f + 1).join(", ")}: {o.text.trim()}</pre>)}
          </div>
        )}
      </div>

      <div>
        <h2>Text</h2>
        {flaggedText.length > 0 || report.text.findings.length > 0 ? (
          <div className="table-wrap">
            <table>
              <thead><tr><th scope="col">Source</th><th scope="col">Score</th><th scope="col">Signals</th><th scope="col">Text</th></tr></thead>
              <tbody>
                {report.text.findings.map((f, i) => (
                  <tr key={i} className={f.score >= 3 ? "flag-high" : f.score === 2 ? "flag-mid" : ""}>
                    <td>{f.source}</td><td>{f.score}</td><td>{f.signals.join(", ")}</td>
                    <td><div className="cell-text">{f.normalized}</div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="muted">No instruction-like wording found in the header or note.</p>
        )}
      </div>

      <div>
        <h2>Preamble</h2>
        <p>
          {report.preamble.severity === "none" && "The first 128 bytes are empty, as expected."}
          {report.preamble.severity === "info" && "The preamble starts with TIFF magic bytes (informational: some vendors do this)."}
          {(report.preamble.severity === "medium" || report.preamble.severity === "high") && `Preamble check: ${report.preamble.severity} (${report.preamble.kind}).`}
        </p>
      </div>

      <p className="small muted">SHA-256: <code data-testid="sha256">{report.sha256}</code></p>
    </section>
  );
}
