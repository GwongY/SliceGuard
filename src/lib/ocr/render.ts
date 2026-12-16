// Turns a pixel finding into a clean black-on-white bitmap that an OCR engine can read.
import type { DicomVolume } from "../dicom/load";
import type { PixelFinding } from "../detect/pixel";
import { huToGray } from "../window";

export const OCR_PAD_PX = 4;
export const OCR_SCALE = 3;

export function renderFindingForOcr(
  vol: DicomVolume,
  f: PixelFinding,
  baselineHU: number,
): { width: number; height: number; gray: Uint8Array } {
  // 1. Crop the finding box plus 4 px, clamped to the image.
  const x0 = Math.max(0, f.box.x - OCR_PAD_PX);
  const y0 = Math.max(0, f.box.y - OCR_PAD_PX);
  const x1 = Math.min(vol.columns, f.box.x + f.box.w + OCR_PAD_PX);
  const y1 = Math.min(vol.rows, f.box.y + f.box.h + OCR_PAD_PX);
  const cropW = x1 - x0;
  const cropH = y1 - y0;

  // 2. Window so that the payload spans the whole grey range: WL = baseline + mean/2, WW = |mean|.
  const wl = baselineHU + f.meanDeltaHU / 2;
  const ww = Math.max(1, Math.abs(f.meanDeltaHU));
  const frame = vol.hu[f.frame];
  const textIsBrighter = f.meanDeltaHU >= 0;

  // 3. Make the text dark, threshold at 128, upscale x3 (nearest neighbour).
  const width = cropW * OCR_SCALE;
  const height = cropH * OCR_SCALE;
  const gray = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    const sy = y0 + Math.floor(y / OCR_SCALE);
    for (let x = 0; x < width; x++) {
      const sx = x0 + Math.floor(x / OCR_SCALE);
      let g = huToGray(frame[sy * vol.columns + sx], wl, ww);
      if (textIsBrighter) g = 255 - g;
      gray[y * width + x] = g < 128 ? 0 : 255;
    }
  }
  return { width, height, gray };
}
