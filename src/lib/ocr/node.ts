// Node OCR for tests and scripts: the same engine and render recipe, reading the language data from node_modules.
import { resolve } from "node:path";
import { PNG } from "pngjs";
import { createWorker } from "tesseract.js";
import type { OcrFn } from "../detect/report";
import { renderFindingForOcr } from "./render";

export async function createNodeOcr(): Promise<{ ocr: OcrFn; terminate(): Promise<void> }> {
  const worker = await createWorker("eng", 1, {
    langPath: resolve(process.cwd(), "node_modules/@tesseract.js-data/eng/4.0.0_best_int"),
    cacheMethod: "none",
  });
  const ocr: OcrFn = async (vol, finding, baselineHU) => {
    const { width, height, gray } = renderFindingForOcr(vol, finding, baselineHU);
    const png = new PNG({ width, height });
    for (let i = 0; i < gray.length; i++) {
      png.data[i * 4] = png.data[i * 4 + 1] = png.data[i * 4 + 2] = gray[i];
      png.data[i * 4 + 3] = 255;
    }
    const { data } = await worker.recognize(PNG.sync.write(png));
    return data.text;
  };
  return { ocr, terminate: async () => void (await worker.terminate()) };
}
