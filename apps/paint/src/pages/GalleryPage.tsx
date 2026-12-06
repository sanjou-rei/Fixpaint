import React, { useMemo, useState } from 'react';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { CANVAS_PRESETS } from '../data/canvasPresets';
import { DESIGN_TOKENS } from '../data/designTokens';
import type { CanvasPreset, PaintProjectMeta } from '../types/paintTypes';

type FilterTab = 'all' | CanvasPreset['category'];

const FILTER_TABS: ReadonlyArray<{ id: FilterTab; label: string }> = [
  { id: 'all', label: 'Semua' },
  { id: 'tablet', label: 'MatePad 12 X' },
  { id: 'illustration', label: 'Ilustrasi' },
  { id: 'comic', label: 'Manga B4' },
  { id: 'animation', label: 'Motion HD' },
];

export interface GalleryPageProps {
  projects: ReadonlyArray<PaintProjectMeta>;
  onOpenProject: (project: PaintProjectMeta) => void;
  onCreateProject: (meta: { title: string; width: number; height: number; dpi: number }) => void;
}

export const GalleryPage: React.FC<GalleryPageProps> = ({ projects, onOpenProject, onCreateProject }) => {
  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedPresetId, setSelectedPresetId] = useState(CANVAS_PRESETS[0].id);
  const [customTitle, setCustomTitle] = useState('Karya Kertas Baru');
  const [customWidth, setCustomWidth] = useState(String(CANVAS_PRESETS[0].width));
  const [customHeight, setCustomHeight] = useState(String(CANVAS_PRESETS[0].height));
  const [customDpi, setCustomDpi] = useState(String(CANVAS_PRESETS[0].dpi));

  const visibleProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return projects.filter((p) => {
      if (q && !p.title.toLowerCase().includes(q)) return false;
      if (activeTab === 'all') return true;
      if (activeTab === 'tablet') return p.width === 2800 && p.height === 1840;
      if (activeTab === 'comic') return p.height > p.width;
      if (activeTab === 'animation') return p.width === 1920 && p.height === 1080;
      return p.width >= 2048;
    });
  }, [projects, searchQuery, activeTab]);

  const handleSelectPreset = (preset: CanvasPreset) => {
    setSelectedPresetId(preset.id);
    setCustomWidth(String(preset.width));
    setCustomHeight(String(preset.height));
    setCustomDpi(String(preset.dpi));
  };

  const handleConfirmCreate = () => {
    const width = Math.max(64, Math.min(8192, Number(customWidth) || 2800));
    const height = Math.max(64, Math.min(8192, Number(customHeight) || 1840));
    const dpi = Math.max(72, Math.min(600, Number(customDpi) || 280));
    const title = customTitle.trim() || 'Karya Kertas Baru';
    setModalOpen(false);
    onCreateProject({ title, width, height, dpi });
  };

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#121212', color: '#f2f2f4', fontFamily: DESIGN_TOKENS.typography.fontSans, padding: '24px 28px', boxSizing: 'border-box' }}>
      <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px', marginBottom: '20px' }}>
        <h1 style={{ margin: 0, fontSize: '20px', fontWeight: 700, color: '#f2f2f4', letterSpacing: '-0.01em' }}>
          Galeri
        </h1>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          style={{
            height: '36px', padding: '0 16px', borderRadius: '9999px', border: 'none',
            backgroundColor: '#2b6ff7', color: '#ffffff', fontSize: '13px', fontWeight: 600, cursor: 'pointer',
          }}
        >
          + Kanvas Baru
        </button>
      </header>

      <section style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '12px', marginBottom: '22px' }}>
        <div role="tablist" aria-label="Filter galeri" style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
          {FILTER_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(tab.id)}
                style={{
                  height: '30px', padding: '0 12px', borderRadius: '9999px', border: 'none',
                  backgroundColor: isActive ? '#2c2c2e' : 'transparent', color: isActive ? '#ffffff' : '#8e8e93',
                  fontSize: '12.5px', fontWeight: isActive ? 600 : 500, cursor: 'pointer',
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Cari karya..."
          aria-label="Cari karya atau kanvas"
          style={{
            width: '240px', height: '34px', padding: '0 14px', borderRadius: '9999px', border: 'none',
            backgroundColor: '#1e1e20', color: '#f2f2f4', fontSize: '12.5px', outline: 'none', boxSizing: 'border-box',
          }}
        />
      </section>

      <main style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(264px, 1fr))', gap: '16px' }}>
        {visibleProjects.map((project) => {
          const isPortrait = project.height > project.width;
          return (
            <article
              key={project.id}
              style={{
                display: 'flex', flexDirection: 'column', gap: '10px', padding: '10px', borderRadius: '12px',
                backgroundColor: '#1b1b1d', border: '1px solid rgba(255,255,255,0.06)',
              }}
            >
              <div
                onClick={() => onOpenProject(project)}
                style={{
                  position: 'relative', height: '184px', borderRadius: '8px', backgroundColor: '#141416',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '14px', cursor: 'pointer', overflow: 'hidden',
                }}
              >
                <div
                  aria-hidden="true"
                  style={{
                    width: isPortrait ? '106px' : '198px', height: isPortrait ? '146px' : '132px',
                    backgroundColor: '#ffffff', borderRadius: '3px', boxShadow: '0 6px 20px rgba(0,0,0,0.45)',
                  }}
                />
                <span style={{ position: 'absolute', right: '8px', bottom: '6px', fontSize: '10.5px', color: '#8e8e93', fontFamily: DESIGN_TOKENS.typography.fontMono }}>
                  {project.width}×{project.height}
                </span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', padding: '0 2px' }}>
                <h3 style={{ margin: 0, fontSize: '13.5px', fontWeight: 600, color: '#f2f2f4', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {project.title}
                </h3>
                <button
                  type="button"
                  onClick={() => onOpenProject(project)}
                  style={{
                    height: '28px', padding: '0 10px', borderRadius: '7px', border: '1px solid rgba(255,255,255,0.08)',
                    backgroundColor: '#262629', color: '#e4e4e7', fontSize: '11.5px', fontWeight: 500, whiteSpace: 'nowrap', cursor: 'pointer', flexShrink: 0,
                  }}
                >
                  Open in Paint Studio
                </button>
              </div>
            </article>
          );
        })}
      </main>

      <Modal
        open={modalOpen}
        title="Kanvas GoPaint Baru"
        subtitle="Pilih preset MatePad 12 X atau atur dimensi piksel kustom"
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <Button variant="ghost" onClick={() => setModalOpen(false)}>Batal</Button>
            <Button variant="primary" onClick={handleConfirmCreate} style={{ backgroundColor: '#2b6ff7' }}>Buat & Buka Kanvas</Button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <Input label="Judul Karya" value={customTitle} onChange={setCustomTitle} />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
            {CANVAS_PRESETS.map((preset) => (
              <Button key={preset.id} variant={preset.id === selectedPresetId ? 'primary' : 'secondary'} size="sm" onClick={() => handleSelectPreset(preset)}>
                {preset.name} ({preset.width}×{preset.height})
              </Button>
            ))}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
            <Input label="Lebar" value={customWidth} onChange={setCustomWidth} suffix="px" />
            <Input label="Tinggi" value={customHeight} onChange={setCustomHeight} suffix="px" />
            <Input label="Resolusi" value={customDpi} onChange={setCustomDpi} suffix="DPI" />
          </div>
        </div>
      </Modal>
    </div>
  );
};
