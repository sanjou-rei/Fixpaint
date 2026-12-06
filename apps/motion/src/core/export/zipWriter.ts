/**
 * Pure TypeScript PKZIP Store (Compression Method 0 = uncompressed) Archive Builder.
 * Generates 100% standard-compliant .zip archives natively with CRC32 verification.
 */

export interface ZipEntry {
  name: string;
  data: Uint8Array;
}

// IEEE 802.3 CRC-32 table generator
function createCrc32Table(): Uint32Array {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c;
  }
  return table;
}

const CRC_TABLE = createCrc32Table();

export function computeCrc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    crc = (crc >>> 8) ^ CRC_TABLE[(crc ^ data[i]) & 0xff];
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export function createZipArchive(entries: ZipEntry[]): Uint8Array {
  const encoder = new TextEncoder();
  const encodedEntries = entries.map((e) => ({
    nameBytes: encoder.encode(e.name),
    data: e.data,
    crc: computeCrc32(e.data),
    offset: 0,
  }));

  // Calculate total buffer size upfront
  let localHeadersSize = 0;
  for (const e of encodedEntries) {
    localHeadersSize += 30 + e.nameBytes.length + e.data.length;
  }

  let centralDirSize = 0;
  for (const e of encodedEntries) {
    centralDirSize += 46 + e.nameBytes.length;
  }

  const endRecordSize = 22;
  const totalSize = localHeadersSize + centralDirSize + endRecordSize;
  const buffer = new Uint8Array(totalSize);
  const view = new DataView(buffer.buffer);

  let pos = 0;

  // 1. Write Local File Headers & File Data
  for (const e of encodedEntries) {
    e.offset = pos;
    view.setUint32(pos, 0x04034b50, true); // Local file header signature
    view.setUint16(pos + 4, 10, true);     // Version needed (1.0)
    view.setUint16(pos + 6, 0, true);      // General purpose bit flag
    view.setUint16(pos + 8, 0, true);      // Compression method (0 = Stored)
    view.setUint16(pos + 10, 0, true);     // Last mod file time
    view.setUint16(pos + 12, 0, true);     // Last mod file date
    view.setUint32(pos + 14, e.crc, true); // CRC-32
    view.setUint32(pos + 18, e.data.length, true); // Compressed size
    view.setUint32(pos + 22, e.data.length, true); // Uncompressed size
    view.setUint16(pos + 26, e.nameBytes.length, true); // File name length
    view.setUint16(pos + 28, 0, true);     // Extra field length
    pos += 30;

    buffer.set(e.nameBytes, pos);
    pos += e.nameBytes.length;

    buffer.set(e.data, pos);
    pos += e.data.length;
  }

  const centralDirStart = pos;

  // 2. Write Central Directory File Headers
  for (const e of encodedEntries) {
    view.setUint32(pos, 0x02014b50, true); // Central directory file header signature
    view.setUint16(pos + 4, 20, true);     // Version made by (2.0)
    view.setUint16(pos + 6, 10, true);     // Version needed (1.0)
    view.setUint16(pos + 8, 0, true);      // General purpose bit flag
    view.setUint16(pos + 10, 0, true);     // Compression method (0 = Stored)
    view.setUint16(pos + 12, 0, true);     // Last mod file time
    view.setUint16(pos + 14, 0, true);     // Last mod file date
    view.setUint32(pos + 16, e.crc, true); // CRC-32
    view.setUint32(pos + 20, e.data.length, true); // Compressed size
    view.setUint32(pos + 24, e.data.length, true); // Uncompressed size
    view.setUint16(pos + 28, e.nameBytes.length, true); // File name length
    view.setUint16(pos + 30, 0, true);     // Extra field length
    view.setUint16(pos + 32, 0, true);     // File comment length
    view.setUint16(pos + 34, 0, true);     // Disk number start
    view.setUint16(pos + 36, 0, true);     // Internal file attributes
    view.setUint32(pos + 38, 0, true);     // External file attributes
    view.setUint32(pos + 42, e.offset, true); // Relative offset of local header
    pos += 46;

    buffer.set(e.nameBytes, pos);
    pos += e.nameBytes.length;
  }

  // 3. Write End of Central Directory Record (EOCD)
  view.setUint32(pos, 0x06054b50, true);   // EOCD signature
  view.setUint16(pos + 4, 0, true);        // Number of this disk
  view.setUint16(pos + 6, 0, true);        // Disk with start of CD
  view.setUint16(pos + 8, encodedEntries.length, true);  // Total entries on this disk
  view.setUint16(pos + 10, encodedEntries.length, true); // Total entries in CD
  view.setUint32(pos + 12, centralDirSize, true);        // Size of CD
  view.setUint32(pos + 16, centralDirStart, true);       // Offset of start of CD
  view.setUint16(pos + 20, 0, true);       // ZIP comment length

  return buffer;
}
