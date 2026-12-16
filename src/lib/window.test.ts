import assert from "node:assert/strict";
import { test } from "node:test";
import { huToGray, PRESETS, windowRange } from "./window";

test("windowRange(-975, 90) is [-1020, -930]", () => {
  assert.deepEqual(windowRange(-975, 90), [-1020, -930]);
});

test("huToGray maps the window edges and centre", () => {
  assert.equal(huToGray(-1020, -975, 90), 0);
  assert.equal(huToGray(-930, -975, 90), 255);
  assert.ok(Math.abs(huToGray(-975, -975, 90) - 128) <= 1);
  assert.equal(huToGray(-2000, -975, 90), 0);
  assert.equal(huToGray(500, -975, 90), 255);
});

test("presets match the spec", () => {
  const byId = Object.fromEntries(PRESETS.map((p) => [p.id, [p.wl, p.ww]]));
  assert.deepEqual(byId, {
    soft: [40, 400],
    lung: [-600, 1500],
    bone: [400, 1800],
    brain: [40, 80],
    forensic: [-975, 90],
  });
});
