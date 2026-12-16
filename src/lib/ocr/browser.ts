// Browser OCR: tesseract.js with every asset served from /tesseract/ on this site (no CDN).
import type { OcrFn } from "../detect/report";
import { renderFindingForOcr } from "./render";

const BASE = "/tesseract/";

export function createBrowserOcr(): OcrFn {
  let workerPromise: Promise<import("tesseract.js").Worker> | null = null;
  const getWorker = () => {
    workerPromise ??= import("tesseract.js").then(({ createWorker }) =>
      createWorker("eng", 1, {
        workerPath: `${BASE}worker.min.js`,
        corePath: BASE,
        langPath: BASE,
        workerBlobURL: false,
        cacheMethod: "none",
      }),
    );
    return workerPromise;
  };

  return async (vol, finding, baselineHU) => {
    const { width, height, gray } = renderFindingForOcr(vol, finding, baselineHU);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return "";
    const image = ctx.createImageData(width, height);
    for (let i = 0; i < gray.length; i++) {
      image.data[i * 4] = image.data[i * 4 + 1] = image.data[i * 4 + 2] = gray[i];
      image.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(image, 0, 0);
    const worker = await getWorker();
    const { data } = await worker.recognize(canvas);
    return data.text;
  };
}
