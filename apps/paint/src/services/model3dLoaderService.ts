export interface LoadedModel3D {
  name: string;
  format: 'obj' | 'gltf' | 'glb' | 'vrm';
  vertexCount: number;
  faceCount: number;
  vertices: [number, number, number][];
  faces: [number, number, number][];
  bounds: { min: [number, number, number]; max: [number, number, number] };
  isVrmHumanoid?: boolean;
  vrmTitle?: string;
}

const GLB_MAGIC = 0x46546c67, GLB_CHUNK_JSON = 0x4e4f534a, GLB_CHUNK_BIN = 0x004e4942, MATEPAD_MAX_FACES = 12000;

function computeBounds(vertices: [number, number, number][]): LoadedModel3D['bounds'] {
  if (vertices.length === 0) return { min: [0, 0, 0], max: [0, 0, 0] };
  const min: [number, number, number] = [Infinity, Infinity, Infinity], max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  for (const [x, y, z] of vertices) {
    if (x < min[0]) min[0] = x; if (y < min[1]) min[1] = y; if (z < min[2]) min[2] = z;
    if (x > max[0]) max[0] = x; if (y > max[1]) max[1] = y; if (z > max[2]) max[2] = z;
  }
  return { min, max };
}

export function normalizeModelVertices(vertices: [number, number, number][]): [number, number, number][] {
  if (vertices.length === 0) return vertices;
  const { min, max } = computeBounds(vertices);
  const cx = (min[0] + max[0]) * 0.5, cy = (min[1] + max[1]) * 0.5, cz = (min[2] + max[2]) * 0.5;
  const s = 1.65 / Math.max(1e-5, max[0] - min[0], max[1] - min[1], max[2] - min[2]);
  return vertices.map(([x, y, z]) => [(x - cx) * s, (y - cy) * s, (z - cz) * s]);
}

function decimateFaces(faces: [number, number, number][], maxFaces = MATEPAD_MAX_FACES): [number, number, number][] {
  if (faces.length <= maxFaces) return faces;
  const stride = faces.length / maxFaces;
  const out: [number, number, number][] = [];
  for (let i = 0; i < maxFaces; i++) out.push(faces[Math.floor(i * stride)]);
  return out;
}

export function parseObjModel(text: string, name = 'model.obj'): LoadedModel3D {
  const rawVerts: [number, number, number][] = [];
  const faces: [number, number, number][] = [];

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    if (line.startsWith('v ')) {
      const p = line.split(/\s+/);
      if (p.length >= 4) {
        const x = Number(p[1]), y = Number(p[2]), z = Number(p[3]);
        if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)) rawVerts.push([x, y, z]);
      }
    } else if (line.startsWith('f ')) {
      const indices: number[] = [];
      for (const tok of line.split(/\s+/).slice(1)) {
        const parsed = Number.parseInt(tok.split('/')[0], 10);
        if (!Number.isFinite(parsed) || parsed === 0) continue;
        const idx = parsed > 0 ? parsed - 1 : rawVerts.length + parsed;
        if (idx >= 0 && idx < rawVerts.length) indices.push(idx);
      }
      for (let i = 1; i + 1 < indices.length; i += 1) faces.push([indices[0], indices[i], indices[i + 1]]);
    }
  }
  const bounds = computeBounds(rawVerts);
  const vertices = rawVerts.length > 3 ? normalizeModelVertices(rawVerts) : rawVerts;
  return { name, format: 'obj', vertexCount: rawVerts.length, faceCount: faces.length, vertices, faces: decimateFaces(faces), bounds };
}

interface GltfAccessor {
  bufferView?: number;
  byteOffset?: number;
  componentType?: number;
  count?: number;
  type?: string;
  min?: number[];
  max?: number[];
}

interface GltfBufferView {
  buffer?: number;
  byteOffset?: number;
  byteLength?: number;
  byteStride?: number;
}

interface GltfNode {
  mesh?: number;
  children?: number[];
  translation?: [number, number, number];
  scale?: [number, number, number];
  matrix?: number[];
}

interface GltfDocument {
  nodes?: GltfNode[];
  meshes?: Array<{ primitives?: Array<{ attributes?: { POSITION?: number }; indices?: number; mode?: number }> }>;
  accessors?: GltfAccessor[];
  bufferViews?: GltfBufferView[];
  extensions?: { VRM?: { meta?: { title?: string } }; VRMC_vrm?: { meta?: { name?: string } } };
}

