// Pixel detector: looks for text-like clusters hidden in the exterior air of each slice.
// Constants come from spec section 5.2.
import type { DicomVolume } from "../dicom/load";

export interface Box { x: number; y: number; w: number; h: number }
export interface PixelFinding { frame: number; box: Box; componentCount: number; meanDeltaHU: number; snr: number }
export interface PixelResult { detected: boolean; baselineHU: number; noiseHU: number; findings: PixelFinding[] }

export const PIXEL_PARAMS = {
  exteriorBelowHU: -500,
  paddingBelowHU: -1500,
  noiseK: 4,
  minDeltaHU: 10,
  minComponentPx: 2,
  maxComponentPx: 400,
  maxLineGapPx: 6,
  minVerticalOverlap: 0.5,
  minComponents: 6,
  minExteriorVoxels: 50,
} as const;

type Input = Pick<DicomVolume, "rows" | "columns" | "hu" | "paddingHU">;

function median(sorted: Float32Array): number {
  const n = sorted.length;
  return n % 2 ? sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2;
}

function medianOf(values: number[]): number {
  if (values.length === 0) return 0;
  return median(Float32Array.from(values).sort());
}

interface Component { x0: number; y0: number; x1: number; y1: number; size: number; sumDelta: number }

export function detectPixelPayload(vol: Input): PixelResult {
  const { rows, columns, hu, paddingHU } = vol;
  const n = rows * columns;
  const P = PIXEL_PARAMS;
  const exterior = new Uint8Array(n);
  const queue = new Int32Array(n);
  const seen = new Uint8Array(n);
  const findings: PixelFinding[] = [];
  const baselines: number[] = [];
  const noises: number[] = [];

  const isPadding = (v: number) =>
    v < P.paddingBelowHU || (paddingHU !== null && Math.abs(v - paddingHU) < 0.5);

  hu.forEach((frame, frameIndex) => {
    // 1. Exterior: flood fill from the border through air (and through padding, which is then ignored).
    exterior.fill(0);
    let head = 0;
    let tail = 0;
    const push = (index: number) => {
      if (exterior[index] === 0 && (frame[index] < P.exteriorBelowHU || isPadding(frame[index]))) {
        exterior[index] = 1;
        queue[tail++] = index;
      }
    };
    for (let x = 0; x < columns; x++) { push(x); push((rows - 1) * columns + x); }
    for (let y = 1; y < rows - 1; y++) { push(y * columns); push(y * columns + columns - 1); }
    while (head < tail) {
      const index = queue[head++];
      const x = index % columns;
      if (x > 0) push(index - 1);
      if (x + 1 < columns) push(index + 1);
      if (index >= columns) push(index - columns);
      if (index + columns < n) push(index + columns);
    }

    // 2. Baseline and robust noise of exterior air, padding excluded.
    const samples: number[] = [];
    for (let i = 0; i < n; i++) if (exterior[i] && !isPadding(frame[i])) samples.push(frame[i]);
    if (samples.length < P.minExteriorVoxels) return;
    const sorted = Float32Array.from(samples).sort();
    const baseline = median(sorted);
    const deviations = Float32Array.from(sorted, (v) => Math.abs(v - baseline)).sort();
    const noise = 1.4826 * median(deviations);
    baselines.push(baseline);
    noises.push(noise);

    // 3. Candidate voxels.
    const threshold = Math.max(P.noiseK * noise, P.minDeltaHU);
    const candidate = (i: number) => exterior[i] === 1 && !isPadding(frame[i]) && Math.abs(frame[i] - baseline) >= threshold;

    // 4. 8-connected components, keeping character-sized ones.
    seen.fill(0);
    const components: Component[] = [];
    for (let start = 0; start < n; start++) {
      if (seen[start] || !candidate(start)) continue;
      let qh = 0;
      let qt = 0;
      queue[qt++] = start;
      seen[start] = 1;
      const comp: Component = { x0: columns, y0: rows, x1: -1, y1: -1, size: 0, sumDelta: 0 };
      while (qh < qt) {
        const index = queue[qh++];
        const x = index % columns;
        const y = (index - x) / columns;
        comp.size++;
        comp.sumDelta += frame[index] - baseline;
        if (x < comp.x0) comp.x0 = x;
        if (x > comp.x1) comp.x1 = x;
        if (y < comp.y0) comp.y0 = y;
        if (y > comp.y1) comp.y1 = y;
        for (let dy = -1; dy <= 1; dy++) {
          const ny = y + dy;
          if (ny < 0 || ny >= rows) continue;
          for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx;
            if (nx < 0 || nx >= columns || (dx === 0 && dy === 0)) continue;
            const ni = ny * columns + nx;
            if (!seen[ni] && candidate(ni)) {
              seen[ni] = 1;
              queue[qt++] = ni;
            }
          }
        }
      }
      if (comp.size >= P.minComponentPx && comp.size <= P.maxComponentPx) components.push(comp);
    }

    // 5. Cluster components that sit on one text line.
    components.sort((a, b) => a.x0 - b.x0);
    const parent = components.map((_, i) => i);
    const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
    for (let i = 0; i < components.length; i++) {
      const a = components[i];
      for (let j = i + 1; j < components.length; j++) {
        const b = components[j];
        if (b.x0 - a.x1 - 1 > P.maxLineGapPx) break; // sorted by x0, so no later component can be closer
        const overlap = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) + 1;
        const smaller = Math.min(a.y1 - a.y0, b.y1 - b.y0) + 1;
        if (overlap / smaller >= P.minVerticalOverlap) parent[find(j)] = find(i);
      }
    }
    const clusters = new Map<number, Component[]>();
    components.forEach((c, i) => {
      const root = find(i);
      clusters.set(root, [...(clusters.get(root) ?? []), c]);
    });
    for (const members of clusters.values()) {
      if (members.length < P.minComponents) continue;
      const x0 = Math.min(...members.map((m) => m.x0));
      const y0 = Math.min(...members.map((m) => m.y0));
      const x1 = Math.max(...members.map((m) => m.x1));
      const y1 = Math.max(...members.map((m) => m.y1));
      const size = members.reduce((s, m) => s + m.size, 0);
      const meanDeltaHU = members.reduce((s, m) => s + m.sumDelta, 0) / size;
      findings.push({
        frame: frameIndex,
        box: { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 },
        componentCount: members.length,
        meanDeltaHU,
        snr: noise > 0 ? Math.abs(meanDeltaHU) / noise : Infinity,
      });
    }
  });

  findings.sort((a, b) => a.frame - b.frame || a.box.y - b.box.y || a.box.x - b.box.x);
  return {
    detected: findings.length > 0,
    baselineHU: medianOf(baselines),
    noiseHU: medianOf(noises),
    findings,
  };
}
