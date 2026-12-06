import React from 'react';
import { ChevronDown, ChevronRight, Aperture, Target } from 'lucide-react';
import { APERTURE_PRESETS } from './cameraTypes';

export interface CameraDofSectionProps {
  depthOfField: boolean;
  aperture: number;
  focalPlane: number;
  cameraZ: number;
  disabled?: boolean;
  isOpen: boolean;
  onToggleOpen: () => void;
  onToggleDof: (enabled: boolean) => void;
  onUpdateAperture: (fNumber: number) => void;
  onUpdateFocalPlane: (distance: number) => void;
  onFocusPlaneZero: () => void;
}

export const CameraDofSection: React.FC<CameraDofSectionProps> = ({
  depthOfField,
  aperture,
  focalPlane,
  cameraZ,
  disabled = false,
  isOpen,
  onToggleOpen,
  onToggleDof,
  onUpdateAperture,
  onUpdateFocalPlane,
  onFocusPlaneZero,
}) => {
  const isDofActive = !disabled && depthOfField;
  const worldPlaneZ = Math.round(cameraZ + focalPlane);

  return (
    <div className="am-camera-accordion-section" data-testid="camera-dof-section">
      <button
        type="button"
        className="am-camera-accordion-header"
        onClick={onToggleOpen}
        aria-expanded={isOpen}
      >
        <Aperture size={13} className="am-section-icon" />
        <span className="am-accordion-title">Depth of Field (DOF)</span>
        {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
      </button>

      {isOpen && (
        <div className="am-camera-accordion-body">
          {/* DOF Master Switch */}
          <div className="am-dof-switch-row">
            <span className="am-dof-switch-title">Lens Defocus Blur</span>
            <button
              type="button"
              role="switch"
              aria-checked={depthOfField}
              className={`am-toggle-switch ${isDofActive ? 'checked' : ''}`}
              onClick={() => onToggleDof(!depthOfField)}
              disabled={disabled}
              data-testid="camera-dof-toggle"
            >
              <span className="am-toggle-knob" />
            </button>
          </div>

          {/* Aperture Slider (f-number) */}
          <div className={`am-slider-block ${!isDofActive ? 'dimmed' : ''}`}>
            <div className="am-slider-label-row">
              <label htmlFor="camera-aperture-slider">Aperture (f-stop)</label>
              <span className="am-slider-readout" data-testid="camera-aperture-val">
                f/{aperture.toFixed(1)}
              </span>
            </div>
            <input
              id="camera-aperture-slider"
              type="range"
              min={1.4}
              max={22.0}
              step={0.1}
              value={aperture}
              onChange={(e) => onUpdateAperture(parseFloat(e.target.value))}
              disabled={!isDofActive}
              className="am-range-slider"
              data-testid="camera-aperture-slider"
            />
            {/* Standard f-stop pills */}
            <div className="am-presets-row" style={{ marginTop: 6 }}>
              {APERTURE_PRESETS.map((f) => (
                <button
                  key={f}
                  type="button"
                  className={`am-pill-btn ${Math.abs(aperture - f) < 0.1 ? 'selected' : ''}`}
                  onClick={() => onUpdateAperture(f)}
                  disabled={!isDofActive}
                >
                  f/{f}
                </button>
              ))}
            </div>
          </div>

          {/* Focal Plane Distance Slider */}
          <div className={`am-slider-block ${!isDofActive ? 'dimmed' : ''}`}>
            <div className="am-slider-label-row">
              <label htmlFor="camera-focal-plane-slider">Focal Plane (Distance)</label>
              <span className="am-slider-readout" data-testid="camera-focal-plane-val">
                {Math.round(focalPlane)} px (Z = {worldPlaneZ})
              </span>
            </div>
            <input
              id="camera-focal-plane-slider"
              type="range"
              min={100}
              max={5000}
              step={10}
              value={focalPlane}
              onChange={(e) => onUpdateFocalPlane(parseFloat(e.target.value))}
              disabled={!isDofActive}
              className="am-range-slider"
              data-testid="camera-focal-plane-slider"
            />
            <div className="am-focus-actions-row">
              <button
                type="button"
                className="am-btn-snap-focus"
                onClick={onFocusPlaneZero}
                disabled={!isDofActive}
                data-testid="camera-focus-z0-button"
              >
                <Target size={11} style={{ marginRight: 4 }} />
                <span>Snap Focus to Composition Plane (Z = 0)</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
