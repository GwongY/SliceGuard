import type { PreambleSeverity } from "@/lib/detect/preamble";

const KIND_TEXT: Record<string, string> = {
  empty: "All zeros: the normal, empty preamble.",
  tiff: "Starts with TIFF magic bytes. Some vendors write dual-format files this way, so this is informational.",
  "windows-executable": "Starts with MZ, the signature of a Windows program.",
  elf: "Starts with the signature of a Linux program (ELF).",
  zip: "Starts with the signature of a ZIP archive.",
  pdf: "Starts with the signature of a PDF document.",
  script: "Starts with #!, the marker of a script.",
  unknown: "Not empty and not a known format.",
};

export default function PreambleHex({ preamble, severity, kind }: { preamble: Uint8Array; severity: PreambleSeverity; kind: string }) {
  const lines: React.ReactNode[] = [];
  for (let offset = 0; offset < preamble.length; offset += 16) {
    const chunk = Array.from(preamble.subarray(offset, offset + 16));
    const hex = chunk.map((b) => b.toString(16).padStart(2, "0")).join(" ").padEnd(47, " ");
    const ascii = chunk.map((b) => (b >= 0x20 && b < 0x7f ? String.fromCharCode(b) : ".")).join("");
    const first = offset === 0 && severity !== "none";
    lines.push(
      <div key={offset}>
        {offset.toString(16).padStart(4, "0")}  <span className={first ? "hi" : undefined}>{hex}</span>  {ascii}
      </div>,
    );
  }
  return (
    <section aria-label="DICOM preamble, first 128 bytes" className="stack">
      <p className="small">
        <span className="badge">preamble: {severity}</span> {KIND_TEXT[kind] ?? kind}
      </p>
      <pre className="hex" tabIndex={0} aria-label="Hex dump of the first 128 bytes">{lines}</pre>
    </section>
  );
}
