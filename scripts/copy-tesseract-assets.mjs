// Copies the OCR engine into public/tesseract/ so the site never loads it from a CDN.
// Only the LSTM cores are copied: the best_int language data is LSTM-only, so the other cores are never loaded.
// Runs on `npm install` (postinstall). The output folder is gitignored.
import { copyFileSync, existsSync, mkdirSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const modules = join(root, "node_modules");
const out = join(root, "public", "tesseract");

const worker = join(modules, "tesseract.js", "dist", "worker.min.js");
const coreDir = join(modules, "tesseract.js-core");
const lang = join(modules, "@tesseract.js-data", "eng", "4.0.0_best_int", "eng.traineddata.gz");

if (![worker, coreDir, lang].every(existsSync)) {
  console.warn("copy-tesseract-assets: tesseract packages not installed yet, skipping");
  process.exit(0);
}
mkdirSync(out, { recursive: true });
const files = [
  worker,
  lang,
  ...readdirSync(coreDir).filter((f) => /^tesseract-core(-simd|-relaxedsimd)?-lstm\.(js|wasm|wasm\.js)$/.test(f)).map((f) => join(coreDir, f)),
];
for (const file of files) copyFileSync(file, join(out, file.split(/[\\/]/).pop()));
console.log(`copy-tesseract-assets: copied ${files.length} files to public/tesseract/`);
