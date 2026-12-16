import Link from "next/link";

export default function Home() {
  return (
    <main className="shell stack">
      <div>
        <h1>SliceGuard Lab</h1>
        <p className="tagline" style={{ fontSize: "1.15rem" }}>Learn CT windowing by catching hidden attacks</p>
      </div>
      <p style={{ maxWidth: "46rem" }}>
        A free practice range for radiography and medical-imaging students. In ten short missions you learn Hounsfield units
        and window level and width by finding messages hidden in synthetic CT scans: in the pixels, in the DICOM header, and in
        the first 128 bytes of the file. AI tools are entering radiology, and their input is not trustworthy by default.
      </p>
      <div className="row">
        <Link className="button primary" href="/missions">Start missions</Link>
        <Link className="button" href="/scan">Scan a file</Link>
        <Link className="button" href="/benchmark">See the benchmark</Link>
      </div>
      <p className="small muted">
        Everything runs in your browser. Files you scan are never uploaded. No account needed.{" "}
        <Link href="/learn">Learn the concepts</Link> ·{" "}
        <a href="https://github.com/gwongy/sliceguard">Source code on GitHub</a>
      </p>
    </main>
  );
}
