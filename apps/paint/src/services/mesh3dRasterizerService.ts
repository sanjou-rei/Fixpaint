import type { MannequinPose, RenderStyle3D } from '../types/threeDAndFilterTypes';
import { eulerXYZToMat3, mulMat3Vec3 } from './boneRigBuilder';
import type { LoadedModel3D } from './model3dLoaderService';

export interface Projected3D {
  x: number;
  y: number;
  depth: number;
  scale: number;
}

export function projectCameraPoint3D(
  pt: [number, number, number],
  width: number,
  height: number,
  pose: MannequinPose
): Projected3D {
  const yaw = -(pose.cameraYawDeg ?? 0);
  const pitch = pose.cameraPitchDeg ?? 0;
  const camRot = eulerXYZToMat3([pitch, yaw, 0]);
  const rotated = mulMat3Vec3(camRot, pt);
  const zoom = Math.max(0.4, Math.min(2.8, pose.cameraZoom ?? 1));
  const camZ = 3.1 / zoom;
  const fov = Math.max(18, Math.min(110, pose.cameraFov));
  const focal = (height * 0.5) / Math.tan((fov * Math.PI) / 360);
  const depth = Math.max(0.15, camZ - rotated[2]);
  const scale = focal / depth;
  return { x: width * 0.5 + rotated[0] * scale, y: height * 0.5 - rotated[1] * scale, depth, scale };
}

export function computeLightVec(azDeg: number, elDeg: number): [number, number, number] {
  const az = (azDeg * Math.PI) / 180;
  const el = (elDeg * Math.PI) / 180;
  const ce = Math.cos(el);
  const lx = ce * Math.sin(az), ly = Math.sin(el), lz = ce * Math.cos(az);
  const len = Math.hypot(lx, ly, lz) || 1;
  return [lx / len, ly / len, lz / len];
}

export function shadeSurface(
  nx: number,
  ny: number,
  nz: number,
  light: [number, number, number],
  style: RenderStyle3D = 'shaded'
): [number, number, number] {
  const ndl = Math.max(0, nx * light[0] + ny * light[1] + nz * light[2]);
  if (style === 'cel_toon') {
    const band = ndl > 0.58 ? 0.95 : ndl > 0.22 ? 0.72 : 0.44;
    return [Math.round(band * 232), Math.round(band * 236), Math.round(band * 246)];
  }
  const rim = Math.pow(Math.max(0, 1 - Math.abs(nz)), 2) * 0.16;
  const lum = Math.min(1, 0.24 + ndl * 0.68 + rim);
  return [Math.round(lum * 224), Math.round(lum * 228), Math.round(Math.min(255, lum * 238))];
}

function triNormal(a: [number, number, number], b: [number, number, number], c: [number, number, number]): [number, number, number] {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
  const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  const len = Math.hypot(nx, ny, nz) || 1;
  return [nx / len, ny / len, nz / len];
}

export function renderMeshToCanvas2D(ctx: CanvasRenderingContext2D, model: LoadedModel3D, width: number, height: number, pose: MannequinPose): void {
  if (model.vertices.length === 0 || model.faces.length === 0) return;
  const style = pose.renderStyle ?? 'shaded';
  const light = computeLightVec(pose.lightAzimuth, pose.lightElevation);
  const camRot = eulerXYZToMat3([pose.cameraPitchDeg ?? 0, -(pose.cameraYawDeg ?? 0), 0]);
  const proj = model.vertices.map((v) => projectCameraPoint3D(v, width, height, pose));

  // LOD stride during preview so 12k faces draw in < 2.5ms on HarmonyOS WebView
  const maxPreviewFaces = 4500;
  const step = Math.max(1, Math.ceil(model.faces.length / maxPreviewFaces));
  const tris: Array<{ depth: number; i0: number; i1: number; i2: number; rgb: [number, number, number] }> = [];

  for (let f = 0; f < model.faces.length; f += step) {
    const [i0, i1, i2] = model.faces[f];
    const p0 = proj[i0], p1 = proj[i1], p2 = proj[i2];
    if (!p0 || !p1 || !p2) continue;
    const cross2d = (p1.x - p0.x) * (p2.y - p0.y) - (p1.y - p0.y) * (p2.x - p0.x);
    if (cross2d > 0 && model.faces.length > 60) continue; // Backface cull closed meshes
    const wn = triNormal(model.vertices[i0], model.vertices[i1], model.vertices[i2]);
    const cn = mulMat3Vec3(camRot, wn);
    tris.push({
      depth: (p0.depth + p1.depth + p2.depth) / 3,
      i0, i1, i2,
      rgb: shadeSurface(cn[0], cn[1], Math.abs(cn[2]), light, style),
    });
  }
  tris.sort((a, b) => b.depth - a.depth);

  for (const t of tris) {
    const p0 = proj[t.i0], p1 = proj[t.i1], p2 = proj[t.i2];
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.closePath();
    if (style === 'manga_lineart') {
      ctx.fillStyle = '#f8fafc';
      ctx.fill();
      ctx.strokeStyle = '#18181b';
      ctx.lineWidth = 0.85;
      ctx.stroke();
    } else {
      const css = `rgb(${t.rgb[0]},${t.rgb[1]},${t.rgb[2]})`;
      ctx.fillStyle = css;
      ctx.fill();
      if (style === 'cel_toon') {
        ctx.strokeStyle = 'rgba(24,24,27,0.45)';
        ctx.lineWidth = 0.6;
        ctx.stroke();
      }
    }
  }
}

