import React from 'react';
import { ExportResultData } from './types';
import { Download, RotateCcw, CheckCircle2, Archive } from 'lucide-react';

export interface ExportResultPreviewProps {
  result: ExportResultData;
  onReset: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${(bytes / Math.pow(k, i)).toFixed(2)} ${sizes[i]}`;
}

export const ExportResultPreview: React.FC<ExportResultPreviewProps> = ({ result, onReset }) => {
  const isVideo = result.mimeType.startsWith('video/');
  const isGif = result.mimeType === 'image/gif';
  const isZip = result.mimeType === 'application/zip';

  const handleDownload = () => {
    const a = document.createElement('a');
    a.href = result.url;
    a.download = result.filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="am-export-result-preview" data-testid="export-result-preview">
      <div className="am-result-success-badge">
        <CheckCircle2 size={16} className="am-success-icon" />
        <span>Media Rendered Successfully</span>
      </div>

      <div className="am-result-viewport">
        {isVideo && (
          <video
            src={result.url}
            controls
            autoPlay
            loop
            muted
            className="am-preview-media"
            data-testid="preview-video"
          />
        )}
        {isGif && (
          <img
            src={result.url}
            alt={result.filename}
            className="am-preview-media"
            data-testid="preview-gif"
          />
        )}
        {isZip && (
          <div className="am-preview-zip-box" data-testid="preview-zip">
            <Archive size={40} className="am-zip-icon" />
            <span className="am-zip-filename">{result.filename}</span>
            <span className="am-zip-meta">PKZIP Frame Sequence Archive</span>
          </div>
        )}
      </div>

      <div className="am-result-metadata-table">
        <div className="am-meta-row">
          <span className="am-meta-label">Dimensions</span>
          <span className="am-meta-value">{result.width} × {result.height}</span>
        </div>
        <div className="am-meta-row">
          <span className="am-meta-label">Framerate</span>
          <span className="am-meta-value">{result.fps} FPS</span>
        </div>
        <div className="am-meta-row">
          <span className="am-meta-label">Duration</span>
          <span className="am-meta-value">{result.durationSec}s</span>
        </div>
        <div className="am-meta-row">
          <span className="am-meta-label">File Size</span>
          <span className="am-meta-value">{formatBytes(result.sizeBytes)}</span>
        </div>
      </div>

      <div className="am-result-actions">
        <button
          type="button"
          className="am-btn-secondary"
          onClick={onReset}
          data-testid="export-another-btn"
        >
          <RotateCcw size={14} style={{ marginRight: 6 }} />
          <span>Export Another</span>
        </button>
        <button
          type="button"
          className="am-btn-primary"
          onClick={handleDownload}
          data-testid="download-result-btn"
        >
          <Download size={14} style={{ marginRight: 6 }} />
          <span>Download {result.filename}</span>
        </button>
      </div>
    </div>
  );
};
