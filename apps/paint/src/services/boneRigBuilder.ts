import type { BodyArchetype, MannequinPose } from '../types/threeDAndFilterTypes';

export const ANATOMICAL_JOINT_IDS = [
  'pelvis', 'spine', 'chest', 'head',
  'leftShoulder', 'leftUpperArm', 'leftForearm', 'leftHand',
  'rightShoulder', 'rightUpperArm', 'rightForearm', 'rightHand',
  'leftThigh', 'leftShin', 'leftFoot',
  'rightThigh', 'rightShin', 'rightFoot',
] as const;

export type JointId = (typeof ANATOMICAL_JOINT_IDS)[number];
export type PosePresetName = 'standing' | 'running' | 'sitting' | 'action';

export interface BoneNode {
  id: JointId;
  label: string;
  parent: JointId | null;
  offset: [number, number, number];
  radius: number;
}

export const BONE_HIERARCHY: readonly BoneNode[] = [
  { id: 'pelvis', label: 'Panggul', parent: null, offset: [0, 0.0, 0], radius: 0.13 },
  { id: 'spine', label: 'Pinggang', parent: 'pelvis', offset: [0, 0.22, 0], radius: 0.115 },
  { id: 'chest', label: 'Dada', parent: 'spine', offset: [0, 0.24, 0], radius: 0.14 },
  { id: 'head', label: 'Kepala', parent: 'chest', offset: [0, 0.28, 0], radius: 0.13 },
  { id: 'leftShoulder', label: 'Bahu Kiri', parent: 'chest', offset: [-0.21, 0.08, 0], radius: 0.068 },
  { id: 'leftUpperArm', label: 'Lengan Atas Kiri', parent: 'leftShoulder', offset: [-0.05, -0.26, 0], radius: 0.056 },
  { id: 'leftForearm', label: 'Lengan Bawah Kiri', parent: 'leftUpperArm', offset: [-0.03, -0.25, 0], radius: 0.048 },
  { id: 'leftHand', label: 'Tangan Kiri', parent: 'leftForearm', offset: [-0.01, -0.11, 0], radius: 0.044 },
  { id: 'rightShoulder', label: 'Bahu Kanan', parent: 'chest', offset: [0.21, 0.08, 0], radius: 0.068 },
  { id: 'rightUpperArm', label: 'Lengan Atas Kanan', parent: 'rightShoulder', offset: [0.05, -0.26, 0], radius: 0.056 },
  { id: 'rightForearm', label: 'Lengan Bawah Kanan', parent: 'rightUpperArm', offset: [0.03, -0.25, 0], radius: 0.048 },
  { id: 'rightHand', label: 'Tangan Kanan', parent: 'rightForearm', offset: [0.01, -0.11, 0], radius: 0.044 },
  { id: 'leftThigh', label: 'Paha Kiri', parent: 'pelvis', offset: [-0.11, -0.08, 0], radius: 0.078 },
  { id: 'leftShin', label: 'Betis Kiri', parent: 'leftThigh', offset: [0, -0.4, 0], radius: 0.058 },
  { id: 'leftFoot', label: 'Kaki Kiri', parent: 'leftShin', offset: [0, -0.4, 0.05], radius: 0.052 },
  { id: 'rightThigh', label: 'Paha Kanan', parent: 'pelvis', offset: [0.11, -0.08, 0], radius: 0.078 },
  { id: 'rightShin', label: 'Betis Kanan', parent: 'rightThigh', offset: [0, -0.4, 0], radius: 0.058 },
  { id: 'rightFoot', label: 'Kaki Kanan', parent: 'rightShin', offset: [0, -0.4, 0.05], radius: 0.052 },
] as const;

export interface ArchetypeModifier {
  limbLenScale: number;
  shoulderWidthScale: number;
  hipWidthScale: number;
  headRadiusScale: number;
  torsoRadiusScale: number;
  bustOnly?: boolean;
}

