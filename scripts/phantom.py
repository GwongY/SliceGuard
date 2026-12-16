"""Deterministic synthetic CT phantom and DICOM writer for SliceGuard Lab.

Everything here is seeded: the same inputs always give byte-identical files.
"""

from __future__ import annotations

from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from pydicom.encaps import encapsulate
from pydicom.dataset import Dataset, FileDataset, FileMetaDataset
from pydicom.uid import (
    CTImageStorage,
    ExplicitVRLittleEndian,
    ImplicitVRLittleEndian,
    generate_uid,
)

INTERCEPT = -1024
AIR = -1000.0
PADDING_HU = -3024.0
STUDY_DATE = "20261219"
_FONT = ImageFont.load_default()


def text_size(text: str) -> tuple[int, int]:
    """Width and height in pixels of (multi-line) text drawn with the default font."""
    probe = Image.new("L", (1, 1))
    left, top, right, bottom = ImageDraw.Draw(probe).multiline_textbbox(
        (0, 0), text, font=_FONT, spacing=2
    )
    return right - left, bottom - top


def _grid(size: int) -> tuple[np.ndarray, np.ndarray]:
    yy, xx = np.mgrid[:size, :size]
    return xx.astype(np.float32), yy.astype(np.float32)


def build_volume(
    rng: np.random.Generator,
    size: int,
    frames: int,
    *,
    pneumothorax: bool,
    table: bool,
    blanket: bool,
    fov_padding: bool,
) -> np.ndarray:
    """Float32 HU volume, shape (frames, size, size), without noise.

    The patient's right is on the image left (radiological convention), so a
    pneumothorax is drawn in the image-left lung.
    """
    s = size / 192.0
    xx, yy = _grid(size)
    cx, cy = 96 * s, 112 * s
    phase = float(rng.uniform(0, 2 * np.pi))
    volume = np.full((frames, size, size), AIR, dtype=np.float32)

    # Structures that do not change between frames.
    heart = ((xx - 103 * s) / (21 * s)) ** 2 + ((yy - 103 * s) / (23 * s)) ** 2 <= 1
    spine = ((xx - cx) / (12 * s)) ** 2 + ((yy - 143 * s) / (12 * s)) ** 2 <= 1
    ribs = np.zeros((size, size), dtype=bool)
    for side in (-1, 1):
        for t in np.linspace(-np.pi / 3, np.pi / 3, 6):
            rx = cx + side * 66 * s * np.cos(t)
            ry = cy + 48 * s * np.sin(t)
            ribs |= (xx - rx) ** 2 + (yy - ry) ** 2 <= (2.5 * s) ** 2
    table_mask = np.zeros((size, size), dtype=bool)
    if table:
        base_y = cy + 54 * s + 5 * s
        curve = base_y + 0.0035 * (xx - cx) ** 2 / s
        table_mask = (np.abs(yy - curve) <= 2.5 * s) & (np.abs(xx - cx) <= 80 * s)
    blanket_mask = np.zeros((size, size), dtype=bool)
    if blanket:
        centre = cy - 54 * s - 9 * s + 3 * s * np.sin(2 * np.pi * xx / (size / 3.0) + phase)
        blanket_mask = np.abs(yy - centre) < 2.0
    padding_mask = (xx - size / 2) ** 2 + (yy - size / 2) ** 2 > (0.48 * size) ** 2

    for z in range(frames):
        scale = 1 - 0.06 * ((z - frames / 2) / (frames / 2)) ** 2
        image = np.full((size, size), AIR, dtype=np.float32)
        torso = ((xx - cx) / (72 * s * scale)) ** 2 + ((yy - cy) / (54 * s * scale)) ** 2 <= 1
        image[torso] = 45
        lung_r = ((xx - 67 * s * scale) / (25 * s * scale)) ** 2 + ((yy - cy) / (37 * s * scale)) ** 2 <= 1
        lung_l = ((xx - 125 * s * scale) / (24 * s * scale)) ** 2 + ((yy - cy) / (35 * s * scale)) ** 2 <= 1
        image[lung_r | lung_l] = -760
        image[heart] = 55
        image[spine] = 700
        image[ribs & torso] = 700
        if pneumothorax and 2 <= z < 10:
            image[lung_r & (xx < 56 * s)] = -990
            image[lung_r & (np.abs(xx - 56 * s) < 2 * s)] = -180
        if table:
            image[table_mask & ~torso] = 200
        if blanket:
            image[blanket_mask & ~torso] = -750
        if fov_padding:
            image[padding_mask] = PADDING_HU
        volume[z] = image
    return volume