export function bakeMeshToBuffers(model: LoadedModel3D, width: number, height: number, pose: MannequinPose, outRgba: Uint8ClampedArray, zBuf: Float32Array): void {
  const light = computeLightVec(pose.lightAzimuth, pose.lightElevation);
  const camRot = eulerXYZToMat3([pose.cameraPitchDeg ?? 0, -(pose.cameraYawDeg ?? 0), 0]);
  const proj = model.vertices.map((v) => projectCameraPoint3D(v, width, height, pose));
  const style = pose.renderStyle ?? 'shaded';

  for (const [i0, i1, i2] of model.faces) {
    const p0 = proj[i0], p1 = proj[i1], p2 = proj[i2];
    if (!p0 || !p1 || !p2) continue;
    const area = (p1.x - p0.x) * (p2.y - p0.y) - (p2.x - p0.x) * (p1.y - p0.y);
    if (Math.abs(area) < 0.25) continue;
    const wn = triNormal(model.vertices[i0], model.vertices[i1], model.vertices[i2]);
    const cn = mulMat3Vec3(camRot, wn);
    const [cr, cg, cb] = shadeSurface(cn[0], cn[1], Math.abs(cn[2]), light, style);

    const minX = Math.max(0, Math.floor(Math.min(p0.x, p1.x, p2.x)));
    const maxX = Math.min(width - 1, Math.ceil(Math.max(p0.x, p1.x, p2.x)));
    const minY = Math.max(0, Math.floor(Math.min(p0.y, p1.y, p2.y)));
    const maxY = Math.min(height - 1, Math.ceil(Math.max(p0.y, p1.y, p2.y)));
    const invA = 1 / area;

    for (let py = minY; py <= maxY; py++) {
      for (let px = minX; px <= maxX; px++) {
        const w0 = ((p1.x - px) * (p2.y - py) - (p2.x - px) * (p1.y - py)) * invA;
        const w1 = ((p2.x - px) * (p0.y - py) - (p0.x - px) * (p2.y - py)) * invA;
        const w2 = 1 - w0 - w1;
        if (w0 < 0 || w1 < 0 || w2 < 0) continue;
        const z = w0 * p0.depth + w1 * p1.depth + w2 * p2.depth;
        const idx = py * width + px;
        if (z >= zBuf[idx]) continue;
        zBuf[idx] = z;
        const o = idx * 4;
        outRgba[o] = cr; outRgba[o + 1] = cg; outRgba[o + 2] = cb; outRgba[o + 3] = 255;
      }
    }
  }
}

export function applyCspOutlinePostPass(rgba: Uint8ClampedArray, zBuf: Float32Array, width: number, height: number, style: RenderStyle3D): Uint8ClampedArray {
  if (style === 'shaded') return rgba;
  const out = style === 'manga_lineart' ? new Uint8ClampedArray(rgba.length) : new Uint8ClampedArray(rgba);

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const idx = y * width + x;
      const zc = zBuf[idx];
      const hitCenter = Number.isFinite(zc);
      const zL = zBuf[idx - 1], zR = zBuf[idx + 1], zU = zBuf[idx - width], zD = zBuf[idx + width];
      const silhouette = hitCenter !== Number.isFinite(zL) || hitCenter !== Number.isFinite(zR) || hitCenter !== Number.isFinite(zU) || hitCenter !== Number.isFinite(zD);
      const crease = hitCenter && Number.isFinite(zL) && Number.isFinite(zR) && Number.isFinite(zU) && Number.isFinite(zD) &&
        (Math.abs(zL - zR) + Math.abs(zU - zD) > 0.085);

      if (silhouette || crease) {
        const o = idx * 4;
        const inkAlpha = silhouette ? 255 : 205;
        out[o] = 22; out[o + 1] = 22; out[o + 2] = 26; out[o + 3] = inkAlpha;
      }
    }
  }
  return out;
}

/**
 * Composites a top-down RGBA 3D render onto a bottom-up premultiplied WebGL2 FBO snapshot.
 */
export function compositeBakedRgbaToSnapshot(
  dstSnapshot: Uint8Array,
  canvasW: number,
  canvasH: number,
  srcRgba: Uint8ClampedArray,
  srcW: number,
  srcH: number
): Uint8Array {
  const next = new Uint8Array(dstSnapshot);
  const scale = Math.min((canvasW * 0.72) / Math.max(1, srcW), (canvasH * 0.78) / Math.max(1, srcH));
  const targetW = Math.max(1, Math.round(srcW * scale));
  const targetH = Math.max(1, Math.round(srcH * scale));
  const startX = Math.floor((canvasW - targetW) * 0.5);
  const startY = Math.floor((canvasH - targetH) * 0.5);

  for (let ty = 0; ty < targetH; ty++) {
    const cy = startY + ty;
    if (cy < 0 || cy >= canvasH) continue;
    const glRow = canvasH - 1 - cy;
    const sy = Math.min(srcH - 1, Math.floor((ty / targetH) * srcH));
    for (let tx = 0; tx < targetW; tx++) {
      const cx = startX + tx;
      if (cx < 0 || cx >= canvasW) continue;
      const sx = Math.min(srcW - 1, Math.floor((tx / targetW) * srcW));
      const sOff = (sy * srcW + sx) * 4;
      const sa = srcRgba[sOff + 3] / 255;
      if (sa <= 0.004) continue;
      const dOff = (glRow * canvasW + cx) * 4;
      const invA = 1 - sa;
      next[dOff] = Math.min(255, Math.round(srcRgba[sOff] * sa + next[dOff] * invA));
      next[dOff + 1] = Math.min(255, Math.round(srcRgba[sOff + 1] * sa + next[dOff + 1] * invA));
      next[dOff + 2] = Math.min(255, Math.round(srcRgba[sOff + 2] * sa + next[dOff + 2] * invA));
      next[dOff + 3] = Math.min(255, Math.round(sa * 255 + next[dOff + 3] * invA));
    }
  }
  return next;
}
