import React, { useState, useEffect, useRef, useMemo } from 'react';
import { ProjectDefinition, LayerDefinition } from '@studio/core/model/types';
import { createDefaultProject } from '@studio/core/model/defaults';
import { CameraDefinition } from '@studio/core/camera/types';
import { createDefaultCameraDefinition } from '../core/export/serializerSchema';
import { PlaybackController } from '../core/timeline/controller';
import { Viewport } from './components/Viewport';
import { Controls } from './components/Controls';
import { Timeline } from './components/Timeline';
import { Inspector } from './components/Inspector';
import { CameraInspector } from './components/CameraInspector';
import { TopBar } from './components/TopBar';
import { PresetBrowser } from './components/PresetBrowser';
import { ExportModal } from './components/ExportModal';
import './App.css';

export const App: React.FC = () => {
  const [project, setProject] = useState<ProjectDefinition>(() => createDefaultProject());
  const [currentFrame, setCurrentFrame] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLooping, setIsLooping] = useState(true);
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(project.layers[0]?.id ?? null);
  const [zoom, setZoom] = useState(0.48);

  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [isPresetBrowserOpen, setIsPresetBrowserOpen] = useState(false);
  const [activeInspectorTab, setActiveInspectorTab] = useState<'layer' | 'camera'>('layer');
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const controllerRef = useRef<PlaybackController | null>(null);

  useEffect(() => {
    const controller = new PlaybackController(project);
    controllerRef.current = controller;
    const unsubFrame = controller.on('frame', (data) => setCurrentFrame(data.frame));
    const unsubPlay = controller.on('play', () => setIsPlaying(true));
    const unsubPause = controller.on('pause', () => setIsPlaying(false));
    return () => {
      unsubFrame(); unsubPlay(); unsubPause();
      controller.destroy();
    };
  }, []);

  useEffect(() => {
    controllerRef.current?.setProject(project);
  }, [project]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'Space') { e.preventDefault(); controllerRef.current?.togglePlay(); }
      else if (e.code === 'ArrowLeft') { e.preventDefault(); controllerRef.current?.stepBackward(e.shiftKey ? 10 : 1); }
      else if (e.code === 'ArrowRight') { e.preventDefault(); controllerRef.current?.stepForward(e.shiftKey ? 10 : 1); }
      else if (e.code === 'Home') { e.preventDefault(); controllerRef.current?.seek(0); }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const showToast = (type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 4000);
  };

  const handleUpdateLayer = (updatedLayer: LayerDefinition) => {
    setProject((prev) => ({
      ...prev,
      layers: prev.layers.map((l) => (l.id === updatedLayer.id ? updatedLayer : l)),
    }));
  };

  const handleUpdateCamera = (updater: ((prev: CameraDefinition) => CameraDefinition) | CameraDefinition) => {
    setProject((prev) => {
      const currentCam = prev.camera ?? createDefaultCameraDefinition(prev.width, prev.height);
      const nextCam = typeof updater === 'function' ? updater(currentCam) : updater;
      return { ...prev, camera: nextCam };
    });
  };

  const handleResetCamera = () => {
    setProject((prev) => ({
      ...prev,
      camera: createDefaultCameraDefinition(prev.width, prev.height),
    }));
  };

  const handleImportProject = (imported: ProjectDefinition) => {
    setProject(imported);
    setSelectedLayerId(imported.layers[0]?.id ?? null);
    controllerRef.current?.seek(0);
  };

  const selectedLayer = useMemo(() => {
    return project.layers.find((l) => l.id === selectedLayerId) ?? null;
  }, [project.layers, selectedLayerId]);

  return (
    <div className="am-app-workspace" data-testid="app-workspace">
      <TopBar
        project={project}
        zoom={zoom}
        onZoomChange={setZoom}
        onResetZoom={() => setZoom(0.48)}
        isPresetBrowserOpen={isPresetBrowserOpen}
        onTogglePresetBrowser={() => setIsPresetBrowserOpen((v) => !v)}
        isCameraInspectorActive={activeInspectorTab === 'camera'}
        onToggleCameraInspector={() => setActiveInspectorTab((tab) => (tab === 'camera' ? 'layer' : 'camera'))}
        onOpenExportModal={() => setIsExportModalOpen(true)}
        onImportProject={handleImportProject}
        onNotification={showToast}
      />

      <div className="am-middle-stage">
        <main className="am-viewport-section">
          <Viewport project={project} currentFrame={currentFrame} zoom={zoom} />
        </main>

        <aside className="am-inspector-section-wrapper">
          <div className="am-inspector-tab-bar">
            <button
              type="button"
              className={`am-sidebar-tab ${activeInspectorTab === 'layer' ? 'active' : ''}`}
              onClick={() => setActiveInspectorTab('layer')}
              data-testid="tab-layer-inspector"
            >
              Layer
            </button>
            <button
              type="button"
              className={`am-sidebar-tab ${activeInspectorTab === 'camera' ? 'active' : ''}`}
              onClick={() => setActiveInspectorTab('camera')}
              data-testid="tab-camera-inspector"
            >
              3D Camera
              {project.camera?.enabled && <span className="am-tab-dot" />}
            </button>
          </div>

          {activeInspectorTab === 'camera' ? (
            <CameraInspector
              project={project}
              currentFrame={currentFrame}
              onUpdateCamera={handleUpdateCamera}
              onResetCamera={handleResetCamera}
            />
          ) : (
            <Inspector
              layer={selectedLayer}
              project={project}
              currentFrame={currentFrame}
              onUpdateLayerStyle={(_id, fill, stroke, strokeWidth) => {
                if (selectedLayer) handleUpdateLayer({ ...selectedLayer, style: { ...selectedLayer.style, fill, stroke, strokeWidth } });
              }}
              onUpdateLayerBlendMode={(_id, blendMode) => {
                if (selectedLayer) handleUpdateLayer({ ...selectedLayer, blendMode });
              }}
              onUpdateLayerMatte={(_id, matte) => {
                if (selectedLayer) handleUpdateLayer({ ...selectedLayer, matte });
              }}
              onUpdateLayerEffects={(_id, effects) => {
                if (selectedLayer) handleUpdateLayer({ ...selectedLayer, effects });
              }}
            />
          )}
        </aside>
      </div>

      <footer className="am-bottom-dock">
        <Controls
          isPlaying={isPlaying}
          isLooping={isLooping}
          currentFrame={currentFrame}
          totalFrames={project.totalFrames}
          fps={project.fps}
          onTogglePlay={() => controllerRef.current?.togglePlay()}
          onStepForward={() => controllerRef.current?.stepForward()}
          onStepBackward={() => controllerRef.current?.stepBackward()}
          onToggleLoop={() => {
            const next = !isLooping;
            setIsLooping(next);
            controllerRef.current?.setLoop(next);
          }}
          onReset={() => controllerRef.current?.seek(0)}
        />

        <Timeline
          project={project}
          currentFrame={currentFrame}
          selectedLayerId={selectedLayerId}
          onSelectLayer={setSelectedLayerId}
          onSeek={(f) => controllerRef.current?.seek(f)}
          onToggleVisibility={(id) => {
            setProject((prev) => ({
              ...prev,
              layers: prev.layers.map((l) => (l.id === id ? { ...l, visible: !l.visible } : l)),
            }));
          }}
          onToggleAudioTrackMute={(id) => {
            setProject((prev) => ({
              ...prev,
              audioTracks: (prev.audioTracks ?? []).map((t) => (t.id === id ? { ...t, muted: !t.muted } : t)),
            }));
          }}
          onToggleAudioTrackSolo={(id) => {
            setProject((prev) => ({
              ...prev,
              audioTracks: (prev.audioTracks ?? []).map((t) => (t.id === id ? { ...t, solo: !t.solo } : t)),
            }));
          }}
          onUpdateAudioTrackVolume={(id, vol) => {
            setProject((prev) => ({
              ...prev,
              audioTracks: (prev.audioTracks ?? []).map((t) => (t.id === id ? { ...t, volume: vol } : t)),
            }));
          }}
        />
      </footer>

      {isPresetBrowserOpen && (
        <PresetBrowser
          isOpen={isPresetBrowserOpen}
          onClose={() => setIsPresetBrowserOpen(false)}
          project={project}
          currentFrame={currentFrame}
          selectedLayer={selectedLayer}
          onApplyPreset={handleUpdateLayer}
        />
      )}

      {isExportModalOpen && (
        <ExportModal
          isOpen={isExportModalOpen}
          onClose={() => setIsExportModalOpen(false)}
          project={project}
        />
      )}

      {toast && (
        <div className={`am-toast am-toast-${toast.type}`} data-testid="app-toast">
          {toast.message}
        </div>
      )}
    </div>
  );
};
