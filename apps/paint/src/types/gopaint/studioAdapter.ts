import type { ReactNode } from 'react';
import type { HsvColor, LayerItem, LeftTool } from './studio';

export interface StudioEngineAdapter {
  canvasSlot?: ReactNode;
  externalLayers?: LayerItem[];
  externalActiveLayerId?: string;
  onSelectLayer?: (id: string) => void;
  onAddLayer?: () => void;
  onDuplicateLayer?: (id: string) => void;
  onDeleteLayer?: (id: string) => void;
  onUpdateLayer?: (id: string, patch: Partial<LayerItem>) => void;
  onClearLayer?: (id: string) => void;
  onMergeLayerDown?: (id: string) => void;
  onToggleBackground?: (visible?: boolean) => void;
  onChangeBackgroundHex?: (hex: string) => void;
  onToolChange?: (tool: LeftTool) => void;
  onBrushSizeChange?: (size: number) => void;
  onBrushOpacityChange?: (opacity: number) => void;
  onColorChange?: (hex: string, hsv: HsvColor) => void;
  onUndo?: () => void;
  onRedo?: () => void;
  onOpen3DStudio?: () => void;
  onOpenBrushEditor?: () => void;
  onToggleBrushLibrary?: () => void;
  onCloseBrushLibrary?: () => void;
  onOpenExportModal?: (format?: string) => void;
  onBackToGallery?: () => void;
}
