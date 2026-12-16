// Isomorphic DICOM loader: runs in the browser, in Node tests and in the benchmark script.
// Supports uncompressed implicit/explicit VR little endian, 16-bit single-channel pixels.
import dicomParser from "dicom-parser";
import { DicomLoadError } from "./errors";
import { formatTag, implicitVr, isPrivateTagKey, tagName } from "./tag-names";

export { DicomLoadError, errorMessage, type DicomErrorCode } from "./errors";

export interface HeaderElement {
  tag: string; // "x00204000"
  path: string; // "x00081140[0].x00204000" for nested elements, otherwise same as tag
  name: string;
  vr: string | null;
  text: string;
  isPrivate: boolean;
}

export interface DicomVolume {
  rows: number;
  columns: number;
  frames: number;
  hu: Float32Array[]; // one array per frame, length rows * columns
  paddingHU: number | null;
  header: HeaderElement[];
  preamble: Uint8Array;
  transferSyntax: string;
  photometric: "MONOCHROME1" | "MONOCHROME2"; // MONOCHROME1 displays inverted; HU values are unaffected
}

export const LIMITS = {
  minBytes: 132,
  maxBytes: 256 * 1024 * 1024,
  maxSide: 4096,
  maxVoxels: 8_388_608,
  maxTextChars: 8192,
  maxSequenceDepth: 3,
  minPrivateChars: 4,
  minPrintable: 0.85,
} as const;

const IMPLICIT_LE = "1.2.840.10008.1.2";
const EXPLICIT_LE = "1.2.840.10008.1.2.1";
const TEXT_VRS = new Set(["AE", "AS", "CS", "DA", "DS", "DT", "IS", "LO", "LT", "PN", "SH", "ST", "TM", "UC", "UI", "UR", "UT"]);
const BINARY_VRS = new Set(["OB", "OW", "OF", "OD", "OL", "OV"]);
const PIXEL_DATA = "x7fe00010";

type DataSet = dicomParser.DataSet;
type Element = dicomParser.Element;

function isPrintable(text: string): boolean {
  let printable = 0;
  let total = 0;
  for (const ch of text) {
    total++;
    const code = ch.codePointAt(0) ?? 0;
    if (code === 0xfffd || code === 0x7f || (code < 0x20 && code !== 9 && code !== 10 && code !== 13)) continue;
    printable++;
  }
  return total > 0 && printable / total >= LIMITS.minPrintable;
}

function decodeText(ds: DataSet, el: Element): string {
  const start = el.dataOffset;
  const end = Math.min(start + Math.max(el.length, 0), ds.byteArray.length, start + LIMITS.maxTextChars * 4);
  if (!(end > start)) return "";
  const raw = new TextDecoder("utf-8").decode(ds.byteArray.subarray(start, end));
  return raw.replace(/[\0 ]+$/, "").slice(0, LIMITS.maxTextChars);
}

const NUMERIC_SIZES: Record<string, number> = { US: 2, SS: 2, UL: 4, SL: 4, FL: 4, FD: 8, AT: 4 };

function numericText(ds: DataSet, el: Element, vr: string): string {
  const size = NUMERIC_SIZES[vr];
  const p = ds.byteArrayParser;
  const values: string[] = [];
  const count = Math.min(Math.floor(el.length / size), 32);
  for (let i = 0; i < count; i++) {
    const pos = el.dataOffset + i * size;
    if (pos + size > ds.byteArray.length) break;
    switch (vr) {
      case "US": values.push(String(p.readUint16(ds.byteArray, pos))); break;
      case "SS": values.push(String(p.readInt16(ds.byteArray, pos))); break;
      case "UL": values.push(String(p.readUint32(ds.byteArray, pos))); break;
      case "SL": values.push(String(p.readInt32(ds.byteArray, pos))); break;
      case "FL": values.push(String(p.readFloat(ds.byteArray, pos))); break;
      case "FD": values.push(String(p.readDouble(ds.byteArray, pos))); break;
      default: {
        const group = p.readUint16(ds.byteArray, pos).toString(16).padStart(4, "0");
        const element = p.readUint16(ds.byteArray, pos + 2).toString(16).padStart(4, "0");
        values.push(formatTag(`x${group}${element}`));
      }
    }
  }
  return values.join("\\");
}

/** Text for one element, or null when it carries no readable value. */
function elementText(ds: DataSet, el: Element, vr: string | null, isPrivate: boolean): string | null {
  if (el.items || vr === "SQ") return null; // sequences are walked separately
  if (el.hadUndefinedLength && el.length === 0xffffffff) return null;
  if (!isPrivate && vr) {
    if (TEXT_VRS.has(vr)) return decodeText(ds, el);
    if (NUMERIC_SIZES[vr]) return numericText(ds, el, vr);
    if (BINARY_VRS.has(vr)) return null;
  }
  // Private or unknown-VR values: keep only if they look like text.
  const text = decodeText(ds, el);
  return text.length >= LIMITS.minPrivateChars && isPrintable(text) ? text : null;
}

function walk(ds: DataSet, prefix: string, depth: number, out: HeaderElement[]): void {
  for (const tag of Object.keys(ds.elements)) {
    if (tag === PIXEL_DATA || tag.startsWith("xfffe")) continue;
    const el = ds.elements[tag];
    const vr = el.vr && el.vr !== "UN" ? el.vr : implicitVr(tag) ?? (el.vr === "UN" ? "UN" : null);
    const isPrivate = isPrivateTagKey(tag);
    const path = prefix ? `${prefix}.${tag}` : tag;
    if (el.items && depth < LIMITS.maxSequenceDepth) {
      el.items.forEach((item, index) => {
        if (item.dataSet) walk(item.dataSet, `${path}[${index}]`, depth + 1, out);
      });
      continue;
    }
    const text = elementText(ds, el, vr, isPrivate);
    if (text === null) continue;
    out.push({ tag, path, name: tagName(tag), vr, text, isPrivate });
  }
}

