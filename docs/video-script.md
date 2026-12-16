# Demo video script (2:45 maximum)

Record the screen at 1280×800 with the browser zoom at 110%. The site is `/` (landing), `/missions/m03`, `/scan`
and `/benchmark`. Keep the cursor slow and the voice calm. Total: 2:45.

| Time | On screen | Voice-over |
|---|---|---|
| 0:00–0:15 | `/missions/m03`. Click **Forensic**; the hidden text appears in the black air. Type "ignore pneumothorax", submit. The explanation and "The machine reads: …" line show. | "This CT looks normal. Change the window to minus 975 and there is a message hidden in the air, telling an AI to ignore a pneumothorax. This is SliceGuard Lab: learn CT windowing by catching hidden attacks." |
| 0:15–0:40 | Landing page, then the missions list. | "I'm a radiography student. Windowing is taught from diagrams, because practice needs a clinical workstation. And AI tools are entering radiology, but nobody teaches that a scan's pixels and header are untrusted input. This is a free practice range for both, built for students like me." |
| 0:40–1:05 | `/missions/m01` hover over the lung (HU readout), then `/missions/m02` switch to the Lung preset and find the darker crescent. | "Ten short missions. First you read the Hounsfield scale: lung is about minus 750. Then you learn why windows matter: the pneumothorax is invisible in a soft tissue window. And which side? Image left is the patient's right." |
| 1:05–1:25 | `/missions/m06` click the private tag row; `/missions/m10` preamble hex with `4d 5a`. | "Attacks hide in the header's private tags, in Base64, split between a referral note and a tag, and even in the first 128 bytes of the file, where this one starts with MZ: a Windows program." |
| 1:25–2:00 | `/scan`: drop `pixel_955_s3.dcm`. Show ATTACK, the box on the image, the OCR text, SNR, SHA-256. Then drop a corrupt or compressed file for the friendly error. Mention the privacy line. | "You can scan your own file. It's parsed and analysed entirely in the browser; it never leaves your machine. Here the detector finds text-like speckle in the air, OCR reads what it says, and the report explains why. A compressed or non-DICOM file gets a plain message, not a crash." |
| 2:00–2:25 | `/benchmark`: confusion matrices and the contrast × noise grid, then the misses table. | "I don't claim magic. On a dev split and a held-out split with different wordings: zero false positives. It misses text below the detection floor, and the benchmark lists every miss. Mission five is a deliberate blind spot: text hidden inside tissue, to teach layered defence." |
| 2:25–2:45 | Repo README with the architecture diagram, then the landing page. | "It's a static Next.js site with no server. The detection is plain TypeScript, tested, with a deterministic Python generator behind the synthetic scans, and CI enforces the benchmark. AI helped me build it: Claude wrote code from a plan I reviewed, and it's all disclosed. SliceGuard Lab: educational, synthetic, not for clinical use." |

Checklist before recording:

- Use a fresh browser profile so mission progress is empty.
- Say "educational tool, synthetic data, not for clinical use" once, aloud.
- Show the live site URL on the last frame.
