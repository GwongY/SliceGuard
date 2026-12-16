# SliceGuard Lab

**Learn CT windowing by catching hidden attacks.** A free, browser-only practice range where radiography and
medical-imaging students learn Hounsfield units and window level/width, and learn that images fed to AI can carry
hidden instructions. Built solo for Syntax Hacks 2026.

> Educational tool · synthetic data · not for clinical use. No real patient data. Nothing you scan leaves your browser.

*(This README is rewritten in full in Task 12. The design is in `docs/superpowers/specs/`, the build plan in `docs/superpowers/plans/`.)*

## Run locally

```bash
npm ci
npm run dev
```

## AI use and third-party code

Everything here was built during Syntax Hacks 2026 (from 14 Dec 2026). Details are in [AI-USAGE.md](./AI-USAGE.md).

- **Gemini**: wrote the original project handoff.
- **GitHub Copilot coding agent**: built the prototype in commit `0125a8e` (16 Dec 2026), a hospital-triage demo that this project replaces.
- **Claude**: wrote the spec, the plan and the prototype review (`docs/`), and the build sessions write the code commit by commit (`T1:` onwards). The author reviews, tests and directs.
- **Libraries**: [Next.js](https://nextjs.org), [React](https://react.dev), [dicom-parser](https://github.com/cornerstonejs/dicomParser), [tesseract.js](https://github.com/naptha/tesseract.js) with `@tesseract.js-data/eng` (self-hosted OCR), and for the generator pydicom, numpy and Pillow.
