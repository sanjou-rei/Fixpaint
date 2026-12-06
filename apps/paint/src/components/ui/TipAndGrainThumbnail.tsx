import React, { useEffect, useRef, useState } from 'react';
import { Upload } from 'lucide-react';
import type { AbrBrushTip } from '../../types/brushEngineTypes';

export interface TipAndGrainThumbnailProps {
  label: string;
  selectedId: string | undefined;
  items: ReadonlyArray<AbrBrushTip>;
  roundness?: number;
  hardness?: number;
  rotationDeg?: number;
  isGrain?: boolean;
  onSelect: (id: string) => void;
  onImportAbr?: (buffer: ArrayBuffer) => void;
}

function drawBitmapPreview(
  canvas: HTMLCanvasElement,
  tip: AbrBrushTip | undefined,
  roundness = 1,
  hardness = 0.85,
  rotationDeg = 0,
  isGrain = false
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, w, h);

  const img = ctx.createImageData(w, h);
  const rad = (rotationDeg * Math.PI) / 180;
  const cos = Math.cos(-rad);
  const sin = Math.sin(-rad);

  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) {
      let lum = 0;
      if (isGrain && tip) {
        const tx = Math.floor((px / w) * tip.width) % tip.width;
        const ty = Math.floor((py / h) * tip.height) % tip.height;
        lum = tip.alphaMask[ty * tip.width + tx] ?? 255;
      } else {
        const nx = (px / (w - 1)) * 2 - 1;
        const ny = (py / (h - 1)) * 2 - 1;
        const rx = nx * cos - ny * sin;
        const ry = (nx * sin + ny * cos) / Math.max(0.12, roundness);
        if (tip && Math.abs(rx) <= 0.88 && Math.abs(ry) <= 0.88) {
          const u = Math.min(tip.width - 1, Math.max(0, Math.floor(((rx / 0.88) * 0.5 + 0.5) * tip.width)));
          const v = Math.min(tip.height - 1, Math.max(0, Math.floor(((ry / 0.88) * 0.5 + 0.5) * tip.height)));
          lum = tip.alphaMask[v * tip.width + u] ?? 0;
        } else if (!tip) {
          const d = Math.hypot(rx, ry) / 0.84;
          const inner = Math.max(0.05, Math.min(0.94, hardness * 0.9));
          const t = d <= inner ? 0 : d >= 1 ? 1 : (d - inner) / (1 - inner);
          lum = Math.round((1 - t * t * (3 - 2 * t)) * 255);
        }
      }
      const idx = (py * w + px) * 4;
      img.data[idx] = lum;
      img.data[idx + 1] = lum;
      img.data[idx + 2] = lum;
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
}

export const TipAndGrainThumbnail: React.FC<TipAndGrainThumbnailProps> = ({
  label, selectedId, items, roundness = 1, hardness = 0.85, rotationDeg = 0, isGrain = false, onSelect, onImportAbr,
}) => {
  const [pickerOpen, setPickerOpen] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const activeItem = items.find((it) => it.id === selectedId);

  useEffect(() => {
    if (canvasRef.current) {
      drawBitmapPreview(canvasRef.current, activeItem, roundness, hardness, rotationDeg, isGrain);
    }
  }, [activeItem, roundness, hardness, rotationDeg, isGrain]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: '12.5px', fontWeight: 600, color: '#e4e4e7' }}>{label}</span>
        <button
          type="button"
          onClick={() => setPickerOpen((o) => !o)}
          style={{ border: 'none', background: 'transparent', color: '#4e8cff', fontSize: '12.5px', fontWeight: 500, cursor: 'pointer', padding: '2px 4px' }}
        >
          {pickerOpen ? 'Selesai' : 'Edit'}
        </button>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
        <canvas
          ref={canvasRef}
          width={124}
          height={124}
          aria-label={`Pratinjau ${label}`}
          onClick={() => setPickerOpen((o) => !o)}
          style={{ width: '124px', height: '124px', borderRadius: '10px', border: '1px solid rgba(255,255,255,0.1)', cursor: 'pointer', backgroundColor: '#000000' }}
        />
        <span style={{ fontSize: '11px', color: '#9a9aa0' }}>{activeItem?.name ?? 'Bulat Prosedural'}</span>
      </div>

      {pickerOpen && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', padding: '10px', borderRadius: '10px', backgroundColor: '#202023', border: '1px solid rgba(255,255,255,0.08)' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px', maxHeight: '190px', overflowY: 'auto' }}>
            {items.map((it) => {
              const sel = it.id === selectedId;
              return (
                <button
                  key={it.id}
                  type="button"
                  onClick={() => { onSelect(it.id); setPickerOpen(false); }}
                  style={{
                    padding: '6px 4px', borderRadius: '7px', cursor: 'pointer',
                    border: sel ? '1.5px solid #2b6ff7' : '1px solid rgba(255,255,255,0.06)',
                    backgroundColor: sel ? '#232e42' : '#161618', color: '#e4e4e7', fontSize: '10.5px', textAlign: 'center',
                  }}
                >
                  {it.name}
                </button>
              );
            })}
          </div>
          {onImportAbr && (
            <>
              <input
                ref={fileRef}
                type="file"
                accept=".abr"
                style={{ display: 'none' }}
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (f) onImportAbr(await f.arrayBuffer());
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px', height: '28px', borderRadius: '7px', border: '1px solid rgba(255,255,255,0.1)', backgroundColor: '#2a2a2e', color: '#e4e4e7', fontSize: '11.5px', cursor: 'pointer' }}
              >
                <Upload size={13} /> Impor sampel kuas (.abr)
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
};
