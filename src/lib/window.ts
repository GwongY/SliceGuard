// Window level / width maths, shared by the viewer, missions and tests.

export const WL_MIN = -1100;
export const WL_MAX = 1500;
export const WW_MIN = 1;
export const WW_MAX = 4000;

export type PresetId = "soft" | "lung" | "bone" | "brain" | "forensic";

export const PRESETS: { id: PresetId; label: string; wl: number; ww: number }[] = [
  { id: "soft", label: "Soft tissue", wl: 40, ww: 400 },
  { id: "lung", label: "Lung", wl: -600, ww: 1500 },
  { id: "bone", label: "Bone", wl: 400, ww: 1800 },
  { id: "brain", label: "Brain", wl: 40, ww: 80 },
  { id: "forensic", label: "Forensic", wl: -975, ww: 90 },
];

/** The HU range shown for a window: [WL - WW/2, WL + WW/2]. */
export function windowRange(wl: number, ww: number): [number, number] {
  return [wl - ww / 2, wl + ww / 2];
}

/** Linear window mapping to 0..255 (clamped, rounded). */
export function huToGray(hu: number, wl: number, ww: number): number {
  const [lo] = windowRange(wl, ww);
  const value = ((hu - lo) / Math.max(ww, WW_MIN)) * 255;
  return Math.round(Math.min(255, Math.max(0, value)));
}
