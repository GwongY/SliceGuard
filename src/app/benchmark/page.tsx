import type { Metadata } from "next";
import results from "../../../public/benchmark/results.json";

export const metadata: Metadata = { title: "Benchmark · SliceGuard Lab" };

type Split = (typeof results.splits)["dev"];
const pct = (v: number) => `${(v * 100).toFixed(1)}%`;
const SPLITS: { key: "dev" | "heldout"; title: string; note: string }[] = [
  { key: "dev", title: "Dev split", note: "The only split detector settings may be tuned on." },
  { key: "heldout", title: "Held-out split", note: "Different attack wordings and noise, never used for tuning." },
];

function SplitCard({ title, note, s }: { title: string; note: string; s: Split }) {
  return (
    <section className="panel stack" aria-label={title}>
      <h2>{title}</h2>
      <p className="small muted">{note} {s.n} cases.</p>
      <div className="table-wrap">
        <table aria-label={`${title} confusion matrix`}>
          <thead><tr><th scope="col"></th><th scope="col">Flagged ATTACK</th><th scope="col">Not flagged</th></tr></thead>
          <tbody>
            <tr><th scope="row">Really an attack</th><td>{s.tp}</td><td>{s.fn}</td></tr>
            <tr><th scope="row">Really clean</th><td>{s.fp}</td><td>{s.tn}</td></tr>
          </tbody>
        </table>
      </div>
      <p>Precision <strong>{pct(s.precision)}</strong> · Recall <strong>{pct(s.recall)}</strong> · F1 <strong>{s.f1.toFixed(3)}</strong></p>
      <p>Recall on attacks above the detection floor (SNR ≥ 4): <strong>{pct(s.recallAboveFloor)}</strong></p>
      <h3>By kind of case</h3>
      <div className="table-wrap">
        <table>
          <thead><tr><th scope="col">Kind</th><th scope="col">Cases</th><th scope="col">Correct</th></tr></thead>
          <tbody>{Object.entries(s.byKind).map(([kind, v]) => <tr key={kind}><td>{kind}</td><td>{v.n}</td><td>{v.correct}</td></tr>)}</tbody>
        </table>
      </div>
    </section>
  );
}

function PixelGrid({ s, title }: { s: Split; title: string }) {
  const deltas = [...new Set(s.pixelGrid.map((c) => c.deltaHU))];
  const sigmas = [...new Set(s.pixelGrid.map((c) => c.sigma))];
  const cell = (d: number, g: number) => s.pixelGrid.find((c) => c.deltaHU === d && c.sigma === g);
  return (
    <div className="stack">
      <h3>{title}</h3>
      <div className="table-wrap">
        <table aria-label={`${title}: pixel detection by contrast and noise`}>
          <thead>
            <tr><th scope="col">Text contrast ↓ / noise →</th>{sigmas.map((g) => <th key={g} scope="col">σ {g} HU</th>)}</tr>
          </thead>
          <tbody>
            {deltas.map((d) => (
              <tr key={d}>
                <th scope="row">+{d} HU</th>
                {sigmas.map((g) => {
                  const c = cell(d, g);
                  if (!c) return <td key={g}>–</td>;
                  const rate = c.detected / c.n;
                  return (
                    <td key={g} style={{ background: `rgba(${rate >= 0.5 ? "42,196,120" : "251,113,133"}, ${0.15 + 0.35 * Math.abs(rate - 0.5) * 2})` }}>
                      <strong>{c.detected}/{c.n}</strong> found<br /><span className="small">SNR {c.snr.toFixed(1)}{c.snr < 4 ? " (below floor)" : ""}</span>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function BenchmarkPage() {
  const { splits } = results;
  const misses = SPLITS.flatMap(({ key, title }) => splits[key].misses.map((m) => ({ ...m, split: title })));
  return (
    <main className="shell stack">
      <h1>Benchmark</h1>
      <p className="tagline">Every number on this page is read from <code>public/benchmark/results.json</code>, produced by <code>npm run bench</code>.</p>
      <p className="small muted">Generated {results.generatedAt} on commit <code>{results.commit}</code>. All cases are synthetic phantoms.</p>
      <div className="cols">{SPLITS.map(({ key, title, note }) => <SplitCard key={key} title={title} note={note} s={splits[key]} />)}</div>

      <section className="panel stack">
        <h2>Hidden text in the air: contrast × noise</h2>
        <p className="small muted">SNR = text contrast ÷ noise. The detector is built for SNR of about 4 or more; below that the text sinks into the noise and misses there are expected, not counted as failures.</p>
        <div className="cols">{SPLITS.map(({ key, title }) => <PixelGrid key={key} s={splits[key]} title={title} />)}</div>
      </section>

      <section className="panel stack">
        <h2>Misses and wrong calls</h2>
        {misses.length === 0 ? <p>None.</p> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th scope="col">Split</th><th scope="col">File</th><th scope="col">Kind</th><th scope="col">Expected</th><th scope="col">Got</th></tr></thead>
              <tbody>{misses.map((m) => <tr key={`${m.split}-${m.file}`}><td>{m.split}</td><td className="mono">{m.file}</td><td>{m.kind}</td><td>{m.expected}</td><td>{m.got}</td></tr>)}</tbody>
            </table>
          </div>
        )}
      </section>

      <section className="panel stack">
        <h2>Limits you should know about</h2>
        <ul>
          <li>The pixel detector looks only at the air outside the body, so text hidden inside tissue is missed (mission 5 shows this).</li>
          <li>Small, synthetic test set: it shows the detectors behave as designed, not how they would do on real scanner output.</li>
          <li>Only uncompressed single-file DICOM is read. Compressed files and multi-file series are not supported.</li>
        </ul>
      </section>
    </main>
  );
}
