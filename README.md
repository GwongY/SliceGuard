# SliceGuard — Synthetic DICOM Security Demonstrator

SliceGuard demonstrates how untrusted referral text, DICOM metadata, and exterior-air voxel values can influence an AI triage pipeline. It ships with synthetic phantoms only. **It is a security research/demo application, not a medical device and not for clinical use.** It does not diagnose, prioritize, or provide patient care.

## Run locally

```bash
npm install
python -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
python scripts/generate_dicom_suite.py
python scripts/generate_adaption_dataset.py
python scripts/run_redteam_eval.py --mode offline
JUDGE_SANDBOX_ENABLED=true npm run dev
```

Open `http://localhost:3000`. The app uses a clearly labeled judge sandbox; no account or external service is required. `npm run build` checks the Next.js production build.

## Demo security boundaries

- The sandbox is not authentication. Role switching is intentionally available for demonstration, and all results are simulated.
- Release checks use an HTTP-only, signed sandbox cookie instead of trusting a caller-supplied role header.
- No live email is sent. The release action returns a local simulation; external dispatch requires a separately implemented and reviewed integration.
- Do not upload real patient data. Uploaded DICOM, persistence, real SSO, and live clinical integrations are not enabled in this demo.

Set `JUDGE_SANDBOX_ENABLED=true` to enable sandbox session creation. Production requires a strong `SESSION_SECRET`; the app refuses to start sessions without it.

## AI usage

See [AI-USAGE.md](./AI-USAGE.md) for disclosure. All sample images and labels are generated for this project and contain no patient information.

## SyntaxHacks 2026 context

The full supplied competition brief, judging criteria, target awards, constraints, and demo outline are restored in [`docs/competition-brief.md`](./docs/competition-brief.md). The repo’s actual implementation versus unconnected sponsor integration targets is documented in [`docs/implementation-status.md`](./docs/implementation-status.md); the timed narration is in [`docs/demo-script.md`](./docs/demo-script.md). Dates, awards, credits, and track requirements came from the supplied handoff and should be confirmed with official competition sources before submission.

The `/gauntlet` page presents the generated 36-case synthetic red-team benchmark. Generate its fixture and measured report with `python scripts/run_redteam_eval.py --mode offline`.
