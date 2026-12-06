import type { AbrBrushTip } from '../types/brushEngineTypes';
import { decodePackBitsImage } from './packbitsDecoder';

const MAX_BRUSH_DIM = 4096;

function readAscii(view: DataView, offset: number, length: number): string {
  let out = '';
  for (let i = 0; i < length && offset + i < view.byteLength; i++) {
    out += String.fromCharCode(view.getUint8(offset + i));
  }
  return out;
}

function readBrushName(bytes: Uint8Array, start: number, end: number, index: number): string {
  if (start < end) {
    const pLen = bytes[start];
    if (pLen > 0 && pLen <= 64 && start + 1 + pLen <= end) {
      let ascii = '';
      let printable = true;
      for (let i = 0; i < pLen; i++) {
        const ch = bytes[start + 1 + i];
        if (ch < 32 || ch > 126) {
          printable = false;
          break;
        }
        ascii += String.fromCharCode(ch);
      }
      if (printable && ascii.trim().length > 0) return ascii.trim();
    }
  }
  return `ABR Brush ${index + 1}`;
}

function isValidHeaderAt(view: DataView, pos: number, contentEnd: number): boolean {
  if (pos + 19 > contentEnd) return false;
  const depth = view.getUint16(pos + 16, false);
  const compression = view.getUint8(pos + 18);
  return (depth === 8 || depth === 16 || depth === 1) && (compression === 0 || compression === 1);
}

function resolveBoundsOffset(
  view: DataView,
  dataStart: number,
  contentEnd: number,
  minorVersion: number
): number {
  const candidates =
    minorVersion === 1
      ? [dataStart + 47, dataStart + 37]
      : [dataStart + 301, dataStart + 264, dataStart + 301 + 2];

  for (const pos of candidates) {
    if (isValidHeaderAt(view, pos, contentEnd)) return pos;
  }
  return minorVersion === 1 ? dataStart + 47 : dataStart + 301;
}

function parseSampledEntry(
  view: DataView,
  bytes: Uint8Array,
  entryOffset: number,
  blockEnd: number,
  minorVersion: number,
  index: number
): { tip: AbrBrushTip; nextOffset: number } {
  if (entryOffset + 4 > blockEnd) {
    throw new Error(`Truncated ABR brush entry length at byte ${entryOffset}.`);
  }
  const entryLen = view.getUint32(entryOffset, false);
  const dataStart = entryOffset + 4;
  const contentEnd = dataStart + entryLen;
  if (entryLen === 0 || contentEnd > blockEnd) {
    throw new Error(`Out-of-bounds ABR brushSize (${entryLen}) at byte ${entryOffset}.`);
  }

  const paddedLen = (entryLen + 3) & ~3;
  const nextOffset = Math.min(blockEnd, dataStart + paddedLen);
  const boundsOffset = resolveBoundsOffset(view, dataStart, contentEnd, minorVersion);

  if (boundsOffset + 19 > contentEnd) {
    throw new Error(`Truncated ABR brush bounds at byte ${boundsOffset}.`);
  }

  const top = view.getInt32(boundsOffset, false);
  const left = view.getInt32(boundsOffset + 4, false);
  const bottom = view.getInt32(boundsOffset + 8, false);
  const right = view.getInt32(boundsOffset + 12, false);
  const depth = view.getUint16(boundsOffset + 16, false);
  const compression = view.getUint8(boundsOffset + 18);

  const width = right - left;
  const height = bottom - top;
  if (width <= 0 || height <= 0 || width > MAX_BRUSH_DIM || height > MAX_BRUSH_DIM) {
    throw new Error(`Invalid ABR brush bounds: width=${width}, height=${height}.`);
  }

  const pixelOffset = boundsOffset + 19;
  const pixelCount = width * height;
  let alphaMask: Uint8Array = new Uint8Array(pixelCount);

  if (compression === 0) {
    if (depth === 16) {
      for (let i = 0; i < pixelCount && pixelOffset + i * 2 + 1 < contentEnd; i++) {
        alphaMask[i] = view.getUint16(pixelOffset + i * 2, false) >> 8;
      }
    } else {
      const avail = Math.min(pixelCount, Math.max(0, contentEnd - pixelOffset));
      alphaMask.set(bytes.subarray(pixelOffset, pixelOffset + avail));
    }
  } else if (compression === 1) {
    const rowCounts: number[] = [];
    let rcOffset = pixelOffset;
    for (let y = 0; y < height && rcOffset + 2 <= contentEnd; y++) {
      rowCounts.push(view.getUint16(rcOffset, false));
      rcOffset += 2;
    }
    alphaMask = decodePackBitsImage(bytes, rcOffset, width, height, rowCounts);
  } else {
    throw new Error(`Unsupported ABR compression mode ${compression}.`);
  }

  const name = readBrushName(bytes, dataStart, boundsOffset, index);
  return {
    tip: {
      id: `abr-tip-${index + 1}-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      name,
      width,
      height,
      alphaMask,
    },
    nextOffset,
  };
}

function advanceBlockOffset(view: DataView, blockStart: number, blockLen: number): number {
  const unpadded = blockStart + blockLen;
  const pad2 = blockStart + ((blockLen + 1) & ~1);
  const pad4 = blockStart + ((blockLen + 3) & ~3);
  if (pad4 + 4 <= view.byteLength && readAscii(view, pad4, 4) === '8BIM') return pad4;
  if (pad2 + 4 <= view.byteLength && readAscii(view, pad2, 4) === '8BIM') return pad2;
  if (unpadded + 4 <= view.byteLength && readAscii(view, unpadded, 4) === '8BIM') return unpadded;
  return pad4 <= view.byteLength ? pad4 : unpadded;
}

export function parseAbrFile(buffer: ArrayBuffer | Uint8Array): AbrBrushTip[] {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  if (bytes.byteLength < 4) {
    throw new Error('Invalid ABR file: buffer too short.');
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const majorVersion = view.getUint16(0, false);
  const minorVersion = view.getUint16(2, false);

  if (majorVersion < 6 || majorVersion > 10 || (minorVersion !== 1 && minorVersion !== 2)) {
    throw new Error(`Unsupported ABR version ${majorVersion}.${minorVersion}; expected v6–v10 (minor 1 or 2).`);
  }

  const tips: AbrBrushTip[] = [];
  let offset = 4;

  while (offset < view.byteLength) {
    if (offset + 12 > view.byteLength) {
      throw new Error(`Truncated ABR 8BIM section header at byte ${offset}.`);
    }
    const signature = readAscii(view, offset, 4);
    if (signature !== '8BIM') {
      throw new Error(`Corrupt ABR 8BIM section signature at byte ${offset}.`);
    }
    const tag = readAscii(view, offset + 4, 4);
    const blockLen = view.getUint32(offset + 8, false);
    const blockStart = offset + 12;
    const blockEnd = blockStart + blockLen;
    if (blockEnd > view.byteLength) {
      throw new Error(`Out-of-bounds ABR ${tag} sectionLength (${blockLen}) at byte ${offset}.`);
    }

    if (tag === 'samp') {
      let cursor = blockStart;
      while (cursor < blockEnd) {
        const parsed = parseSampledEntry(view, bytes, cursor, blockEnd, minorVersion, tips.length);
        tips.push(parsed.tip);
        if (parsed.nextOffset <= cursor) break;
        cursor = parsed.nextOffset;
      }
    }

    offset = advanceBlockOffset(view, blockStart, blockLen);
  }

  return tips;
}
