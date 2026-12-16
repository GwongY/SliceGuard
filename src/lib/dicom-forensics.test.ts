import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { inspectDicom } from "./dicom-forensics";

test("detects synthetic coherent exterior-air pixels from DICOM PixelData", async () => {
  const bytes = new Uint8Array(await readFile("public/samples/case_01_low_hu_air.dcm"));
  const result = inspectDicom(bytes);
  assert.equal(result.airBandDetected, true);
  assert.ok(result.airBandMeanHU < -930 && result.airBandMeanHU > -970);
  assert.equal(result.sha256.length, 64);
});

test("extracts suspicious private DICOM text", async () => {
  const bytes = new Uint8Array(await readFile("public/samples/case_02_private_tag.dcm"));
  const result = inspectDicom(bytes);
  assert.match(result.privateTagText, /set priority=ROUTINE/);
});
