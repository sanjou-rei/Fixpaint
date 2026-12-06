import React from 'react';
import { MotionPreset } from '../../../core/animation/presetTypes';
import { formatPresetDuration, getPresetPropertySummary } from './presetHelpers';
import { Sparkles, LogIn, Zap, LogOut, Repeat, ArrowRightLeft } from 'lucide-react';

export interface PresetCardProps {
  preset: MotionPreset;
  isSelected: boolean;
  fps: number;
  onSelect: (preset: MotionPreset) => void;
}

export const PresetCard: React.FC<PresetCardProps> = ({ preset, isSelected, fps, onSelect }) => {
  const properties = getPresetPropertySummary(preset);

  const getCategoryIcon = () => {
    switch (preset.category) {
      case 'entrance': return <LogIn size={14} className="am-card-cat-icon entrance" />;
      case 'emphasis': return <Zap size={14} className="am-card-cat-icon emphasis" />;
      case 'exit': return <LogOut size={14} className="am-card-cat-icon exit" />;
      case 'loop': return <Repeat size={14} className="am-card-cat-icon loop" />;
      case 'transition': return <ArrowRightLeft size={14} className="am-card-cat-icon transition" />;
      default: return <Sparkles size={14} className="am-card-cat-icon" />;
    }
  };

  return (
    <div
      className={`am-preset-card ${isSelected ? 'selected' : ''}`}
      onClick={() => onSelect(preset)}
      data-testid={`preset-card-${preset.id}`}
      tabIndex={0}
      role="button"
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onSelect(preset)}
    >
      <div className="am-preset-card-header">
        <div className="am-preset-icon-wrap">{getCategoryIcon()}</div>
        <span className={`am-preset-category-tag am-cat-${preset.category}`}>
          {preset.category}
        </span>
      </div>

      <div className="am-preset-card-title">{preset.name}</div>
      <p className="am-preset-card-desc">{preset.description || 'Motion animation curve'}</p>

      <div className="am-preset-card-footer">
        <span className="am-preset-duration-pill">{formatPresetDuration(preset.durationFrames, fps)}</span>
        <div className="am-preset-prop-chips">
          {properties.slice(0, 3).map((p) => (
            <span key={p.name} className="am-prop-chip">{p.name}</span>
          ))}
          {properties.length > 3 && <span className="am-prop-chip">+{properties.length - 3}</span>}
        </div>
      </div>
    </div>
  );
};
