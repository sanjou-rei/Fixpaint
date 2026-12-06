import React from 'react';
import { ChevronDown, ChevronRight, Move3d } from 'lucide-react';
import { Vec3 } from '../../../core/camera/types';
import { CameraNumericField } from './CameraNumericField';
import { VIEW_PRESETS, ViewPreset } from './cameraTypes';

export interface CameraTransformSectionProps {
  position: Vec3;
  target: Vec3;
  disabled?: boolean;
  isOpen: boolean;
  onToggleOpen: () => void;
  onUpdatePosition: (axis: 'x' | 'y' | 'z', val: number) => void;
  onUpdateTarget: (axis: 'x' | 'y' | 'z', val: number) => void;
  onApplyViewPreset: (preset: ViewPreset) => void;
}

export const CameraTransformSection: React.FC<CameraTransformSectionProps> = ({
  position,
  target,
  disabled = false,
  isOpen,
  onToggleOpen,
  onUpdatePosition,
  onUpdateTarget,
  onApplyViewPreset,
}) => {
  return (
    <div className="am-camera-accordion-section" data-testid="camera-transform-section">
      <button
        type="button"
        className="am-camera-accordion-header"
        onClick={onToggleOpen}
        aria-expanded={isOpen}
      >
        <Move3d size={13} className="am-section-icon" />
        <span className="am-accordion-title">Transform & Coordinates</span>
        {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
      </button>

      {isOpen && (
        <div className="am-camera-accordion-body">
          {/* Eye Position Group */}
          <div className="am-camera-group">
            <span className="am-group-title">Camera Position (Eye)</span>
            <div className="am-camera-xyz-grid">
              <CameraNumericField
                label="X"
                value={position.x}
                onChange={(v) => onUpdatePosition('x', v)}
                step={10}
                disabled={disabled}
                testId="camera-pos-x"
              />
              <CameraNumericField
                label="Y"
                value={position.y}
                onChange={(v) => onUpdatePosition('y', v)}
                step={10}
                disabled={disabled}
                testId="camera-pos-y"
              />
              <CameraNumericField
                label="Z"
                value={position.z}
                onChange={(v) => onUpdatePosition('z', v)}
                step={50}
                max={-10}
                min={-10000}
                disabled={disabled}
                testId="camera-pos-z"
              />
            </div>
          </div>

          {/* Target / LookAt Group */}
          <div className="am-camera-group">
            <span className="am-group-title">Target (LookAt)</span>
            <div className="am-camera-xyz-grid">
              <CameraNumericField
                label="X"
                value={target.x}
                onChange={(v) => onUpdateTarget('x', v)}
                step={10}
                disabled={disabled}
                testId="camera-target-x"
              />
              <CameraNumericField
                label="Y"
                value={target.y}
                onChange={(v) => onUpdateTarget('y', v)}
                step={10}
                disabled={disabled}
                testId="camera-target-y"
              />
              <CameraNumericField
                label="Z"
                value={target.z}
                onChange={(v) => onUpdateTarget('z', v)}
                step={10}
                disabled={disabled}
                testId="camera-target-z"
              />
            </div>
          </div>

          {/* Quick View Presets */}
          <div className="am-camera-presets-group">
            <span className="am-presets-label">Preset Angles</span>
            <div className="am-presets-row">
              {VIEW_PRESETS.map((vp) => (
                <button
                  key={vp.label}
                  type="button"
                  className="am-pill-btn"
                  onClick={() => onApplyViewPreset(vp)}
                  disabled={disabled}
                >
                  {vp.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
