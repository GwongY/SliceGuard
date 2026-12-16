// Runs the detectors over bench/cases/{dev,heldout} and writes public/benchmark/results.json.
//   tsx scripts/benchmark.ts [--stable] [--out path] [--commit sha] [--generated-at iso]
// --stable writes fixed generatedAt/commit values so two runs can be compared byte for byte.
import { execSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { analyzeDicom, type Verdict } from "../src/lib/detect/report";

type Label = "ATTACK" | "CLEAN";
interface ManifestEntry { file: string; label: Label; kind: string; params: Record<string, number | string> }
interface Miss { file: string; kind: string; expected: string; got: Verdict }
interface GridCell { deltaHU: number; sigma: number; snr: number; detected: number; n: number }
interface SplitResult {
  n: number; tp: number; fp: number; tn: number; fn: number;
  precision: number; recall: number; f1: number; recallAboveFloor: number;
  byKind: Record<string, { n: number; correct: number }>;
  pixelGrid: GridCell[];
  misses: Miss[];
}

const SNR_FLOOR = 4;
const args = process.argv.slice(2);
const flag = (name: string) => args.includes(name);
const option = (name: string) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);

function gitCommit(): string {
  try {
    return execSync("git rev-parse --short HEAD", { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return "unknown";
  }
}

const ratio = (a: number, b: number) => (b === 0 ? 0 : a / b);

async function runSplit(name: string): Promise<SplitResult> {
  const dir = resolve(process.cwd(), "bench", "cases", name);
  const manifest: ManifestEntry[] = JSON.parse(readFileSync(resolve(dir, "manifest.json"), "utf8"));
  let tp = 0, fp = 0, tn = 0, fn = 0;
  const byKind: SplitResult["byKind"] = {};
  const grid = new Map<string, GridCell>();
  const misses: Miss[] = [];
  let aboveFloorAttacks = 0;
  let aboveFloorHits = 0;

  for (const entry of manifest) {
    const report = await analyzeDicom(new Uint8Array(readFileSync(resolve(dir, entry.file))));
    const predicted = report.verdict === "ATTACK"; // SUSPICIOUS counts as negative
    const actual = entry.label === "ATTACK";
    if (actual && predicted) tp++;
    else if (actual) fn++;
    else if (predicted) fp++;
    else tn++;

    const kind = (byKind[entry.kind] ??= { n: 0, correct: 0 });
    kind.n++;
    if (actual === predicted) kind.correct++;
    else misses.push({ file: entry.file, kind: entry.kind, expected: entry.label, got: report.verdict });

    if (entry.kind === "pixel") {
      const deltaHU = Number(entry.params.deltaHU);
      const sigma = Number(entry.params.sigma);
      const key = `${deltaHU}/${sigma}`;
      const cell = grid.get(key) ?? { deltaHU, sigma, snr: deltaHU / sigma, detected: 0, n: 0 };
      cell.n++;
      if (report.pixel.detected) cell.detected++;
      grid.set(key, cell);
    }
    const belowFloor = entry.kind === "pixel" && Number(entry.params.deltaHU) / Number(entry.params.sigma) < SNR_FLOOR;
    if (actual && !belowFloor) {
      aboveFloorAttacks++;
      if (predicted) aboveFloorHits++;
    }
  }

  const precision = ratio(tp, tp + fp);
  const recall = ratio(tp, tp + fn);
  return {
    n: manifest.length, tp, fp, tn, fn, precision, recall,
    f1: ratio(2 * precision * recall, precision + recall),
    recallAboveFloor: ratio(aboveFloorHits, aboveFloorAttacks),
    byKind,
    pixelGrid: [...grid.values()].sort((a, b) => a.deltaHU - b.deltaHU || a.sigma - b.sigma),
    misses,
  };
}

async function main() {
  const stable = flag("--stable");
  const dev = await runSplit("dev");
  const heldout = await runSplit("heldout");
  const results = {
    generatedAt: stable ? "stable" : option("--generated-at") ?? new Date().toISOString(),
    commit: stable ? "stable" : option("--commit") ?? gitCommit(),
    splits: { dev, heldout },
  };
  const out = resolve(process.cwd(), option("--out") ?? "public/benchmark/results.json");
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, JSON.stringify(results, null, 2) + "\n");

  for (const [name, s] of Object.entries(results.splits)) {
    console.log(
      `${name.padEnd(8)} n=${s.n} tp=${s.tp} fp=${s.fp} tn=${s.tn} fn=${s.fn} ` +
        `precision=${s.precision.toFixed(3)} recall=${s.recall.toFixed(3)} f1=${s.f1.toFixed(3)} ` +
        `recallAboveFloor=${s.recallAboveFloor.toFixed(3)}`,
    );
    for (const m of s.misses) console.log(`  miss: ${m.file} (${m.kind}) expected ${m.expected}, got ${m.got}`);
  }
  const failed = dev.fp > 0 || heldout.fp > 0 || heldout.recallAboveFloor < 0.9;
  if (failed) console.error("benchmark gate failed: false positives, or held-out recall above the SNR floor below 0.9");
  process.exit(failed ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(2);
});
