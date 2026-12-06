import React, { useState } from 'react';
import {
  EffectDefinition,
  EffectType,
  GaussianBlurEffect,
  DirectionalBlurEffect,
  DropShadowEffect,
  GlowEffect,
  ColorAdjustmentEffect,
} from '@studio/core/model/types';
import { vec2 } from '@studio/core/math/vec2';
import { Sparkles, Plus, Trash2, ChevronUp, ChevronDown, Sliders } from 'lucide-react';

export interface EffectsInspectorProps {
  effects?: EffectDefinition[];
  currentFrame: number;
  onAddEffect: (effect: EffectDefinition) => void;
  onUpdateEffect: (index: number, effect: EffectDefinition) => void;
  onRemoveEffect: (index: number) => void;
  onReorderEffects?: (fromIndex: number, toIndex: number) => void;
}

const EFFECT_DISPLAY_NAMES: Record<EffectType, string> = {
  gaussianBlur: 'Gaussian Blur',
  directionalBlur: 'Directional Blur',
  dropShadow: 'Drop Shadow',
  glow: 'Glow Effect',
  colorAdjustment: 'Color Adjustment',
};

export function createDefaultEffect(type: EffectType): EffectDefinition {
  switch (type) {
    case 'gaussianBlur':
      return {
        type: 'gaussianBlur',
        radius: { value: 12 },
      };
    case 'directionalBlur':
      return {
        type: 'directionalBlur',
        distance: { value: 16 },
        angle: { value: 0 },
      };
    case 'dropShadow':
      return {
        type: 'dropShadow',
        color: { value: '#000000' },
        blur: { value: 14 },
        offset: { value: vec2(6, 8) },
        opacity: { value: 0.7 },
      };
    case 'glow':
      return {
        type: 'glow',
        color: { value: '#00f0ff' },
        radius: { value: 20 },
        intensity: { value: 1.5 },
      };
    case 'colorAdjustment':
      return {
        type: 'colorAdjustment',
        brightness: { value: 0.1 },
        contrast: { value: 0.2 },
        saturation: { value: 0.25 },
        hueShift: { value: 0 },
      };
  }
}

