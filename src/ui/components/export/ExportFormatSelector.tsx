import React from 'react';
import { ExportFormat } from '../../../core/export/types';
import { Film, Video, Image, Archive } from 'lucide-react';

export interface ExportFormatSelectorProps {
  selectedFormat: ExportFormat;
  onSelectFormat: (format: ExportFormat) => void;
  disabled?: boolean;
}

interface FormatOption {
  id: ExportFormat;
  title: string;
  ext: string;
  desc: string;
  icon: React.ReactNode;
}

const FORMAT_OPTIONS: FormatOption[] = [
  {
    id: 'mp4',
    title: 'MP4 Video',
    ext: '.mp4',
    desc: 'Universal video container (H.264 compatible)',
    icon: <Film size={18} />,
  },
  {
    id: 'video-webm',
    title: 'WebM Video',
    ext: '.webm',
    desc: 'High-efficiency open web video format',
    icon: <Video size={18} />,
  },
  {
    id: 'gif',
    title: 'Animated GIF',
    ext: '.gif',
    desc: 'Looping GIF89a graphic with custom palette',
    icon: <Image size={18} />,
  },
  {
    id: 'png-sequence',
    title: 'PNG Sequence',
    ext: '.zip',
    desc: 'Lossless frame sequence packaged as PKZIP',
    icon: <Archive size={18} />,
  },
];

export const ExportFormatSelector: React.FC<ExportFormatSelectorProps> = ({
  selectedFormat,
  onSelectFormat,
  disabled = false,
}) => {
  return (
    <div className="am-export-format-selector" data-testid="export-format-selector">
      <label className="am-export-section-label">Export Format</label>
      <div className="am-format-grid">
        {FORMAT_OPTIONS.map((opt) => {
          const isSelected = selectedFormat === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              className={`am-format-card ${isSelected ? 'selected' : ''}`}
              onClick={() => onSelectFormat(opt.id)}
              disabled={disabled}
              data-testid={`format-card-${opt.id}`}
            >
              <div className="am-format-card-header">
                <div className="am-format-icon">{opt.icon}</div>
                <span className="am-format-ext-pill">{opt.ext}</span>
              </div>
              <div className="am-format-title">{opt.title}</div>
              <p className="am-format-desc">{opt.desc}</p>
            </button>
          );
        })}
      </div>
    </div>
  );
};
