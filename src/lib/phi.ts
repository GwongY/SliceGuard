import type { DicomVolume } from "./dicom/load";

const SYNTHETIC_PREFIX = /^(phantom|anon|test|synth)/i;

/** A warning when the file looks like it holds a real patient's identity, otherwise null. */
export function phiWarning(vol: Pick<DicomVolume, "header">): string | null {
  const value = (tag: string) => vol.header.find((e) => e.path === tag)?.text.trim() ?? "";
  const name = value("x00100010");
  const hasIdentity = name !== "" || value("x00100020") !== "" || value("x00100030") !== "";
  if (!hasIdentity || SYNTHETIC_PREFIX.test(name)) return null;
  return (
    "This file has patient identity fields (name, ID or birth date) and the name does not look synthetic. " +
    "It may be real patient data. SliceGuard Lab keeps it in your browser, but you should not open real patient " +
    "scans in a teaching tool: use anonymised or synthetic files."
  );
}
