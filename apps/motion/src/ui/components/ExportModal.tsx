import React, { useEffect } from 'react';
import { ProjectDefinition } from '@studio/core/model/types';
import { useExportEngine } from './export/useExportEngine';
import { ExportFormatSelector } from './export/ExportFormatSelector';
import { ExportConfigPanel } from './export/ExportConfigPanel';
import { ExportProgressBar } from './export/ExportProgressBar';
import { ExportResultPreview } from './export/ExportResultPreview';
import { Film, X, AlertTriangle, Play } from 'lucide-react';

export interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  project: ProjectDefinition;
}

export const ExportModal: React.FC<ExportModalProps> = ({ isOpen, onClose, project }) => {
  const {
    config,
    updateConfig,
    status,
    progress,
    result,
    error,
    startExport,
    cancelExport,
    resetExport,
  } = useExportEngine(project);

  const isExporting = status === 'rendering' || status === 'recording' || status === 'encoding';

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen && !isExporting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isExporting, onClose]);

  if (!isOpen) return null;

  return (
    <div className="am-modal-overlay" data-testid="export-modal-overlay">
      <div className="am-modal-dialog am-export-modal-dialog" role="dialog" aria-modal="true">
        {/* Modal Header */}
        <div className="am-modal-header">
          <div className="am-modal-title-group">
            <Film size={18} className="am-brand-icon" />
            <h2 className="am-modal-title">Export Media</h2>
          </div>
          <button
            type="button"
            className="am-btn-icon-close"
            onClick={onClose}
            disabled={isExporting}
            title="Close dialog"
            data-testid="export-modal-close-btn"
          >
            <X size={18} />
          </button>
        </div>

        {/* Modal Body */}
        <div className="am-modal-body">
          {error && (
            <div className="am-export-error-banner" data-testid="export-error-banner">
              <AlertTriangle size={16} />
              <span>{error}</span>
            </div>
          )}

          {status === 'completed' && result ? (
            <ExportResultPreview result={result} onReset={resetExport} />
          ) : isExporting ? (
            <ExportProgressBar progress={progress} onCancel={cancelExport} />
          ) : (
            <div className="am-export-setup-flow">
              <ExportFormatSelector
                selectedFormat={config.format}
                onSelectFormat={(fmt) => updateConfig({ format: fmt })}
              />
              <ExportConfigPanel
                config={config}
                project={project}
                onChangeConfig={updateConfig}
              />
            </div>
          )}
        </div>

        {/* Modal Footer (only for idle/aborted state) */}
        {!isExporting && status !== 'completed' && (
          <div className="am-modal-footer">
            <button
              type="button"
              className="am-btn-secondary"
              onClick={onClose}
              data-testid="export-modal-cancel-btn"
            >
              Cancel
            </button>
            <button
              type="button"
              className="am-btn-primary"
              onClick={startExport}
              data-testid="start-export-btn"
            >
              <Play size={14} style={{ marginRight: 6 }} />
              <span>Start Export</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
