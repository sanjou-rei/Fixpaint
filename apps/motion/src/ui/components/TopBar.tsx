import React, { useRef } from 'react';
import { ProjectDefinition } from '@studio/core/model/types';
import {
  Film,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Sparkles,
  Camera,
  Upload,
  FileCode,
  FileJson,
  Download,
} from 'lucide-react';
import { exportProjectAsJson, exportProjectAsXml, importProjectFromFile } from '../services/projectIo';

export interface TopBarProps {
  project: ProjectDefinition;
  zoom: number;
  onZoomChange: (zoom: number) => void;
  onResetZoom: () => void;
  isPresetBrowserOpen: boolean;
  onTogglePresetBrowser: () => void;
  isCameraInspectorActive: boolean;
  onToggleCameraInspector: () => void;
  onOpenExportModal: () => void;
  onImportProject: (importedProject: ProjectDefinition) => void;
  onNotification: (type: 'success' | 'error', message: string) => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  project,
  zoom,
  onZoomChange,
  onResetZoom,
  isPresetBrowserOpen,
  onTogglePresetBrowser,
  isCameraInspectorActive,
  onToggleCameraInspector,
  onOpenExportModal,
  onImportProject,
  onNotification,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const imported = await importProjectFromFile(file);
      onImportProject(imported);
      onNotification('success', `Imported "${imported.title}" (${imported.layers.length} layers)`);
    } catch (err) {
      onNotification('error', (err as Error).message);
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleExportJsonClick = () => {
    try {
      exportProjectAsJson(project);
      onNotification('success', 'Project exported to JSON (.am.json)');
    } catch (err) {
      onNotification('error', `Failed to export JSON: ${(err as Error).message}`);
    }
  };

  const handleExportXmlClick = () => {
    try {
      exportProjectAsXml(project);
      onNotification('success', 'Project exported to XML (.am.xml)');
    } catch (err) {
      onNotification('error', `Failed to export XML: ${(err as Error).message}`);
    }
  };

  return (
    <header className="am-top-bar" data-testid="top-bar">
      {/* Brand & Project Info */}
      <div className="am-brand-group">
        <div className="am-brand-badge">
          <Film size={18} className="am-brand-icon" />
          <span className="am-brand-title">Alight Motion</span>
          <span className="am-brand-sub">REPLICA</span>
        </div>
        <div className="am-project-meta">
          <span className="am-project-name">{project.title}</span>
          <span className="am-tag">{project.width} × {project.height}</span>
          <span className="am-tag">{project.fps} FPS</span>
          <span className="am-tag session-tag">Session 4 3D & Export</span>
        </div>
      </div>

      {/* Action Groups */}
      <div className="am-top-actions">
        {/* Workspace Panels: Presets & Camera */}
        <div className="am-btn-group">
          <button
            type="button"
            className={`am-top-btn ${isPresetBrowserOpen ? 'active' : ''}`}
            onClick={onTogglePresetBrowser}
            title="Open Motion Preset Library"
            data-testid="toggle-preset-browser"
          >
            <Sparkles size={14} />
            <span>Presets</span>
          </button>

          <button
            type="button"
            className={`am-top-btn ${isCameraInspectorActive ? 'active' : ''}`}
            onClick={onToggleCameraInspector}
            title="Toggle 3D Camera Controls"
            data-testid="toggle-camera-inspector"
          >
            <Camera size={14} />
            <span>Camera 3D</span>
          </button>
        </div>

        {/* Viewport Zoom */}
        <div className="am-zoom-controls">
          <button
            type="button"
            className="am-btn-mini"
            onClick={() => onZoomChange(Math.max(0.2, zoom - 0.05))}
            title="Zoom Out"
          >
            <ZoomOut size={14} />
          </button>
          <span className="am-zoom-label">{(zoom * 100).toFixed(0)}%</span>
          <button
            type="button"
            className="am-btn-mini"
            onClick={() => onZoomChange(Math.min(1.5, zoom + 0.05))}
            title="Zoom In"
          >
            <ZoomIn size={14} />
          </button>
          <button
            type="button"
            className="am-btn-mini"
            onClick={onResetZoom}
            title="Fit to Screen"
          >
            <Maximize2 size={14} />
          </button>
        </div>

        {/* Project I/O Actions */}
        <div className="am-btn-group">
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            accept=".json,.xml,.am.json,.am.xml,application/json,text/xml"
            style={{ display: 'none' }}
            data-testid="project-file-input"
          />
          <button
            type="button"
            className="am-top-btn"
            onClick={() => fileInputRef.current?.click()}
            title="Import Project from JSON or XML"
            data-testid="import-project-btn"
          >
            <Upload size={14} />
            <span>Import</span>
          </button>

          <button
            type="button"
            className="am-top-btn"
            onClick={handleExportJsonClick}
            title="Export Lossless JSON (.am.json)"
            data-testid="export-json-btn"
          >
            <FileJson size={14} />
            <span>JSON</span>
          </button>

          <button
            type="button"
            className="am-top-btn"
            onClick={handleExportXmlClick}
            title="Export Interchangeable XML (.am.xml)"
            data-testid="export-xml-btn"
          >
            <FileCode size={14} />
            <span>XML</span>
          </button>
        </div>

        {/* Primary CTA: Export Rendered Media */}
        <button
          type="button"
          className="am-btn-primary"
          onClick={onOpenExportModal}
          title="Export Video, GIF, or Image Sequence"
          data-testid="export-media-btn"
        >
          <Download size={14} />
          <span>Export Media</span>
        </button>
      </div>
    </header>
  );
};
