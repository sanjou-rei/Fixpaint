import React from 'react';
import type { BrushPreset } from '../../types/brushEngineTypes';
import { BezierCurvePad } from '../ui/BezierCurvePad';
import { Slider } from '../ui/Slider';
import { Toggle } from '../ui/Toggle';

export interface BrushParamEditorProps {
  preset: BrushPreset;
  onChangePatch: (patch: Partial<BrushPreset>) => void;
}

export const BrushParamEditor: React.FC<BrushParamEditorProps> = ({ preset, onChangePatch }) => {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <Slider
        label="Spacing"
        min={0.01}
        max={1}
        step={0.01}
        value={Number(preset.spacing.toFixed(2))}
        onChange={(spacing) => onChangePatch({ spacing })}
      />
      <Slider
        label="Scatter"
        min={0}
        max={1}
        step={0.01}
        value={Number(preset.scatter.toFixed(2))}
        onChange={(scatter) => onChangePatch({ scatter })}
      />
      <Slider
        label="Wet Mix"
        min={0}
        max={1}
        step={0.01}
        value={Number(preset.wetMix.toFixed(2))}
        onChange={(wetMix) => onChangePatch({ wetMix })}
      />
      <Slider
        label="Stabilizer"
        min={0}
        max={10}
        step={1}
        value={Math.round(preset.stabilizer.level)}
        onChange={(level) =>
          onChangePatch({
            stabilizer: { ...preset.stabilizer, level },
          })
        }
      />
      <Toggle
        label="Tilt Shading"
        description="Modulate stamp width and angle with stylus tilt"
        checked={preset.tiltShading}
        onChange={(tiltShading) => onChangePatch({ tiltShading })}
      />
      <BezierCurvePad
        value={preset.pressureCurve}
        onChange={(pressureCurve) => onChangePatch({ pressureCurve })}
      />
    </div>
  );
};
