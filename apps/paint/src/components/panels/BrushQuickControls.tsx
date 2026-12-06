import React, { useRef, useState } from 'react';
import { DESIGN_TOKENS } from '../../data/designTokens';
import type { AbrBrushTip, BrushPreset } from '../../types/brushEngineTypes';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Slider } from '../ui/Slider';
import { Toggle } from '../ui/Toggle';

export interface BrushQuickControlsProps {
  presets: ReadonlyArray<BrushPreset>;
  activePreset: BrushPreset;
  forceFadeStartPct: number;
  forceFadeEndPct: number;
  quickShapeEnabled: boolean;
  importedTipsCount: number;
  onSelectPreset: (presetId: string) => void;
  onChangeForceFadeStart: (pct: number) => void;
  onChangeForceFadeEnd: (pct: number) => void;
  onToggleQuickShape: (next: boolean) => void;
  onImportAbrFile: (buffer: ArrayBuffer) => AbrBrushTip[];
}

export const BrushQuickControls: React.FC<BrushQuickControlsProps> = ({
  presets,
  activePreset,
  forceFadeStartPct,
  forceFadeEndPct,
  quickShapeEnabled,
  importedTipsCount,
  onSelectPreset,
  onChangeForceFadeStart,
  onChangeForceFadeEnd,
  onToggleQuickShape,
  onImportAbrFile,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [importStatus, setImportStatus] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buffer = await file.arrayBuffer();
      const tips = onImportAbrFile(buffer);
      setImportStatus(`Loaded ${tips.length} tip(s) from ${file.name}`);
    } catch (err) {
      setImportStatus(err instanceof Error ? err.message : 'Failed to parse .abr file');
    }
    e.target.value = '';
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
        {presets.map((preset) => (
          <Button
            key={preset.id}
            size="sm"
            variant={preset.id === activePreset.id ? 'primary' : 'secondary'}
            onClick={() => onSelectPreset(preset.id)}
          >
            {preset.name}
          </Button>
        ))}
      </div>

      <Slider
        label="ibis Force Fade Start"
        min={0}
        max={50}
        value={forceFadeStartPct}
        unit="%"
        onChange={onChangeForceFadeStart}
      />
      <Slider
        label="ibis Force Fade End"
        min={0}
        max={50}
        value={forceFadeEndPct}
        unit="%"
        onChange={onChangeForceFadeEnd}
      />
      <Toggle
        label="GoPaint QuickShape (450ms hold)"
        description="Hold stylus still at stroke end to snap line, ellipse, or polygon"
        checked={quickShapeEnabled}
        onChange={onToggleQuickShape}
      />

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          paddingTop: '4px',
        }}
      >
        <input
          ref={fileRef}
          type="file"
          accept=".abr"
          style={{ display: 'none' }}
          onChange={handleFileChange}
        />
        <Button variant="secondary" size="sm" onClick={() => fileRef.current?.click()}>
          Import .ABR Brushes
        </Button>
        <Badge variant="neutral" mono>
          Tips: {importedTipsCount}
        </Badge>
      </div>
      {importStatus && (
        <span style={{ fontSize: DESIGN_TOKENS.typography.xs, color: DESIGN_TOKENS.colors.accent }}>
          {importStatus}
        </span>
      )}
    </div>
  );
};
