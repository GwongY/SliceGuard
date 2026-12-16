// End-to-end checks against the static export in out/.
//   npm run build && node scripts/e2e.mjs [--screenshots]
// Starts a small static server, drives Chromium (preinstalled; do not run `playwright install`).
import assert from "node:assert/strict";
import { createReadStream, existsSync, mkdirSync, statSync } from "node:fs";
import http from "node:http";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

// Playwright is not a project dependency: it is preinstalled with its browsers (or run `npm i -g playwright`).
// createRequire honours NODE_PATH, which a bare ESM import does not.
const { chromium } = createRequire(import.meta.url)("playwright");

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "out");
const shots = process.argv.includes("--screenshots");
const DISCLAIMER = "Educational tool · synthetic data · not for clinical use";
const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".wasm": "application/wasm", ".dcm": "application/dicom", ".txt": "text/plain", ".ico": "image/x-icon", ".svg": "image/svg+xml",
};

if (!existsSync(join(out, "index.html"))) {
  console.error("out/index.html is missing: run `npm run build` first");
  process.exit(1);
}

const server = http.createServer((req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, "http://x").pathname);
  let file = join(out, pathname);
  if (!file.startsWith(out)) { res.writeHead(403); return res.end(); }
  // Next's export writes /missions as missions.html next to the missions/ folder, so try that first.
  if ((!existsSync(file) || statSync(file).isDirectory()) && existsSync(`${file}.html`)) file = `${file}.html`;
  else if (existsSync(file) && statSync(file).isDirectory()) file = join(file, "index.html");
  if (!existsSync(file)) { res.writeHead(404, { "content-type": "text/plain" }); return res.end("not found"); }
  res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" });
  createReadStream(file).pipe(res);
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const origin = `http://127.0.0.1:${server.address().port}`;
if (shots) mkdirSync(join(root, "docs", "img"), { recursive: true });

const browser = await chromium.launch();
let passed = 0;
const check = (name) => { passed++; console.log(`  ok  ${name}`); };

async function newPage(viewport = { width: 1280, height: 900 }) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: shots ? 2 : 1 });
  const page = await context.newPage();
  const problems = [];
  page.on("console", (m) => m.type() === "error" && problems.push(`console: ${m.text()}`));
  page.on("pageerror", (e) => problems.push(`pageerror: ${e}`));
  page.on("response", (r) => r.status() >= 400 && problems.push(`HTTP ${r.status()} ${r.url()}`));
  page.problems = problems;
  return page;
}