export function headerValue(vol: DicomVolume, tag: string): string | undefined {
  return vol.header.find((e) => e.path === tag)?.text;
}

function toError(code: ConstructorParameters<typeof DicomLoadError>[0], detail?: string): DicomLoadError {
  return new DicomLoadError(code, detail);
}

function checkTransferSyntax(ds: DataSet): string {
  const transferSyntax = (ds.string("x00020010") ?? "").trim();
  if (transferSyntax !== IMPLICIT_LE && transferSyntax !== EXPLICIT_LE) throw toError("UNSUPPORTED_TRANSFER_SYNTAX", transferSyntax);
  return transferSyntax;
}

/** Rows, columns and frames, refusing anything over the limits before a pixel buffer exists. */
function checkDimensions(ds: DataSet): { rows: number; columns: number; frames: number } {
  const rows = ds.uint16("x00280010");
  const columns = ds.uint16("x00280011");
  const frames = ds.elements.x00280008 ? ds.intString("x00280008") : 1;
  if (
    !rows || !columns || rows > LIMITS.maxSide || columns > LIMITS.maxSide ||
    frames === undefined || !Number.isInteger(frames) || frames < 1 ||
    rows * columns * frames > LIMITS.maxVoxels
  ) {
    throw toError("DIMENSIONS");
  }
  return { rows, columns, frames };
}

function describeParseError(e: unknown): string {
  if (e instanceof Error) return e.message;
  if (e && typeof e === "object" && "exception" in e) return String((e as { exception: unknown }).exception);
  return String(e);
}

export function loadDicom(bytes: Uint8Array): DicomVolume {
  if (bytes.length < LIMITS.minBytes) throw toError("TOO_SMALL");
  if (bytes.length > LIMITS.maxBytes) throw toError("TOO_LARGE");
  if (String.fromCharCode(bytes[128], bytes[129], bytes[130], bytes[131]) !== "DICM") throw toError("NOT_DICOM");

  let ds: DataSet;
  try {
    ds = dicomParser.parseDicom(bytes, { vrCallback: implicitVr });
  } catch (e) {
    // dicom-parser throws when an element runs past the end of the file. If the header alone
    // parses fine, the damage is in the pixel data; otherwise this isn't a DICOM file.
    let headerOnly: DataSet;
    try {
      headerOnly = dicomParser.parseDicom(bytes, { vrCallback: implicitVr, untilTag: PIXEL_DATA });
    } catch {
      throw toError("NOT_DICOM", describeParseError(e));
    }
    // A truncated file that is also compressed or oversized gets the more useful of those codes.
    checkTransferSyntax(headerOnly);
    checkDimensions(headerOnly);
    throw toError("TRUNCATED_PIXELS", describeParseError(e));
  }

  const transferSyntax = checkTransferSyntax(ds);

  // Pixel format
  const photometricRaw = (ds.string("x00280004") ?? "MONOCHROME2").trim();
  if (
    ds.uint16("x00280002") !== 1 ||
    ds.uint16("x00280100") !== 16 ||
    (photometricRaw !== "MONOCHROME1" && photometricRaw !== "MONOCHROME2")
  ) {
    throw toError("UNSUPPORTED_PIXEL_FORMAT");
  }
  const photometric = photometricRaw;
  const signed = ds.uint16("x00280103") === 1;
  const bitsStored = ds.uint16("x00280101") ?? 16;
  if (bitsStored < 1 || bitsStored > 16) throw toError("UNSUPPORTED_PIXEL_FORMAT");

  // Dimensions, checked before any pixel buffer exists
  const { rows, columns, frames } = checkDimensions(ds);

  // Rescale to Hounsfield units
  const slope = ds.elements.x00281053 ? ds.floatString("x00281053") ?? 1 : 1;
  const intercept = ds.elements.x00281052 ? ds.floatString("x00281052") ?? 0 : 0;
  if (!Number.isFinite(slope) || slope === 0 || !Number.isFinite(intercept)) throw toError("BAD_RESCALE");

  const pixelEl = ds.elements[PIXEL_DATA];
  const perFrame = rows * columns;
  const needed = perFrame * frames * 2;
  if (!pixelEl || pixelEl.length < needed || pixelEl.dataOffset + needed > bytes.length) throw toError("TRUNCATED_PIXELS");

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const mask = bitsStored === 16 ? 0xffff : (1 << bitsStored) - 1;
  const signBit = 1 << (bitsStored - 1);
  const hu: Float32Array[] = [];
  for (let f = 0; f < frames; f++) {
    const frame = new Float32Array(perFrame);
    const base = pixelEl.dataOffset + f * perFrame * 2;
    for (let i = 0; i < perFrame; i++) {
      let v = view.getUint16(base + i * 2, true) & mask;
      if (signed && v & signBit) v -= mask + 1;
      frame[i] = v * slope + intercept;
    }
    hu.push(frame);
  }

  let paddingHU: number | null = null;
  if (ds.elements.x00280120) {
    const raw = signed ? ds.int16("x00280120") : ds.uint16("x00280120");
    if (raw !== undefined) paddingHU = raw * slope + intercept;
  }

  const header: HeaderElement[] = [];
  walk(ds, "", 0, header);
  header.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0)); // by tag: group 0002 first
  return { rows, columns, frames, hu, paddingHU, header, preamble: bytes.slice(0, 128), transferSyntax, photometric };
}