export const EffectsInspector: React.FC<EffectsInspectorProps> = ({
  effects = [],
  currentFrame,
  onAddEffect,
  onUpdateEffect,
  onRemoveEffect,
  onReorderEffects,
}) => {
  const [selectedNewType, setSelectedNewType] = useState<EffectType>('gaussianBlur');

  const handleAdd = () => {
    const newEffect = createDefaultEffect(selectedNewType);
    onAddEffect(newEffect);
  };

  const handleMoveUp = (index: number) => {
    if (index > 0 && onReorderEffects) {
      onReorderEffects(index, index - 1);
    }
  };

  const handleMoveDown = (index: number) => {
    if (index < effects.length - 1 && onReorderEffects) {
      onReorderEffects(index, index + 1);
    }
  };

  return (
    <div className="am-effects-inspector" data-testid="effects-inspector">
      <div className="am-effects-header">
        <div className="am-section-title">
          <Sparkles size={13} style={{ marginRight: 6, color: 'var(--am-cyan)' }} />
          <span>Visual Effects ({effects.length})</span>
        </div>
      </div>

      {/* Add Effect Picker Bar */}
      <div className="am-add-effect-bar">
        <select
          className="am-select"
          value={selectedNewType}
          onChange={(e) => setSelectedNewType(e.target.value as EffectType)}
          aria-label="Select Effect Type"
        >
          <option value="gaussianBlur">Gaussian Blur</option>
          <option value="directionalBlur">Directional Blur</option>
          <option value="dropShadow">Drop Shadow</option>
          <option value="glow">Glow</option>
          <option value="colorAdjustment">Color Adjustment</option>
        </select>

        <button
          className="am-btn-mini am-btn-add-effect"
          onClick={handleAdd}
          title="Add Effect to Layer"
        >
          <Plus size={14} style={{ marginRight: 4 }} />
          <span>Add</span>
        </button>
      </div>

      {/* Effects Stack */}
      {effects.length === 0 ? (
        <div className="am-effects-empty">
          <Sliders size={20} style={{ opacity: 0.3, marginBottom: 4 }} />
          <span>No visual effects applied</span>
        </div>
      ) : (
        <div className="am-effects-list">
          {effects.map((effect, idx) => (
            <div key={`${effect.type}-${idx}`} className="am-effect-card" data-testid={`effect-card-${idx}`}>
              {/* Effect Card Header */}
              <div className="am-effect-header">
                <div className="am-effect-title-group">
                  <span className="am-effect-badge">{idx + 1}</span>
                  <span className="am-effect-name">{EFFECT_DISPLAY_NAMES[effect.type]}</span>
                </div>

                <div className="am-effect-actions">
                  {onReorderEffects && (
                    <>
                      <button
                        className="am-btn-mini"
                        disabled={idx === 0}
                        onClick={() => handleMoveUp(idx)}
                        title="Move Effect Up"
                      >
                        <ChevronUp size={13} />
                      </button>
                      <button
                        className="am-btn-mini"
                        disabled={idx === effects.length - 1}
                        onClick={() => handleMoveDown(idx)}
                        title="Move Effect Down"
                      >
                        <ChevronDown size={13} />
                      </button>
                    </>
                  )}
                  <button
                    className="am-btn-mini am-btn-danger"
                    onClick={() => onRemoveEffect(idx)}
                    title="Remove Effect"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>

              {/* Effect Specific Parameters */}
              <div className="am-effect-params">
                {effect.type === 'gaussianBlur' && (
                  <div className="am-param-row">
                    <label>
                      <span className="am-param-kf-icon" title={`Frame ${currentFrame}`} />
                      Radius
                    </label>
                    <div className="am-slider-input-group">
                      <input
                        type="range"
                        min="0"
                        max="100"
                        step="1"
                        value={(effect as GaussianBlurEffect).radius.value}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value);
                          onUpdateEffect(idx, {
                            ...effect,
                            radius: { ...effect.radius, value: val },
                          });
                        }}
                      />
                      <input
                        type="number"
                        className="am-num-input"
                        value={(effect as GaussianBlurEffect).radius.value}
                        onChange={(e) => {
                          const val = Math.max(0, parseFloat(e.target.value) || 0);
                          onUpdateEffect(idx, {
                            ...effect,
                            radius: { ...effect.radius, value: val },
                          });
                        }}
                      />
                      <span className="am-unit">px</span>
                    </div>
                  </div>
                )}

                {effect.type === 'directionalBlur' && (
                  <>
                    <div className="am-param-row">
                      <label>
                        <span className="am-param-kf-icon" />
                        Distance
                      </label>
                      <div className="am-slider-input-group">
                        <input
                          type="range"
                          min="0"
                          max="100"
                          step="1"
                          value={(effect as DirectionalBlurEffect).distance.value}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            onUpdateEffect(idx, {
                              ...effect,
                              distance: { ...effect.distance, value: val },
                            });
                          }}
                        />
                        <input
                          type="number"
                          className="am-num-input"
                          value={(effect as DirectionalBlurEffect).distance.value}
                          onChange={(e) => {
                            const val = Math.max(0, parseFloat(e.target.value) || 0);
                            onUpdateEffect(idx, {
                              ...effect,
                              distance: { ...effect.distance, value: val },
                            });
                          }}
                        />
                        <span className="am-unit">px</span>
                      </div>
                    </div>

                    <div className="am-param-row">
                      <label>
                        <span className="am-param-kf-icon" />
                        Angle
                      </label>
                      <div className="am-slider-input-group">
                        <input
                          type="range"
                          min="0"
                          max="360"
                          step="1"
                          value={Math.round((((effect as DirectionalBlurEffect).angle.value * 180) / Math.PI) % 360)}
                          onChange={(e) => {
                            const deg = parseFloat(e.target.value);
                            const rad = (deg * Math.PI) / 180;
                            onUpdateEffect(idx, {
                              ...effect,
                              angle: { ...effect.angle, value: rad },
                            });
                          }}
                        />
                        <input
                          type="number"
                          className="am-num-input"
                          value={Math.round((((effect as DirectionalBlurEffect).angle.value * 180) / Math.PI) % 360)}
                          onChange={(e) => {
                            const deg = parseFloat(e.target.value) || 0;
                            const rad = (deg * Math.PI) / 180;
                            onUpdateEffect(idx, {
                              ...effect,
                              angle: { ...effect.angle, value: rad },
                            });
                          }}
                        />
                        <span className="am-unit">°</span>
                      </div>
                    </div>
                  </>
                )}

                {effect.type === 'dropShadow' && (
                  <>
                    <div className="am-param-row">
                      <label>Color</label>
                      <div className="am-color-input-group">
                        <input
                          type="color"
                          value={(effect as DropShadowEffect).color.value}
                          onChange={(e) => {
                            onUpdateEffect(idx, {
                              ...effect,
                              color: { ...effect.color, value: e.target.value },
                            });
                          }}
                        />
                        <span className="am-color-hex">{(effect as DropShadowEffect).color.value}</span>
                      </div>
                    </div>

                    <div className="am-param-row">
                      <label>Blur</label>
                      <div className="am-slider-input-group">
                        <input
                          type="range"
                          min="0"
                          max="60"
                          step="1"
                          value={(effect as DropShadowEffect).blur.value}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            onUpdateEffect(idx, {
                              ...effect,
                              blur: { ...effect.blur, value: val },
                            });
                          }}
                        />
                        <span className="am-val-text">{(effect as DropShadowEffect).blur.value}px</span>
                      </div>
                    </div>

                    <div className="am-param-row">
                      <label>Offset X/Y</label>
                      <div className="am-dual-input-group">
                        <input
                          type="number"
                          className="am-num-input"
                          title="Offset X"
                          value={(effect as DropShadowEffect).offset.value.x}
                          onChange={(e) => {
                            const cur = (effect as DropShadowEffect).offset.value;
                            const x = parseFloat(e.target.value) || 0;
                            onUpdateEffect(idx, {
                              ...effect,
                              offset: { ...effect.offset, value: vec2(x, cur.y) },
                            });
                          }}
                        />
                        <input
                          type="number"
                          className="am-num-input"
                          title="Offset Y"
                          value={(effect as DropShadowEffect).offset.value.y}
                          onChange={(e) => {
                            const cur = (effect as DropShadowEffect).offset.value;
                            const y = parseFloat(e.target.value) || 0;
                            onUpdateEffect(idx, {
                              ...effect,
                              offset: { ...effect.offset, value: vec2(cur.x, y) },
                            });
                          }}
                        />
                        <span className="am-unit">px</span>
                      </div>
                    </div>

                    <div className="am-param-row">
                      <label>Opacity</label>
                      <div className="am-slider-input-group">
                        <input
                          type="range"
                          min="0"
                          max="1"
                          step="0.05"
                          value={(effect as DropShadowEffect).opacity.value}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            onUpdateEffect(idx, {
                              ...effect,
                              opacity: { ...effect.opacity, value: val },
                            });
                          }}
                        />
                        <span className="am-val-text">
                          {Math.round((effect as DropShadowEffect).opacity.value * 100)}%
                        </span>
                      </div>
                    </div>
                  </>
                )}

                {effect.type === 'glow' && (
                  <>
                    <div className="am-param-row">
                      <label>Color</label>
                      <div className="am-color-input-group">
                        <input
                          type="color"
                          value={(effect as GlowEffect).color.value}
                          onChange={(e) => {
                            onUpdateEffect(idx, {
                              ...effect,
                              color: { ...effect.color, value: e.target.value },
                            });
                          }}
                        />
                        <span className="am-color-hex">{(effect as GlowEffect).color.value}</span>
                      </div>
                    </div>

                    <div className="am-param-row">
                      <label>Radius</label>
                      <div className="am-slider-input-group">
                        <input
                          type="range"
                          min="0"
                          max="80"
                          step="1"
                          value={(effect as GlowEffect).radius.value}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            onUpdateEffect(idx, {
                              ...effect,
                              radius: { ...effect.radius, value: val },
                            });
                          }}
                        />
                        <span className="am-val-text">{(effect as GlowEffect).radius.value}px</span>
                      </div>
                    </div>

                    <div className="am-param-row">
                      <label>Intensity</label>
                      <div className="am-slider-input-group">
                        <input
                          type="range"
                          min="0"
                          max="5"
                          step="0.1"
                          value={(effect as GlowEffect).intensity.value}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            onUpdateEffect(idx, {
                              ...effect,
                              intensity: { ...effect.intensity, value: val },
                            });
                          }}
                        />
                        <span className="am-val-text">
                          {(effect as GlowEffect).intensity.value.toFixed(1)}x
                        </span>
                      </div>
                    </div>
                  </>
                )}

                {effect.type === 'colorAdjustment' && (
                  <>
                    <div className="am-param-row">
                      <label>Brightness</label>
                      <div className="am-slider-input-group">
                        <input
                          type="range"
                          min="-1"
                          max="1"
                          step="0.05"
                          value={(effect as ColorAdjustmentEffect).brightness.value}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            onUpdateEffect(idx, {
                              ...effect,
                              brightness: { ...effect.brightness, value: val },
                            });
                          }}
                        />
                        <span className="am-val-text">
                          {(effect as ColorAdjustmentEffect).brightness.value >= 0 ? '+' : ''}
                          {(effect as ColorAdjustmentEffect).brightness.value.toFixed(2)}
                        </span>
                      </div>
                    </div>

                    <div className="am-param-row">
                      <label>Contrast</label>
                      <div className="am-slider-input-group">
                        <input
                          type="range"
                          min="-1"
                          max="1"
                          step="0.05"
                          value={(effect as ColorAdjustmentEffect).contrast.value}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            onUpdateEffect(idx, {
                              ...effect,
                              contrast: { ...effect.contrast, value: val },
                            });
                          }}
                        />
                        <span className="am-val-text">
                          {(effect as ColorAdjustmentEffect).contrast.value >= 0 ? '+' : ''}
                          {(effect as ColorAdjustmentEffect).contrast.value.toFixed(2)}
                        </span>
                      </div>
                    </div>

                    <div className="am-param-row">
                      <label>Saturation</label>
                      <div className="am-slider-input-group">
                        <input
                          type="range"
                          min="-1"
                          max="3"
                          step="0.1"
                          value={(effect as ColorAdjustmentEffect).saturation.value}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            onUpdateEffect(idx, {
                              ...effect,
                              saturation: { ...effect.saturation, value: val },
                            });
                          }}
                        />
                        <span className="am-val-text">
                          {(effect as ColorAdjustmentEffect).saturation.value.toFixed(2)}
                        </span>
                      </div>
                    </div>

                    <div className="am-param-row">
                      <label>Hue Shift</label>
                      <div className="am-slider-input-group">
                        <input
                          type="range"
                          min="-3.14"
                          max="3.14"
                          step="0.05"
                          value={(effect as ColorAdjustmentEffect).hueShift.value}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            onUpdateEffect(idx, {
                              ...effect,
                              hueShift: { ...effect.hueShift, value: val },
                            });
                          }}
                        />
                        <span className="am-val-text">
                          {Math.round((((effect as ColorAdjustmentEffect).hueShift.value * 180) / Math.PI)) % 360}°
                        </span>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
