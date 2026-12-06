import { describe, it, expect } from 'vitest';
import type { AbrBrushTip } from '../src/types/brushEngineTypes';
import {
  decodePackBitsRow,
  decodePackBitsImage,
} from '../src/services/packbitsDecoder';
import { parseAbrFile } from '../src/services/abrParserService';

function encodePackBitsLiteral(bytes: number[]): number[] {
  return [bytes.length - 1, ...bytes];
}

function encodePackBitsRepeat(value: number, count: number): number[] {
  // PackBits repeat opcode n in [-127..-1] encodes (1 - n) copies
  const n = 1 - count;
  return [n & 0xff, value & 0xff];
}

interface SyntheticSampleSpec {
  minorVersion: 1 | 2;
  uuid?: string;
  top?: number;
  left?: number;
  bottom: number;
  right: number;
  depth?: number;
  compression: 0 | 1;
  pixels: Uint8Array;
  encodedRows?: Uint8Array[];
  declaredRowCounts?: number[];
  corruptBrushSize?: number;
}

function buildAbrSampleEntry(spec: SyntheticSampleSpec): Uint8Array {
  const top = spec.top ?? 0;
  const left = spec.left ?? 0;
  const width = spec.right - left;
  const height = spec.bottom - top;
  const depth = spec.depth ?? 8;
  const uuid = (spec.uuid ?? '11111111-1111-1111-1111-111111111111').slice(0, 36).padEnd(36, '0');
  const preambleLen = spec.minorVersion === 1 ? 47 : 301;

  let pixelBlockLen = 0;
  let encodedRows: Uint8Array[] = [];
  let rowCounts: number[] = [];

  if (spec.compression === 0) {
    pixelBlockLen = spec.pixels.length;
  } else {
    if (spec.encodedRows) {
      encodedRows = spec.encodedRows;
    } else {
      for (let r = 0; r < height; r++) {
        const slice = Array.from(spec.pixels.slice(r * width, (r + 1) * width));
        encodedRows.push(new Uint8Array(encodePackBitsLiteral(slice)));
      }
    }
    rowCounts = spec.declaredRowCounts ?? encodedRows.map((row) => row.length);
    const dataLen = encodedRows.reduce((sum, row) => sum + row.length, 0);
    pixelBlockLen = height * 2 + dataLen;
  }

  const bodyLen = preambleLen + 19 + pixelBlockLen;
  const paddedBodyLen = (bodyLen + 3) & ~3;
  const out = new Uint8Array(4 + paddedBodyLen);
  const view = new DataView(out.buffer);

  view.setUint32(0, spec.corruptBrushSize ?? bodyLen, false);
  out[4] = 36; // Pascal length for 36-char ASCII UUID
  for (let i = 0; i < 36; i++) {
    out[5 + i] = uuid.charCodeAt(i);
  }

  const boundsOffset = 4 + preambleLen;
  view.setInt32(boundsOffset, top, false);
  view.setInt32(boundsOffset + 4, left, false);
  view.setInt32(boundsOffset + 8, spec.bottom, false);
  view.setInt32(boundsOffset + 12, spec.right, false);
  view.setUint16(boundsOffset + 16, depth, false);
  out[boundsOffset + 18] = spec.compression;

  let cursor = boundsOffset + 19;
  if (spec.compression === 0) {
    out.set(spec.pixels, cursor);
  } else {
    for (let r = 0; r < height; r++) {
      view.setUint16(cursor, rowCounts[r], false);
      cursor += 2;
    }
    for (const row of encodedRows) {
      out.set(row, cursor);
      cursor += row.length;
    }
  }

  return out;
}

function concatBytes(chunks: Uint8Array[]): Uint8Array {
  const total = chunks.reduce((s, c) => s + c.length, 0);
  const out = new Uint8Array(total);
  let pos = 0;
  for (const c of chunks) {
    out.set(c, pos);
    pos += c.length;
  }
  return out;
}

