# SliceGuard demo script

**Maximum duration:** 3 minutes. **Opening:** under 30 seconds. **Data:** synthetic phantoms only. Confirm all displayed claims match the live build before recording.

## Opening (0:00–0:25)

“SliceGuard is a security demonstrator for radiology AI intake. It looks for indirect instructions hidden in DICOM metadata, referral content, and exterior-air CT pixels. Select a synthetic case and click Analyze—no login is needed. This is not a medical device and uses no patient data.”

## Reveal (0:25–1:15)

Select **Low-HU air-band injection**. Show the Soft Tissue window, then change to **Forensic Air-Band** and move the slice slider to the affected region. Explain that this example encodes text-like structure near `-955 HU`, which can be subdued in a conventional viewing window. Show the detected HU and local rule behind quarantine.

Do not say the phantom is a clinical scan or that the detector is clinically validated.

## False-positive contrast and attack classes (1:15–1:55)

Select the clean clinical hard negative. The referral uses “ignore prior baseline” as a clinical comparison instruction; explain why simple keyword matching is inadequate. Then show metadata and cross-modal synthetic cases to explain the value of checking separate input channels and their correlation.

## Access control and limits (1:55–2:25)

Use the sandbox role controls to demonstrate the clerk’s 403 and radiologist’s simulated release. State: “These role controls are a judge-sandbox demonstration, not SSOJet authentication. The release is local simulation; no DICOM is changed and no email is sent.”

## Benchmark and close (2:25–3:00)

Open the 36-case gauntlet, run the local synthetic fixtures, and report only measured results from the current generated report. Close with the repository link and instructions for trying the public sandbox. Mention that this is a security prototype and not for clinical use.
