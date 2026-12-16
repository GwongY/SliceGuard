# SliceGuard Lab

**Learn CT windowing by catching hidden attacks.**

A free, browser-only practice range for radiography and medical-imaging students. In ten short missions you learn
Hounsfield units (HU) and window level/width by finding messages hidden in synthetic CT scans: in the pixels, in the
DICOM header, and in the first 128 bytes of the file. You can also drop in your own `.dcm` file and get a report.

> Educational tool · synthetic data · not for clinical use. No real patient data. Files you scan never leave your browser.

Built solo for **Syntax Hacks 2026**. Live link: **https://slice-guard.vercel.app** (no login).

![The scan page flags a hidden message in a synthetic CT slice](docs/img/scan-attack.png)

## Problem and users

- **Users:** college radiography and medical-imaging students (the author is one).
- **Problem 1:** windowing (WL/WW) is taught from textbook diagrams. Hands-on practice needs a clinical workstation,
  which students rarely have outside placements.
- **Problem 2:** AI triage tools are entering radiology, but curricula don't teach that pixels and DICOM headers are
  untrusted input. They can carry hidden instructions (prompt injection) or even executable code (preamble polyglots).
- **Outcome:** after the ten missions a student can choose a window to reveal a structure of a given HU, and inspect a
  scan's pixels, header and preamble for hidden content without over-flagging clean scans.

## What it does

| | |
|---|---|
| **Missions** (`/missions`) | Ten tasks with a briefing, a hint after two wrong answers, and an explanation. Progress is saved in `localStorage`. |
| **Scan** (`/scan`) | Drop a `.dcm` file (and an optional referral note). Get a verdict (CLEAN / SUSPICIOUS / ATTACK), the reasons, boxes on the image, what OCR reads from hidden pixels, flagged header rows, the preamble hex and the SHA-256. |
| **Learn** (`/learn`) | One card per concept, linked to the missions that use it. |
| **Benchmark** (`/benchmark`) | Honest results on a dev and a held-out split, with the misses listed. Every number is read from `public/benchmark/results.json`. |

| Mission | Screenshot |
|---|---|
| m03 "The hidden instruction": only a narrow window shows the text | ![m03 in the forensic window](docs/img/mission-m03.png) |

## How to run

Requirements: Node 22. Python 3.12+ is only needed to regenerate the sample scans.

```bash
npm ci            # also copies the OCR engine into public/tesseract/ (postinstall)
npm run dev       # http://localhost:3000
```

Checks:

```bash
npm run lint
npm test          # unit tests (node:test via tsx)
npm run build     # static export to out/
npm run bench     # regenerates the benchmark cases (needs Python) and runs the detectors
node scripts/e2e.mjs
```

- `npm run bench` runs `python scripts/generate_samples.py bench`, so create a virtualenv first:
  `python3 -m venv .venv && . .venv/bin/activate && pip install -r requirements.txt`.
- **End-to-end checks need a global Playwright** with Chromium: `npm i -g playwright && npx playwright install chromium`
  (`scripts/e2e.mjs` loads it through `NODE_PATH`; it is not an npm dependency of this project). Run `npm run build` first,
  and add `--screenshots` to refresh the images in `docs/img/`.
- Deploy: the site is a static export, so serve `out/` from any static host.

## Architecture

```mermaid
flowchart LR
  F[".dcm file or mission scan"] --> L["loadDicom<br/>(dicom-parser)"]
  L --> P["Pixel detector<br/>exterior air"]
  L --> T["Text detector<br/>header, note, OCR text"]
  L --> B["Preamble check"]
  P -- "finding boxes" --> O["OCR<br/>(tesseract.js, self-hosted)"]
  O --> T
  P --> R["analyzeDicom<br/>verdict + reasons"]
  T --> R
  B --> R
  R --> UI["Viewer, report, missions"]
  G["scripts/generate_samples.py<br/>deterministic phantoms"] -. "missions, fixtures, bench" .-> F
  R -. "same code" .-> BM["scripts/benchmark.ts<br/>results.json"]
```

Next.js 16 static export (`output: "export"`), React 19, TypeScript. There is no server code: no API routes, database
or accounts. All detection is pure TypeScript in `src/lib/`, shared by the browser, the unit tests and the benchmark.
OCR assets are served from `/tesseract/` on the same site (no CDN). One deterministic Python generator produces the
mission scans, the test fixtures and the benchmark cases.