function build8BimBlock(key: string, payload: Uint8Array, declaredLen?: number): Uint8Array {
  const pad = (4 - (payload.length % 4)) % 4;
  const block = new Uint8Array(12 + payload.length + pad);
  const view = new DataView(block.buffer);
  for (let i = 0; i < 4; i++) block[i] = '8BIM'.charCodeAt(i);
  for (let i = 0; i < 4; i++) block[4 + i] = key.charCodeAt(i);
  view.setUint32(8, declaredLen ?? payload.length, false);
  block.set(payload, 12);
  return block;
}

function buildAbrFile(
  major: number,
  minor: number,
  blocks: Array<{ key: string; payload: Uint8Array; declaredLen?: number }>
): Uint8Array {
  const header = new Uint8Array(4);
  const view = new DataView(header.buffer);
  view.setUint16(0, major, false);
  view.setUint16(2, minor, false);
  return concatBytes([header, ...blocks.map((b) => build8BimBlock(b.key, b.payload, b.declaredLen))]);
}

describe('Tier 1 — Happy Paths (F5–F6: PackBits RLE & .abr Binary Parser)', () => {
  describe('F5: PackBits RLE Row & Image Decoder', () => {
    it('B-T1-01: decodes literal run (n = 3 -> 4 bytes) and returns exact bytesRead', () => {
      const src = new Uint8Array([...encodePackBitsLiteral([10, 20, 30, 40]), 99]);
      const { row, bytesRead } = decodePackBitsRow(src, 0, 4);
      expect(Array.from(row)).toEqual([10, 20, 30, 40]);
      expect(bytesRead).toBe(5);
    });

    it('B-T1-02: decodes repeat run (0xFD = -3 -> 4 copies) and returns bytesRead = 2', () => {
      const src = new Uint8Array(encodePackBitsRepeat(0xff, 4));
      const { row, bytesRead } = decodePackBitsRow(src, 0, 4);
      expect(Array.from(row)).toEqual([255, 255, 255, 255]);
      expect(bytesRead).toBe(2);
    });

    it('B-T1-03: decodes mixed literal, 0x80 no-op, and repeat runs in one row', () => {
      const src = new Uint8Array([
        ...encodePackBitsLiteral([1, 2]),
        0x80,
        ...encodePackBitsRepeat(200, 3),
        ...encodePackBitsLiteral([9]),
      ]);
      const { row, bytesRead } = decodePackBitsRow(src, 0, 6);
      expect(Array.from(row)).toEqual([1, 2, 200, 200, 200, 9]);
      expect(bytesRead).toBe(src.length);
    });

    it('B-T1-04: decodePackBitsImage decodes multi-row image using explicit rowByteCounts', () => {
      // Append trailing 0x80 no-op + extra opcode within rowByteCounts[0] so ignoring rowByteCounts misaligns Row 1
      const r0 = new Uint8Array([...encodePackBitsRepeat(10, 4), 0x80, 0x00, 0x99]);
      const r1 = new Uint8Array(encodePackBitsLiteral([1, 2, 3, 4]));
      const r2 = new Uint8Array(encodePackBitsRepeat(250, 4));
      const src = concatBytes([r0, r1, r2]);

      const img = decodePackBitsImage(src, 0, 4, 3, [r0.length, r1.length, r2.length]);
      expect(Array.from(img)).toEqual([10, 10, 10, 10, 1, 2, 3, 4, 250, 250, 250, 250]);
    });

    it('B-T1-05: decodePackBitsImage chains rows sequentially when rowByteCounts is omitted', () => {
      const r0 = new Uint8Array(encodePackBitsRepeat(42, 4));
      const r1 = new Uint8Array(encodePackBitsLiteral([5, 6, 7, 8]));
      const src = concatBytes([r0, r1]);

      const img = decodePackBitsImage(src, 0, 4, 2);
      expect(Array.from(img)).toEqual([42, 42, 42, 42, 5, 6, 7, 8]);
    });
  });

  describe('F6: Photoshop .abr v6–v10+ Binary Parser', () => {
    it('B-T1-06: parses synthetic .abr v6.1 (minor=1, 47B preamble) uncompressed 4x4 tip', () => {
      const pixels = new Uint8Array(Array.from({ length: 16 }, (_, i) => i * 16));
      const entry = buildAbrSampleEntry({
        minorVersion: 1,
        uuid: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
        bottom: 4,
        right: 4,
        compression: 0,
        pixels,
      });
      const abr = buildAbrFile(6, 1, [{ key: 'samp', payload: entry }]);
      const tips: AbrBrushTip[] = parseAbrFile(abr);

      expect(tips).toHaveLength(1);
      expect(typeof tips[0].id).toBe('string');
      expect(tips[0].id.trim().length).toBeGreaterThan(0);
      expect(typeof tips[0].name).toBe('string');
      expect(tips[0].name.trim().length).toBeGreaterThan(0);
      expect(tips[0].width).toBe(4);
      expect(tips[0].height).toBe(4);
      expect(Array.from(tips[0].alphaMask)).toEqual(Array.from(pixels));
    });

    it('B-T1-07: parses synthetic .abr v6.2 (minor=2, 301B preamble) PackBits 8x8 tip', () => {
      const pixels = new Uint8Array(64).map((_, i) => (i % 8 === 0 ? 0 : 255));
      const entry = buildAbrSampleEntry({
        minorVersion: 2,
        uuid: 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
        bottom: 8,
        right: 8,
        compression: 1,
        pixels,
      });
      const abr = buildAbrFile(6, 2, [{ key: 'samp', payload: entry }]);
      const tips = parseAbrFile(abr);

      expect(tips).toHaveLength(1);
      expect(tips[0].width).toBe(8);
      expect(tips[0].height).toBe(8);
      expect(Array.from(tips[0].alphaMask)).toEqual(Array.from(pixels));
    });

    it('B-T1-08: parses .abr v7 and v10 multi-tip 8BIMsamp blocks with 4-byte entry padding', () => {
      const p1 = new Uint8Array([10, 20, 30, 40, 50, 60, 70, 80, 90]); // 3x3 odd size -> padded
      const p2 = new Uint8Array([255, 128, 64, 32]); // 2x2
      const e1 = buildAbrSampleEntry({ minorVersion: 2, bottom: 3, right: 3, compression: 0, pixels: p1 });
      const e2 = buildAbrSampleEntry({ minorVersion: 2, bottom: 2, right: 2, compression: 1, pixels: p2 });
      const sampPayload = concatBytes([e1, e2]);

      for (const major of [7, 10]) {
        const abr = buildAbrFile(major, 2, [{ key: 'samp', payload: sampPayload }]);
        const tips = parseAbrFile(abr);
        expect(tips).toHaveLength(2);
        expect(tips[0].width).toBe(3);
        expect(Array.from(tips[0].alphaMask)).toEqual(Array.from(p1));
        expect(tips[1].width).toBe(2);
        expect(Array.from(tips[1].alphaMask)).toEqual(Array.from(p2));
      }
    });

    it('B-T1-09: skips leading 8BIMdesc and 8BIMpatt blocks before extracting 8BIMsamp', () => {
      const p = new Uint8Array([200, 210, 220, 230]);
      const entry = buildAbrSampleEntry({ minorVersion: 2, bottom: 2, right: 2, compression: 0, pixels: p });
      const abr = buildAbrFile(6, 2, [
        { key: 'desc', payload: new Uint8Array([1, 2, 3]) }, // odd length -> padded
        { key: 'patt', payload: new Uint8Array([4, 5, 6, 7, 8]) },
        { key: 'samp', payload: entry },
      ]);
      const tips = parseAbrFile(abr);
      expect(tips).toHaveLength(1);
      expect(Array.from(tips[0].alphaMask)).toEqual(Array.from(p));
    });

    it('B-T1-10: computes width/height from non-zero bounds and accepts ArrayBuffer input', () => {
      const pixels = new Uint8Array(12 * 8).fill(180);
      const entry = buildAbrSampleEntry({
        minorVersion: 2,
        top: 10,
        left: 20,
        bottom: 18,
        right: 32,
        compression: 0,
        pixels,
      });
      const abr = buildAbrFile(6, 2, [{ key: 'samp', payload: entry }]);
      const ab = new ArrayBuffer(abr.byteLength);
      new Uint8Array(ab).set(abr);
      const tips = parseAbrFile(ab);

      expect(tips).toHaveLength(1);
      expect(tips[0].width).toBe(12);
      expect(tips[0].height).toBe(8);
      expect(tips[0].alphaMask).toHaveLength(96);
    });
  });
});

