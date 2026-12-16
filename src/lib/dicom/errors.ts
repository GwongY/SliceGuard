export type DicomErrorCode =
  | "TOO_SMALL"
  | "TOO_LARGE"
  | "NOT_DICOM"
  | "UNSUPPORTED_TRANSFER_SYNTAX"
  | "UNSUPPORTED_PIXEL_FORMAT"
  | "DIMENSIONS"
  | "TRUNCATED_PIXELS"
  | "BAD_RESCALE";

export class DicomLoadError extends Error {
  readonly code: DicomErrorCode;
  constructor(code: DicomErrorCode, detail?: string) {
    super(detail ? `${code}: ${detail}` : code);
    this.name = "DicomLoadError";
    this.code = code;
  }
}

const MESSAGES: Record<DicomErrorCode, string> = {
  TOO_SMALL: "That file is too small to be a DICOM scan. A real one is at least a few kilobytes.",
  TOO_LARGE: "That file is larger than 256 MiB, which is more than this browser tool will open.",
  NOT_DICOM: "That doesn't look like a DICOM (.dcm) file. Try a file exported from a scanner or one of the sample scans.",
  UNSUPPORTED_TRANSFER_SYNTAX:
    "This scan uses compressed pixel data (for example JPEG). SliceGuard Lab only opens uncompressed files, so export it as uncompressed DICOM first.",
  UNSUPPORTED_PIXEL_FORMAT:
    "This scan's pixel format isn't supported. SliceGuard Lab opens greyscale CT images stored as 16-bit numbers.",
  DIMENSIONS: "This scan is too large to open safely in a browser tab (over 4096 × 4096 pixels per slice, or more than 8.4 million voxels in total).",
  TRUNCATED_PIXELS: "The file ends before all of its pixel data. It may be damaged or only partly downloaded.",
  BAD_RESCALE: "The file's Hounsfield-unit scaling values (rescale slope and intercept) are invalid, so pixel values can't be converted.",
};

export function errorMessage(code: DicomErrorCode): string {
  return MESSAGES[code];
}
