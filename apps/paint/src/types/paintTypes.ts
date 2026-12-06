export type ToolId =
  | 'brush'
  | 'eraser'
  | 'smudge'
  | 'fill'
  | 'eyedropper'
  | 'vectorEraser'
  | 'lasso'
  | 'transform'
  | 'quickShape'
  | 'ruler';

export type PanelId =
  | 'brush'
  | 'color'
  | 'layers'
  | 'subview'
  | 'mannequin3d'
  | 'filters'
  | 'export'
  | null;

export interface CanvasPreset {
  id: string;
  name: string;
  width: number;
  height: number;
  dpi: number;
  category: 'illustration' | 'comic' | 'animation' | 'tablet';
}

export interface PaintProjectMeta {
  id: string;
  title: string;
  width: number;
  height: number;
  dpi: number;
  updatedAt: number;
  thumbnailDataUrl?: string;
}
