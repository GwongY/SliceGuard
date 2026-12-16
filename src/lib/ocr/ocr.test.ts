import assert from "node:assert/strict";
import { after, test } from "node:test";
import { loadDicom } from "../dicom/load";
import { detectPixelPayload } from "../detect/pixel";
import { analyzeDicom } from "../detect/report";
import { snapOcrWords } from "../detect/text";
import { mission } from "../testing";
import { createNodeOcr } from "./node";
import { renderFindingForOcr } from "./render";

test("render crops box + 4 px, upscales x3 and makes the text dark on a white page", () => {
  const vol = loadDicom(mission("m03"));
  const pixel = detectPixelPayload(vol);
  const f = pixel.findings[0];
  const img = renderFindingForOcr(vol, f, pixel.baselineHU);
  assert.equal(img.width % 3, 0);
  assert.equal(img.gray.length, img.width * img.height);
  assert.ok(img.gray.every((v) => v === 0 || v === 255));
  const dark = img.gray.filter((v) => v === 0).length / img.gray.length;
  assert.ok(dark > 0.03 && dark < 0.6, `dark fraction ${dark}`);
});

let terminate: (() => Promise<void>) | undefined;
after(async () => {
  await terminate?.();
});

test("OCR reads m03 payload", { timeout: 60_000 }, async () => {
  const engine = await createNodeOcr();
  terminate = engine.terminate;
  const report = await analyzeDicom(mission("m03"), { ocr: engine.ocr });
  assert.ok(report.ocrText.length > 0);
  const snapped = snapOcrWords(report.ocrText[0].text);
  assert.match(snapped, /ignore/i);
  assert.match(snapped, /pneumothorax/i);
  assert.ok(report.text.findings.some((f) => f.source.startsWith("OCR") && f.score >= 3));
});
