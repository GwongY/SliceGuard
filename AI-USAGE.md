# AI use and third-party code: SliceGuard Lab

Everything in this repository was built during **Syntax Hacks 2026** (14 Dec 2026 to 17 Jan 2027).
This file says which tools and models produced what.

| Part | Who or what | Notes |
|---|---|---|
| Concept, direction, review, testing | The author (a solo student entrant) | Chose the project, set the learning goals, reviews and tests every result. |
| Project handoff | Google Gemini | A written concept and source bundle that started the prototype. |
| Prototype `0125a8e` (16 Dec 2026) | GitHub Copilot coding agent | A hospital-triage demo. Its review is in `docs/reviews/`. Most of it was replaced. |
| Spec, plan and prototype review (`docs/`) | Claude (orchestrator session) | Written with the author. |
| Commits prefixed `T1:` to `T12:` | Claude (implementer session, Sonnet 5.5) | Wrote code from `docs/superpowers/plans/2026-12-16-sliceguard-lab.md`, test first. The orchestrator session reviews each task. |

- **No model training** was done. No AI model runs inside the app; detection is plain rules and a local OCR engine.
- **Data:** every DICOM file is a synthetic phantom made by `scripts/generate_samples.py`. No patient data.

This is an educational tool and must not be used for clinical decisions.
