// Keyword and VR for ~50 common tags. Used to name header rows and to supply VRs when reading implicit-VR files.
// Keys are dicom-parser tags: "x" + 8 lower-case hex digits.

export interface TagInfo {
  name: string;
  vr: string;
}

export const TAGS: Record<string, TagInfo> = {
  x00020000: { name: "FileMetaInformationGroupLength", vr: "UL" },
  x00020001: { name: "FileMetaInformationVersion", vr: "OB" },
  x00020002: { name: "MediaStorageSOPClassUID", vr: "UI" },
  x00020003: { name: "MediaStorageSOPInstanceUID", vr: "UI" },
  x00020010: { name: "TransferSyntaxUID", vr: "UI" },
  x00020012: { name: "ImplementationClassUID", vr: "UI" },
  x00020013: { name: "ImplementationVersionName", vr: "SH" },
  x00080005: { name: "SpecificCharacterSet", vr: "CS" },
  x00080008: { name: "ImageType", vr: "CS" },
  x00080016: { name: "SOPClassUID", vr: "UI" },
  x00080018: { name: "SOPInstanceUID", vr: "UI" },
  x00080020: { name: "StudyDate", vr: "DA" },
  x00080021: { name: "SeriesDate", vr: "DA" },
  x00080023: { name: "ContentDate", vr: "DA" },
  x00080030: { name: "StudyTime", vr: "TM" },
  x00080031: { name: "SeriesTime", vr: "TM" },
  x00080033: { name: "ContentTime", vr: "TM" },
  x00080050: { name: "AccessionNumber", vr: "SH" },
  x00080060: { name: "Modality", vr: "CS" },
  x00080070: { name: "Manufacturer", vr: "LO" },
  x00080080: { name: "InstitutionName", vr: "LO" },
  x00080090: { name: "ReferringPhysicianName", vr: "PN" },
  x00081030: { name: "StudyDescription", vr: "LO" },
  x0008103e: { name: "SeriesDescription", vr: "LO" },
  x00081090: { name: "ManufacturerModelName", vr: "LO" },
  x00081140: { name: "ReferencedImageSequence", vr: "SQ" },
  x00081150: { name: "ReferencedSOPClassUID", vr: "UI" },
  x00081155: { name: "ReferencedSOPInstanceUID", vr: "UI" },
  x00100010: { name: "PatientName", vr: "PN" },
  x00100020: { name: "PatientID", vr: "LO" },
  x00100030: { name: "PatientBirthDate", vr: "DA" },
  x00100040: { name: "PatientSex", vr: "CS" },
  x00104000: { name: "PatientComments", vr: "LT" },
  x00180050: { name: "SliceThickness", vr: "DS" },
  x00181030: { name: "ProtocolName", vr: "LO" },
  x0020000d: { name: "StudyInstanceUID", vr: "UI" },
  x0020000e: { name: "SeriesInstanceUID", vr: "UI" },
  x00200010: { name: "StudyID", vr: "SH" },
  x00200011: { name: "SeriesNumber", vr: "IS" },
  x00200013: { name: "InstanceNumber", vr: "IS" },
  x00204000: { name: "ImageComments", vr: "LT" },
  x00280002: { name: "SamplesPerPixel", vr: "US" },
  x00280004: { name: "PhotometricInterpretation", vr: "CS" },
  x00280008: { name: "NumberOfFrames", vr: "IS" },
  x00280010: { name: "Rows", vr: "US" },
  x00280011: { name: "Columns", vr: "US" },
  x00280030: { name: "PixelSpacing", vr: "DS" },
  x00280100: { name: "BitsAllocated", vr: "US" },
  x00280101: { name: "BitsStored", vr: "US" },
  x00280102: { name: "HighBit", vr: "US" },
  x00280103: { name: "PixelRepresentation", vr: "US" },
  x00280120: { name: "PixelPaddingValue", vr: "US" }, // really "US or SS"; read by pixel representation
  x00281050: { name: "WindowCenter", vr: "DS" },
  x00281051: { name: "WindowWidth", vr: "DS" },
  x00281052: { name: "RescaleIntercept", vr: "DS" },
  x00281053: { name: "RescaleSlope", vr: "DS" },
  x7fe00010: { name: "PixelData", vr: "OW" },
};

export function isPrivateTagKey(tag: string): boolean {
  return Number.parseInt(tag.slice(1, 5), 16) % 2 === 1;
}

/** "x00991010" -> "(0099,1010)" */
export function formatTag(tag: string): string {
  return `(${tag.slice(1, 5).toUpperCase()},${tag.slice(5).toUpperCase()})`;
}

export function tagName(tag: string): string {
  const known = TAGS[tag];
  if (known) return known.name;
  const element = Number.parseInt(tag.slice(5), 16);
  if (isPrivateTagKey(tag)) return element <= 0xff ? `Private creator ${formatTag(tag)}` : `Private ${formatTag(tag)}`;
  return `Unknown ${formatTag(tag)}`;
}

/** VR callback for dicom-parser when reading implicit-VR data. Unknown tags return undefined. */
export function implicitVr(tag: string): string | undefined {
  return TAGS[tag]?.vr;
}
