import React, { useState, useEffect } from 'react';
import { LayerDefinition, ProjectDefinition } from '../../../core/model/types';
import { MotionPreset } from '../../../core/animation/presetTypes';
import { applyMotionPreset } from '../../../core/animation/presetApplicator';
import { getPresetPropertySummary, formatPresetDuration } from './presetHelpers';
import { Sparkles, Check, AlertCircle, Clock, Layers } from 'lucide-react';

export interface PresetDetailPaneProps {
  preset: MotionPreset | null;
  project: ProjectDefinition;
  currentFrame: number;
  selectedLayer: LayerDefinition | null;
  onApplyPreset: (updatedLayer: LayerDefinition) => void;
  onSelectLayerId?: (layerId: string) => void;
}

export const PresetDetailPane: React.FC<PresetDetailPaneProps> = ({
  preset,
  project,
  currentFrame,
  selectedLayer,
  onApplyPreset,
  onSelectLayerId: _onSelectLayerId,
}) => {
  const [startFrameMode, setStartFrameMode] = useState<'playhead' | 'start' | 'custom'>('playhead');
  const [customStartFrame, setCustomStartFrame] = useState(0);
  const [durationStretch, setDurationStretch] = useState<number>(30);
  const [appliedFeedback, setAppliedFeedback] = useState(false);

  useEffect(() => {
    if (preset) {
      setDurationStretch(preset.durationFrames);
    }
  }, [preset]);

  if (!preset) {
    return (
      <div className="am-preset-detail empty" data-testid="preset-detail-empty">
        <Sparkles size={32} className="am-icon-dimmed" />
        <p>Select a preset from the library to view details and apply to a layer</p>
      </div>
    );
  }

  const effectiveStartFrame =
    startFrameMode === 'playhead'
      ? currentFrame
      : startFrameMode === 'start'
      ? (selectedLayer?.startFrame ?? 0)
      : customStartFrame;

  const handleApply = () => {
    if (!selectedLayer) return;
    const updated = applyMotionPreset(selectedLayer, preset, effectiveStartFrame, durationStretch);
    onApplyPreset(updated);
    setAppliedFeedback(true);
    setTimeout(() => setAppliedFeedback(false), 2000);
  };

  const properties = getPresetPropertySummary(preset);

  return (
    <div className="am-preset-detail" data-testid="preset-detail-pane">
      <div className="am-preset-detail-header">
        <div>
          <span className={`am-preset-category-tag am-cat-${preset.category}`}>{preset.category}</span>
          <h3 className="am-preset-detail-title">{preset.name}</h3>
        </div>
        <span className="am-preset-duration-pill">{formatPresetDuration(preset.durationFrames, project.fps)}</span>
      </div>

      <p className="am-preset-detail-desc">{preset.description}</p>

      {/* Target Layer Selector */}
      <div className="am-preset-section">
        <label className="am-detail-label">
          <Layers size={13} style={{ marginRight: 4 }} />
          <span>Target Layer</span>
        </label>
        {selectedLayer ? (
          <div className="am-target-layer-badge">
            <span className="am-layer-name">{selectedLayer.name}</span>
            <span className="am-layer-type">({selectedLayer.type})</span>
          </div>
        ) : (
          <div className="am-warning-box">
            <AlertCircle size={14} style={{ marginRight: 6 }} />
            <span>No layer selected on timeline</span>
          </div>
        )}
      </div>

      {/* Start Frame Controls */}
      <div className="am-preset-section">
        <label className="am-detail-label">
          <Clock size={13} style={{ marginRight: 4 }} />
          <span>Start Frame</span>
        </label>
        <div className="am-radio-pill-group">
          <button
            type="button"
            className={`am-pill-btn ${startFrameMode === 'playhead' ? 'active' : ''}`}
            onClick={() => setStartFrameMode('playhead')}
          >
            Playhead ({currentFrame})
          </button>
          <button
            type="button"
            className={`am-pill-btn ${startFrameMode === 'start' ? 'active' : ''}`}
            onClick={() => setStartFrameMode('start')}
          >
            Layer Start ({selectedLayer?.startFrame ?? 0})
          </button>
          <button
            type="button"
            className={`am-pill-btn ${startFrameMode === 'custom' ? 'active' : ''}`}
            onClick={() => setStartFrameMode('custom')}
          >
            Custom
          </button>
        </div>
        {startFrameMode === 'custom' && (
          <input
            type="number"
            className="am-input-number"
            value={customStartFrame}
            onChange={(e) => setCustomStartFrame(Number(e.target.value) || 0)}
            min={0}
            max={project.totalFrames}
          />
        )}
      </div>

      {/* Duration Stretch Controls */}
      <div className="am-preset-section">
        <div className="am-detail-label-row">
          <label className="am-detail-label">Target Duration (Frames)</label>
          <span className="am-val-readout">
            {durationStretch}f ({(durationStretch / project.fps).toFixed(2)}s)
          </span>
        </div>
        <div className="am-stretch-controls">
          <input
            type="range"
            min={5}
            max={180}
            value={durationStretch}
            onChange={(e) => setDurationStretch(Number(e.target.value))}
            className="am-slider"
          />
          <div className="am-quick-durations">
            {[0.5, 1.0, 1.5, 2.0].map((mult) => {
              const f = Math.round(preset.durationFrames * mult);
              return (
                <button
                  key={mult}
                  type="button"
                  className={`am-mini-pill ${durationStretch === f ? 'active' : ''}`}
                  onClick={() => setDurationStretch(f)}
                >
                  {mult}x ({f}f)
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Animated Channels Summary */}
      <div className="am-preset-section">
        <label className="am-detail-label">Animated Channels</label>
        <div className="am-channels-grid">
          {properties.map((p) => (
            <div key={p.name} className="am-channel-item">
              <span className="am-channel-name">{p.name}</span>
              <span className="am-channel-count">{p.keyframes} kf</span>
            </div>
          ))}
        </div>
      </div>

      {/* Apply CTA */}
      <button
        type="button"
        className={`am-btn-apply-preset ${appliedFeedback ? 'success' : ''}`}
        disabled={!selectedLayer}
        onClick={handleApply}
        data-testid="apply-preset-btn"
      >
        {appliedFeedback ? (
          <>
            <Check size={16} />
            <span>Preset Applied!</span>
          </>
        ) : (
          <>
            <Sparkles size={16} />
            <span>Apply to {selectedLayer ? selectedLayer.name : 'Layer'}</span>
          </>
        )}
      </button>
    </div>
  );
};