function readPositions(bin: Uint8Array, view: GltfBufferView, acc: GltfAccessor): [number, number, number][] {
  const count = acc.count ?? 0;
  const start = (view.byteOffset ?? 0) + (acc.byteOffset ?? 0);
  const stride = view.byteStride && view.byteStride >= 12 ? view.byteStride : 12;
  if (start + (count - 1) * stride + 12 > bin.byteLength) return [];
  const dv = new DataView(bin.buffer, bin.byteOffset, bin.byteLength);
  const out: [number, number, number][] = [];
  for (let i = 0; i < count; i++) {
    const off = start + i * stride;
    out.push([dv.getFloat32(off, true), dv.getFloat32(off + 4, true), dv.getFloat32(off + 8, true)]);
  }
  return out;
}

function readIndices(bin: Uint8Array, view: GltfBufferView, acc: GltfAccessor): number[] {
  const count = acc.count ?? 0;
  const start = (view.byteOffset ?? 0) + (acc.byteOffset ?? 0);
  const ct = acc.componentType ?? 5123;
  const bpe = ct === 5121 ? 1 : ct === 5125 ? 4 : 2;
  const stride = view.byteStride && view.byteStride >= bpe ? view.byteStride : bpe;
  if (start + (count - 1) * stride + bpe > bin.byteLength) return [];
  const dv = new DataView(bin.buffer, bin.byteOffset, bin.byteLength);
  const out: number[] = [];
  for (let i = 0; i < count; i++) {
    const off = start + i * stride;
    out.push(ct === 5121 ? dv.getUint8(off) : ct === 5125 ? dv.getUint32(off, true) : dv.getUint16(off, true));
  }
  return out;
}

export function parseGltfWithBinary(jsonText: string, format: 'gltf' | 'glb' | 'vrm', name: string, binChunk?: Uint8Array): LoadedModel3D {
  let doc: GltfDocument;
  try {
    doc = JSON.parse(jsonText) as GltfDocument;
  } catch {
    throw new Error(`Invalid ${format.toUpperCase()} JSON payload in ${name}`);
  }
  const accessors = Array.isArray(doc.accessors) ? doc.accessors : [];
  const views = Array.isArray(doc.bufferViews) ? doc.bufferViews : [];
  let vertexCount = 0;
  let faceCount = 0;
  const min: [number, number, number] = [Infinity, Infinity, Infinity];
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  let hasBounds = false;
  const extractedVerts: [number, number, number][] = [];
  const extractedFaces: [number, number, number][] = [];

  for (let mIdx = 0; mIdx < (doc.meshes ?? []).length; mIdx++) {
    const mesh = doc.meshes![mIdx];
    const node = doc.nodes?.find((n) => n.mesh === mIdx);
    const tr = node?.translation ?? [0, 0, 0];
    const sc = node?.scale ?? [1, 1, 1];
    const mat = node?.matrix;
    for (const prim of mesh.primitives ?? []) {
      if (prim.mode !== undefined && prim.mode !== 4) continue;
      const posAcc = typeof prim.attributes?.POSITION === 'number' ? accessors[prim.attributes.POSITION] : undefined;
      const primVerts = posAcc?.count ?? 0;
      vertexCount += primVerts;
      if (posAcc?.min && posAcc.min.length >= 3 && posAcc.max && posAcc.max.length >= 3) {
        hasBounds = true;
        for (let k = 0; k < 3; k++) {
          if (posAcc.min[k] < min[k]) min[k] = posAcc.min[k];
          if (posAcc.max[k] > max[k]) max[k] = posAcc.max[k];
        }
      }
      const idxAcc = typeof prim.indices === 'number' ? accessors[prim.indices] : undefined;
      faceCount += idxAcc?.count ? Math.floor(idxAcc.count / 3) : Math.floor(primVerts / 3);

      if (binChunk && posAcc && typeof posAcc.bufferView === 'number' && views[posAcc.bufferView]) {
        const baseOffset = extractedVerts.length;
        const pVerts = readPositions(binChunk, views[posAcc.bufferView], posAcc).map(([vx, vy, vz]): [number, number, number] =>
          mat && mat.length === 16
            ? [mat[0] * vx + mat[4] * vy + mat[8] * vz + mat[12], mat[1] * vx + mat[5] * vy + mat[9] * vz + mat[13], mat[2] * vx + mat[6] * vy + mat[10] * vz + mat[14]]
            : [vx * sc[0] + tr[0], vy * sc[1] + tr[1], vz * sc[2] + tr[2]]
        );
        if (pVerts.length > 0) {
          extractedVerts.push(...pVerts);
          if (idxAcc && typeof idxAcc.bufferView === 'number' && views[idxAcc.bufferView]) {
            const idxs = readIndices(binChunk, views[idxAcc.bufferView], idxAcc);
            for (let i = 0; i + 2 < idxs.length; i += 3) {
              extractedFaces.push([baseOffset + idxs[i], baseOffset + idxs[i + 1], baseOffset + idxs[i + 2]]);
            }
          } else {
            for (let i = 0; i + 2 < pVerts.length; i += 3) {
              extractedFaces.push([baseOffset + i, baseOffset + i + 1, baseOffset + i + 2]);
            }
          }
        }
      }
    }
  }

  const vrmTitle = doc.extensions?.VRM?.meta?.title ?? doc.extensions?.VRMC_vrm?.meta?.name;
  const isVrmHumanoid = Boolean(doc.extensions?.VRM || doc.extensions?.VRMC_vrm || format === 'vrm');
  const normVerts = extractedVerts.length > 0 ? normalizeModelVertices(extractedVerts) : [];
  const computed = extractedVerts.length > 0 ? computeBounds(extractedVerts) : { min: [0, 0, 0] as [number, number, number], max: [0, 0, 0] as [number, number, number] };

  return {
    name, format, vertexCount, faceCount,
    vertices: normVerts,
    faces: decimateFaces(extractedFaces),
    bounds: hasBounds ? { min, max } : computed,
    isVrmHumanoid,
    vrmTitle,
  };
}