describe('Tier 2 — Boundary, Corner & Negative Cases (F5–F6)', () => {
  describe('F5 Edge & Negative Cases', () => {
    it('B-T2-01: row-bounds overflow guard clamps oversized repeat and literal runs strictly to width', () => {
      // 0x81 = -127 => repeats 1 - (-127) = 128 bytes into width = 10
      const src = new Uint8Array([0x81, 0xaa]);
      const { row } = decodePackBitsRow(src, 0, 10);
      expect(row).toHaveLength(10);
      expect(Array.from(row)).toEqual(Array(10).fill(0xaa));

      // 0x05 => 6 literal bytes into width = 3 (must clamp strictly to 3 bytes without RangeError)
      const literalOverflow = new Uint8Array([0x05, 11, 22, 33, 44, 55, 66]);
      const { row: litRow, bytesRead: litBytesRead } = decodePackBitsRow(literalOverflow, 0, 3);
      expect(litRow).toHaveLength(3);
      expect(Array.from(litRow)).toEqual([11, 22, 33]);
      expect(litBytesRead).toBeGreaterThan(0);
      expect(litBytesRead).toBeLessThanOrEqual(literalOverflow.length);
    });

    it('B-T2-02: multi-row overflow isolation preserves Row 1 via rowByteCounts', () => {
      const row0Overflow = new Uint8Array([...encodePackBitsRepeat(0x77, 32), 0x80, 0x00, 0xee]); // overflows width=4 + trailing padding inside stride
      const row1Clean = new Uint8Array(encodePackBitsLiteral([11, 22, 33, 44]));
      const src = concatBytes([row0Overflow, row1Clean]);

      const img = decodePackBitsImage(src, 0, 4, 2, [row0Overflow.length, row1Clean.length]);
      expect(Array.from(img.slice(0, 4))).toEqual([0x77, 0x77, 0x77, 0x77]);
      expect(Array.from(img.slice(4, 8))).toEqual([11, 22, 33, 44]);
    });

    it('B-T2-03: truncated buffer mid-literal stops safely and zero-pads remaining bytes', () => {
      const src = new Uint8Array([0x05, 55, 66]); // claims 6 literals, only 2 present
      const { row } = decodePackBitsRow(src, 0, 6);
      expect(row).toHaveLength(6);
      expect(Array.from(row)).toEqual([55, 66, 0, 0, 0, 0]);
    });

    it('B-T2-04: truncated buffer mid-repeat (0xFE at EOF) stops safely without RangeError', () => {
      const src = new Uint8Array([0x00, 99, 0xfe]); // 1 literal then truncated repeat opcode
      const { row } = decodePackBitsRow(src, 0, 4);
      expect(row).toHaveLength(4);
      expect(row[0]).toBe(99);
      expect(row[1]).toBe(0);
    });

    it('B-T2-05: width = 0, offset >= src.length, and repeated 0x80 no-ops terminate cleanly', () => {
      expect(decodePackBitsRow(new Uint8Array([0x00, 1]), 0, 0).row).toHaveLength(0);
      const pastEnd = decodePackBitsRow(new Uint8Array([0x00, 1]), 10, 4);
      expect(Array.from(pastEnd.row)).toEqual([0, 0, 0, 0]);
      expect(pastEnd.bytesRead).toBe(0);

      const noOps = decodePackBitsRow(new Uint8Array([0x80, 0x80, 0x80]), 0, 3);
      expect(Array.from(noOps.row)).toEqual([0, 0, 0]);
      expect(noOps.bytesRead).toBe(3);
    });
  });

  describe('F6 Edge & Negative Cases', () => {
    it('B-T2-06: rejects legacy .abr v1 and v2 (majorVersion < 6)', () => {
      const v1 = new Uint8Array([0, 1, 0, 2, 0, 0, 0, 0]);
      const v2 = new Uint8Array([0, 2, 0, 2, 0, 0, 0, 0]);
      expect(() => parseAbrFile(v1)).toThrow();
      expect(() => parseAbrFile(v2)).toThrow();
    });

    it('B-T2-07: rejects empty and < 4-byte buffers cleanly', () => {
      expect(() => parseAbrFile(new Uint8Array(0))).toThrow();
      expect(() => parseAbrFile(new Uint8Array([0, 6, 0]))).toThrow();
    });

    it('B-T2-08: rejects invalid chunk signature (not 8BIM)', () => {
      const bad = new Uint8Array([0, 6, 0, 2, 0x4e, 0x4f, 0x50, 0x45, 0x73, 0x61, 0x6d, 0x70, 0, 0, 0, 0]);
      expect(() => parseAbrFile(bad)).toThrow();
    });

    it('B-T2-09: rejects out-of-bounds sectionLength or brushSize exceeding buffer', () => {
      const badSection = buildAbrFile(6, 2, [{ key: 'samp', payload: new Uint8Array([1, 2, 3, 4]), declaredLen: 99999 }]);
      expect(() => parseAbrFile(badSection)).toThrow();

      const badBrush = buildAbrSampleEntry({
        minorVersion: 2,
        bottom: 2,
        right: 2,
        compression: 0,
        pixels: new Uint8Array([1, 2, 3, 4]),
        corruptBrushSize: 999999,
      });
      expect(() => parseAbrFile(buildAbrFile(6, 2, [{ key: 'samp', payload: badBrush }]))).toThrow();
    });

    it('B-T2-10: rejects degenerate bounds (right <= left or bottom <= top)', () => {
      const zeroWidth = buildAbrSampleEntry({
        minorVersion: 2,
        top: 0,
        left: 10,
        bottom: 4,
        right: 10,
        compression: 0,
        pixels: new Uint8Array(0),
      });
      expect(() => parseAbrFile(buildAbrFile(6, 2, [{ key: 'samp', payload: zeroWidth }]))).toThrow();
    });

    it('B-T2-11: returns [] for valid v6+ .abr containing only 8BIMdesc (zero 8BIMsamp)', () => {
      const descOnly = buildAbrFile(6, 2, [{ key: 'desc', payload: new Uint8Array([0, 0, 0, 1]) }]);
      expect(parseAbrFile(descOnly)).toEqual([]);
    });
  });
});

