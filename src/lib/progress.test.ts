import assert from "node:assert/strict";
import { test } from "node:test";
import { loadProgress, saveProgress } from "./progress";

function memoryStorage(initial: Record<string, string> = {}): Storage {
  const data = new Map(Object.entries(initial));
  return {
    get length() { return data.size; },
    clear: () => data.clear(),
    getItem: (k) => data.get(k) ?? null,
    key: (i) => [...data.keys()][i] ?? null,
    removeItem: (k) => void data.delete(k),
    setItem: (k, v) => void data.set(k, String(v)),
  };
}

test("bad JSON gives empty progress", () => {
  const s = memoryStorage({ "sliceguard.progress.v1": "{not json" });
  assert.deepEqual(loadProgress(s), { completed: [], attempts: {} });
});

test("wrong shapes are ignored", () => {
  const s = memoryStorage({ "sliceguard.progress.v1": JSON.stringify({ completed: [1, "m01"], attempts: { m01: "x", m02: 3 } }) });
  assert.deepEqual(loadProgress(s), { completed: ["m01"], attempts: { m02: 3 } });
});

test("round-trips through storage", () => {
  const s = memoryStorage();
  const p = { completed: ["m01", "m02"], attempts: { m01: 1, m03: 4 } };
  saveProgress(p, s);
  assert.deepEqual(loadProgress(s), p);
});

test("missing storage is harmless", () => {
  assert.deepEqual(loadProgress(undefined), { completed: [], attempts: {} });
  saveProgress({ completed: [], attempts: {} }, undefined);
});
