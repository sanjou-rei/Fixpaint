import React from 'react';
import { Camera, RotateCcw } from 'lucide-react';

export interface CameraHeaderSectionProps {
  enabled: boolean;
  onToggleEnabled: (enabled: boolean) => void;
  onResetCamera: () => void;
}

export const CameraHeaderSection: React.FC<CameraHeaderSectionProps> = ({
  enabled,
  onToggleEnabled,
  onResetCamera,
}) => {
  return (
    <div className="am-camera-header-block" data-testid="camera-header">
      <div className="am-camera-title-row">
        <div className="am-camera-badge-group">
          <Camera size={16} className={`am-camera-icon ${enabled ? 'active' : ''}`} />
          <h3 className="am-camera-title">3D Camera</h3>
        </div>
        <span className={`am-status-pill ${enabled ? 'pill-active' : 'pill-disabled'}`}>
          {enabled ? 'Active (3D)' : 'Flat (2D)'}
        </span>
      </div>

      <div className="am-camera-header-actions">
        <label className="am-switch-label" htmlFor="camera-enable-switch">
          <span className="am-switch-text">Enable 3D Parallax</span>
          <button
            id="camera-enable-switch"
            role="switch"
            type="button"
            aria-checked={enabled}
            className={`am-toggle-switch ${enabled ? 'checked' : ''}`}
            onClick={() => onToggleEnabled(!enabled)}
            data-testid="camera-enable-toggle"
          >
            <span className="am-toggle-knob" />
          </button>
        </label>

        <button
          type="button"
          className="am-btn-reset-camera"
          onClick={onResetCamera}
          title="Restore default camera view"
          data-testid="camera-reset-button"
        >
          <RotateCcw size={12} style={{ marginRight: 4 }} />
          <span>Reset</span>
        </button>
      </div>
    </div>
  );
};
