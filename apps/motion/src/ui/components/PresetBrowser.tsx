import React, { useState, useMemo, useEffect } from 'react';
import { ProjectDefinition, LayerDefinition } from '@studio/core/model/types';
import { BUILTIN_PRESETS } from '../../core/animation/presetLibrary';
import { PresetCategory } from '../../core/animation/presetTypes';
import { CATEGORY_TABS } from './presets/presetHelpers';
import { PresetCard } from './presets/PresetCard';
import { PresetDetailPane } from './presets/PresetDetailPane';
import { Sparkles, X, Search } from 'lucide-react';

export { BUILTIN_PRESETS as MOTION_PRESETS };

export interface PresetBrowserProps {
  isOpen: boolean;
  onClose: () => void;
  project: ProjectDefinition;
  currentFrame: number;
  selectedLayer: LayerDefinition | null;
  onApplyPreset: (updatedLayer: LayerDefinition) => void;
}

export const PresetBrowser: React.FC<PresetBrowserProps> = ({
  isOpen,
  onClose,
  project,
  currentFrame,
  selectedLayer,
  onApplyPreset,
}) => {
  const [activeCategory, setActiveCategory] = useState<'all' | PresetCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPresetId, setSelectedPresetId] = useState<string>(BUILTIN_PRESETS[0]?.id ?? '');

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const filteredPresets = useMemo(() => {
    return BUILTIN_PRESETS.filter((p) => {
      const matchesCategory = activeCategory === 'all' || p.category === activeCategory;
      const matchesQuery =
        !searchQuery.trim() ||
        p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (p.description && p.description.toLowerCase().includes(searchQuery.toLowerCase()));
      return matchesCategory && matchesQuery;
    });
  }, [activeCategory, searchQuery]);

  const selectedPreset = useMemo(() => {
    return BUILTIN_PRESETS.find((p) => p.id === selectedPresetId) ?? filteredPresets[0] ?? null;
  }, [selectedPresetId, filteredPresets]);

  if (!isOpen) return null;

  return (
    <div className="am-modal-overlay" data-testid="preset-browser-modal">
      <div className="am-preset-browser-dialog" role="dialog" aria-modal="true">
        {/* Header */}
        <div className="am-preset-browser-header">
          <div className="am-dialog-title-group">
            <Sparkles size={18} className="am-brand-icon" />
            <h2>Motion Presets</h2>
            <span className="am-tag">{BUILTIN_PRESETS.length} Available</span>
          </div>

          <div className="am-dialog-search-wrap">
            <Search size={14} className="am-search-icon" />
            <input
              type="text"
              placeholder="Filter presets..."
              className="am-search-input"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              data-testid="preset-search-input"
            />
            {searchQuery && (
              <button
                type="button"
                className="am-btn-mini"
                onClick={() => setSearchQuery('')}
              >
                <X size={12} />
              </button>
            )}
          </div>

          <button
            type="button"
            className="am-btn-icon-close"
            onClick={onClose}
            title="Close Preset Browser"
          >
            <X size={18} />
          </button>
        </div>

        {/* Category Tabs */}
        <div className="am-preset-tabs-bar">
          {CATEGORY_TABS.map((tab) => {
            const count =
              tab.id === 'all'
                ? BUILTIN_PRESETS.length
                : BUILTIN_PRESETS.filter((p) => p.category === tab.id).length;
            return (
              <button
                key={tab.id}
                type="button"
                className={`am-category-tab ${activeCategory === tab.id ? 'active' : ''}`}
                onClick={() => setActiveCategory(tab.id)}
                data-testid={`category-tab-${tab.id}`}
              >
                <span>{tab.label}</span>
                <span className="am-tab-count">{count}</span>
              </button>
            );
          })}
        </div>

        {/* Content Body */}
        <div className="am-preset-browser-body">
          {/* Preset Cards Grid */}
          <div className="am-preset-grid-pane" data-testid="preset-grid-pane">
            {filteredPresets.length === 0 ? (
              <div className="am-preset-empty-grid">
                <p>No presets found matching "{searchQuery}"</p>
              </div>
            ) : (
              <div className="am-preset-grid">
                {filteredPresets.map((preset) => (
                  <PresetCard
                    key={preset.id}
                    preset={preset}
                    isSelected={preset.id === selectedPreset?.id}
                    fps={project.fps}
                    onSelect={(p) => setSelectedPresetId(p.id)}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Preset Detail & Application Controls */}
          <PresetDetailPane
            preset={selectedPreset}
            project={project}
            currentFrame={currentFrame}
            selectedLayer={selectedLayer}
            onApplyPreset={onApplyPreset}
          />
        </div>
      </div>
    </div>
  );
};
