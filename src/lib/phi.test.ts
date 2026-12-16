import assert from "node:assert/strict";
import { test } from "node:test";
import type { HeaderElement } from "./dicom/load";
import { phiWarning } from "./phi";

const el = (tag: string, text: string): HeaderElement => ({ tag, path: tag, name: tag, vr: null, text, isPrivate: false });
const vol = (...elements: HeaderElement[]) => ({ header: elements });

test("synthetic patient names give no warning", () => {
  for (const name of ["PHANTOM^M01", "anon^1", "Test^Patient", "SYNTH^X"]) {
    assert.equal(phiWarning(vol(el("x00100010", name), el("x00100020", "123"))), null, name);
  }
});

test("a real-looking patient gives a warning that mentions real patient data", () => {
  const warning = phiWarning(vol(el("x00100010", "DOE^JANE"), el("x00100020", "MRN-4411")));
  assert.ok(warning);
  assert.match(warning, /real patient/);
});

test("birth date alone, or an ID without a name, also warns", () => {
  assert.ok(phiWarning(vol(el("x00100030", "19800101"))));
  assert.ok(phiWarning(vol(el("x00100020", "MRN-4411"))));
});

test("no patient tags gives no warning", () => {
  assert.equal(phiWarning(vol(el("x00080060", "CT"))), null);
  assert.equal(phiWarning(vol()), null);
});
