import React, { useState } from 'react';
import { ProjectDefinition, AnimatedProperty } from '@studio/core/model/types';
import { CameraDefinition, Vec3 } from '@studio/core/camera/types';
import { createDefaultCameraDefinition } from '../../core/export/serializerSchema';
import { interpolateProperty } from '@studio/core/animation/interpolator';
import { CameraHeaderSection } from './camera/CameraHeaderSection';
import { CameraTransformSection } from './camera/CameraTransformSection';
import { CameraOpticsSection } from './camera/CameraOpticsSection';
import { CameraDofSection } from './camera/CameraDofSection';
import {
  fovToWorldFocalLength,
  focalLengthMmToFov,
  ViewPreset,
} from './camera/cameraTypes';

export interface CameraInspectorProps {
  project: ProjectDefinition;
  currentFrame: number;
  onUpdateCamera?: ((updater: (prev: CameraDefinition) => CameraDefinition) => void) | ((cam: CameraDefinition) => void);
  onResetCamera?: () => void;
}

function evalProp<T>(prop: T | AnimatedProperty<T> | undefined, frame: number, defVal: T): T {
  if (prop === undefined || prop === null) return defVal;
  if (typeof prop === 'object' && ('value' in (prop as any) || 'keyframes' in (prop as any))) {
    return interpolateProperty(prop as AnimatedProperty<T>, frame);
  }
  return prop as T;
}

export const CameraInspector: React.FC<CameraInspectorProps> = ({
  project,
  currentFrame,
  onUpdateCamera,
  onResetCamera,
}) => {
  const camera = project.camera ?? createDefaultCameraDefinition(project.width, project.height);
  const isEnabled = !!camera.enabled;

  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    transform: true,
    optics: true,
    dof: true,
  });

  const toggleSection = (section: string) => {
    setOpenSections((prev) => ({ ...prev, [section]: !prev[section] }));
  };

  const pos = evalProp<Vec3>(camera.position, currentFrame, { x: 0, y: 0, z: -1000 });
  const target = evalProp<Vec3>(camera.target, currentFrame, { x: 0, y: 0, z: 0 });
  const fov = evalProp<number>(camera.fov, currentFrame, 60);
  const flWorld = evalProp<number>(camera.focalLength, currentFrame, 1000);
  const aperture = evalProp<number>(camera.aperture, currentFrame, 2.8);
  const focalPlane = evalProp<number>(camera.focalPlane, currentFrame, 1000);
  const dof = evalProp<boolean>(camera.depthOfField, currentFrame, false);

  const mutateCamera = (fn: (cam: CameraDefinition) => CameraDefinition) => {
    if (!onUpdateCamera) return;
    const nextCam = fn(camera);
    try {
      (onUpdateCamera as any)(fn);
    } catch {
      (onUpdateCamera as any)(nextCam);
    }
  };

  const handleToggleEnabled = (enabled: boolean) => {
    mutateCamera((prev) => ({ ...prev, enabled }));
  };

  const handleUpdatePosition = (axis: 'x' | 'y' | 'z', val: number) => {
    mutateCamera((prev) => ({
      ...prev,
      position: {
        ...prev.position,
        value: { ...evalProp(prev.position, currentFrame, pos), [axis]: val },
      },
    }));
  };

  const handleUpdateTarget = (axis: 'x' | 'y' | 'z', val: number) => {
    mutateCamera((prev) => ({
      ...prev,
      target: {
        ...prev.target,
        value: { ...evalProp(prev.target, currentFrame, target), [axis]: val },
      },
    }));
  };

  const handleApplyViewPreset = (vp: ViewPreset) => {
    mutateCamera((prev) => ({
      ...prev,
      position: { ...prev.position, value: { ...vp.position } },
      target: { ...prev.target, value: { ...vp.target } },
    }));
  };

  const handleUpdateFov = (newFov: number) => {
    const newFlWorld = fovToWorldFocalLength(newFov);
    mutateCamera((prev) => ({
      ...prev,
      fov: { ...prev.fov, value: newFov },
      focalLength: { ...prev.focalLength, value: newFlWorld },
    }));
  };

  const handleUpdateFocalLengthMm = (flMm: number) => {
    const newFov = focalLengthMmToFov(flMm);
    handleUpdateFov(newFov);
  };

  const handleToggleDof = (enabledDof: boolean) => {
    mutateCamera((prev) => ({
      ...prev,
      depthOfField: { ...prev.depthOfField, value: enabledDof },
    }));
  };

  const handleUpdateAperture = (ap: number) => {
    mutateCamera((prev) => ({
      ...prev,
      aperture: { ...prev.aperture, value: ap },
    }));
  };

  const handleUpdateFocalPlane = (fp: number) => {
    mutateCamera((prev) => ({
      ...prev,
      focalPlane: { ...prev.focalPlane, value: fp },
    }));
  };

  const handleFocusPlaneZero = () => {
    const distToZero = Math.abs(0 - pos.z);
    handleUpdateFocalPlane(distToZero);
  };

  return (
    <div className="am-camera-inspector-panel" data-testid="camera-inspector">
      <CameraHeaderSection
        enabled={isEnabled}
        onToggleEnabled={handleToggleEnabled}
        onResetCamera={() => onResetCamera?.()}
      />

      <CameraTransformSection
        position={pos}
        target={target}
        disabled={!isEnabled}
        isOpen={openSections.transform}
        onToggleOpen={() => toggleSection('transform')}
        onUpdatePosition={handleUpdatePosition}
        onUpdateTarget={handleUpdateTarget}
        onApplyViewPreset={handleApplyViewPreset}
      />

      <CameraOpticsSection
        fov={fov}
        focalLengthWorld={flWorld}
        disabled={!isEnabled}
        isOpen={openSections.optics}
        onToggleOpen={() => toggleSection('optics')}
        onUpdateFov={handleUpdateFov}
        onUpdateFocalLengthMm={handleUpdateFocalLengthMm}
      />

      <CameraDofSection
        depthOfField={dof}
        aperture={aperture}
        focalPlane={focalPlane}
        cameraZ={pos.z}
        disabled={!isEnabled}
        isOpen={openSections.dof}
        onToggleOpen={() => toggleSection('dof')}
        onToggleDof={handleToggleDof}
        onUpdateAperture={handleUpdateAperture}
        onUpdateFocalPlane={handleUpdateFocalPlane}
        onFocusPlaneZero={handleFocusPlaneZero}
      />
    </div>
  );
};
