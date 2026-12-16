# SliceGuard Lab: Devpost write-up

**Tagline:** Learn CT windowing by catching hidden attacks.

**Links:** live site *(add after deployment)* · code https://github.com/gwongy/sliceguard *(public after the author makes the repo public)*

## Inspiration

I am a radiography student. Windowing, choosing a window level and width so a structure of a given Hounsfield unit
shows up, is taught from textbook diagrams, because the practice needs a clinical workstation I don't have outside
placements. At the same time AI triage tools are arriving in radiology, and nobody teaches that the pixels and
the DICOM header of a scan are untrusted input: research has shown that text hidden in medical images can steer
vision-language models. I wanted one free tool that teaches both, with the attacks as the practice material.

## What it does

SliceGuard Lab is a browser-only practice range. Ten short missions teach HU and window level/width by asking the
student to find things: a pneumothorax (and which side of the patient it is on), text hidden 45 HU above air that only
a narrow window reveals, an instruction in a private header tag, a Base64 payload, a harmless blanket that should not
be flagged, and a "Windows program" hiding in the first 128 bytes of the file. A scan page lets anyone drop in their
own `.dcm` file for a report: verdict, reasons, boxes on the image, what OCR reads from hidden pixels, flagged header
rows, preamble hex and a SHA-256. Files are analysed in the browser and never uploaded. A benchmark page shows the
detectors' real results, misses included.

## How we built it

Next.js 16 static export with React 19 and TypeScript, no server code at all. All DICOM loading and detection is
plain TypeScript shared by the browser, the unit tests and the benchmark script. The pixel detector flood-fills the
air outside the body, measures that scan's own noise (median and MAD) and looks for rows of character-sized specks. The
text detector normalises (Unicode, zero-width characters, letter-spacing, Base64, hex) and scores weighted signals. OCR
is tesseract.js with its engine and language data self-hosted, so the page makes no third-party requests. A single
deterministic Python generator makes the phantoms, the mission scans, the test fixtures and the benchmark cases, and CI
checks that regenerating them changes nothing. Tests were written first, and the benchmark gates fail the build on any
false positive.

## Challenges

- **Honest evaluation.** An earlier prototype claimed "100% accuracy" on four hand-labelled cases. I replaced it with
  dev and held-out splits that use different attack wordings, tuned only on dev, and I show the misses.
- **Hidden text near the noise floor.** A fixed HU band fails as soon as noise changes. Measuring each scan's own
  noise fixed that, and the benchmark page states where the floor is (SNR about 4).
- **Not crashing on real-world files.** Another scanner's file (implicit VR, 512×512, padding value) must load without
  the padding looking like an attack, and a huge or compressed file must be refused politely before memory is allocated.
- **Teaching, not just detecting.** Every mission explanation ties the attack back to a concept (HU scale, windowing,
  radiological convention, private tags, encoding, false positives, preamble).

## Accomplishments

- A complete, tested, static tool: unit tests, an end-to-end browser check including a privacy test (no POST, no
  cross-origin request, nothing stored while scanning), and CI.
- Benchmark on synthetic cases: 0 false positives on both splits, and every miss is a hidden-text case below the
  detection floor (see the README table for the numbers, which come from `results.json`).
- A deliberate blind spot, mission 5, that turns a limitation into a lesson about layered defence.

## What we learned

How CT numbers become grey on a screen, how much free text a DICOM file can hold, and that a detector is only as
convincing as its evaluation. Also that checking every text channel with the same rules matters more than any single clever check.

## What's next

Real-world anonymised test data, compressed transfer syntaxes, multi-file series, more attack families, and a
teacher mode for classes. Nothing here is, or should become, a clinical tool without proper validation.

## Built with

TypeScript, React 19, Next.js 16, dicom-parser, tesseract.js, Node.js test runner, Python, pydicom, numpy, Pillow,
Playwright (end-to-end checks), GitHub Actions.

## Prior work & AI disclosure

Everything was built during Syntax Hacks 2026. An early prototype (commit `0125a8e`, 16 Dec 2026, a hospital-triage
demo written by the GitHub Copilot coding agent from a Gemini-written handoff) was reviewed and mostly replaced; its
review is in `docs/reviews/`. The spec, plan and review documents were written with Claude, and Claude build sessions
wrote the code from that plan, test first, one commit per task. The author set the goals, reviews, tests and directs the work.
No AI model runs inside the app and no model was trained. Libraries are listed above and in the README. Prior research
that inspired the missions: CT-GAN (Mirsky et al., USENIX Security 2019), prompt-injection attacks on medical
vision-language models (Clusmann et al., Nature Communications 2025), and the 2019 DICOM preamble polyglot research
(Cylera Labs). Data is synthetic only.