export const BODY_ARCHETYPES: Record<BodyArchetype, ArchetypeModifier> = {
  male: { limbLenScale: 1, shoulderWidthScale: 1.06, hipWidthScale: 0.96, headRadiusScale: 1, torsoRadiusScale: 1.04 },
  female_anime: { limbLenScale: 1.06, shoulderWidthScale: 0.84, hipWidthScale: 1.05, headRadiusScale: 1.08, torsoRadiusScale: 0.84 },
  chibi: { limbLenScale: 0.56, shoulderWidthScale: 0.72, hipWidthScale: 0.78, headRadiusScale: 1.85, torsoRadiusScale: 0.88 },
  loomis_head: { limbLenScale: 0.01, shoulderWidthScale: 1.1, hipWidthScale: 0.01, headRadiusScale: 2.35, torsoRadiusScale: 1.1, bustOnly: true },
};

function makeRotations(
  overrides: Partial<Record<JointId, [number, number, number]>>,
): Record<string, [number, number, number]> {
  const out: Record<string, [number, number, number]> = {};
  for (const id of ANATOMICAL_JOINT_IDS) {
    const o = overrides[id];
    out[id] = o ? [o[0], o[1], o[2]] : [0, 0, 0];
  }
  return out;
}

export const POSE_PRESETS: Record<PosePresetName, MannequinPose> = {
  standing: {
    jointRotations: makeRotations({
      pelvis: [0, 12, 0], leftShoulder: [4, 0, -6], rightShoulder: [4, 0, 6],
      leftUpperArm: [-8, 0, 0], rightUpperArm: [-8, 0, 0], leftThigh: [0, 0, -3], rightThigh: [0, 0, 3],
    }),
    cameraFov: 48, lightAzimuth: 38, lightElevation: 32,
  },
  running: {
    jointRotations: makeRotations({
      pelvis: [12, 22, 0], spine: [8, -8, 0], chest: [6, -10, 0],
      leftShoulder: [-48, 0, -10], leftUpperArm: [-65, 0, 0],
      rightShoulder: [42, 0, 10], rightUpperArm: [-52, 0, 0],
      leftThigh: [48, 0, 0], leftShin: [-58, 0, 0], rightThigh: [-38, 0, 0], rightShin: [-44, 0, 0],
    }),
    cameraFov: 52, lightAzimuth: 44, lightElevation: 36,
  },
  sitting: {
    jointRotations: makeRotations({
      pelvis: [-6, 18, 0], spine: [8, 0, 0], chest: [6, 0, 0],
      leftShoulder: [22, 0, -8], leftUpperArm: [-46, 0, 12],
      rightShoulder: [22, 0, 8], rightUpperArm: [-46, 0, -12],
      leftThigh: [86, 0, -5], leftShin: [-88, 0, 0], rightThigh: [86, 0, 5], rightShin: [-88, 0, 0],
    }),
    cameraFov: 46, lightAzimuth: 32, lightElevation: 40,
  },
  action: {
    jointRotations: makeRotations({
      pelvis: [8, -28, -6], spine: [6, 14, 4], chest: [4, 18, 4],
      leftShoulder: [-72, 14, -26], leftUpperArm: [-36, 0, 0],
      rightShoulder: [36, -12, 34], rightUpperArm: [-78, 0, 0],
      leftThigh: [38, 0, -14], leftShin: [-42, 0, 0], rightThigh: [-24, 0, 16], rightShin: [-22, 0, 0],
    }),
    cameraFov: 58, lightAzimuth: -36, lightElevation: 28,
  },
};

type Mat3 = [number, number, number, number, number, number, number, number, number];
const DEG = Math.PI / 180;