## Detection design

- **Loader:** uncompressed implicit or explicit VR little endian, 16-bit single-channel pixels. Limits are checked before
  any pixel buffer is allocated (4096 px per side, 8 388 608 voxels, 256 MiB). Failures give a named code and a friendly
  message, never a crash. Sequences are walked to depth 3, so hidden text in a nested `ImageComments` is found.
- **Pixels:** flood-fill the air outside the body, estimate its baseline and noise (median and MAD), keep character-sized
  connected components that differ by at least `max(4 × noise, 10)` HU, and report clusters of six or more on one text
  line. Detector padding is excluded. It works on the noise of each scan, not a fixed HU band.
- **Text:** normalise (NFKC, zero-width characters, letter-spacing, Base64, hex) and then score six weighted signals; a
  score of 3 or more is an attack. OCR output is first snapped to a small vocabulary.
- **Preamble:** `MZ`, ELF, ZIP, PDF and `#!` in the first bytes are high severity; TIFF magic is informational.
- **Verdict:** ATTACK on a pixel finding, a text score of at least 3, or a high-severity preamble. SUSPICIOUS on a text
  score of exactly 2 or an unknown preamble.

The full design is in [`docs/superpowers/specs/`](docs/superpowers/specs/2026-12-16-sliceguard-lab-design.md), including a
"Changes" section for every deviation made during the build.

## Benchmark summary

Numbers copied from `public/benchmark/results.json` (49 synthetic cases per split; the held-out split uses different
attack wordings and different noise, and was never used for tuning):

| Split | Precision | Recall | Recall above the SNR floor | False positives |
|---|---|---|---|---|
| Dev | 100.0% | 80.0% (24/30) | 100.0% | 0 |
| Held-out | 100.0% | 80.0% (24/30) | 100.0% | 0 |

All six misses per split are hidden-text cases whose contrast is below the detection floor (SNR under 4). See the
[benchmark page](src/app/benchmark/page.tsx) for the contrast × noise grid.

## Limitations

- **Mission 5 is a deliberate miss.** The pixel detector only checks the air outside the body, so text hidden inside
  tissue is not found. The mission explains this as layered defence.
- **SNR floor.** Hidden text with SNR below about 4 is reported as below the detection floor, not found.
- **Single files, uncompressed only.** Multi-file series and compressed transfer syntaxes (JPEG and others) are refused
  with a message.
- **Synthetic, small test set.** The benchmark shows the detectors behave as designed. It does not predict performance
  on real scanner output, and nothing here is a clinical tool.

## Prior work

- Mirsky et al., *CT-GAN: Malicious Tampering of 3D Medical Imagery using Deep Learning*, USENIX Security 2019.
- Clusmann et al., prompt-injection attacks on medical vision-language models, *Nature Communications*, 2025.
- Cylera Labs, research on executables hidden in the DICOM preamble (polyglot files), 2019.
- The prototype in commit `0125a8e` (a hospital-triage demo built on 16 Dec 2026) was reviewed
  ([`docs/reviews/`](docs/reviews/2026-12-16-prototype-review.md)) and mostly replaced.

## AI use and third-party code

Everything here was built during Syntax Hacks 2026 (from 14 Dec 2026). Details are in [AI-USAGE.md](./AI-USAGE.md).

- **Gemini:** wrote the original project handoff.
- **GitHub Copilot coding agent:** built the prototype in commit `0125a8e`, which this project replaces.
- **Claude:** wrote the spec, the plan and the prototype review (`docs/`), and build sessions wrote the code commit by
  commit (`T1:` to `T12:`), test first. The author reviews, tests and directs; a separate Claude session reviewed each task.
- **No model training** was done and no AI model runs inside the app.
- **Libraries:** [Next.js](https://nextjs.org), [React](https://react.dev),
  [dicom-parser](https://github.com/cornerstonejs/dicomParser), [tesseract.js](https://github.com/naptha/tesseract.js) with
  `@tesseract.js-data/eng`, [pngjs](https://github.com/pngjs/pngjs) (tests only), and for the generator
  [pydicom](https://pydicom.github.io), numpy and Pillow.

## Licence

MIT.
