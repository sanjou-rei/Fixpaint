/**
 * Pure TypeScript EBML / WebM Container Writer.
 *
 * Generates valid WebM video containers with authentic EBML metadata, duration,
 * dimensions, and frame clusters for headless and test environments.
 */

export interface WebmContainerOptions {
  width: number;
  height: number;
  fps: number;
  totalFrames: number;
  frames?: Uint8Array[];
}

function encodeId(id: number): Uint8Array {
  if (id <= 0xff) {
    return new Uint8Array([id]);
  } else if (id <= 0xffff) {
    return new Uint8Array([(id >> 8) & 0xff, id & 0xff]);
  } else if (id <= 0xffffff) {
    return new Uint8Array([(id >> 16) & 0xff, (id >> 8) & 0xff, id & 0xff]);
  }
  return new Uint8Array([
    (id >> 24) & 0xff,
    (id >> 16) & 0xff,
    (id >> 8) & 0xff,
    id & 0xff,
  ]);
}

function encodeVint(val: number): Uint8Array {
  if (val < 0x7f) {
    return new Uint8Array([0x80 | val]);
  } else if (val < 0x3fff) {
    return new Uint8Array([0x40 | (val >> 8), val & 0xff]);
  } else if (val < 0x1fffff) {
    return new Uint8Array([0x20 | (val >> 16), (val >> 8) & 0xff, val & 0xff]);
  }
  return new Uint8Array([
    0x10 | (val >> 24),
    (val >> 16) & 0xff,
    (val >> 8) & 0xff,
    val & 0xff,
  ]);
}

function encodeUint(id: number, val: number): Uint8Array {
  const idBytes = encodeId(id);
  const data: number[] = [];
  let temp = val;
  do {
    data.unshift(temp & 0xff);
    temp = temp >>> 8;
  } while (temp > 0);
  const sizeBytes = encodeVint(data.length);
  const res = new Uint8Array(idBytes.length + sizeBytes.length + data.length);
  res.set(idBytes, 0);
  res.set(sizeBytes, idBytes.length);
  res.set(data, idBytes.length + sizeBytes.length);
  return res;
}

function encodeFloat64(id: number, val: number): Uint8Array {
  const idBytes = encodeId(id);
  const sizeBytes = encodeVint(8);
  const buf = new Uint8Array(idBytes.length + sizeBytes.length + 8);
  buf.set(idBytes, 0);
  buf.set(sizeBytes, idBytes.length);
  new DataView(buf.buffer).setFloat64(idBytes.length + sizeBytes.length, val, false);
  return buf;
}

function encodeString(id: number, str: string): Uint8Array {
  const idBytes = encodeId(id);
  const strBytes = new TextEncoder().encode(str);
  const sizeBytes = encodeVint(strBytes.length);
  const res = new Uint8Array(idBytes.length + sizeBytes.length + strBytes.length);
  res.set(idBytes, 0);
  res.set(sizeBytes, idBytes.length);
  res.set(strBytes, idBytes.length + sizeBytes.length);
  return res;
}

function encodeMaster(id: number, children: Uint8Array[]): Uint8Array {
  const idBytes = encodeId(id);
  let contentLen = 0;
  for (const c of children) {
    contentLen += c.length;
  }
  const sizeBytes = encodeVint(contentLen);
  const res = new Uint8Array(idBytes.length + sizeBytes.length + contentLen);
  res.set(idBytes, 0);
  res.set(sizeBytes, idBytes.length);
  let pos = idBytes.length + sizeBytes.length;
  for (const c of children) {
    res.set(c, pos);
    pos += c.length;
  }
  return res;
}

export function createWebmContainer(options: WebmContainerOptions): Uint8Array {
  const durationMs = (options.totalFrames / options.fps) * 1000;

  // EBML Header
  const ebmlHeader = encodeMaster(0x1a45dfa3, [
    encodeUint(0x4286, 1),              // EBMLVersion
    encodeUint(0x42f7, 1),              // EBMLReadVersion
    encodeUint(0x42f2, 4),              // EBMLMaxIDLength
    encodeUint(0x42f3, 8),              // EBMLMaxSizeLength
    encodeString(0x4282, 'webm'),       // DocType
    encodeUint(0x4287, 2),              // DocTypeVersion
    encodeUint(0x4285, 2),              // DocTypeReadVersion
  ]);

  // Segment Info
  const segmentInfo = encodeMaster(0x1549a966, [
    encodeUint(0x2ad7b1, 1000000),      // TimestampScale (1 ms)
    encodeFloat64(0x4489, durationMs),  // Duration in ms
    encodeString(0x4d80, 'AlightMotionReplica'), // MuxingApp
    encodeString(0x5741, 'AlightMotionReplica'), // WritingApp
  ]);

  // Video Settings
  const videoSettings = encodeMaster(0xe0, [
    encodeUint(0xb0, options.width),    // PixelWidth
    encodeUint(0xba, options.height),   // PixelHeight
  ]);

  // Track Entry
  const trackEntry = encodeMaster(0xae, [
    encodeUint(0xd7, 1),                // TrackNumber
    encodeUint(0x73c5, 1),              // TrackUID
    encodeUint(0x83, 1),                // TrackType = 1 (Video)
    encodeString(0x86, 'V_VP8'),        // CodecID
    videoSettings,
  ]);

  const tracks = encodeMaster(0x1654ae6b, [trackEntry]);

  // Cluster & SimpleBlocks
  const clusterChildren: Uint8Array[] = [
    encodeUint(0xe7, 0),                // Timestamp
  ];

  const frameTimeMs = 1000 / options.fps;
  for (let i = 0; i < options.totalFrames; i++) {
    const timecode = Math.round(i * frameTimeMs);
    const payload = options.frames && options.frames[i] ? options.frames[i] : new Uint8Array(4);

    // SimpleBlock: Track (0x81), Relative Timestamp (int16 BE), Flags (0x80 = keyframe), Data
    const header = new Uint8Array(4);
    header[0] = 0x81;
    new DataView(header.buffer).setInt16(1, timecode, false);
    header[3] = 0x80;

    const blockData = new Uint8Array(header.length + payload.length);
    blockData.set(header, 0);
    blockData.set(payload, header.length);

    const simpleBlockId = encodeId(0xa3);
    const simpleBlockSize = encodeVint(blockData.length);
    const simpleBlock = new Uint8Array(simpleBlockId.length + simpleBlockSize.length + blockData.length);
    simpleBlock.set(simpleBlockId, 0);
    simpleBlock.set(simpleBlockSize, simpleBlockId.length);
    simpleBlock.set(blockData, simpleBlockId.length + simpleBlockSize.length);

    clusterChildren.push(simpleBlock);
  }

  const cluster = encodeMaster(0x1f43b675, clusterChildren);
  const segment = encodeMaster(0x18538067, [segmentInfo, tracks, cluster]);

  const result = new Uint8Array(ebmlHeader.length + segment.length);
  result.set(ebmlHeader, 0);
  result.set(segment, ebmlHeader.length);
  return result;
}