describe('Tier 3 — Cross-Feature Pairwise Combinations (F5 × F6)', () => {
  it('B-T3-01: .abr v6.2 PackBits tip with row-overflowing RLE inside 8BIMsamp clamps safely', () => {
    const row0Overflow = new Uint8Array(encodePackBitsRepeat(240, 20)); // width is 4, overflows by 16
    const row1 = new Uint8Array(encodePackBitsLiteral([10, 20, 30, 40]));
    const entry = buildAbrSampleEntry({
      minorVersion: 2,
      bottom: 2,
      right: 4,
      compression: 1,
      pixels: new Uint8Array(8),
      encodedRows: [row0Overflow, row1],
      declaredRowCounts: [row0Overflow.length, row1.length],
    });
    const abr = buildAbrFile(6, 2, [{ key: 'samp', payload: entry }]);
    const tips = parseAbrFile(abr);
    expect(tips).toHaveLength(1);
    expect(tips[0].alphaMask).toHaveLength(8);
    expect(Array.from(tips[0].alphaMask)).toEqual([240, 240, 240, 240, 10, 20, 30, 40]);
  });

  it('B-T3-02: parses Uint8Array sub-view with non-zero byteOffset', () => {
    const pixels = new Uint8Array([12, 34, 56, 78]);
    const entry = buildAbrSampleEntry({ minorVersion: 1, bottom: 2, right: 2, compression: 0, pixels });
    const abr = buildAbrFile(6, 1, [{ key: 'samp', payload: entry }]);
    const padded = new Uint8Array(abr.length + 17);
    padded.set(abr, 9);
    const subview = padded.subarray(9, 9 + abr.length);

    const tips = parseAbrFile(subview);
    expect(tips).toHaveLength(1);
    expect(Array.from(tips[0].alphaMask)).toEqual([12, 34, 56, 78]);
  });
});

