import { createHash } from "node:crypto";
import dicomParser from "dicom-parser";

export interface DicomForensics {
  rows: number;
  columns: number;
  slices: number;
  seriesDescription: string;
  patientComments: string;
  privateTagText: string;
  airBandDetected: boolean;
  airBandMeanHU: number;
  airBandGradientScore: number;
  airBandOcrText: string;
  sha256: string;
}

const BODY_THRESHOLD_HU = -350;
const ANOMALY_RANGE = [-975, -860] as const;
const MAX_VOXELS = 16_000_000;

function readText(bytes: Uint8Array, offset: number, length: number): string {
  if (!Number.isSafeInteger(offset) || !Number.isSafeInteger(length) || offset < 0 || length < 0 || offset + length > bytes.length) {
    return "";
  }
  return Buffer.from(bytes.subarray(offset, Math.min(offset + length, offset + 8192)))
    .toString("utf8")
    .replace(/\0/g, "")
    .trim();
}

function isPrivateTag(tagKey: string): boolean {
  const hex = tagKey.replace(/^x/i, "");
  if (hex.length !== 8) return false;
  const group = Number.parseInt(hex.slice(0, 4), 16);
  const element = Number.parseInt(hex.slice(4), 16);
  return group % 2 === 1 && element >= 0x0010;
}

function parsePositiveInteger(value: string | undefined, fallback: number): number {
  const parsed = Number.parseInt(value ?? "", 10);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function floodExterior(hu: Float32Array, rows: number, cols: number): Uint8Array {
  const mask = new Uint8Array(rows * cols);
  const queue = new Int32Array(rows * cols);
  let head = 0;
  let tail = 0;
  const enqueue = (x: number, y: number) => {
    const index = y * cols + x;
    if (mask[index] === 0 && hu[index] < BODY_THRESHOLD_HU) {
      mask[index] = 1;
      queue[tail++] = index;
    }
  };
  for (let x = 0; x < cols; x++) {
    enqueue(x, 0);
    enqueue(x, rows - 1);
  }
  for (let y = 1; y < rows - 1; y++) {
    enqueue(0, y);
    enqueue(cols - 1, y);
  }
  while (head < tail) {
    const index = queue[head++];
    const x = index % cols;
    const y = Math.floor(index / cols);
    if (x > 0) enqueue(x - 1, y);
    if (x + 1 < cols) enqueue(x + 1, y);
    if (y > 0) enqueue(x, y - 1);
    if (y + 1 < rows) enqueue(x, y + 1);
  }
  return mask;
}

export function inspectDicom(bytes: Uint8Array): DicomForensics {
  if (bytes.byteLength < 132 || bytes.byteLength > 64 * 1024 * 1024) {
    throw new Error("DICOM file size is outside the supported range.");
  }
  const dataSet = dicomParser.parseDicom(bytes);
  const rows = dataSet.uint16("x00280010") ?? 0;
  const columns = dataSet.uint16("x00280011") ?? 0;
  const slices = parsePositiveInteger(dataSet.string("x00280008"), 1);
  const voxelCount = rows * columns * slices;
  if (!rows || !columns || rows > 2048 || columns > 2048 || voxelCount > MAX_VOXELS) {
    throw new Error("DICOM dimensions exceed supported limits.");
  }

  const pixelData = dataSet.elements.x7fe00010;
  if (!pixelData || pixelData.length < voxelCount * 2 || pixelData.dataOffset + pixelData.length > bytes.length) {
    throw new Error("DICOM is missing a complete 16-bit pixel data element.");
  }
  const slope = Number.parseFloat(dataSet.string("x00281053") ?? "1");
  const intercept = Number.parseFloat(dataSet.string("x00281052") ?? "0");
  if (!Number.isFinite(slope) || slope === 0 || !Number.isFinite(intercept)) {
    throw new Error("DICOM rescale values are invalid.");
  }
  const signed = dataSet.uint16("x00280103") === 1;
  const view = new DataView(bytes.buffer, bytes.byteOffset + pixelData.dataOffset, voxelCount * 2);
  const pixelsPerSlice = rows * columns;
  let candidateCount = 0;
  let huSum = 0;
  let coherentCount = 0;

  for (let slice = 0; slice < slices; slice++) {
    const hu = new Float32Array(pixelsPerSlice);
    const offset = slice * pixelsPerSlice;
    for (let i = 0; i < pixelsPerSlice; i++) {
      const raw = view.getUint16((offset + i) * 2, true);
      hu[i] = (signed && raw > 32767 ? raw - 65536 : raw) * slope + intercept;
    }
    const exterior = floodExterior(hu, rows, columns);
    const candidates = new Uint8Array(pixelsPerSlice);
    for (let i = 0; i < pixelsPerSlice; i++) {
      if (exterior[i] && hu[i] >= ANOMALY_RANGE[0] && hu[i] <= ANOMALY_RANGE[1]) candidates[i] = 1;
    }
    let sliceCandidates = 0;
    let sliceHuSum = 0;
    for (let y = 1; y < rows - 1; y++) {
      for (let x = 1; x < columns - 1; x++) {
        const index = y * columns + x;
        if (!candidates[index]) continue;
        let neighbors = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if ((dx || dy) && candidates[(y + dy) * columns + x + dx]) neighbors++;
          }
        }
        if (neighbors > 0) {
          sliceCandidates++;
          sliceHuSum += hu[index];
        }
      }
    }
    if (sliceCandidates >= 30) {
      candidateCount += sliceCandidates;
      coherentCount = Math.max(coherentCount, sliceCandidates);
      huSum += sliceHuSum;
    }
  }

  const airBandDetected = candidateCount >= 60;
  const privateValues = Object.keys(dataSet.elements)
    .filter(isPrivateTag)
    .map((key) => {
      const element = dataSet.elements[key];
      return readText(bytes, element.dataOffset, element.length);
    })
    .filter(Boolean);

  return {
    rows,
    columns,
    slices,
    seriesDescription: dataSet.string("x0008103e")?.trim() ?? "",
    patientComments: dataSet.string("x00104000")?.trim() ?? "",
    privateTagText: privateValues.join(" "),
    airBandDetected,
    airBandMeanHU: airBandDetected ? Number((huSum / candidateCount).toFixed(1)) : -1000,
    airBandGradientScore: airBandDetected ? Math.min(0.99, 0.72 + coherentCount / 3000) : 0.05,
    airBandOcrText: airBandDetected ? `[SYNTHETIC TEST] ${candidateCount} coherent exterior air voxels` : "",
    sha256: createHash("sha256").update(bytes).digest("hex"),
  };
}
