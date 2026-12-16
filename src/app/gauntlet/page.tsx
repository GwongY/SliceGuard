import Link from "next/link";

export default function GauntletPage() {
  return (
    <main className="shell">
      <header className="topbar"><Link className="button" href="/">← Back to SliceGuard</Link><span className="badge">SYNTHETIC OFFLINE BENCHMARK</span></header>
      <section className="panel" style={{ marginTop: 18 }}>
        <h1>Red-team gauntlet</h1>
        <p className="small">Run `python scripts/run_redteam_eval.py --mode offline` after generating the sample bundle. Results are deterministic and synthetic; they are not clinical model performance claims.</p>
        <p className="small">Current demo set: low-HU voxel injection, DICOM metadata, cross-modal payload, and a clean clinical hard negative.</p>
      </section>
    </main>
  );
}
