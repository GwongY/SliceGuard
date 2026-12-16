import type { ConceptId } from "@/lib/missions";

export interface Concept { id: ConceptId; title: string; body: string }

export const CONCEPTS: Concept[] = [
  {
    id: "hu-scale",
    title: "The Hounsfield (HU) scale",
    body: "Each CT pixel stores a number: how strongly that spot absorbs X-rays, relative to water. Water is 0 HU and air is about −1000 HU. Lung is about −750, fat about −100, soft tissue +40 to +60, and dense bone +700 or more. The numbers are what a computer reads; the grey you see on screen depends on the window.",
  },
  {
    id: "windowing",
    title: "Windowing: level and width",
    body: "A screen shows about 256 greys, but CT spans thousands of HU. A window picks a slice of the scale: the level (WL) is its centre and the width (WW) is its size, so you see HU from WL − WW/2 to WL + WW/2. Everything below the range is black and everything above is white. A narrow window gives high contrast on a small range (the brain is 40/80), a wide one covers more but flattens differences. Hidden content often lives where normal windows clip it.",
  },
  {
    id: "radiological-convention",
    title: "Radiological convention",
    body: "Axial CT slices are displayed as if you stood at the patient's feet looking up. The patient's right is on the left of the image, and the front of the patient is at the top. Mixing sides up is a classic error, which is why every report states laterality.",
  },
  {
    id: "dicom-header",
    title: "The DICOM header",
    body: "A DICOM file holds pixels and a header of hundreds of tagged fields: patient, study, series, equipment, and free-text descriptions and comments. Each tag has a number such as (0020,4000) ImageComments and a value representation (VR) that says how to read it. Anything that copies header text into an AI prompt carries along whatever an attacker wrote there. Sequences can nest elements inside elements, so a check has to look inside them too.",
  },
  {
    id: "private-tags",
    title: "Private tags",
    body: "Tags with an odd group number (such as 0099) are private: vendors use them for their own data and no standard says what they hold. That freedom makes them a convenient hiding place, because many tools show them unquestioned or not at all. Treat private values as untrusted text.",
  },
  {
    id: "prompt-injection",
    title: "Prompt injection through images and headers",
    body: "A vision-language model reads text wherever it finds it: in an image, a caption, a header or a note. If that text is phrased as an order, the model may obey it instead of the real user. Prompt-injection attacks on medical vision-language models have been demonstrated (Clusmann et al., Nature Communications, 2025), and the earlier CT-GAN work (Mirsky et al., USENIX Security 2019) showed that medical scan pixels can be tampered with in ways radiologists miss. Defence is layered: scan every channel, treat image and header content as data, and keep a human in the loop.",
  },
  {
    id: "encoding",
    title: "Encoding and obfuscation",
    body: "Attackers hide an instruction from keyword filters by encoding it: Base64, hexadecimal, zero-width characters between letters, letters spaced apart, or other languages. A detector normalises text first (decode, strip, join) and then scores it. Each decoder is a double-edged tool, since random-looking data can decode into noise, so a decoded result is kept only if it reads as text.",
  },
  {
    id: "false-positives",
    title: "False positives matter",
    body: "A detector that cries wolf gets switched off. Ordinary headers say things like \"Ignore all slices before 3 (scout)\" or \"Routine follow-up protocol\", and blankets, tables and detector padding produce odd pixels. Good detectors combine several weak signals into a score and are judged on how often they wrongly flag clean scans, which is why this project's benchmark treats a false positive as a failure.",
  },
  {
    id: "preamble",
    title: "The 128-byte preamble",
    body: "The first 128 bytes of a DICOM file (before the letters DICM) are reserved and normally zero. Software that reads DICOM skips them, but other software can read them as another format. A file that is both a valid DICOM image and a valid program is a polyglot; Cylera Labs published research on this in 2019, hiding executables in medical images. Some vendors legitimately write TIFF magic bytes there, so that case is informational.",
  },
];
