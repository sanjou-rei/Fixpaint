import { useState, useRef, useEffect, useCallback } from 'react';
import { ProjectDefinition } from '../../../core/model/types';
import { ExportStatus } from '../../../core/export/types';
import { OfflineRenderer } from '../../../core/export/offlineRenderer';
import { GifEncoder } from '../../../core/export/gifEncoder';
import { SequenceExporter } from '../../../core/export/sequenceExporter';
import { VideoExporter } from '../../../core/export/videoExporter';
import { ExportConfig, ExportProgressState, ExportResultData } from './types';

export function useExportEngine(project: ProjectDefinition) {
  const [config, setConfig] = useState<ExportConfig>(() => ({
    format: 'mp4',
    resolutionId: 'match',
    width: project.width,
    height: project.height,
    fps: project.fps,
    startFrame: 0,
    endFrame: Math.max(1, project.totalFrames - 1),
    gifQuality: 10,
    gifRepeat: 0,
    videoBitrate: 4_000_000,
    includeAudio: true,
    filenamePrefix: 'frame_',
  }));

  const [status, setStatus] = useState<ExportStatus>('idle');
  const [progress, setProgress] = useState<ExportProgressState>({
    currentFrame: 0,
    totalFrames: project.totalFrames,
    percentage: 0,
    status: 'idle',
    elapsedMs: 0,
    estimatedRemainingMs: null,
  });
  const [result, setResult] = useState<ExportResultData | null>(null);
  const [error, setError] = useState<string | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const activeUrlRef = useRef<string | null>(null);

  const cleanupUrl = useCallback(() => {
    if (activeUrlRef.current) {
      URL.revokeObjectURL(activeUrlRef.current);
      activeUrlRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => cleanupUrl();
  }, [cleanupUrl]);

  const updateConfig = useCallback((partial: Partial<ExportConfig>) => {
    setConfig((prev) => ({ ...prev, ...partial }));
  }, []);

  const cancelExport = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    setStatus('aborted');
  }, []);

  const resetExport = useCallback(() => {
    cleanupUrl();
    setStatus('idle');
    setResult(null);
    setError(null);
    setProgress({
      currentFrame: 0,
      totalFrames: Math.max(1, config.endFrame - config.startFrame + 1),
      percentage: 0,
      status: 'idle',
      elapsedMs: 0,
      estimatedRemainingMs: null,
    });
  }, [cleanupUrl, config.startFrame, config.endFrame]);

  const startExport = useCallback(async () => {
    cleanupUrl();
    setError(null);
    setStatus('rendering');

    const abortController = new AbortController();
    abortControllerRef.current = abortController;
    const { signal } = abortController;

    const exportW = config.width - (config.width % 2);
    const exportH = config.height - (config.height % 2);
    const startF = Math.max(0, config.startFrame);
    const endF = Math.min(project.totalFrames - 1, config.endFrame);
    const totalFrames = Math.max(1, endF - startF + 1);
    const startTime = performance.now();

    const updateProgressState = (currentF: number, pct: number, st: ExportStatus) => {
      const elapsed = performance.now() - startTime;
      const eta = pct > 0 ? (elapsed / pct) * (100 - pct) : null;
      setProgress({
        currentFrame: currentF,
        totalFrames,
        percentage: Math.min(100, Math.max(0, Math.round(pct))),
        status: st,
        elapsedMs: Math.round(elapsed),
        estimatedRemainingMs: eta ? Math.round(eta) : null,
      });
    };

    try {
      let blob: Blob;
      let filenameExt = 'mp4';
      let mimeType = 'video/mp4';

      if (config.format === 'gif') {
        filenameExt = 'gif';
        mimeType = 'image/gif';
        const renderer = new OfflineRenderer(project);
        const encoder = new GifEncoder({
          width: exportW,
          height: exportH,
          fps: config.fps,
          repeat: config.gifRepeat,
          quality: config.gifQuality,
        });

        for (let i = 0; i < totalFrames; i++) {
          if (signal.aborted) throw new Error('Export cancelled by user');
          const frameIndex = startF + i;
          const canvas = renderer.renderFrame(frameIndex, {
            width: exportW,
            height: exportH,
            fps: config.fps,
          });
          encoder.addFrame(canvas, Math.round(1000 / config.fps));
          const pct = ((i + 1) / totalFrames) * 90;
          updateProgressState(i + 1, pct, 'rendering');
          await new Promise((r) => setTimeout(r, 0));
        }

        if (signal.aborted) throw new Error('Export cancelled by user');
        setStatus('encoding');
        updateProgressState(totalFrames, 95, 'encoding');
        const gifData = encoder.finish();
        blob = new Blob([gifData as any], { type: 'image/gif' });
      } else if (config.format === 'png-sequence') {
        filenameExt = 'zip';
        mimeType = 'application/zip';
        const exporter = new SequenceExporter(project);
        const seqResult = await exporter.export({
          width: exportW,
          height: exportH,
          fps: config.fps,
          startFrame: startF,
          endFrame: endF,
          filenamePrefix: config.filenamePrefix,
          zip: true,
          onProgress: (p) => {
            if (signal.aborted) throw new Error('Export cancelled by user');
            updateProgressState(p.currentFrame, p.percentage, p.status as ExportStatus);
          },
        });
        blob = seqResult.zipBlob ?? new Blob([(seqResult.zipData ?? new Uint8Array()) as any], { type: mimeType });
      } else {
        // Video export (mp4 / video-webm)
        const isMp4 = config.format === 'mp4';
        filenameExt = isMp4 ? 'mp4' : 'webm';
        mimeType = isMp4 ? 'video/mp4' : 'video/webm';
        const exporter = new VideoExporter(project);
        const vidResult = await exporter.export({
          format: isMp4 ? 'mp4' : 'webm',
          width: exportW,
          height: exportH,
          fps: config.fps,
          startFrame: startF,
          endFrame: endF,
          bitrate: config.videoBitrate,
          includeAudio: config.includeAudio,
          onProgress: (p) => {
            if (signal.aborted) throw new Error('Export cancelled by user');
            updateProgressState(p.currentFrame, p.percentage, p.status as ExportStatus);
          },
        });
        blob = vidResult.blob;
      }

      if (signal.aborted) throw new Error('Export cancelled by user');

      const url = URL.createObjectURL(blob);
      activeUrlRef.current = url;
      const safeTitle = (project.title || 'export').toLowerCase().replace(/[^a-z0-9_-]/g, '_');
      const filename = `${safeTitle}_${exportW}x${exportH}.${filenameExt}`;

      setResult({
        blob,
        url,
        filename,
        mimeType,
        sizeBytes: blob.size,
        width: exportW,
        height: exportH,
        fps: config.fps,
        durationSec: Number((totalFrames / config.fps).toFixed(2)),
      });
      setStatus('completed');
      updateProgressState(totalFrames, 100, 'completed');
    } catch (err) {
      if (signal.aborted || (err as Error).message.includes('cancelled')) {
        setStatus('aborted');
      } else {
        setError((err as Error).message);
        setStatus('error');
      }
    }
  }, [config, project, cleanupUrl]);

  return {
    config,
    updateConfig,
    status,
    progress,
    result,
    error,
    startExport,
    cancelExport,
    resetExport,
  };
}
