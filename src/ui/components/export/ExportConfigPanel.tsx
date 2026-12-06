import React from 'react';
import { ProjectDefinition } from '../../../core/model/types';
import { ExportConfig, RESOLUTION_PRESETS } from './types';

export interface ExportConfigPanelProps {
  config: ExportConfig;
  project: ProjectDefinition;
  onChangeConfig: (partial: Partial<ExportConfig>) => void;
  disabled?: boolean;
}

export const ExportConfigPanel: React.FC<ExportConfigPanelProps> = ({
  config,
  project,
  onChangeConfig,
  disabled = false,
}) => {
  const handleResolutionPreset = (presetId: string) => {
    if (presetId === 'match') {
      onChangeConfig({ resolutionId: 'match', width: project.width, height: project.height });
    } else if (presetId === '1080p') {
      onChangeConfig({ resolutionId: '1080p', width: 1920, height: 1080 });
    } else if (presetId === '720p') {
      onChangeConfig({ resolutionId: '720p', width: 1280, height: 720 });
    } else if (presetId === '540p') {
      onChangeConfig({ resolutionId: '540p', width: 960, height: 540 });
    } else {
      onChangeConfig({ resolutionId: 'custom' });
    }
  };

  const handleCustomDimension = (dimension: 'width' | 'height', val: number) => {
    const safeVal = Math.max(64, Math.min(3840, val || 64));
    const evenVal = safeVal - (safeVal % 2);
    onChangeConfig({ resolutionId: 'custom', [dimension]: evenVal });
  };

  const totalSelectedFrames = Math.max(1, config.endFrame - config.startFrame + 1);
  const totalDurationSec = (totalSelectedFrames / config.fps).toFixed(2);

  return (
    <div className="am-export-config-panel" data-testid="export-config-panel">
      {/* Resolution Selector */}
      <div className="am-config-group">
        <label className="am-export-section-label">Resolution & Dimensions</label>
        <div className="am-preset-pills-row">
          {RESOLUTION_PRESETS.map((res) => (
            <button
              key={res.id}
              type="button"
              className={`am-pill-btn ${config.resolutionId === res.id ? 'selected' : ''}`}
              onClick={() => handleResolutionPreset(res.id)}
              disabled={disabled}
            >
              {res.label}
            </button>
          ))}
        </div>

        <div className="am-dimension-inputs-row">
          <div className="am-input-block">
            <span className="am-input-sublabel">Width (px)</span>
            <input
              type="number"
              className="am-export-num-input"
              value={config.width}
              step={2}
              min={64}
              max={3840}
              onChange={(e) => handleCustomDimension('width', parseInt(e.target.value, 10))}
              disabled={disabled}
              data-testid="export-width-input"
            />
          </div>
          <span className="am-dim-x">×</span>
          <div className="am-input-block">
            <span className="am-input-sublabel">Height (px)</span>
            <input
              type="number"
              className="am-export-num-input"
              value={config.height}
              step={2}
              min={64}
              max={3840}
              onChange={(e) => handleCustomDimension('height', parseInt(e.target.value, 10))}
              disabled={disabled}
              data-testid="export-height-input"
            />
          </div>
        </div>
      </div>

      {/* Frame Rate (FPS) */}
      <div className="am-config-group">
        <label className="am-export-section-label">Framerate (FPS)</label>
        <div className="am-preset-pills-row">
          {[24, 30, 60].map((fpsVal) => (
            <button
              key={fpsVal}
              type="button"
              className={`am-pill-btn ${config.fps === fpsVal ? 'selected' : ''}`}
              onClick={() => onChangeConfig({ fps: fpsVal })}
              disabled={disabled}
            >
              {fpsVal} FPS
            </button>
          ))}
        </div>
      </div>

      {/* Frame Range & Duration */}
      <div className="am-config-group">
        <div className="am-label-readout-row">
          <label className="am-export-section-label">Frame Range</label>
          <span className="am-range-duration-readout">
            {totalSelectedFrames} frames ({totalDurationSec}s)
          </span>
        </div>
        <div className="am-frame-range-grid">
          <div className="am-input-block">
            <span className="am-input-sublabel">Start Frame</span>
            <input
              type="number"
              className="am-export-num-input"
              value={config.startFrame}
              min={0}
              max={Math.max(0, config.endFrame)}
              onChange={(e) => onChangeConfig({ startFrame: Math.max(0, parseInt(e.target.value, 10) || 0) })}
              disabled={disabled}
              data-testid="export-start-frame"
            />
          </div>
          <div className="am-input-block">
            <span className="am-input-sublabel">End Frame</span>
            <input
              type="number"
              className="am-export-num-input"
              value={config.endFrame}
              min={config.startFrame}
              max={project.totalFrames - 1}
              onChange={(e) => onChangeConfig({ endFrame: Math.min(project.totalFrames - 1, parseInt(e.target.value, 10) || 0) })}
              disabled={disabled}
              data-testid="export-end-frame"
            />
          </div>
        </div>
      </div>

      {/* Format-Specific Controls */}
      {config.format === 'gif' && (
        <div className="am-config-group">
          <div className="am-label-readout-row">
            <label className="am-export-section-label">GIF Quality vs Speed</label>
            <span className="am-range-duration-readout">
              {config.gifQuality === 1 ? 'Best Fidelity (1)' : `Level ${config.gifQuality}`}
            </span>
          </div>
          <input
            type="range"
            min={1}
            max={20}
            step={1}
            value={config.gifQuality}
            onChange={(e) => onChangeConfig({ gifQuality: parseInt(e.target.value, 10) })}
            disabled={disabled}
            className="am-range-slider"
          />
        </div>
      )}

      {(config.format === 'mp4' || config.format === 'video-webm') && (
        <div className="am-config-group">
          <div className="am-label-readout-row">
            <label className="am-export-section-label">Video Bitrate</label>
            <span className="am-range-duration-readout">
              {(config.videoBitrate / 1_000_000).toFixed(1)} Mbps
            </span>
          </div>
          <input
            type="range"
            min={1_000_000}
            max={16_000_000}
            step={500_000}
            value={config.videoBitrate}
            onChange={(e) => onChangeConfig({ videoBitrate: parseInt(e.target.value, 10) })}
            disabled={disabled}
            className="am-range-slider"
          />
        </div>
      )}

      {config.format === 'png-sequence' && (
        <div className="am-config-group">
          <label className="am-export-section-label">Filename Prefix</label>
          <input
            type="text"
            className="am-export-text-input"
            value={config.filenamePrefix}
            onChange={(e) => onChangeConfig({ filenamePrefix: e.target.value })}
            disabled={disabled}
            placeholder="frame_"
          />
        </div>
      )}
    </div>
  );
};
