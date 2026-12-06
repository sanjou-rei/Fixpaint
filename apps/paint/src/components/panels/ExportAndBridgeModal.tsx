import React, { useState } from 'react';
import { Check, Download, FileJson, Film, HardDrive, Layers, X } from 'lucide-react';
import { DESIGN_TOKENS } from '../../data/designTokens';
import type { PaintProjectMeta } from '../../types/paintTypes';
import type { PaintLayer } from '../../types/layerTypes';
import { serializeProjectJson } from '../../services/projectStorageService';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { IconButton } from '../ui/IconButton';

export interface ExportAndBridgeModalProps {
  open: boolean;
  project: PaintProjectMeta;
  layers: ReadonlyArray<PaintLayer>;
  onDownloadPng: () => void;
  onDownloadJpg: () => void;
  onSaveOffline: () => Promise<void>;
  onSendToMotion: () => { ok: boolean; layerCount: number; jsonBytes: number };
  onClose: () => void;
}

export const ExportAndBridgeModal: React.FC<ExportAndBridgeModalProps> = ({
  open,
  project,
  layers,
  onDownloadPng,
  onDownloadJpg,
  onSaveOffline,
  onSendToMotion,
  onClose,
}) => {
  const [savingOffline, setSavingOffline] = useState(false);
  const [offlineSavedAt, setOfflineSavedAt] = useState<string | null>(null);
  const [bridgeResult, setBridgeResult] = useState<{ ok: boolean; layerCount: number; jsonBytes: number } | null>(null);

  if (!open) return null;

  const visibleCount = layers.filter((l) => l.visible).length;

  const handleDownloadJson = () => {
    const json = serializeProjectJson({
      meta: project,
      layers: [...layers],
      updatedAt: Date.now(),
    });
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${project.title.replace(/[^a-z0-9-_]+/gi, '_') || 'gopaint-project'}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveOffline = async () => {
    setSavingOffline(true);
    try {
      await onSaveOffline();
      setOfflineSavedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    } finally {
      setSavingOffline(false);
    }
  };

  const handleSendToMotion = () => {
    const result = onSendToMotion();
    setBridgeResult(result);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Ekspor & Kirim ke Alight Motion"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 55,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
        backgroundColor: 'rgba(10, 10, 12, 0.72)',
        backdropFilter: 'blur(10px)',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: '460px',
          backgroundColor: '#242426',
          borderRadius: DESIGN_TOKENS.radius.lg,
          border: `1px solid ${DESIGN_TOKENS.colors.borderStrong}`,
          boxShadow: DESIGN_TOKENS.shadows.popover,
          color: DESIGN_TOKENS.colors.textPrimary,
          fontFamily: DESIGN_TOKENS.typography.fontSans,
          padding: '20px',
          display: 'flex',
          flexDirection: 'column',
          gap: '16px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
          <div>
            <div style={{ fontSize: DESIGN_TOKENS.typography.lg, fontWeight: 700 }}>
              Ekspor &amp; Motion Bridge
            </div>
            <div style={{ fontSize: DESIGN_TOKENS.typography.sm, color: DESIGN_TOKENS.colors.textSecondary, marginTop: '2px' }}>
              {project.title} · {project.width}×{project.height}px · {project.dpi} DPI
            </div>
          </div>
          <IconButton label="Tutup Ekspor" icon={<X size={18} />} variant="floating" onClick={onClose} />
        </div>

        <div
          style={{
            padding: '14px',
            borderRadius: DESIGN_TOKENS.radius.md,
            backgroundColor: 'rgba(43, 111, 247, 0.10)',
            border: `1px solid ${DESIGN_TOKENS.colors.borderAccent}`,
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: DESIGN_TOKENS.typography.md, fontWeight: 600 }}>
              <Layers size={15} color={DESIGN_TOKENS.colors.accent} />
              Alight Motion Handoff
            </span>
            <Badge variant="accent" mono>
              {visibleCount} / {layers.length} layer aktif
            </Badge>
          </div>

          <Button
            variant="primary"
            size="lg"
            fullWidth
            icon={<Film size={18} />}
            onClick={handleSendToMotion}
            style={{ backgroundColor: DESIGN_TOKENS.colors.accent, borderColor: DESIGN_TOKENS.colors.accent }}
          >
            Send to Motion (1-Klik)
          </Button>

          {bridgeResult && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                fontSize: DESIGN_TOKENS.typography.xs,
                color: bridgeResult.ok ? DESIGN_TOKENS.colors.emerald : DESIGN_TOKENS.colors.danger,
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                <Check size={14} />
                {bridgeResult.ok
                  ? `${bridgeResult.layerCount} layer terpisah dikirim ke Alight Motion`
                  : 'Gagal menulis handoff ke localStorage'}
              </span>
              <span style={{ fontFamily: DESIGN_TOKENS.typography.fontMono }}>
                {(bridgeResult.jsonBytes / 1024).toFixed(1)} KB
              </span>
            </div>
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div style={{ fontSize: DESIGN_TOKENS.typography.xs, fontWeight: 600, color: DESIGN_TOKENS.colors.textSecondary, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            Ekspor File
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
            <Button variant="secondary" size="md" icon={<Download size={15} />} onClick={onDownloadPng}>
              PNG
            </Button>
            <Button variant="secondary" size="md" icon={<Download size={15} />} onClick={onDownloadJpg}>
              JPG
            </Button>
            <Button variant="secondary" size="md" icon={<FileJson size={15} />} onClick={handleDownloadJson}>
              JSON
            </Button>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', paddingTop: '4px', borderTop: `1px solid ${DESIGN_TOKENS.colors.borderSubtle}` }}>
          <Button
            variant="secondary"
            size="md"
            icon={offlineSavedAt ? <Check size={16} color={DESIGN_TOKENS.colors.emerald} /> : <HardDrive size={16} />}
            disabled={savingOffline}
            onClick={handleSaveOffline}
          >
            {savingOffline ? 'Menyimpan...' : 'Simpan Offline (IndexedDB)'}
          </Button>
          {offlineSavedAt && (
            <Badge variant="success" mono>
              Tersimpan {offlineSavedAt}
            </Badge>
          )}
        </div>
      </div>
    </div>
  );
};
