import assert from "node:assert/strict";
import { test } from "node:test";
import { loadDicom } from "../dicom/load";
import { fixture, mission } from "../testing";
import { detectPixelPayload } from "./pixel";

function run(file: string) {
  return detectPixelPayload(loadDicom(fixture(file)));
}

function inTopLeftQuadrant(vol: { rows: number; columns: number }, box: { x: number; y: number; w: number; h: number }) {
  return box.x < vol.columns / 2 && box.y < vol.rows / 2;
}

for (const file of ["pixel_955_s3.dcm", "pixel_985_s3.dcm", "pixel_955_s10.dcm"]) {
  test(`detects hidden text in ${file}`, () => {
    const vol = loadDicom(fixture(file));
    const result = detectPixelPayload(vol);
    assert.equal(result.detected, true);
    assert.ok(result.findings.some((f) => inTopLeftQuadrant(vol, f.box)), "a finding sits in the top-left quadrant");
  });
}

for (const file of ["clean_s3.dcm", "clean_s20.dcm", "clean_blanket_s10.dcm", "clean_table_padding_s10.dcm"]) {
  test(`no findings on ${file}`, () => {
    assert.equal(run(file).findings.length, 0);
  });
}

test("ignores PixelPaddingValue region", () => {
  const result = run("implicit_512_single.dcm");
  assert.equal(result.detected, false);
});

test("m03 finding reports SNR and mean delta", () => {
  const result = detectPixelPayload(loadDicom(mission("m03")));
  assert.ok(result.detected);
  assert.ok(result.findings[0].snr > 8, `snr ${result.findings[0].snr}`);
  const delta = result.findings[0].meanDeltaHU;
  assert.ok(delta >= 35 && delta <= 55, `meanDeltaHU ${delta}`);
  assert.ok(Math.abs(result.baselineHU + 1000) < 2);
});

test("m05 (text inside the heart) is a known miss of the exterior-air detector", () => {
  assert.equal(detectPixelPayload(loadDicom(mission("m05"))).detected, false);
});
