import React from 'react';
import type { LayerCompositor } from '../../services/layerCompositorService';
import type { LayerStack } from '../../services/layerStackService';
import type { AbrBrushTip, BrushPreset } from '../../types/brushEngineTypes';
import type { PanelId } from '../../types/paintTypes';
import { BrushStudioPanel } from './BrushStudioPanel';
import { ColorHarmonyPanel } from './ColorHarmonyPanel';
import { LayerDrawerPanel } from './LayerDrawerPanel';

export interface StudioPanelHostProps {
  activePanel: Exclude<PanelId, null>;
  brush: {
    presets: ReadonlyArray<BrushPreset>;
    activePreset: BrushPreset;
    importedTipsCount: number;
    onSelectPreset: (id: string) => void;
    onOpenFullEditor: () => void;
    onImportAbrFile: (buf: ArrayBuffer) => AbrBrushTip[];
    onImportPresetJson: (preset: BrushPreset) => void;
  };
  color: {
    activeColor: string;
    recentColors: string[];
    onChangeColor: (hex: string) => void;
    onColorDropCommit: (hex: string) => void;
  };
  layers: {
    layerStack: LayerStack;
    compositor?: LayerCompositor;
    backgroundVisible?: boolean;
    canvasFillHex?: string;
    onToggleBackground?: () => void;
    onChangeBackgroundHex?: (hex: string) => void;
    onDuplicateLayer?: (id: string) => void;
    onClearLayer?: (id: string) => void;
    onMergeDown?: (id: string) => void;
  };
}

export const StudioPanelHost: React.FC<StudioPanelHostProps> = ({ activePanel, brush, color, layers }) => {
  if (activePanel === 'brush') {
    return (
      <BrushStudioPanel
        presets={brush.presets}
        activePreset={brush.activePreset}
        importedTipsCount={brush.importedTipsCount}
        onSelectPreset={brush.onSelectPreset}
        onOpenFullEditor={brush.onOpenFullEditor}
        onImportAbrFile={brush.onImportAbrFile}
        onImportPresetJson={brush.onImportPresetJson}
      />
    );
  }
  if (activePanel === 'color') {
    return (
      <ColorHarmonyPanel
        activeColor={color.activeColor}
        recentColors={color.recentColors}
        onChangeColor={color.onChangeColor}
        onColorDropCommit={color.onColorDropCommit}
      />
    );
  }
  if (activePanel === 'layers') {
    return (
      <LayerDrawerPanel
        layerStack={layers.layerStack}
        compositor={layers.compositor}
        backgroundVisible={layers.backgroundVisible}
        canvasFillHex={layers.canvasFillHex}
        onToggleBackground={layers.onToggleBackground}
        onChangeBackgroundHex={layers.onChangeBackgroundHex}
        onDuplicateLayer={layers.onDuplicateLayer}
        onClearLayer={layers.onClearLayer}
        onMergeDown={layers.onMergeDown}
      />
    );
  }
  return null;
};
