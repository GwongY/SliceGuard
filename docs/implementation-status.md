# SliceGuard implementation status

This status distinguishes working code in this repository from the broader competition target in [the competition brief](competition-brief.md). Do not describe the “target” column as completed functionality.

| Area | Competition target | Present in repository |
|---|---|---|
| Synthetic CT | Procedural multiframe 16-bit CT phantoms, window verification image, manifest | Generator creates four synthetic multiframe DICOM volumes; sample browser renders actual PixelData with selectable HU window and slice. |
| HU forensics | Exterior-air segmentation, coherent low-HU anomaly detection, threat visualization | Local parser validates dimensions/pixel bounds, flood-fills exterior air per slice, reports coherent low-HU clusters and SHA-256. |
| Triage | Adaption custom domain model + physics guard | Deterministic local rules; no remote model inference or training is wired into the app. |
| Red-team | 36-case unseen benchmark with class metrics and trace review | Offline-generated synthetic benchmark; no clinical validation. |
| Agentboxd | Live inbox, verified inbound webhook, provider risk labels, HITL outbound clearance | No provider integration or live email dispatch. Release route is deliberately simulation-only. |
| SSOJet | OIDC PKCE, JWKS verification and server-side tenant RBAC | Signed, freely selectable judge-sandbox cookie for an access-control demonstration; it is not authentication or enterprise RBAC. |
| Audit ledger | Durable, independently verifiable SHA-256 audit chain | No durable audit ledger currently connected to the UI or API. |
| 3D/video | Interactive 3D chamber and Remotion video from CleanShot recordings | Current viewer renders synthetic DICOM slices in a 2D canvas; no Remotion composition or recording assets are included. |
| Deployment | Public live link, no login wall | No deployment configuration or live URL is committed. |

## Integration boundary

The supplied handoff proposed real provider credentials and outbound dispatch. Those are not added as pretend fallbacks. Any future integration should be opt-in, use provider-supported verification and authorization, avoid exposing PHI, and keep human approval and audit requirements explicit. Do not send messages from sample data to real recipients.

## Locally reproducible checks

```bash
npm install
python -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
python scripts/generate_dicom_suite.py
python scripts/generate_adaption_dataset.py
python scripts/run_redteam_eval.py --mode offline
npm test
npm run lint
npm run build
```
