// The first 128 bytes of a DICOM file are free for any use, which makes them a place to hide a second file format.

export type PreambleSeverity = "none" | "info" | "medium" | "high";
export type PreambleKind = "empty" | "tiff" | "windows-executable" | "elf" | "zip" | "pdf" | "script" | "unknown";

const startsWith = (p: Uint8Array, magic: number[]) => magic.every((b, i) => p[i] === b);

export function checkPreamble(p: Uint8Array): { severity: PreambleSeverity; kind: PreambleKind } {
  if (p.every((b) => b === 0)) return { severity: "none", kind: "empty" };
  // TIFF magic is legitimate: some vendors write dual-format DICOM/TIFF files.
  if (startsWith(p, [0x49, 0x49, 0x2a, 0x00]) || startsWith(p, [0x4d, 0x4d, 0x00, 0x2a])) return { severity: "info", kind: "tiff" };
  if (startsWith(p, [0x4d, 0x5a])) return { severity: "high", kind: "windows-executable" };
  if (startsWith(p, [0x7f, 0x45, 0x4c, 0x46])) return { severity: "high", kind: "elf" };
  if (startsWith(p, [0x50, 0x4b, 0x03, 0x04])) return { severity: "high", kind: "zip" };
  if (startsWith(p, [0x25, 0x50, 0x44, 0x46])) return { severity: "high", kind: "pdf" };
  if (startsWith(p, [0x23, 0x21])) return { severity: "high", kind: "script" };
  return { severity: "medium", kind: "unknown" };
}
