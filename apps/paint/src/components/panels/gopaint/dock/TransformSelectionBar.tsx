import { useState } from 'react';
import { motion } from '../../../../data/gopaint/motionBridge';
import {
  Copy,
  Eraser,
  Feather,
  FlipHorizontal2,
  Grid2x2,
  PaintBucket,
  PlusSquare,
  RefreshCcw,
  RotateCcw,
  RotateCw,
  Save,
  Sparkles,
} from 'lucide-react';
import { SPRING_PILL } from '../../../../data/gopaint/studioPresets';
import { SelectionTab, TransformTab } from '../../../../types/gopaint/studio';
import { SegmentedTabs, TabOption } from '../ui/SegmentedTabs';

const TRANSFORM_TABS: readonly TabOption<TransformTab>[] = [
  { id: 'bebas', label: 'Bentuk bebas' },
  { id: 'seragam', label: 'Seragam' },
  { id: 'distorsi', label: 'Distorsi' },
  { id: 'melengkung', label: 'Melengkung' },
];

const SELECTION_TABS: readonly TabOption<SelectionTab>[] = [
  { id: 'tongkat', label: 'Tongkat' },
  { id: 'bebas', label: 'Tangan bebas' },
  { id: 'persegi', label: 'Persegi panjang' },
  { id: 'elips', label: 'Elips' },
];

interface TransformBarProps {
  tab: TransformTab;
  onTabChange: (tab: TransformTab) => void;
  onAction: (action: 'proyeksi' | 'balik' | 'putar' | 'reset') => void;
}

export function TransformBar({ tab, onTabChange, onAction }: TransformBarProps) {
  return (
    <div data-testid="bottom-transform-bar" className="flex flex-col items-center gap-2 max-w-[calc(100vw-24px)]">
      <div className="p-1 rounded-full studio-chrome shadow-[0_12px_30px_rgba(0,0,0,0.36)] overflow-x-auto max-w-full">
        <SegmentedTabs
          tabs={TRANSFORM_TABS}
          activeId={tab}
          onChange={onTabChange}
          layoutId="transformTabPill"
          ariaLabel="Mode transformasi"
        />
      </div>

      <div className="flex items-center gap-1 px-2.5 py-1.5 rounded-2xl studio-chrome shadow-[0_14px_34px_rgba(0,0,0,0.4)] overflow-x-auto max-w-full">
        {[
          { id: 'proyeksi' as const, label: 'Proyeksi', icon: Grid2x2 },
          { id: 'balik' as const, label: 'Balik', icon: FlipHorizontal2 },
          { id: 'putar' as const, label: 'Putar', icon: RotateCw },
          { id: 'reset' as const, label: 'Atur ulang', icon: RotateCcw },
        ].map(({ id, label, icon: Icon }) => (
          <motion.button
            key={id}
            type="button"
            whileTap={{ scale: 0.9 }}
            onClick={() => onAction(id)}
            className="flex flex-col items-center justify-center gap-1 min-w-[64px] px-3 py-1.5 rounded-xl text-[var(--text-secondary)] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <Icon className="w-[17px] h-[17px]" aria-hidden="true" />
            <span className="text-[11px] font-medium whitespace-nowrap">{label}</span>
          </motion.button>
        ))}
      </div>
    </div>
  );
}

interface SelectionBarProps {
  tab: SelectionTab;
  onTabChange: (tab: SelectionTab) => void;
}

export function SelectionBar({ tab, onTabChange }: SelectionBarProps) {
  const [op, setOp] = useState<'tambah' | 'hapus'>('tambah');
  const [pulseId, setPulseId] = useState<string | null>(null);

  const triggerSub = (id: string) => {
    setPulseId(id);
    window.setTimeout(() => setPulseId((curr) => (curr === id ? null : curr)), 320);
  };

  return (
    <div data-testid="bottom-selection-bar" className="flex flex-col items-center gap-2 max-w-[calc(100vw-24px)]">
      <div className="p-1 rounded-full studio-chrome shadow-[0_12px_30px_rgba(0,0,0,0.36)] overflow-x-auto max-w-full">
        <SegmentedTabs
          tabs={SELECTION_TABS}
          activeId={tab}
          onChange={onTabChange}
          layoutId="selectionTabPill"
          ariaLabel="Mode seleksi"
        />
      </div>

      <div className="flex items-center gap-0.5 sm:gap-1 px-2 py-1.5 rounded-2xl studio-chrome shadow-[0_14px_34px_rgba(0,0,0,0.4)] overflow-x-auto max-w-full">
        {[
          { id: 'tambah' as const, label: 'Tambah', icon: PlusSquare },
          { id: 'hapus' as const, label: 'Hapus', icon: Eraser },
        ].map(({ id, label, icon: Icon }) => {
          const isActive = op === id;
          return (
            <motion.button
              key={id}
              type="button"
              whileTap={{ scale: 0.9 }}
              onClick={() => setOp(id)}
              aria-pressed={isActive}
              className={`relative flex flex-col items-center justify-center gap-1 min-w-[54px] px-2.5 py-1.5 rounded-xl transition-colors cursor-pointer ${
                isActive ? 'text-white' : 'text-[var(--text-secondary)] hover:text-white hover:bg-white/10'
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="selectionOpPill"
                  transition={SPRING_PILL}
                  className="absolute inset-0 rounded-xl bg-[var(--accent)]"
                />
              )}
              <Icon className="relative z-10 w-[16px] h-[16px]" aria-hidden="true" />
              <span className="relative z-10 text-[10.5px] font-medium whitespace-nowrap">
                {label}
              </span>
            </motion.button>
          );
        })}

        <div aria-hidden="true" className="w-px h-7 bg-white/12 mx-0.5 shrink-0" />

        {[
          { id: 'inversi', label: 'Inversi', icon: RefreshCcw },
          { id: 'bulu', label: 'Bulu', icon: Feather },
          { id: 'simpan', label: 'Simpan', icon: Save },
          { id: 'isi', label: 'Isi', icon: PaintBucket },
          { id: 'salin', label: 'Salin & tempel', icon: Copy },
          { id: 'reset', label: 'Atur ulang', icon: Sparkles },
        ].map(({ id, label, icon: Icon }) => (
          <motion.button
            key={id}
            type="button"
            whileTap={{ scale: 0.9 }}
            onClick={() => triggerSub(id)}
            className={`flex flex-col items-center justify-center gap-1 min-w-[52px] px-2 py-1.5 rounded-xl transition-colors cursor-pointer ${
              pulseId === id
                ? 'bg-white/15 text-[#60A5FA]'
                : 'text-[var(--text-secondary)] hover:text-white hover:bg-white/10'
            }`}
          >
            <Icon className="w-[16px] h-[16px]" aria-hidden="true" />
            <span className="text-[10.5px] font-medium whitespace-nowrap">{label}</span>
          </motion.button>
        ))}
      </div>
    </div>
  );
}
