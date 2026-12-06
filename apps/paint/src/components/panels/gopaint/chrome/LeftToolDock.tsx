import { motion } from '../../../../data/gopaint/motionBridge';
import { Eraser, Hand, Paintbrush, Pipette } from 'lucide-react';
import { LeftTool } from '../../../../types/gopaint/studio';
import { VerticalPillSlider } from '../ui/VerticalPillSlider';

interface LeftToolDockProps {
  activeTool: LeftTool;
  brushSize: number;
  brushOpacity: number;
  onSelectTool: (tool: LeftTool) => void;
  onChangeSize: (size: number) => void;
  onChangeOpacity: (opacity: number) => void;
  onQuickEyedropper: () => void;
}

const TOOLS: { id: LeftTool; label: string; icon: typeof Paintbrush }[] = [
  { id: 'brush', label: 'Kuas', icon: Paintbrush },
  { id: 'smudge', label: 'Gosok', icon: Hand },
  { id: 'eraser', label: 'Penghapus', icon: Eraser },
  { id: 'eyedropper', label: 'Pipet warna', icon: Pipette },
];

export function LeftToolDock({
  activeTool,
  brushSize,
  brushOpacity,
  onSelectTool,
  onChangeSize,
  onChangeOpacity,
  onQuickEyedropper,
}: LeftToolDockProps) {
  return (
    <aside
      aria-label="Bilah alat sisi kiri"
      className="fixed left-3.5 sm:left-4 top-1/2 -translate-y-1/2 z-20 flex flex-col items-center gap-3"
    >
      <div className="flex flex-col items-center gap-1.5 py-2.5 px-1.5 rounded-full studio-chrome shadow-[0_14px_36px_rgba(0,0,0,0.34)]">
        <div className="flex flex-col items-center gap-1 pb-1.5 border-b border-white/10">
          {TOOLS.map(({ id, label, icon: Icon }) => {
            const isSelected = activeTool === id;
            return (
              <motion.button
                key={id}
                type="button"
                whileTap={{ scale: 0.88 }}
                onClick={() => onSelectTool(id)}
                aria-label={label}
                aria-pressed={isSelected}
                className={`relative flex items-center justify-center w-9 h-9 rounded-full transition-colors cursor-pointer ${
                  isSelected
                    ? 'text-[var(--accent)]'
                    : 'text-[var(--text-secondary)] hover:text-white'
                }`}
              >
                {isSelected && (
                  <motion.span
                    layoutId="activeLeftToolBg"
                    transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-white/10"
                  />
                )}
                <Icon className="relative z-10 w-[17px] h-[17px]" aria-hidden="true" />
              </motion.button>
            );
          })}
        </div>

        <div className="flex flex-col items-center gap-2.5 pt-1">
          <VerticalPillSlider label="Ukuran" value={brushSize} unit="px" onChange={onChangeSize} />
          <VerticalPillSlider
            label="Opasitas"
            value={brushOpacity}
            unit="%"
            onChange={onChangeOpacity}
          />
        </div>
      </div>

      <motion.button
        type="button"
        whileTap={{ scale: 0.86 }}
        onClick={onQuickEyedropper}
        aria-label="Ambil warna cepat"
        className="flex items-center justify-center w-10 h-10 rounded-full studio-chrome shadow-[0_8px_24px_rgba(0,0,0,0.3)] hover:bg-[#2F2F33] transition-colors cursor-pointer"
      >
        <span className="w-2.5 h-2.5 rounded-full bg-white/90" />
      </motion.button>
    </aside>
  );
}