export function parseGlbHeader(buffer: ArrayBuffer | Uint8Array, name = 'model.glb'): LoadedModel3D {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  if (bytes.byteLength < 20) throw new Error('Invalid GLB header: buffer shorter than 20 bytes');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const magic = view.getUint32(0, true);
  if (magic !== GLB_MAGIC) throw new Error(`Invalid GLB magic: 0x${magic.toString(16)}`);
  const version = view.getUint32(4, true);
  if (version !== 2) throw new Error(`Unsupported GLB version: ${version}`);
  const jsonLen = view.getUint32(12, true);
  const jsonType = view.getUint32(16, true);
  if (jsonType !== GLB_CHUNK_JSON || 20 + jsonLen > bytes.byteLength) throw new Error('Invalid GLB JSON chunk');

  const jsonText = new TextDecoder('utf-8').decode(bytes.subarray(20, 20 + jsonLen)).replace(/\0+$/, '');
  let binChunk: Uint8Array | undefined;
  const binHeaderOff = 20 + jsonLen;
  if (binHeaderOff + 8 <= bytes.byteLength) {
    const binLen = view.getUint32(binHeaderOff, true);
    const binType = view.getUint32(binHeaderOff + 4, true);
    if (binType === GLB_CHUNK_BIN && binHeaderOff + 8 + binLen <= bytes.byteLength) {
      binChunk = bytes.subarray(binHeaderOff + 8, binHeaderOff + 8 + binLen);
    }
  }
  const fmt = name.toLowerCase().endsWith('.vrm') ? 'vrm' : 'glb';
  return parseGltfWithBinary(jsonText, fmt, name, binChunk);
}

export function loadModel3DFile(name: string, data: string | ArrayBuffer | Uint8Array): LoadedModel3D {
  const lower = name.toLowerCase();
  const toText = (d: string | ArrayBuffer | Uint8Array) =>
    typeof d === 'string' ? d : new TextDecoder('utf-8').decode(d instanceof Uint8Array ? d : new Uint8Array(d));

  if (lower.endsWith('.obj')) return parseObjModel(toText(data), name);
  if (lower.endsWith('.glb') || lower.endsWith('.vrm')) {
    if (typeof data === 'string') throw new Error('GLB/VRM file requires binary ArrayBuffer or Uint8Array');
    return parseGlbHeader(data, name);
  }
  if (lower.endsWith('.gltf')) return parseGltfWithBinary(toText(data), 'gltf', name);
  throw new Error(`Unsupported 3D model format: ${name}`);
}
