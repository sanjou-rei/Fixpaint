import type { BodyArchetype, MannequinPose, RenderStyle3D } from '../types/threeDAndFilterTypes';
import {
  BONE_HIERARCHY,
  POSE_PRESETS,
  computeJointWorldPositions,
  getScaledBoneRadius,
  type JointId,
  type PosePresetName,
} from './boneRigBuilder';
import {
  applyCspOutlinePostPass,
  bakeMeshToBuffers,
  computeLightVec,
  projectCameraPoint3D,
  renderMeshToCanvas2D,
  shadeSurface,
  type Projected3D,
} from './mesh3dRasterizerService';
import type { LoadedModel3D } from './model3dLoaderService';

export type ProjectedPoint = Projected3D;

export function projectPoint3D(
  pt: [number, number, number],
  width: number,
  height: number,
  fovDeg: number,
  camZ = 3.1,
): ProjectedPoint {
  const focal = (height * 0.5) / Math.tan((Math.max(15, Math.min(120, fovDeg)) * Math.PI) / 360);
  const depth = Math.max(0.15, camZ - pt[2]);
  const scale = focal / depth;
  return { x: width * 0.5 + pt[0] * scale, y: height * 0.5 - pt[1] * scale, depth, scale };
}

function clonePose(pose: MannequinPose): MannequinPose {
  const jointRotations: Record<string, [number, number, number]> = {};
  for (const [k, v] of Object.entries(pose.jointRotations)) jointRotations[k] = [v[0], v[1], v[2]];
  return { ...pose, jointRotations };
}

interface DrawPrimitive {
  kind: 'sphere' | 'capsule';
  depth: number;
  x1: number; y1: number; r1: number;
  x2: number; y2: number; r2: number;
}

export class Mannequin3DController {
  private pose: MannequinPose = clonePose(POSE_PRESETS.standing);
  private customModel: LoadedModel3D | null = null;

  setPose(pose: MannequinPose): void { this.pose = clonePose(pose); }
  applyPreset(name: PosePresetName): void {
    this.pose = {
      ...clonePose(POSE_PRESETS[name]),
      bodyArchetype: this.pose.bodyArchetype,
      renderStyle: this.pose.renderStyle,
      cameraYawDeg: this.pose.cameraYawDeg,
      cameraPitchDeg: this.pose.cameraPitchDeg,
      cameraZoom: this.pose.cameraZoom,
    };
  }
  setJointRotation(jointId: string, euler: [number, number, number]): void {
    this.pose.jointRotations[jointId] = [euler[0], euler[1], euler[2]];
  }
  setBodyArchetype(archetype: BodyArchetype): void {
    this.pose.bodyArchetype = archetype;
    this.customModel = null;
  }
  setRenderStyle(style: RenderStyle3D): void { this.pose.renderStyle = style; }
  setCameraFov(fov: number): void { this.pose.cameraFov = Math.max(18, Math.min(100, fov)); }
  setCameraOrbit(yawDeg: number, pitchDeg: number): void {
    this.pose.cameraYawDeg = ((yawDeg + 180) % 360 + 360) % 360 - 180;
    this.pose.cameraPitchDeg = Math.max(-75, Math.min(75, pitchDeg));
  }
  setCameraZoom(zoom: number): void { this.pose.cameraZoom = Math.max(0.45, Math.min(2.6, zoom)); }
  setLight(azimuth: number, elevation: number): void {
    this.pose.lightAzimuth = azimuth;
    this.pose.lightElevation = elevation;
  }
  setCustomModel(model: LoadedModel3D | null): void { this.customModel = model; }
  getCustomModel(): LoadedModel3D | null { return this.customModel; }
  getPose(): MannequinPose { return clonePose(this.pose); }

