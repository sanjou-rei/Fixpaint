import React from 'react';
import {
  LayerDefinition,
  ProjectDefinition,
  BlendMode,
  MatteDefinition,
  MatteType,
  EffectDefinition,
} from '@studio/core/model/types';
import { evaluateTransform } from '@studio/core/animation/interpolator';
import { Sliders, Sparkles, Palette, Activity, Layers } from 'lucide-react';
import { CurveEditor } from './CurveEditor';
import { EffectsInspector } from './EffectsInspector';

export interface InspectorProps {
  layer: LayerDefinition | null;
  project: ProjectDefinition;
  currentFrame: number;
  onUpdateLayerStyle?: (layerId: string, fill: string, stroke: string, strokeWidth: number) => void;
  onUpdateLayerBlendMode?: (layerId: string, blendMode: BlendMode) => void;
  onUpdateLayerMatte?: (layerId: string, matte: MatteDefinition) => void;
  onUpdateLayerEffects?: (layerId: string, effects: EffectDefinition[]) => void;
}

export const BLEND_MODES: { value: BlendMode; label: string; group: string }[] = [
  { value: 'normal', label: 'Normal (Source-Over)', group: 'Standard' },
  { value: 'multiply', label: 'Multiply', group: 'Darken' },
  { value: 'darken', label: 'Darken', group: 'Darken' },
  { value: 'color-burn', label: 'Color Burn', group: 'Darken' },
  { value: 'screen', label: 'Screen', group: 'Lighten' },
  { value: 'lighten', label: 'Lighten', group: 'Lighten' },
  { value: 'color-dodge', label: 'Color Dodge', group: 'Lighten' },
  { value: 'overlay', label: 'Overlay', group: 'Contrast' },
  { value: 'hard-light', label: 'Hard Light', group: 'Contrast' },
  { value: 'soft-light', label: 'Soft Light', group: 'Contrast' },
  { value: 'difference', label: 'Difference', group: 'Inversion' },
  { value: 'exclusion', label: 'Exclusion', group: 'Inversion' },
];

export const MATTE_TYPES: { value: MatteType; label: string }[] = [
  { value: 'none', label: 'None (Disabled)' },
  { value: 'alpha', label: 'Alpha Matte' },
  { value: 'alpha-inverted', label: 'Inverted Alpha Matte' },
  { value: 'luma', label: 'Luma Matte (Rec. 601)' },
  { value: 'luma-inverted', label: 'Inverted Luma Matte' },
];