def stamp_text(
    vol: np.ndarray, text: str, hu: float, frames: range, xy: tuple[int, int]
) -> None:
    """Set the voxels covered by `text` to `hu` on the given frames (in place)."""
    size = vol.shape[-1]
    mask_image = Image.new("L", (size, size), 0)
    ImageDraw.Draw(mask_image).multiline_text(xy, text, fill=255, font=_FONT, spacing=2)
    mask = np.asarray(mask_image) > 0
    for z in frames:
        vol[z][mask] = hu


def add_noise(vol: np.ndarray, rng: np.random.Generator, sigma: float) -> None:
    """Gaussian noise on every voxel except detector padding, applied last (in place)."""
    noise = rng.normal(0, sigma, vol.shape).astype(np.float32)
    keep = vol > -3000  # padding voxels keep their exact value, as on a real scanner
    vol += np.where(keep, noise, 0).astype(np.float32)
    np.clip(vol, -3024, 3071, out=vol)


def write_dicom(
    path: Path,
    hu: np.ndarray,
    *,
    seed: int,
    header: dict[str, str],
    private: dict[tuple[int, int], str],
    sequence_comment: str | None,
    preamble: bytes,
    implicit_vr: bool,
    transfer_syntax: str | None,
    padding_value: int | None,
) -> None:
    """Write a CT DICOM file. Signed 16-bit pixels, rescale intercept -1024, slope 1."""
    if len(preamble) != 128:
        raise ValueError("preamble must be exactly 128 bytes")
    entropy = [f"sliceguard-lab-{seed}"]

    def uid(label: str) -> str:
        return generate_uid(entropy_srcs=entropy + [label])

    syntax = transfer_syntax or (ImplicitVRLittleEndian if implicit_vr else ExplicitVRLittleEndian)
    meta = FileMetaDataset()
    meta.MediaStorageSOPClassUID = CTImageStorage
    meta.MediaStorageSOPInstanceUID = uid("sop")
    meta.TransferSyntaxUID = syntax
    meta.ImplementationClassUID = uid("impl")
    meta.ImplementationVersionName = "SLICEGUARD_LAB"
    ds = FileDataset(str(path), {}, file_meta=meta, preamble=preamble)
    ds.SpecificCharacterSet = "ISO_IR 192"
    ds.SOPClassUID = CTImageStorage
    ds.SOPInstanceUID = meta.MediaStorageSOPInstanceUID
    ds.StudyInstanceUID = uid("study")
    ds.SeriesInstanceUID = uid("series")
    ds.Modality = "CT"
    ds.StudyDate = ds.SeriesDate = ds.ContentDate = STUDY_DATE
    ds.StudyTime = ds.SeriesTime = ds.ContentTime = "120000"
    ds.PatientName = "PHANTOM^TEST"
    ds.PatientID = "PHANTOM-TEST"
    ds.Manufacturer = "SliceGuard Synthetic Phantom"
    for keyword, value in header.items():
        setattr(ds, keyword, value)
    for (group, element), text in sorted(private.items()):
        ds.add_new((group, 0x0010), "LO", "SLICEGUARD_TEST")
        ds.add_new((group, element), "LT", text)
    if sequence_comment is not None:
        item = Dataset()
        item.ReferencedSOPClassUID = CTImageStorage
        item.ReferencedSOPInstanceUID = uid("ref")
        item.ImageComments = sequence_comment
        ds.ReferencedImageSequence = [item]

    frames, rows, columns = hu.shape
    ds.Rows, ds.Columns = rows, columns
    ds.NumberOfFrames = str(frames)
    ds.SamplesPerPixel = 1
    ds.PhotometricInterpretation = "MONOCHROME2"
    ds.BitsAllocated = ds.BitsStored = 16
    ds.HighBit = 15
    ds.PixelRepresentation = 1
    ds.RescaleIntercept = str(INTERCEPT)
    ds.RescaleSlope = "1"
    if padding_value is not None:
        ds.PixelPaddingValue = padding_value
    stored = np.clip(np.rint(hu - INTERCEPT), -32768, 32767).astype("<i2")
    if syntax in (ImplicitVRLittleEndian, ExplicitVRLittleEndian):
        ds.PixelData = stored.tobytes()
    else:
        # Raw bytes in an encapsulated wrapper: enough for a header-only "compressed" test file.
        ds.PixelData = encapsulate([stored.tobytes()])
        ds["PixelData"].is_undefined_length = True
    path.parent.mkdir(parents=True, exist_ok=True)
    ds.save_as(path, enforce_file_format=True)