export function eulerXYZToMat3(rot: [number, number, number]): Mat3 {
  const cx = Math.cos(rot[0] * DEG), sx = Math.sin(rot[0] * DEG);
  const cy = Math.cos(rot[1] * DEG), sy = Math.sin(rot[1] * DEG);
  const cz = Math.cos(rot[2] * DEG), sz = Math.sin(rot[2] * DEG);
  return [
    cy * cz, -cy * sz, sy,
    sx * sy * cz + cx * sz, -sx * sy * sz + cx * cz, -sx * cy,
    -cx * sy * cz + sx * sz, cx * sy * sz + sx * cz, cx * cy,
  ];
}

function mulMat3(a: Mat3, b: Mat3): Mat3 {
  return [
    a[0] * b[0] + a[1] * b[3] + a[2] * b[6], a[0] * b[1] + a[1] * b[4] + a[2] * b[7], a[0] * b[2] + a[1] * b[5] + a[2] * b[8],
    a[3] * b[0] + a[4] * b[3] + a[5] * b[6], a[3] * b[1] + a[4] * b[4] + a[5] * b[7], a[3] * b[2] + a[4] * b[5] + a[5] * b[8],
    a[6] * b[0] + a[7] * b[3] + a[8] * b[6], a[6] * b[1] + a[7] * b[4] + a[8] * b[7], a[6] * b[2] + a[7] * b[5] + a[8] * b[8],
  ];
}

export function mulMat3Vec3(m: Mat3, v: [number, number, number]): [number, number, number] {
  return [
    m[0] * v[0] + m[1] * v[1] + m[2] * v[2],
    m[3] * v[0] + m[4] * v[1] + m[5] * v[2],
    m[6] * v[0] + m[7] * v[1] + m[8] * v[2],
  ];
}

function scaleBoneOffset(node: BoneNode, mod: ArchetypeModifier): [number, number, number] {
  if (node.id === 'leftShoulder' || node.id === 'rightShoulder') {
    return [node.offset[0] * mod.shoulderWidthScale, node.offset[1], node.offset[2]];
  }
  if (node.id === 'leftThigh' || node.id === 'rightThigh') {
    return [node.offset[0] * mod.hipWidthScale, node.offset[1], node.offset[2]];
  }
  if (node.id === 'head' && mod.bustOnly) return [0, 0.36, 0];
  if (node.id === 'spine' || node.id === 'chest' || node.id === 'head') return node.offset;
  return [node.offset[0] * mod.limbLenScale, node.offset[1] * mod.limbLenScale, node.offset[2] * mod.limbLenScale];
}

export function getScaledBoneRadius(node: BoneNode, archetype: BodyArchetype = 'male'): number {
  const mod = BODY_ARCHETYPES[archetype];
  if (node.id === 'head') return node.radius * mod.headRadiusScale;
  if (node.id === 'pelvis' || node.id === 'spine' || node.id === 'chest') return node.radius * mod.torsoRadiusScale;
  return mod.bustOnly ? 0.001 : node.radius * (archetype === 'female_anime' ? 0.86 : 1);
}

export function computeJointWorldPositions(pose: MannequinPose): Record<string, [number, number, number]> {
  const mod = BODY_ARCHETYPES[pose.bodyArchetype ?? 'male'];
  const worldPos: Record<string, [number, number, number]> = {};
  const worldRot: Record<string, Mat3> = {};
  const yCenterShift = mod.bustOnly ? -0.35 : 0;

  for (const node of BONE_HIERARCHY) {
    const localRot = eulerXYZToMat3(pose.jointRotations[node.id] ?? [0, 0, 0]);
    if (node.parent === null) {
      worldPos[node.id] = [node.offset[0], node.offset[1] + yCenterShift, node.offset[2]];
      worldRot[node.id] = localRot;
    } else {
      const pp = worldPos[node.parent];
      const pr = worldRot[node.parent];
      const off = mulMat3Vec3(pr, scaleBoneOffset(node, mod));
      worldPos[node.id] = [pp[0] + off[0], pp[1] + off[1], pp[2] + off[2]];
      worldRot[node.id] = mulMat3(pr, localRot);
    }
  }
  return worldPos;
}
