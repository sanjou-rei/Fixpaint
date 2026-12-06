import React from 'react';
import { ExportProgressState } from './types';
import { Loader2, XCircle } from 'lucide-react';

export interface ExportProgressBarProps {
  progress: ExportProgressState;
  onCancel: () => void;
}

function formatDuration(ms: number | null): string {
  if (ms === null || !isFinite(ms) || ms < 0) return '--:--';
  const totalSec = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSec / 60);
  const seconds = totalSec % 60;
  const tenths = Math.floor((ms % 1000) / 100);
  return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}.${tenths}`;
}

export const ExportProgressBar: React.FC<ExportProgressBarProps> = ({ progress, onCancel }) => {
  const isFinished = progress.status === 'completed' || progress.status === 'aborted' || progress.status === 'error';

  return (
    <div className="am-export-progress-container" data-testid="export-progress-bar">
      <div className="am-progress-status-header">
        <div className="am-status-badge-row">
          <Loader2 size={16} className={`am-spinner-icon ${isFinished ? 'paused' : 'spinning'}`} />
          <span className="am-progress-status-title">
            {progress.status === 'rendering'
              ? 'Rendering Frames...'
              : progress.status === 'encoding'
              ? 'Encoding Media Output...'
              : progress.status.toUpperCase()}
          </span>
        </div>
        <span className="am-frame-counter">
          Frame {progress.currentFrame} of {progress.totalFrames}
        </span>
      </div>

      <div className="am-progress-track">
        <div
          className="am-progress-fill"
          style={{ width: `${progress.percentage}%` }}
          data-testid="progress-fill"
        />
      </div>

      <div className="am-progress-metrics-row">
        <span className="am-percentage-readout">{progress.percentage}%</span>
        <div className="am-time-metrics">
          <span>Elapsed: {formatDuration(progress.elapsedMs)}</span>
          <span className="am-metric-separator">•</span>
          <span>ETA: {formatDuration(progress.estimatedRemainingMs)}</span>
        </div>
      </div>

      {!isFinished && (
        <div className="am-progress-actions">
          <button
            type="button"
            className="am-btn-abort-export"
            onClick={onCancel}
            data-testid="abort-export-btn"
          >
            <XCircle size={14} style={{ marginRight: 6 }} />
            <span>Cancel Export</span>
          </button>
        </div>
      )}
    </div>
  );
};
