/**
 * Pure TypeScript LZW compressor for GIF89a.
 *
 * Implements variable-length LZW encoding packed LSB-to-MSB with 255-byte
 * sub-block chunking and fast double-hashing dictionary management.
 */

export function lzwEncode(minCodeSize: number, indexedPixels: Uint8Array): Uint8Array {
  const output: number[] = [];

  // LZW Minimum Code Size byte
  output.push(minCodeSize);

  const clearCode = 1 << minCodeSize; // 256 for minCodeSize 8
  const eoiCode = clearCode + 1;      // 257
  let nextCode = clearCode + 2;       // 258
  let codeSize = minCodeSize + 1;     // 9
  let maxCode = (1 << codeSize) - 1;

  // 255-byte sub-block buffer
  const subBlock = new Uint8Array(255);
  let subBlockLen = 0;

  function writeByte(b: number): void {
    subBlock[subBlockLen++] = b;
    if (subBlockLen === 255) {
      output.push(255);
      for (let i = 0; i < 255; i++) {
        output.push(subBlock[i]);
      }
      subBlockLen = 0;
    }
  }

  // Bit accumulator
  let accum = 0;
  let accumBits = 0;

  function writeCode(code: number): void {
    accum |= code << accumBits;
    accumBits += codeSize;
    while (accumBits >= 8) {
      writeByte(accum & 0xff);
      accum >>= 8;
      accumBits -= 8;
    }
  }

  // Hash table for (prefix, char) -> code
  const HASH_SIZE = 5003;
  const hashKeys = new Int32Array(HASH_SIZE).fill(-1);
  const hashCodes = new Int32Array(HASH_SIZE);

  function resetTable(): void {
    hashKeys.fill(-1);
    codeSize = minCodeSize + 1;
    maxCode = (1 << codeSize) - 1;
    nextCode = clearCode + 2;
  }

  // Emit initial clear code
  writeCode(clearCode);

  if (indexedPixels.length > 0) {
    let prefix = indexedPixels[0];

    for (let i = 1; i < indexedPixels.length; i++) {
      const c = indexedPixels[i];
      const key = (prefix << 8) | c;
      let hash = ((c << 4) ^ prefix) % HASH_SIZE;
      if (hash < 0) hash += HASH_SIZE;
      const step = (hash === 0 || HASH_SIZE - hash === 0) ? 1 : HASH_SIZE - hash;
      let found = false;

      while (hashKeys[hash] !== -1) {
        if (hashKeys[hash] === key) {
          prefix = hashCodes[hash];
          found = true;
          break;
        }
        hash = (hash + step) % HASH_SIZE;
      }

      if (!found) {
        writeCode(prefix);

        if (nextCode < 4096) {
          hashKeys[hash] = key;
          hashCodes[hash] = nextCode++;
          if (nextCode > maxCode && codeSize < 12) {
            codeSize++;
            maxCode = (1 << codeSize) - 1;
          }
        } else {
          writeCode(clearCode);
          resetTable();
        }
        prefix = c;
      }
    }

    writeCode(prefix);
  }

  // Emit End-of-Information (EOI) code
  writeCode(eoiCode);

  // Flush remaining bits in accumulator
  if (accumBits > 0) {
    writeByte(accum & 0xff);
  }

  // Flush remaining sub-block
  if (subBlockLen > 0) {
    output.push(subBlockLen);
    for (let i = 0; i < subBlockLen; i++) {
      output.push(subBlock[i]);
    }
  }

  // Block terminator
  output.push(0x00);

  return new Uint8Array(output);
}
