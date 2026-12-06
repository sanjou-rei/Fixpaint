import { normalizeModelVertices, type LoadedModel3D } from './model3dLoaderService';

export type CspHandPose = 'open' | 'fist' | 'point' | 'hold';
export type CspConceptModelId =
  | 'hand_open'
  | 'hand_fist'
  | 'hand_point'
  | 'hand_hold'
  | 'katana_sword'
  | 'white_wings'
  | 'prim_cube'
  | 'prim_cylinder'
  | 'prim_sphere'
  | 'prim_room';

interface MeshBuilder {
  verts: [number, number, number][];
  faces: [number, number, number][];
}

function addBox(
  b: MeshBuilder,
  cx: number, cy: number, cz: number,
  sx: number, sy: number, sz: number,
  rotX = 0, rotZ = 0
): void {
  const hx = sx * 0.5, hy = sy * 0.5, hz = sz * 0.5;
  const cxR = Math.cos(rotX), sxR = Math.sin(rotX);
  const czR = Math.cos(rotZ), szR = Math.sin(rotZ);
  const raw: [number, number, number][] = [
    [-hx, -hy, -hz], [hx, -hy, -hz], [hx, hy, -hz], [-hx, hy, -hz],
    [-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz],
  ];
  const base = b.verts.length;
  for (const [x0, y0, z0] of raw) {
    const y1 = y0 * cxR - z0 * sxR;
    const z1 = y0 * sxR + z0 * cxR;
    const x2 = x0 * czR - y1 * szR;
    const y2 = x0 * szR + y1 * czR;
    b.verts.push([cx + x2, cy + y2, cz + z1]);
  }
  const quads: [number, number, number, number][] = [
    [0, 1, 2, 3], [5, 4, 7, 6], [4, 0, 3, 7], [1, 5, 6, 2], [3, 2, 6, 7], [4, 5, 1, 0],
  ];
  for (const [i0, i1, i2, i3] of quads) {
    b.faces.push([base + i0, base + i1, base + i2], [base + i0, base + i2, base + i3]);
  }
}

function addCylinder(b: MeshBuilder, cx: number, cy: number, cz: number, r: number, h: number, segs = 14): void {
  const base = b.verts.length;
  const topC = base, botC = base + 1;
  b.verts.push([cx, cy + h * 0.5, cz], [cx, cy - h * 0.5, cz]);
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
    b.verts.push([x, cy + h * 0.5, z], [x, cy - h * 0.5, z]);
  }
  for (let i = 0; i < segs; i++) {
    const n = (i + 1) % segs;
    const t0 = base + 2 + i * 2, b0 = t0 + 1;
    const t1 = base + 2 + n * 2, b1 = t1 + 1;
    b.faces.push([topC, t1, t0], [botC, b0, b1], [t0, t1, b1], [t0, b1, b0]);
  }
}

function addSphere(b: MeshBuilder, cx: number, cy: number, cz: number, r: number, rings = 8, segs = 12): void {
  const base = b.verts.length;
  for (let j = 0; j <= rings; j++) {
    const phi = (j / rings) * Math.PI;
    for (let i = 0; i < segs; i++) {
      const th = (i / segs) * Math.PI * 2;
      b.verts.push([cx + r * Math.sin(phi) * Math.cos(th), cy + r * Math.cos(phi), cz + r * Math.sin(phi) * Math.sin(th)]);
    }
  }
  for (let j = 0; j < rings; j++) {
    for (let i = 0; i < segs; i++) {
      const n = (i + 1) % segs;
      const a = base + j * segs + i, c = base + j * segs + n;
      const d = base + (j + 1) * segs + i, e = base + (j + 1) * segs + n;
      b.faces.push([a, d, e], [a, e, c]);
    }
  }
}

function finalize(b: MeshBuilder, name: string): LoadedModel3D {
  const vertices = normalizeModelVertices(b.verts);
  return {
    name, format: 'obj', vertexCount: vertices.length, faceCount: b.faces.length,
    vertices, faces: b.faces, bounds: { min: [-0.85, -0.85, -0.85], max: [0.85, 0.85, 0.85] },
  };
}