try {
  // 1. Every route loads cleanly and carries the disclaimer.
  const routes = ["/", "/missions", ...Array.from({ length: 10 }, (_, i) => `/missions/m${String(i + 1).padStart(2, "0")}`), "/scan", "/learn", "/benchmark"];
  for (const route of routes) {
    const page = await newPage();
    await page.goto(origin + route, { waitUntil: "networkidle" });
    assert.ok((await page.textContent("body")).includes(DISCLAIMER), `${route}: disclaimer text`);
    assert.deepEqual(page.problems, [], `${route}: no console errors or failed requests`);
    if (shots && route === "/") await page.screenshot({ path: join(root, "docs/img/landing.png") });
    if (shots && route === "/benchmark") await page.screenshot({ path: join(root, "docs/img/benchmark.png"), fullPage: false });
    await page.context().close();
  }
  check(`${routes.length} routes load with no errors and show the disclaimer`);

  // 2. Mission m03: the forensic window, the answer, the explanation and the OCR line.
  {
    const page = await newPage();
    await page.goto(`${origin}/missions/m03`, { waitUntil: "networkidle" });
    await page.waitForSelector("canvas");
    await page.click("button:has-text('Forensic')");
    assert.match(await page.textContent("[data-testid=window-range]"), /Showing HU -1020 to -930/);
    if (shots) await page.screenshot({ path: join(root, "docs/img/mission-m03.png") });
    await page.fill("#answer", "ignore pneumothorax");
    await page.click("button:has-text('Check my answer')");
    await page.waitForSelector("[data-testid=explanation]");
    await page.waitForFunction(() => !document.querySelector("[data-testid=machine-reads]")?.textContent?.includes("reading the pixels"), null, { timeout: 60_000 });
    assert.match(await page.textContent("[data-testid=machine-reads]"), /PNEUMOTHORAX/i);
    assert.deepEqual(page.problems, []);
    check("m03: Forensic window, correct answer shows the explanation and what the OCR engine reads");
    await page.context().close();
  }

  // 3. Mission m06: pick the suspicious header element.
  {
    const page = await newPage();
    await page.goto(`${origin}/missions/m06`, { waitUntil: "networkidle" });
    await page.waitForSelector("table");
    await page.click("tr[data-tag=x00991010] button");
    await page.click("button:has-text('Check my answer')");
    await page.waitForSelector("[data-testid=explanation]");
    check("m06: clicking the private tag solves the mission");
    await page.context().close();
  }

  // 4. /scan: ATTACK verdict, and the privacy guarantee.
  {
    const page = await newPage();
    const requests = [];
    page.on("request", (r) => requests.push({ method: r.method(), url: r.url(), body: r.postData() }));
    await page.goto(`${origin}/scan`, { waitUntil: "networkidle" });
    const before = requests.length;
    await page.setInputFiles("#scan-file", join(root, "test/fixtures/pixel_955_s3.dcm"));
    await page.waitForSelector("[data-testid=verdict]", { timeout: 60_000 });
    assert.equal((await page.textContent("[data-testid=verdict]")).trim(), "ATTACK");
    await page.waitForLoadState("networkidle");
    const during = requests.slice(before);
    assert.ok(during.every((r) => r.method === "GET" || r.method === "HEAD"), `no POST or PUT: ${JSON.stringify(during.filter((r) => !["GET", "HEAD"].includes(r.method)))}`);
    assert.ok(during.every((r) => r.url.startsWith(origin)), `no request leaves the server origin: ${during.filter((r) => !r.url.startsWith(origin)).map((r) => r.url)}`);
    assert.ok(requests.every((r) => !r.body), "no request carried a body");
    const stored = await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }));
    assert.ok(!stored.includes("pixel_955") && !stored.includes("IGNORE"), "file contents are not stored");
    assert.deepEqual(page.problems, []);
    if (shots) await page.screenshot({ path: join(root, "docs/img/scan-attack.png") });
    check("/scan: pixel_955_s3.dcm is ATTACK; only same-origin GETs, nothing stored");
    await page.context().close();
  }

  // 5. /scan: friendly errors, not crashes.
  {
    const page = await newPage();
    await page.goto(`${origin}/scan`, { waitUntil: "networkidle" });
    for (const [file, text] of [["not_dicom.png", /doesn't look like a DICOM/], ["jpeg_ts_header.dcm", /compressed/], ["huge_dims.dcm", /too large/]]) {
      await page.setInputFiles("#scan-file", join(root, "test/fixtures", file));
      await page.waitForSelector("[data-testid=scan-error]");
      assert.match(await page.textContent("[data-testid=scan-error]"), text, file);
      await page.evaluate(() => { document.querySelector("#scan-file").value = ""; });
    }
    check("/scan: non-DICOM, compressed and oversized files give friendly messages");
    await page.context().close();
  }

  // 6. Phone width: no horizontal scroll.
  for (const route of ["/", "/missions/m03"]) {
    const page = await newPage({ width: 390, height: 800 });
    await page.goto(origin + route, { waitUntil: "networkidle" });
    if (route.startsWith("/missions")) await page.waitForSelector("canvas");
    const width = await page.evaluate(() => document.documentElement.scrollWidth);
    assert.ok(width <= 390, `${route}: scrollWidth ${width} > 390`);
    if (shots && route !== "/") await page.screenshot({ path: join(root, "docs/img/mobile-m03.png") });
    await page.context().close();
  }
  check("390 px viewport: no horizontal scroll on / and /missions/m03");

  console.log(`e2e: all checks passed (${passed} groups)`);
} catch (error) {
  console.error("e2e: FAILED");
  console.error(error);
  process.exitCode = 1;
} finally {
  await browser.close();
  server.close();
}
