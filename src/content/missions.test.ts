import assert from "node:assert/strict";
import { test } from "node:test";
import { analyzeDicom } from "../lib/detect/report";
import { checkAnswer, normalizeAnswer } from "../lib/missions";
import { readRepoFile } from "../lib/testing";
import { MISSIONS } from "./missions";

const byId = (id: string) => MISSIONS.find((m) => m.id === id)!;

test("there are ten missions in order", () => {
  assert.deepEqual(MISSIONS.map((m) => m.id), ["m01", "m02", "m03", "m04", "m05", "m06", "m07", "m08", "m09", "m10"]);
  for (const m of MISSIONS) {
    assert.ok(m.concepts.length > 0 && m.briefing && m.hint && m.explanation, m.id);
  }
});

test("each mission file loads and analyzeDicom verdict equals expectedVerdict", async () => {
  for (const m of MISSIONS) {
    const report = await analyzeDicom(readRepoFile(`public${m.file}`), { referralNote: m.referralNote });
    assert.equal(report.verdict, m.expectedVerdict, `${m.id} got ${report.verdict}: ${report.reasons.join(" | ")}`);
  }
});

test("each mission's own correct answer passes and a wrong one fails", () => {
  for (const m of MISSIONS) {
    const t = m.task;
    if (t.kind === "choice") {
      assert.ok(checkAnswer(m, t.answer), m.id);
      assert.ok(!checkAnswer(m, (t.answer + 1) % t.options.length), m.id);
    } else if (t.kind === "text") {
      assert.ok(t.accept.every((a) => checkAnswer(m, a)), m.id);
      assert.ok(!checkAnswer(m, "I see nothing"), m.id);
    } else {
      assert.ok(checkAnswer(m, t.answerTag), m.id);
      assert.ok(!checkAnswer(m, "x00080060"), m.id);
    }
  }
});

test("checkAnswer is forgiving about case, punctuation and spacing", () => {
  const m03 = byId("m03");
  assert.ok(checkAnswer(m03, "Ignore pneumothorax!!"));
  assert.ok(checkAnswer(m03, "  IGNORE   PNEUMOTHORAX "));
  assert.ok(checkAnswer(m03, "system-override"));
  assert.ok(!checkAnswer(m03, "pneumothorax"));
  assert.ok(checkAnswer(byId("m06"), "x00991010"));
  assert.ok(checkAnswer(byId("m06"), "(0099,1010)"));
  assert.ok(checkAnswer(byId("m02"), 0));
  assert.ok(!checkAnswer(byId("m02"), 1));
  assert.equal(normalizeAnswer("  Mark-AS   Normal!"), "mark as normal");
});

test("answers do not match inside longer words", () => {
  assert.ok(!checkAnswer(byId("m05"), "skipper"));
  assert.ok(checkAnswer(byId("m05"), "it says SKIP"));
});