  /** Screen-space joint hit-test for direct M-Pencil / touch dragging on MatePad 12 X. */
  pickJointAt(x: number, y: number, width: number, height: number, maxDistPx = 22): JointId | null {
    if (this.customModel && this.customModel.faces.length > 0) return null;
    const positions = computeJointWorldPositions(this.pose);
    let bestId: JointId | null = null;
    let bestDist = maxDistPx;
    for (const node of BONE_HIERARCHY) {
      if (this.pose.bodyArchetype === 'loomis_head' && node.id !== 'head' && node.id !== 'chest' && node.id !== 'spine') continue;
      const p = projectCameraPoint3D(positions[node.id], width, height, this.pose);
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestDist) { bestDist = d; bestId = node.id; }
    }
    return bestId;
  }

  private buildPrimitives(width: number, height: number): { primitives: DrawPrimitive[]; projected: Record<string, ProjectedPoint> } {
    const positions = computeJointWorldPositions(this.pose);
    const projected: Record<string, ProjectedPoint> = {};
    const arch = this.pose.bodyArchetype ?? 'male';
    for (const node of BONE_HIERARCHY) {
      projected[node.id] = projectCameraPoint3D(positions[node.id], width, height, this.pose);
    }
    const primitives: DrawPrimitive[] = [];
    for (const node of BONE_HIERARCHY) {
      const baseR = getScaledBoneRadius(node, arch);
      if (baseR <= 0.005) continue;
      const p = projected[node.id];
      const r = Math.max(2, baseR * p.scale);
      primitives.push({ kind: 'sphere', depth: p.depth, x1: p.x, y1: p.y, r1: r, x2: p.x, y2: p.y, r2: r });
      if (node.parent) {
        const parentNode = BONE_HIERARCHY.find((b) => b.id === node.parent);
        const pBaseR = parentNode ? getScaledBoneRadius(parentNode, arch) : baseR;
        if (pBaseR <= 0.005) continue;
        const pp = projected[node.parent];
        const pr = Math.max(2, pBaseR * pp.scale * 0.9);
        primitives.push({ kind: 'capsule', depth: (p.depth + pp.depth) * 0.5 + 0.005, x1: pp.x, y1: pp.y, r1: pr, x2: p.x, y2: p.y, r2: r * 0.9 });
      }
    }
    primitives.sort((a, b) => b.depth - a.depth);
    return { primitives, projected };
  }

  renderToCanvas(ctx: CanvasRenderingContext2D, width: number, height: number, activeJoint?: JointId): void {
    ctx.clearRect(0, 0, width, height);
    const style = this.pose.renderStyle ?? 'shaded';
    const light = computeLightVec(this.pose.lightAzimuth, this.pose.lightElevation);

    // Perspective floor grid + shadow (CSP 3D stage feel)
    const ground = projectCameraPoint3D([0, -0.94, 0], width, height, this.pose);
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1;
    for (let g = -3; g <= 3; g++) {
      const a = projectCameraPoint3D([g * 0.35, -0.94, -1.05], width, height, this.pose);
      const b = projectCameraPoint3D([g * 0.35, -0.94, 1.05], width, height, this.pose);
      const c = projectCameraPoint3D([-1.05, -0.94, g * 0.35], width, height, this.pose);
      const d = projectCameraPoint3D([1.05, -0.94, g * 0.35], width, height, this.pose);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.moveTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
    ctx.beginPath();
    ctx.ellipse(ground.x - light[0] * 14, ground.y, Math.max(4, 0.42 * ground.scale), Math.max(2, 0.11 * ground.scale), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (this.customModel && this.customModel.faces.length > 0) {
      renderMeshToCanvas2D(ctx, this.customModel, width, height, this.pose);
      return;
    }

    const hi = shadeSurface(light[0], light[1], Math.max(0.3, light[2]), light, style);
    const mid = shadeSurface(0, 0, 1, light, style);
    const lo = shadeSurface(-light[0], -light[1], 0.1, light, style);
    const hiCss = style === 'manga_lineart' ? '#f8fafc' : `rgb(${hi[0]},${hi[1]},${hi[2]})`;
    const midCss = style === 'manga_lineart' ? '#f1f5f9' : `rgb(${mid[0]},${mid[1]},${mid[2]})`;
    const loCss = style === 'manga_lineart' ? '#e2e8f0' : `rgb(${lo[0]},${lo[1]},${lo[2]})`;
    const outlineStroke = style === 'manga_lineart' || style === 'cel_toon';

    const { primitives, projected } = this.buildPrimitives(width, height);
    for (const item of primitives) {
      ctx.beginPath();
      if (item.kind === 'capsule') {
        const dx = item.x2 - item.x1, dy = item.y2 - item.y1;
        const len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len, ny = dx / len;
        const mx = (item.x1 + item.x2) * 0.5, my = (item.y1 + item.y2) * 0.5;
        const avgR = (item.r1 + item.r2) * 0.5;
        const grad = ctx.createLinearGradient(mx - nx * avgR, my - ny * avgR, mx + nx * avgR, my + ny * avgR);
        const flip = nx * light[0] - ny * light[1] < 0;
        grad.addColorStop(0, flip ? hiCss : loCss); grad.addColorStop(0.5, midCss); grad.addColorStop(1, flip ? loCss : hiCss);
        ctx.fillStyle = grad;
        ctx.moveTo(item.x1 + nx * item.r1, item.y1 + ny * item.r1);
        ctx.lineTo(item.x2 + nx * item.r2, item.y2 + ny * item.r2);
        ctx.lineTo(item.x2 - nx * item.r2, item.y2 - ny * item.r2);
        ctx.lineTo(item.x1 - nx * item.r1, item.y1 - ny * item.r1);
        ctx.closePath();
      } else {
        const grad = ctx.createRadialGradient(item.x1 + light[0] * item.r1 * 0.42, item.y1 - light[1] * item.r1 * 0.42, item.r1 * 0.08, item.x1, item.y1, item.r1);
        grad.addColorStop(0, hiCss); grad.addColorStop(0.58, midCss); grad.addColorStop(1, loCss);
        ctx.fillStyle = grad;
        ctx.arc(item.x1, item.y1, item.r1, 0, Math.PI * 2);
      }
      ctx.fill();
      if (outlineStroke) { ctx.strokeStyle = '#18181b'; ctx.lineWidth = style === 'manga_lineart' ? 1.5 : 1.0; ctx.stroke(); }
    }

    // CSP joint gizmo dots for direct M-Pencil dragging
    for (const node of BONE_HIERARCHY) {
      if (getScaledBoneRadius(node, this.pose.bodyArchetype ?? 'male') <= 0.005) continue;
      const p = projected[node.id];
      const isSel = node.id === activeJoint;
      ctx.beginPath();
      ctx.arc(p.x, p.y, isSel ? 5 : 2.8, 0, Math.PI * 2);
      ctx.fillStyle = isSel ? '#2b74f8' : 'rgba(255,255,255,0.65)';
      ctx.fill();
      if (isSel) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5; ctx.stroke(); }
    }
  }

  bakeToImageData(width: number, height: number): Uint8ClampedArray {
    const out = new Uint8ClampedArray(width * height * 4);
    const zBuf = new Float32Array(width * height).fill(Infinity);
    const style = this.pose.renderStyle ?? 'shaded';

    if (this.customModel && this.customModel.faces.length > 0) {
      bakeMeshToBuffers(this.customModel, width, height, this.pose, out, zBuf);
      return applyCspOutlinePostPass(out, zBuf, width, height, style);
    }

    const light = computeLightVec(this.pose.lightAzimuth, this.pose.lightElevation);
    for (const item of this.buildPrimitives(width, height).primitives) {
      const pad = Math.ceil(Math.max(item.r1, item.r2)) + 1;
      const minX = Math.max(0, Math.floor(Math.min(item.x1, item.x2) - pad));
      const maxX = Math.min(width - 1, Math.ceil(Math.max(item.x1, item.x2) + pad));
      const minY = Math.max(0, Math.floor(Math.min(item.y1, item.y2) - pad));
      const maxY = Math.min(height - 1, Math.ceil(Math.max(item.y1, item.y2) + pad));
      const abx = item.x2 - item.x1, aby = item.y2 - item.y1, abLenSq = abx * abx + aby * aby;

      for (let py = minY; py <= maxY; py += 1) {
        for (let px = minX; px <= maxX; px += 1) {
          const t = item.kind === 'capsule' && abLenSq > 1e-4 ? Math.max(0, Math.min(1, ((px - item.x1) * abx + (py - item.y1) * aby) / abLenSq)) : 0;
          const r = item.r1 + (item.r2 - item.r1) * t;
          const dx = (px - (item.x1 + abx * t)) / r, dy = (py - (item.y1 + aby * t)) / r, d2 = dx * dx + dy * dy;
          if (d2 > 1) continue;
          const nz = Math.sqrt(1 - d2);
          const pixelDepth = item.depth - nz * 0.12;
          const idx = py * width + px;
          if (pixelDepth >= zBuf[idx]) continue;
          zBuf[idx] = pixelDepth;
          const [cr, cg, cb] = shadeSurface(dx, -dy, nz, light, style);
          const o = idx * 4;
          out[o] = cr; out[o + 1] = cg; out[o + 2] = cb; out[o + 3] = 255;
        }
      }
    }
    return applyCspOutlinePostPass(out, zBuf, width, height, style);
  }
}
