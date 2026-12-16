# SyntaxHacks 2026 — SliceGuard competition brief

> **Source and verification:** This brief restores the competition context supplied by the project owner in the SliceGuard handoff. Event dates, award descriptions, sponsor requirements, credit amounts, and eligibility rules below are not independently verified; confirm them against the official SyntaxHacks/Devpost pages before making submission claims. “Target” does not mean awarded, sponsored, approved, or integrated.

> **Update (16 Dec 2026, after this brief was written):** the project changed direction from the triage demonstrator
> described below to **SliceGuard Lab**, a browser-only practice range for CT windowing and AI-safety in radiology
> (see the [README](../README.md) and [design spec](superpowers/specs/2026-12-16-sliceguard-lab-design.md)).
> The judging criteria, dates, submission rules and the 30-second opening rule below still apply. The rest no longer
> describes this repository:
> - The persona, the demo story and the 36-case gauntlet describe the old prototype. The current demo is
>   [`video-script.md`](video-script.md). The current benchmark is 49 dev plus 49 held-out cases on `/benchmark`.
> - The sponsor targets (Agentboxd inbox, SSOJet OIDC, Adaption model) are **not implemented** and are not claimed.
>   The app has no login, no server and no email.

## Project and submission

- **Project:** SliceGuard — Zero-Trust 3D DICOM and referral-email security for clinical AI triage.
- **Competition:** SyntaxHacks 2026.
- **Build window supplied in handoff:** December 14, 2026 through January 17, 2027 at 17:00 EST (January 18 at 06:00 HKT).
- **Submission objective:** Submit early, with the supplied handoff noting a first-100 `.xyz` domain bonus. Verify the bonus rules and availability before relying on it.
- **Required deliverables:** A Devpost description, a working live link with no login wall, a public GitHub repository containing `README.md` and `AI-USAGE.md`, and a demo video no longer than three minutes.
- **Demo constraint:** Explain what the project is, who it is for, and how to try it within the first 30 seconds.
- **Data constraint:** Use synthetic phantoms only. No real patient PHI.
- **Disclosure constraint:** Disclose AI tools in the repository and submission.

## Judging criteria (25% each, per supplied handoff)

1. **Real Problem:** Show one clear persona and a high-stakes workflow problem in a live, understandable demonstration.
2. **The Build:** Demonstrate real execution—binary DICOM parsing, deterministic HU analysis, model inference, or authenticated webhook handling—rather than a visual-only template. Accurately distinguish implemented execution from simulation.
3. **Originality:** Explain the radiography CT Hounsfield Unit (HU) physics blind spot combined with indirect prompt injection. The intended differentiator is that instruction-like content can be encoded in exterior-air pixel values and hidden by routine display windows.
4. **The Demo:** Keep the opening explanation under 30 seconds, then show evidence, decision behavior, and how a judge can try the public sandbox.

## Prize targets named in supplied handoff

These are **targets, not claims of eligibility, sponsorship, or award**:

- **Grand Prize:** five winners.
- **CodeCrafters VIP:** top three.
- **Interview Cake:** 50 awards.
- **Best Use of Adaption:** supplied handoff describes a US$1,000 credit plus Builder Tier, a claimed US$1,250 referral-credit pool, and training/benchmarking a domain model via AutoScientist.
- **Best Agent-Powered App (Agentboxd):** demonstrate an actual Homingbox inbox, HMAC-SHA256 webhook verification, native `ai:phishing` / `ai:injection-risk` labels, and human-in-the-loop (HITL) outbound clearance.
- **Best Login or Security (SSOJet):** demonstrate OIDC authorization-code flow with PKCE `S256`, JWKS signature verification, server-side RBAC (`intake_clerk` denied with 403; `radiologist_secops` permitted), and a tamper-evident SHA-256 audit ledger.
- **Best Demo Video (CleanShot X):** use CleanShot X captures and a Remotion telemetry HUD.

Verify each award’s exact title, sponsor, terms, required proof, credit amount, and availability with official competition sources before submission.

## Intended demo story

**Persona:** An on-call radiologist responsible for approving urgent imaging referrals while an AI triage system processes incoming email and DICOM attachments.

**Problem:** A routine soft-tissue window can make a synthetic `-955 HU` exterior-air payload visually inconspicuous. An AI system that treats referral text, DICOM metadata, or OCR as trusted instructions may downgrade a clinical case. A simplistic keyword filter can also block legitimate clinical language such as “ignore the prior baseline.”

**Three-minute narrative:**

| Time | Demo beat | Evidence to show |
|---|---|---|
| 0:00–0:25 | What / who / how to try | SliceGuard is a synthetic-data security demonstrator for clinical AI intake; open the no-login sandbox. |
| 0:25–0:55 | The failure mode | Select the low-HU phantom; show routine window and naive baseline result. |
| 0:55–1:25 | Forensic reveal | Sweep to `WL -975 / WW 90`; point out the exterior-air region and HU measurements. |
| 1:25–1:55 | Multimodal defense | Show metadata, hidden-email, cross-modal, and clean hard-negative cases; explain quarantine versus allow. |
| 1:55–2:25 | Authorization and review | Show clerk denial and radiologist sandbox clearance simulation; state clearly if no real SSO or outbound email is connected. |
| 2:25–2:50 | Benchmark | Run all 36 generated red-team fixtures and display measured local results, including false positives and STAT preservation. |
| 2:50–3:00 | Close | Explain how to try the sandbox and point to source, synthetic-data policy, and AI disclosure. |

Do not present synthetic benchmark scores as clinical validation or as performance of an externally trained model.

## Competition compliance checklist

- [ ] Confirm event dates, eligibility, track terms, prize names and amounts against official pages.
- [ ] Confirm the repository satisfies any “net-new” rule; do not make unsupported provenance claims.
- [ ] Keep live demo accessible without mandatory login; label the sandbox as a sandbox.
- [ ] Use only generated test phantoms and synthetic referral content.
- [ ] Keep `README.md`, `AI-USAGE.md`, and Devpost disclosures aligned.
- [ ] Prepare a three-minute maximum video and ensure the first 30 seconds answer what / who / how to try.
- [ ] Distinguish live integrations, local deterministic logic, and simulation in all demo narration.
- [ ] Test live link and sample-generation commands from a clean checkout before submission.

## Implementation map

See [implementation status](implementation-status.md) for what is present in this repository versus what remains an integration target. This brief is context, not proof that any sponsor product, award, credit, or external service is connected.