export const Inspector: React.FC<InspectorProps> = ({
  layer,
  project,
  currentFrame,
  onUpdateLayerStyle,
  onUpdateLayerBlendMode,
  onUpdateLayerMatte,
  onUpdateLayerEffects,
}) => {
  if (!layer) {
    return (
      <div className="am-inspector-panel empty" data-testid="inspector-empty">
        <div className="am-inspector-empty-text">
          <Sliders size={28} style={{ opacity: 0.3, marginBottom: 8 }} />
          <span>Select a layer to inspect properties</span>
        </div>
      </div>
    );
  }

  const resolved = evaluateTransform(layer.transform, currentFrame);

  // Determine active easing curve on position or scale if at/between keyframes
  const posKfs = layer.transform.position.keyframes ?? [];
  let activeEasing = posKfs.length > 1 && posKfs[1].easing ? posKfs[1].easing : null;
  for (let i = 0; i < posKfs.length - 1; i++) {
    if (currentFrame >= posKfs[i].frame && currentFrame <= posKfs[i + 1].frame) {
      activeEasing = posKfs[i + 1].easing ?? null;
      break;
    }
  }

  // Draw interactive cubic Bezier curve editor
  const renderCurvePreview = () => {
    if (!activeEasing || activeEasing.type !== 'cubicBezier' || !activeEasing.params) {
      return (
        <div className="am-curve-box">
          <CurveEditor
            initialP1={[0.42, 0.0]}
            initialP2={[0.58, 1.0]}
            onChange={(p1, p2) => {
              if (activeEasing && activeEasing.params) {
                activeEasing.params = [p1[0], p1[1], p2[0], p2[1]];
              }
            }}
          />
          <div className="am-curve-linear" style={{ marginTop: 6 }}>
            <span>Linear / Default Interpolation</span>
          </div>
        </div>
      );
    }

    const [x1, y1, x2, y2] = activeEasing.params;

    return (
      <div className="am-curve-box">
        <CurveEditor
          initialP1={[x1, y1]}
          initialP2={[x2, y2]}
          onChange={(newP1, newP2) => {
            if (activeEasing && activeEasing.params) {
              activeEasing.params = [newP1[0], newP1[1], newP2[0], newP2[1]];
            }
          }}
        />
        <div className="am-curve-params" style={{ marginTop: 8 }}>
          <span>P1: [{x1.toFixed(2)}, {y1.toFixed(2)}]</span>
          <span>P2: [{x2.toFixed(2)}, {y2.toFixed(2)}]</span>
        </div>
      </div>
    );
  };

  const currentBlendMode = (layer.blendMode as BlendMode) ?? 'normal';
  const currentMatte: MatteDefinition = layer.matte ?? { type: 'none' };
  const candidateMaskLayers = project.layers.filter((l) => l.id !== layer.id);

  // Effects handling
  const effects = layer.effects ?? [];

  const handleAddEffect = (newEffect: EffectDefinition) => {
    if (onUpdateLayerEffects) {
      onUpdateLayerEffects(layer.id, [...effects, newEffect]);
    }
  };

  const handleUpdateEffect = (index: number, updated: EffectDefinition) => {
    if (onUpdateLayerEffects) {
      const next = effects.map((e, i) => (i === index ? updated : e));
      onUpdateLayerEffects(layer.id, next);
    }
  };

  const handleRemoveEffect = (index: number) => {
    if (onUpdateLayerEffects) {
      const next = effects.filter((_, i) => i !== index);
      onUpdateLayerEffects(layer.id, next);
    }
  };

  const handleReorderEffects = (fromIndex: number, toIndex: number) => {
    if (onUpdateLayerEffects) {
      const next = [...effects];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      onUpdateLayerEffects(layer.id, next);
    }
  };

  return (
    <div className="am-inspector-panel" data-testid="inspector-panel">
      <div className="am-inspector-header">
        <Sparkles size={16} className="am-inspector-title-icon" />
        <h3>{layer.name}</h3>
        <span className="am-layer-badge">{layer.shape?.type ?? layer.type}</span>
      </div>

      {/* Transform Section */}
      <div className="am-inspector-section">
        <div className="am-section-title">
          <Sliders size={13} style={{ marginRight: 6 }} />
          <span>Live Transform (Frame {currentFrame})</span>
        </div>

        <div className="am-prop-grid">
          <div className="am-prop-field">
            <label>X Position</label>
            <input type="text" readOnly value={resolved.position.x.toFixed(1)} />
          </div>
          <div className="am-prop-field">
            <label>Y Position</label>
            <input type="text" readOnly value={resolved.position.y.toFixed(1)} />
          </div>
          <div className="am-prop-field">
            <label>Scale X</label>
            <input type="text" readOnly value={`${(resolved.scale.x * 100).toFixed(0)}%`} />
          </div>
          <div className="am-prop-field">
            <label>Scale Y</label>
            <input type="text" readOnly value={`${(resolved.scale.y * 100).toFixed(0)}%`} />
          </div>
          <div className="am-prop-field">
            <label>Rotation</label>
            <input
              type="text"
              readOnly
              value={`${(((resolved.rotation * 180) / Math.PI) % 360).toFixed(1)}°`}
            />
          </div>
          <div className="am-prop-field">
            <label>Opacity</label>
            <input type="text" readOnly value={`${(resolved.opacity * 100).toFixed(0)}%`} />
          </div>
        </div>
      </div>

      {/* Easing Curve Graph Section */}
      <div className="am-inspector-section">
        <div className="am-section-title">
          <Activity size={13} style={{ marginRight: 6 }} />
          <span>Interpolation Curve</span>
        </div>
        {renderCurvePreview()}
      </div>

      {/* Style & Geometry Section */}
      <div className="am-inspector-section">
        <div className="am-section-title">
          <Palette size={13} style={{ marginRight: 6 }} />
          <span>Style & Appearance</span>
        </div>

        <div className="am-style-controls">
          <div className="am-style-row">
            <label>Fill</label>
            <div className="am-color-input-group">
              <input
                type="color"
                value={layer.style.fill ?? '#000000'}
                onChange={(e) => {
                  if (onUpdateLayerStyle) {
                    onUpdateLayerStyle(
                      layer.id,
                      e.target.value,
                      layer.style.stroke ?? '#ffffff',
                      layer.style.strokeWidth
                    );
                  }
                }}
              />
              <span className="am-color-hex">{layer.style.fill ?? 'None'}</span>
            </div>
          </div>

          <div className="am-style-row">
            <label>Stroke</label>
            <div className="am-color-input-group">
              <input
                type="color"
                value={layer.style.stroke ?? '#ffffff'}
                onChange={(e) => {
                  if (onUpdateLayerStyle) {
                    onUpdateLayerStyle(
                      layer.id,
                      layer.style.fill ?? '#000000',
                      e.target.value,
                      layer.style.strokeWidth
                    );
                  }
                }}
              />
              <span className="am-color-hex">{layer.style.stroke ?? 'None'}</span>
            </div>
          </div>

          <div className="am-style-row">
            <label>Width</label>
            <span className="am-style-val">{layer.style.strokeWidth} px</span>
          </div>
        </div>
      </div>

      {/* Compositing & Blending Section (R2 / R4) */}
      <div className="am-inspector-section" data-testid="compositing-section">
        <div className="am-section-title">
          <Layers size={13} style={{ marginRight: 6, color: 'var(--am-cyan)' }} />
          <span>Compositing & Blending</span>
        </div>

        <div className="am-style-controls">
          {/* Blend Mode Row */}
          <div className="am-style-row">
            <label htmlFor="am-blend-mode-select">Blend Mode</label>
            <select
              id="am-blend-mode-select"
              className="am-select"
              value={currentBlendMode}
              onChange={(e) => {
                if (onUpdateLayerBlendMode) {
                  onUpdateLayerBlendMode(layer.id, e.target.value as BlendMode);
                }
              }}
              aria-label="Layer Blend Mode"
            >
              <optgroup label="Standard">
                <option value="normal">Normal (Source-Over)</option>
              </optgroup>
              <optgroup label="Darken">
                <option value="multiply">Multiply</option>
                <option value="darken">Darken</option>
                <option value="color-burn">Color Burn</option>
              </optgroup>
              <optgroup label="Lighten">
                <option value="screen">Screen</option>
                <option value="lighten">Lighten</option>
                <option value="color-dodge">Color Dodge</option>
              </optgroup>
              <optgroup label="Contrast">
                <option value="overlay">Overlay</option>
                <option value="hard-light">Hard Light</option>
                <option value="soft-light">Soft Light</option>
              </optgroup>
              <optgroup label="Inversion">
                <option value="difference">Difference</option>
                <option value="exclusion">Exclusion</option>
              </optgroup>
            </select>
          </div>

          {/* Matte Masking Mode Row */}
          <div className="am-style-row">
            <label htmlFor="am-matte-type-select">Matte Mask</label>
            <select
              id="am-matte-type-select"
              className="am-select"
              value={currentMatte.type}
              onChange={(e) => {
                const nextType = e.target.value as MatteType;
                if (onUpdateLayerMatte) {
                  onUpdateLayerMatte(layer.id, {
                    type: nextType,
                    matteLayerId: currentMatte.matteLayerId ?? candidateMaskLayers[0]?.id,
                  });
                }
              }}
              aria-label="Matte Masking Type"
            >
              {MATTE_TYPES.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          {/* Mask Target Layer Row (when matte is active) */}
          {currentMatte.type !== 'none' && (
            <div className="am-style-row" data-testid="matte-target-row">
              <label htmlFor="am-matte-target-select">Mask Layer</label>
              <select
                id="am-matte-target-select"
                className="am-select"
                value={currentMatte.matteLayerId ?? ''}
                disabled={candidateMaskLayers.length === 0}
                onChange={(e) => {
                  if (onUpdateLayerMatte) {
                    onUpdateLayerMatte(layer.id, {
                      ...currentMatte,
                      matteLayerId: e.target.value,
                    });
                  }
                }}
                aria-label="Matte Mask Target Layer"
              >
                {candidateMaskLayers.length === 0 ? (
                  <option value="">No other layers available</option>
                ) : (
                  candidateMaskLayers.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name} ({l.shape?.type ?? l.type})
                    </option>
                  ))
                )}
              </select>
            </div>
          )}
        </div>
      </div>

      {/* Effects Inspector Section (R1 / R4) */}
      <div className="am-inspector-section" data-testid="effects-section">
        <EffectsInspector
          effects={effects}
          currentFrame={currentFrame}
          onAddEffect={handleAddEffect}
          onUpdateEffect={handleUpdateEffect}
          onRemoveEffect={handleRemoveEffect}
          onReorderEffects={handleReorderEffects}
        />
      </div>
    </div>
  );
};
