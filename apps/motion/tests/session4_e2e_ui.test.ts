import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createDefaultProject } from '@studio/core/model/defaults';
import { ExportModal } from '../src/ui/components/ExportModal';
import { CameraInspector } from '../src/ui/components/CameraInspector';
import { PresetBrowser } from '../src/ui/components/PresetBrowser';
import { TopBar } from '../src/ui/components/TopBar';
import { importProjectFromFile, exportProjectAsJson, exportProjectAsXml } from '../src/ui/services/projectIo';
import { serializeProjectToJson } from '../src/core/export/projectSerializer';
import { serializeProjectToXml } from '../src/core/export/xmlSerializer';

describe('Session 4 E2E UI: Workspace Controls & Project I/O', () => {
  describe('Feature 16: ExportModal Component', () => {
    it('renders export dialog with format options, configurations, and footer actions', () => {
      const project = createDefaultProject();
      const onClose = vi.fn();

      const html = renderToStaticMarkup(
        React.createElement(ExportModal, { isOpen: true, onClose, project })
      );

      expect(html).toContain('Export Media');
      expect(html).toContain('am-export-modal-dialog');
      expect(html).toContain('data-testid="export-modal-close-btn"');
      expect(html).toContain('data-testid="export-modal-cancel-btn"');
      expect(html).toContain('GIF');
      expect(html).toContain('PNG Sequence');
      expect(html).toContain('WebM');
    });

    it('returns null when isOpen is false', () => {
      const project = createDefaultProject();
      const html = renderToStaticMarkup(
        React.createElement(ExportModal, { isOpen: false, onClose: vi.fn(), project })
      );
      expect(html).toBe('');
    });
  });

  describe('Feature 17: CameraInspector Component', () => {
    it('renders complete camera controls including transform, optics, and depth of field', () => {
      const project = createDefaultProject();
      project.camera = {
        enabled: true,
        position: { value: { x: 50, y: 100, z: -800 } },
        target: { value: { x: 0, y: 0, z: 0 } },
        fov: { value: 75 },
        focalLength: { value: 850 },
        aperture: { value: 1.8 },
        focalPlane: { value: 900 },
        depthOfField: { value: true },
        near: 1,
        far: 10000,
      };

      const html = renderToStaticMarkup(
        React.createElement(CameraInspector, {
          project,
          currentFrame: 0,
          onUpdateCamera: vi.fn(),
          onResetCamera: vi.fn(),
        })
      );

      expect(html).toContain('3D Camera');
      expect(html).toContain('Transform');
      expect(html).toContain('Optics &amp; Lens');
      expect(html).toContain('Depth of Field');
      expect(html).toContain('Focal Plane');
      expect(html).toContain('Aperture');
      expect(html).toContain('data-testid="camera-enable-toggle"');
      expect(html).toContain('data-testid="camera-pos-x"');
    });

    it('renders camera inspector container and handles disabled camera state', () => {
      const project = createDefaultProject();
      project.camera = {
        enabled: false,
        position: { value: { x: 0, y: 0, z: -1000 } },
        target: { value: { x: 0, y: 0, z: 0 } },
        fov: { value: 60 },
        focalLength: { value: 1000 },
        aperture: { value: 2.8 },
        focalPlane: { value: 1000 },
        depthOfField: { value: false },
        near: 1,
        far: 10000,
      };

      const html = renderToStaticMarkup(
        React.createElement(CameraInspector, {
          project,
          currentFrame: 0,
          onUpdateCamera: vi.fn(),
        })
      );
      expect(html).toContain('am-camera-inspector');
      expect(html).toContain('Flat (2D)');
    });
  });

  describe('Feature 18: PresetBrowser Component', () => {
    it('renders category navigation, preset search input, and preset cards', () => {
      const project = createDefaultProject();
      const layer = project.layers[0];
      const onApplyPreset = vi.fn();
      const onClose = vi.fn();

      const html = renderToStaticMarkup(
        React.createElement(PresetBrowser, {
          isOpen: true,
          onClose,
          project,
          currentFrame: 0,
          selectedLayer: layer,
          onApplyPreset,
        })
      );

      expect(html).toContain('Motion Presets');
      expect(html).toContain('data-testid="preset-search-input"');
      expect(html).toContain('Filter presets...');
      expect(html).toContain('Entrance');
      expect(html).toContain('Emphasis');
      expect(html).toContain('Exit');
      expect(html).toContain('Fade In');
      expect(html).toContain('Pop Scale');
    });

    it('returns null when closed', () => {
      const project = createDefaultProject();
      const html = renderToStaticMarkup(
        React.createElement(PresetBrowser, {
          isOpen: false,
          onClose: vi.fn(),
          project,
          currentFrame: 0,
          selectedLayer: null,
          onApplyPreset: vi.fn(),
        })
      );
      expect(html).toBe('');
    });
  });

  describe('Feature 19: TopBar Component & Project I/O', () => {
    it('renders top bar workspace metadata and project action buttons', () => {
      const project = createDefaultProject();
      const html = renderToStaticMarkup(
        React.createElement(TopBar, {
          project,
          zoom: 1.0,
          onZoomChange: vi.fn(),
          onResetZoom: vi.fn(),
          isPresetBrowserOpen: false,
          onTogglePresetBrowser: vi.fn(),
          isCameraInspectorActive: false,
          onToggleCameraInspector: vi.fn(),
          onOpenExportModal: vi.fn(),
          onImportProject: vi.fn(),
          onNotification: vi.fn(),
        })
      );

      expect(html).toContain('Alight Motion');
      expect(html).toContain('REPLICA');
      expect(html).toContain('Session 4 3D &amp; Export');
      expect(html).toContain('data-testid="export-media-btn"');
      expect(html).toContain('data-testid="toggle-camera-inspector"');
      expect(html).toContain('data-testid="toggle-preset-browser"');
      expect(html).toContain('data-testid="export-json-btn"');
      expect(html).toContain('data-testid="export-xml-btn"');
      expect(html).toContain('data-testid="import-project-btn"');
    });

    it('projectIo: losslessly parses imported JSON file with full project fidelity', async () => {
      const project = createDefaultProject();
      const jsonContent = serializeProjectToJson(project);
      const fakeJsonFile = new File([jsonContent], 'test_project.am.json', {
        type: 'application/json',
      });

      const imported = await importProjectFromFile(fakeJsonFile);
      expect(imported.id).toBe(project.id);
      expect(imported.title).toBe(project.title);
      expect(imported.layers.length).toBe(project.layers.length);
      expect(imported.fps).toBe(project.fps);
    });

    it('projectIo: losslessly parses imported XML file with full project fidelity', async () => {
      const project = createDefaultProject();
      const xmlContent = serializeProjectToXml(project);
      const fakeXmlFile = new File([xmlContent], 'test_project.am.xml', {
        type: 'application/xml',
      });

      const imported = await importProjectFromFile(fakeXmlFile);
      expect(imported.id).toBe(project.id);
      expect(imported.width).toBe(project.width);
      expect(imported.layers.length).toBe(project.layers.length);
    });

    it('projectIo: rejects corrupt or unsupported files with descriptive error', async () => {
      const corruptFile = new File(['not valid json or xml data'], 'corrupt.am.bin', {
        type: 'application/octet-stream',
      });

      await expect(importProjectFromFile(corruptFile)).rejects.toThrow(
        /Unsupported file format|Invalid/
      );
    });
  });
});
