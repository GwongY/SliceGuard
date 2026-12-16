"use client";

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import type { DicomVolume } from "@/lib/dicom/load";
import type { PixelFinding } from "@/lib/detect/pixel";
import { huToGray, PRESETS, WL_MAX, WL_MIN, WW_MAX, WW_MIN, windowRange } from "@/lib/window";

export interface ViewerProps {
  volume: DicomVolume;
  findings?: PixelFinding[];
  initialWindow?: { wl: number; ww: number };
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const fmt = (v: number) => String(Math.round(v * 10) / 10);

export default function Viewer({ volume, findings = [], initialWindow = { wl: 40, ww: 400 } }: ViewerProps) {
  const id = useId();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [wl, setWl] = useState(initialWindow.wl);
  const [ww, setWw] = useState(initialWindow.ww);
  const [frame, setFrame] = useState(Math.floor(volume.frames / 2));
  const [showBoxes, setShowBoxes] = useState(true);
  const [probe, setProbe] = useState<{ x: number; y: number } | null>(null);
  const { rows, columns, frames } = volume;

  const frameFindings = useMemo(() => findings.filter((f) => f.frame === frame), [findings, frame]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const image = ctx.createImageData(columns, rows);
    const hu = volume.hu[frame];
    for (let i = 0; i < hu.length; i++) {
      const gray = huToGray(hu[i], wl, ww);
      const g = volume.photometric === "MONOCHROME1" ? 255 - gray : gray;
      image.data[i * 4] = g;
      image.data[i * 4 + 1] = g;
      image.data[i * 4 + 2] = g;
      image.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(image, 0, 0);
    if (showBoxes) {
      ctx.lineWidth = Math.max(1, columns / 200);
      ctx.strokeStyle = "#fb7185";
      for (const f of frameFindings) ctx.strokeRect(f.box.x - 0.5, f.box.y - 0.5, f.box.w + 1, f.box.h + 1);
    }
  }, [volume, frame, wl, ww, showBoxes, frameFindings, rows, columns]);

  const setWindow = (nextWl: number, nextWw: number) => {
    setWl(clamp(nextWl, WL_MIN, WL_MAX));
    setWw(clamp(nextWw, WW_MIN, WW_MAX));
  };

  const probeFromPointer = (e: PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = clamp(Math.floor(((e.clientX - rect.left) / rect.width) * columns), 0, columns - 1);
    const y = clamp(Math.floor(((e.clientY - rect.top) / rect.height) * rows), 0, rows - 1);
    setProbe({ x, y });
  };

  const probeFromKey = (e: KeyboardEvent<HTMLCanvasElement>) => {
    const step = e.shiftKey ? 8 : 1;
    const delta: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step],
    };
    const d = delta[e.key];
    if (!d) return;
    e.preventDefault();
    const at = probe ?? { x: Math.floor(columns / 2), y: Math.floor(rows / 2) };
    setProbe({ x: clamp(at.x + d[0], 0, columns - 1), y: clamp(at.y + d[1], 0, rows - 1) });
  };

  const [lo, hi] = windowRange(wl, ww);
  const probeHU = probe ? volume.hu[frame][probe.y * columns + probe.x] : null;

  return (
    <section className="stack" aria-label="CT viewer">
      <div className="viewer-canvas-wrap">
        <canvas
          ref={canvasRef}
          width={columns}
          height={rows}
          className="viewer-canvas"
          tabIndex={0}
          role="img"
          aria-label={`CT slice ${frame + 1} of ${frames}. Move the pointer or use the arrow keys to read Hounsfield units.`}
          onPointerMove={probeFromPointer}
          onPointerDown={probeFromPointer}
          onPointerLeave={() => setProbe(null)}
          onKeyDown={probeFromKey}
        />
      </div>
      <div className="readout" data-testid="hu-readout">
        {probe && probeHU !== null ? `${probe.x}, ${probe.y}: ${fmt(probeHU)} HU` : "Point at the image to read its HU."}
      </div>

      <div className="row" role="group" aria-label="Window presets">
        {PRESETS.map((p) => (
          <button key={p.id} type="button" className="button" aria-pressed={wl === p.wl && ww === p.ww} onClick={() => setWindow(p.wl, p.ww)}>
            {p.label}
          </button>
        ))}
      </div>
      <p className="window-text" data-testid="window-range">Showing HU {fmt(lo)} to {fmt(hi)}</p>

      <div className="control">
        <label htmlFor={`${id}-wl`}>Window level (WL)</label>
        <input id={`${id}-wl`} type="range" min={WL_MIN} max={WL_MAX} step={1} value={wl} onChange={(e) => setWindow(Number(e.target.value), ww)} />
        <input aria-label="Window level number" type="number" min={WL_MIN} max={WL_MAX} value={wl} onChange={(e) => e.target.value !== "" && setWindow(Number(e.target.value), ww)} />
      </div>
      <div className="control">
        <label htmlFor={`${id}-ww`}>Window width (WW)</label>
        <input id={`${id}-ww`} type="range" min={WW_MIN} max={WW_MAX} step={1} value={ww} onChange={(e) => setWindow(wl, Number(e.target.value))} />
        <input aria-label="Window width number" type="number" min={WW_MIN} max={WW_MAX} value={ww} onChange={(e) => e.target.value !== "" && setWindow(wl, Number(e.target.value))} />
      </div>
      <div className="control">
        <label htmlFor={`${id}-frame`}>Frame {frame + 1} / {frames}</label>
        <input id={`${id}-frame`} type="range" min={0} max={frames - 1} step={1} value={frame} disabled={frames === 1} onChange={(e) => setFrame(Number(e.target.value))} />
        <span className="muted small">{frames === 1 ? "single frame" : ""}</span>
      </div>
      {findings.length > 0 && (
        <label className="row small">
          <input type="checkbox" checked={showBoxes} onChange={(e) => setShowBoxes(e.target.checked)} />
          Show detector boxes ({frameFindings.length} on this frame)
        </label>
      )}
    </section>
  );
}
