import type * as ThreeTypes from 'three';
import type { BodyArchetype } from '../types/threeDAndFilterTypes';
import { ANATOMICAL_JOINT_IDS, type JointId } from './boneRigBuilder';

export type ThreeBundle = {
  THREE: typeof ThreeTypes;
  GLTFLoader: typeof import('three/addons/loaders/GLTFLoader.js').GLTFLoader;
};

let threeBundlePromise: Promise<ThreeBundle> | null = null;

export async function loadThreeBundle(): Promise<ThreeBundle> {
  if (!threeBundlePromise) {
    threeBundlePromise = Promise.all([
      import('three'),
      import('three/addons/loaders/GLTFLoader.js'),
    ]).then(([THREE, loaderMod]) => ({ THREE, GLTFLoader: loaderMod.GLTFLoader }));
  }
  return threeBundlePromise;
}

export const ARCHETYPE_MODEL_URLS: Record<BodyArchetype, string> = {
  female_anime: '/models/michelle_female.glb',
  male: '/models/xbot_male.glb',
  chibi: '/models/xbot_male.glb',
  loomis_head: '/models/lee_perry_head.glb',
};

const JOINT_ALIASES: Record<JointId, string[]> = {
  pelvis: ['hips', 'pelvis', 'root'],
  spine: ['spine', 'spine1'],
  chest: ['spine2', 'chest', 'upperchest'],
  head: ['head', 'neck'],
  leftShoulder: ['leftshoulder', 'claviclel', 'shoulderl'],
  leftUpperArm: ['leftarm', 'leftupperarm', 'upperarml'],
  leftForearm: ['leftforearm', 'leftlowerarm', 'lowerarml'],
  leftHand: ['lefthand', 'handl'],
  rightShoulder: ['rightshoulder', 'clavicler', 'shoulderr'],
  rightUpperArm: ['rightarm', 'rightupperarm', 'upperarmr'],
  rightForearm: ['rightforearm', 'rightlowerarm', 'lowerarmr'],
  rightHand: ['righthand', 'handr'],
  leftThigh: ['leftupleg', 'leftthigh', 'thighl'],
  leftShin: ['leftleg', 'leftshin', 'leftcalf', 'calfl'],
  leftFoot: ['leftfoot', 'footl'],
  rightThigh: ['rightupleg', 'rightthigh', 'thighr'],
  rightShin: ['rightleg', 'rightshin', 'rightcalf', 'calfr'],
  rightFoot: ['rightfoot', 'footr'],
};

export interface BoundJoint {
  bone: ThreeTypes.Object3D;
  baseQuat: ThreeTypes.Quaternion;
}

function normalizeBoneName(name: string): string {
  return name.toLowerCase().replace(/^mixamorig[:_]?/, '').replace(/[^a-z0-9]/g, '');
}

export function bindHumanoidBones(
  root: ThreeTypes.Object3D,
  isChibi: boolean
): Map<JointId, BoundJoint> {
  const jointMap = new Map<JointId, BoundJoint>();
  const bones: Array<{ norm: string; obj: ThreeTypes.Object3D }> = [];
  root.traverse((obj) => {
    if ((obj as ThreeTypes.Bone).isBone || obj.type === 'Bone') {
      bones.push({ norm: normalizeBoneName(obj.name), obj });
    }
  });
  for (const jId of ANATOMICAL_JOINT_IDS) {
    const hit = JOINT_ALIASES[jId]
      .map((alias) => bones.find((b) => b.norm === alias))
      .find(Boolean);
    if (hit) {
      if (jId === 'head' && isChibi) hit.obj.scale.set(1.42, 1.42, 1.42);
      jointMap.set(jId, { bone: hit.obj, baseQuat: hit.obj.quaternion.clone() });
    }
  }
  return jointMap;
}
