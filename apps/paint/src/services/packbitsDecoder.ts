/**
 * Clean-room Adobe PackBits RLE decoder with strict per-row bounds clamping
 * to guard against legacy .abr row-length overflows and truncated streams.
 */

export interface PackBitsRowResult {
  row: Uint8Array;
  bytesRead: number;
}

export function decodePackBitsRow(
  src: Uint8Array,
  offset: number,
  width: number
): PackBitsRowResult {
  const safeWidth = Math.max(0, Math.floor(width));
  const row = new Uint8Array(safeWidth);
  if (safeWidth === 0 || offset < 0 || offset >= src.length) {
    return { row, bytesRead: 0 };
  }

  let inPos = offset;
  let outPos = 0;

  while (outPos < safeWidth && inPos < src.length) {
    const rawHeader = src[inPos++];
    const header = rawHeader > 127 ? rawHeader - 256 : rawHeader;

    if (header >= 0) {
      const literalCount = header + 1;
      for (let i = 0; i < literalCount && inPos < src.length; i++) {
        const byte = src[inPos++];
        if (outPos < safeWidth) {
          row[outPos++] = byte;
        }
      }
    } else if (header >= -127) {
      if (inPos >= src.length) break;
      const value = src[inPos++];
      const repeatCount = 1 - header;
      for (let i = 0; i < repeatCount; i++) {
        if (outPos < safeWidth) {
          row[outPos++] = value;
        }
      }
    }
    // header === -128 is a PackBits no-op
  }

  return { row, bytesRead: inPos - offset };
}

export function decodePackBitsImage(
  src: Uint8Array,
  offset: number,
  width: number,
  height: number,
  rowByteCounts?: ReadonlyArray<number>
): Uint8Array {
  const safeWidth = Math.max(0, Math.floor(width));
  const safeHeight = Math.max(0, Math.floor(height));
  const output = new Uint8Array(safeWidth * safeHeight);
  if (safeWidth === 0 || safeHeight === 0) return output;

  let pos = Math.max(0, offset);

  for (let y = 0; y < safeHeight && pos < src.length; y++) {
    const rowSliceEnd =
      rowByteCounts && y < rowByteCounts.length
        ? Math.min(src.length, pos + Math.max(0, rowByteCounts[y]))
        : src.length;

    const sliceView = rowByteCounts ? src.subarray(0, rowSliceEnd) : src;
    const { row, bytesRead } = decodePackBitsRow(sliceView, pos, safeWidth);
    output.set(row, y * safeWidth);

    if (rowByteCounts && y < rowByteCounts.length) {
      pos = rowSliceEnd;
    } else {
      if (bytesRead <= 0) break;
      pos += bytesRead;
    }
  }

  return output;
}