/** Articulated 5-finger 3D Hand Model matching CSP Assets "3D Male/Women's Hands". */
export function build3DHandMesh(pose: CspHandPose): LoadedModel3D {
  const b: MeshBuilder = { verts: [], faces: [] };
  addBox(b, 0, -0.42, 0, 0.34, 0.24, 0.22); // Wrist
  addBox(b, 0, -0.05, 0, 0.56, 0.58, 0.16); // Palm

  const fingerSpecs = [
    { x: -0.21, len: 0.44, curlMul: pose === 'point' ? 0.08 : pose === 'fist' ? 1.15 : pose === 'hold' ? 0.65 : 0.12 },
    { x: -0.07, len: 0.50, curlMul: pose === 'fist' || pose === 'point' ? 1.2 : pose === 'hold' ? 0.72 : 0.14 },
    { x: 0.07, len: 0.46, curlMul: pose === 'fist' || pose === 'point' ? 1.25 : pose === 'hold' ? 0.76 : 0.16 },
    { x: 0.20, len: 0.36, curlMul: pose === 'fist' || pose === 'point' ? 1.28 : pose === 'hold' ? 0.82 : 0.18 },
  ];

  for (const f of fingerSpecs) {
    let py = 0.25, pz = 0;
    const segLen = f.len / 3;
    for (let s = 0; s < 3; s++) {
      const ang = f.curlMul * (0.45 + s * 0.48);
      const ny = py + Math.cos(ang) * segLen * 0.5;
      const nz = pz + Math.sin(ang) * segLen * 0.5;
      addBox(b, f.x, ny, nz, 0.105 - s * 0.012, segLen * 0.94, 0.095 - s * 0.01, ang, 0);
      py += Math.cos(ang) * segLen;
      pz += Math.sin(ang) * segLen;
    }
  }

  const thumbCurl = pose === 'fist' ? 0.85 : pose === 'hold' ? 0.55 : 0.2;
  addBox(b, -0.35, -0.05, 0.06, 0.12, 0.22, 0.11, thumbCurl * 0.4, 0.62);
  addBox(b, -0.45, 0.11, 0.13 + thumbCurl * 0.08, 0.10, 0.19, 0.095, thumbCurl * 0.8, 0.35);
  return finalize(b, `3D Hand Model (${pose})`);
}

/** Katana & Scabbard matching CSP Assets "My 3D Sword". */
export function build3DKatanaMesh(): LoadedModel3D {
  const b: MeshBuilder = { verts: [], faces: [] };
  addBox(b, -0.65, -0.22, 0, 0.46, 0.065, 0.045, 0, 0.24);
  addBox(b, -0.42, -0.16, 0, 0.04, 0.18, 0.16, 0, 0.24);
  for (let i = 0; i < 8; i++) {
    const t = i / 7;
    addBox(b, -0.34 + t * 1.15, -0.14 + t * 0.28 + t * t * 0.09, 0, 0.17, 0.052 - t * 0.014, 0.018, 0, 0.24 + t * 0.14);
  }
  for (let i = 0; i < 7; i++) {
    const t = i / 6;
    addBox(b, -0.45 + t * 1.1, -0.36 + t * 0.24 + t * t * 0.07, -0.12, 0.19, 0.072, 0.042, 0, 0.22 + t * 0.12);
  }
  return finalize(b, 'My 3D Sword (Katana)');
}

/** Layered Feathered Wings matching CSP Assets "My 3D White Wings". */
export function build3DWingsMesh(): LoadedModel3D {
  const b: MeshBuilder = { verts: [], faces: [] };
  for (const side of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      const t = i / 8;
      const x = side * (0.18 + t * 0.85);
      const y = 0.38 - Math.pow(t - 0.35, 2) * 0.9;
      const len = 0.72 - t * 0.25;
      addBox(b, x, y - len * 0.35, -t * 0.12, 0.12, len, 0.03, 0.08, side * (-0.35 - t * 0.45));
    }
  }
  return finalize(b, 'My 3D White Wings');
}

/** CSP Concept Art 3D Primitives (Cube, Cylinder, Sphere, Perspective Room Stage). */
export function buildCspConceptModel(id: CspConceptModelId): LoadedModel3D {
  if (id === 'hand_open') return build3DHandMesh('open');
  if (id === 'hand_fist') return build3DHandMesh('fist');
  if (id === 'hand_point') return build3DHandMesh('point');
  if (id === 'hand_hold') return build3DHandMesh('hold');
  if (id === 'katana_sword') return build3DKatanaMesh();
  if (id === 'white_wings') return build3DWingsMesh();

  const b: MeshBuilder = { verts: [], faces: [] };
  if (id === 'prim_cube') {
    addBox(b, 0, 0, 0, 1.1, 1.1, 1.1);
    return finalize(b, '3D Primitive: Kubus');
  }
  if (id === 'prim_cylinder') {
    addCylinder(b, 0, 0, 0, 0.52, 1.25, 16);
    return finalize(b, '3D Primitive: Silinder');
  }
  if (id === 'prim_sphere') {
    addSphere(b, 0, 0, 0, 0.65, 10, 16);
    return finalize(b, '3D Primitive: Bola');
  }
  addBox(b, 0, -0.55, 0, 2.0, 0.06, 1.8);
  addBox(b, 0, 0.15, -0.88, 2.0, 1.4, 0.06);
  addBox(b, -0.98, 0.15, 0, 0.06, 1.4, 1.8);
  addBox(b, 0.1, -0.12, -0.45, 0.95, 0.06, 0.48);
  addBox(b, -0.32, -0.34, -0.45, 0.06, 0.42, 0.44);
  addBox(b, 0.52, -0.34, -0.45, 0.06, 0.42, 0.44);
  addBox(b, 0.1, -0.30, 0.12, 0.36, 0.05, 0.36);
  addBox(b, 0.1, -0.08, 0.28, 0.36, 0.44, 0.05);
  return finalize(b, '3D Concept Art: Ruang Perspektif');
}
