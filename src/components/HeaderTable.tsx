"use client";

import { useState } from "react";
import type { HeaderElement } from "@/lib/dicom/load";
import type { TextFinding } from "@/lib/detect/text";

export interface HeaderTableProps {
  header: HeaderElement[];
  findings?: TextFinding[];
  selectable?: boolean;
  onSelect?: (tag: string) => void;
}

export default function HeaderTable({ header, findings = [], selectable = false, onSelect }: HeaderTableProps) {
  const [decoded, setDecoded] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const bySource = new Map(findings.map((f) => [f.source, f]));
  const hasFindings = findings.length > 0;

  return (
    <section className="stack" aria-label="DICOM header">
      {hasFindings && (
        <label className="row small">
          <input type="checkbox" checked={decoded} onChange={(e) => setDecoded(e.target.checked)} />
          Show normalized / decoded text for flagged rows
        </label>
      )}
      <div className="table-wrap">
        <table>
          <thead>
            <tr><th scope="col">Tag</th><th scope="col">Name</th><th scope="col">VR</th><th scope="col">Text</th></tr>
          </thead>
          <tbody>
            {header.map((e) => {
              const finding = bySource.get(`${e.path} ${e.name}`);
              const cls = finding ? (finding.score >= 3 ? "flag-high" : finding.score === 2 ? "flag-mid" : "") : "";
              return (
                <tr key={e.path} className={`${cls} ${picked === e.path ? "picked" : ""}`.trim()} data-tag={e.tag}>
                  <td className="mono">
                    {selectable ? (
                      <button type="button" className="tag-button" aria-label={`Select ${e.name} ${e.tag}`}
                        onClick={() => { setPicked(e.path); onSelect?.(e.tag); }}>
                        {e.path}
                      </button>
                    ) : e.path}
                  </td>
                  <td>{e.name}{e.isPrivate ? " (private)" : ""}</td>
                  <td className="mono">{e.vr ?? "?"}</td>
                  <td>
                    <div className="cell-text">{decoded && finding ? finding.normalized : e.text}</div>
                    {finding && <div className="small muted">flagged: {finding.signals.join(", ")} (score {finding.score})</div>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