describe('Tier 4 — Community .abr Multi-Tip Brush Pack Scenario', () => {
  it('B-T4-01: imports mixed PackBits + uncompressed v10 brush pack with metadata blocks and overflow guard', () => {
    const foliage = new Uint8Array(16 * 16).map((_, i) => ((i * 37) % 255));
    const cloudOverflowRow = new Uint8Array(encodePackBitsRepeat(220, 64)); // width 8 overflow
    const cloudEncodedRows = Array.from({ length: 8 }, () => cloudOverflowRow);
    const splatter = new Uint8Array(6 * 6).map((_, i) => (i % 5 === 0 ? 255 : 0));

    const tip1 = buildAbrSampleEntry({
      minorVersion: 2,
      uuid: '10000000-0000-0000-0000-000000000001',
      top: 5,
      left: 5,
      bottom: 21,
      right: 21,
      compression: 1,
      pixels: foliage,
    });
    const tip2 = buildAbrSampleEntry({
      minorVersion: 2,
      uuid: '20000000-0000-0000-0000-000000000002',
      bottom: 8,
      right: 8,
      compression: 1,
      pixels: new Uint8Array(64),
      encodedRows: cloudEncodedRows,
      declaredRowCounts: cloudEncodedRows.map((r) => r.length),
    });
    const tip3 = buildAbrSampleEntry({
      minorVersion: 2,
      uuid: '30000000-0000-0000-0000-000000000003',
      bottom: 6,
      right: 6,
      compression: 0,
      pixels: splatter,
    });

    const abr = buildAbrFile(10, 2, [
      { key: 'desc', payload: new Uint8Array([0, 1, 2, 3, 4]) },
      { key: 'patt', payload: new Uint8Array([9, 8, 7]) },
      { key: 'samp', payload: concatBytes([tip1, tip2, tip3]) },
    ]);

    const tips = parseAbrFile(abr);
    expect(tips).toHaveLength(3);
    for (const tip of tips) {
      expect(typeof tip.id).toBe('string');
      expect(tip.id.trim().length).toBeGreaterThan(0);
      expect(typeof tip.name).toBe('string');
      expect(tip.name.trim().length).toBeGreaterThan(0);
    }
    expect(new Set(tips.map((t) => t.id)).size).toBe(3);
    expect(new Set(tips.map((t) => t.name)).size).toBe(3);
    expect(tips[0].width).toBe(16);
    expect(tips[0].height).toBe(16);
    expect(Array.from(tips[0].alphaMask)).toEqual(Array.from(foliage));

    expect(tips[1].width).toBe(8);
    expect(tips[1].height).toBe(8);
    expect(Array.from(tips[1].alphaMask)).toEqual(Array(64).fill(220));

    expect(tips[2].width).toBe(6);
    expect(tips[2].height).toBe(6);
    expect(Array.from(tips[2].alphaMask)).toEqual(Array.from(splatter));
  });
});
