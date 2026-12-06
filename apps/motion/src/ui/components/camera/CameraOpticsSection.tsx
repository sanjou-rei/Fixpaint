import React from 'react';
import { ChevronDown, ChevronRight, Eye } from 'lucide-react';
import {
  LENS_PRESETS,
  LensPreset,
  fovToFocalLengthMm,
} from './cameraTypes';

export interface CameraOpticsSectionProps {
  fov: number;
  focalLengthWorld: number;
  disabled?: boolean;
  isOpen: boolean;
  onToggleOpen: () => void;
  onUpdateFov: (fovDeg: number) => void;
  onUpdateFocalLengthMm: (flMm: number) => void;
}

export const CameraOpticsSection: React.FC<CameraOpticsSectionProps> = ({
  fov,
  disabled = false,
  isOpen,
  onToggleOpen,
  onUpdateFov,
  onUpdateFocalLengthMm,
}) => {
  const currentMm = fovToFocalLengthMm(fov);

  return (
    <div className="am-camera-accordion-section" data-testid="camera-optics-section">
      <button
        type="button"
        className="am-camera-accordion-header"
        onClick={onToggleOpen}
        aria-expanded={isOpen}
      >
        <Eye size={13} className="am-section-icon" />
        <span className="am-accordion-title">Optics & Lens</span>
        {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
      </button>

      {isOpen && (
        <div className="am-camera-accordion-body">
          {/* FOV Slider & Readout */}
          <div className="am-slider-block">
            <div className="am-slider-label-row">
              <label htmlFor="camera-fov-slider">Field of View (FOV)</label>
              <span className="am-slider-readout" data-testid="camera-fov-val">
                {fov.toFixed(1)}°
              </span>
            </div>
            <input
              id="camera-fov-slider"
              type="range"
              min={10}
              max={120}
              step={0.5}
              value={fov}
              onChange={(e) => onUpdateFov(parseFloat(e.target.value))}
              disabled={disabled}
              className="am-range-slider"
              data-testid="camera-fov-slider"
            />
          </div>

          {/* Focal Length (mm) Linked Input */}
          <div className="am-optics-link-row">
            <label htmlFor="camera-fl-input">Focal Length (35mm Equiv.)</label>
            <div className="am-input-unit-group">
              <input
                id="camera-fl-input"
                type="number"
                min={10}
                max={300}
                step={1}
                value={currentMm}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  if (val > 0) onUpdateFocalLengthMm(val);
                }}
                disabled={disabled}
                className="am-num-input-compact"
                data-testid="camera-focal-length-input"
              />
              <span className="am-unit-tag">mm</span>
            </div>
          </div>

          {/* Lens Presets */}
          <div className="am-camera-presets-group">
            <span className="am-presets-label">Lens Profiles</span>
            <div className="am-presets-row">
              {LENS_PRESETS.map((lp: LensPreset) => {
                const isSelected = Math.abs(currentMm - lp.mm) <= 1.5;
                return (
                  <button
                    key={lp.label}
                    type="button"
                    className={`am-pill-btn ${isSelected ? 'selected' : ''}`}
                    onClick={() => {
                      onUpdateFov(lp.fovDeg);
                      onUpdateFocalLengthMm(lp.mm);
                    }}
                    disabled={disabled}
                    title={`${lp.label} — ${lp.description} (${lp.fovDeg}° FOV)`}
                  >
                    {lp.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
