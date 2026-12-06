import { useRef, useState } from 'react';
import { AnimatePresence, motion } from '../../../../data/gopaint/motionBridge';
import { Pipette } from 'lucide-react';
import { SPRING_POPOVER } from '../../../../data/gopaint/studioPresets';
import { hexToHsv, hsvToHex } from '../../../../data/gopaint/colorMath';
import { ColorTab, HsvColor } from '../../../../types/gopaint/studio';
import { SegmentedTabs, TabOption } from '../ui/SegmentedTabs';
import { ColorWheelTab } from './ColorWheelTab';
import { SlidersTab } from './SlidersTab';
import { SvPaletteTab } from './SvPaletteTab';
import { SwatchCardsTab } from './SwatchCardsTab';
import { SwatchFooterGrid } from './SwatchFooterGrid';

interface ColorPopoverProps {
  hsv: HsvColor;
  previousColorHex: string;
  recentColors: string[];
  activeTab: ColorTab;
  onTabChange: (tab: ColorTab) => void;
  onChangeHsv: (next: HsvColor) => void;
  onCommitColor: (hex: string) => void;
  onSwapPrevious: () => void;
}

const COLOR_TABS: readonly TabOption<ColorTab>[] = [
  { id: 'palet', label: 'Palet' },
  { id: 'cincin', label: 'Cincin' },
  { id: 'penggeser', label: 'Penggeser' },
  { id: 'kartu', label: 'Kartu' },
];

export function ColorPopover({
  hsv,
  previousColorHex,
  recentColors,
  activeTab,
  onTabChange,
  onChangeHsv,
  onCommitColor,
  onSwapPrevious,
}: ColorPopoverProps) {
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [isDraggingPanel, setIsDraggingPanel] = useState(false);
  const [tabDirection, setTabDirection] = useState(1);
  const dragOriginRef = useRef({ startX: 0, startY: 0, origX: 0, origY: 0 });

  const activeHex = hsvToHex(hsv);

  const handleTabChange = (nextTab: ColorTab) => {
    const prevIdx = COLOR_TABS.findIndex((t) => t.id === activeTab);
    const nextIdx = COLOR_TABS.findIndex((t) => t.id === nextTab);
    setTabDirection(nextIdx >= prevIdx ? 1 : -1);
    onTabChange(nextTab);
  };

  const handleSelectSwatch = (hex: string) => {
    onChangeHsv(hexToHsv(hex));
    onCommitColor(hex);
  };

  return (
    <motion.section
      data-testid="color-popover"
      aria-label="Palet warna"
      initial={{ opacity: 0, scale: 0.92, y: -12 }}
      animate={{ opacity: 1, scale: 1, x: offset.x, y: offset.y }}
      exit={{ opacity: 0, scale: 0.92, y: -10, transition: { duration: 0.14 } }}
      transition={isDraggingPanel ? { duration: 0 } : SPRING_POPOVER}
      style={{ transformOrigin: 'top right' }}
      className="fixed top-[66px] right-3.5 sm:right-5 z-30 w-[308px] sm:w-[322px] rounded-[20px] studio-chrome shadow-[0_24px_60px_rgba(0,0,0,0.48)] select-none"
    >
      <div
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          setIsDraggingPanel(true);
          dragOriginRef.current = {
            startX: e.clientX,
            startY: e.clientY,
            origX: offset.x,
            origY: offset.y,
          };
        }}
        onPointerMove={(e) => {
          if (!isDraggingPanel) return;
          setOffset({
            x: dragOriginRef.current.origX + (e.clientX - dragOriginRef.current.startX),
            y: dragOriginRef.current.origY + (e.clientY - dragOriginRef.current.startY),
          });
        }}
        onPointerUp={() => setIsDraggingPanel(false)}
        onPointerCancel={() => setIsDraggingPanel(false)}
        onDoubleClick={() => setOffset({ x: 0, y: 0 })}
        className="pt-2 pb-1 px-4 flex flex-col cursor-grab active:cursor-grabbing touch-none"
        title="Seret untuk memindahkan palet warna (klik ganda untuk kembali)"
      >
        <div className="mx-auto w-10 h-[3px] rounded-full bg-[var(--accent)] mb-2" />
        <div className="flex items-center justify-between">
          <h2 className="text-[16px] font-semibold tracking-tight">Warna</h2>
          <div className="flex items-center gap-1.5">
            <motion.span
              key={activeHex}
              initial={{ scale: 0.88 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 520, damping: 24 }}
              className="w-8 h-5 rounded-[6px] border border-white/15 shadow-inner"
              style={{ backgroundColor: activeHex }}
              aria-label={`Warna saat ini ${activeHex}`}
            />
            <motion.button
              type="button"
              whileTap={{ scale: 0.88 }}
              onClick={onSwapPrevious}
              aria-label={`Tukar dengan warna sebelumnya ${previousColorHex}`}
              className="w-8 h-5 rounded-[6px] border border-white/15 shadow-inner cursor-pointer"
              style={{ backgroundColor: previousColorHex }}
            />
          </div>
        </div>
      </div>

      <div className="px-3.5 pt-1.5 pb-2.5">
        <SegmentedTabs
          tabs={COLOR_TABS}
          activeId={activeTab}
          onChange={handleTabChange}
          layoutId="colorTabPill"
          ariaLabel="Mode pemilih warna"
        />
      </div>

      <motion.div
        layout
        transition={{ type: 'spring', stiffness: 420, damping: 34 }}
        className="px-3.5 pb-3.5 overflow-x-clip"
      >
        <AnimatePresence mode="wait" initial={false}>
          {activeTab === 'palet' && (
            <SvPaletteTab
              key="palet"
              hsv={hsv}
              direction={tabDirection}
              onChangeHsv={onChangeHsv}
              onCommitColor={onCommitColor}
            />
          )}
          {activeTab === 'cincin' && (
            <ColorWheelTab
              key="cincin"
              hsv={hsv}
              direction={tabDirection}
              onChangeHsv={onChangeHsv}
              onCommitColor={onCommitColor}
            />
          )}
          {activeTab === 'penggeser' && (
            <SlidersTab
              key="penggeser"
              hsv={hsv}
              direction={tabDirection}
              onChangeHsv={onChangeHsv}
            />
          )}
          {activeTab === 'kartu' && (
            <SwatchCardsTab
              key="kartu"
              activeHex={activeHex}
              direction={tabDirection}
              onSelectSwatch={handleSelectSwatch}
            />
          )}
        </AnimatePresence>

        <div className="mt-2.5 flex items-center justify-between py-1">
          <motion.button
            type="button"
            whileTap={{ scale: 0.86 }}
            onClick={() => handleSelectSwatch('#3A6B94')}
            aria-label="Pipet warna"
            className="flex items-center justify-center w-7 h-7 rounded-lg text-[var(--text-secondary)] hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <Pipette className="w-4 h-4" aria-hidden="true" />
          </motion.button>

          <div className="flex items-center gap-2 text-[11.5px]">
            <span className="text-[var(--text-muted)]">Hex</span>
            <span
              data-testid="hex-readout"
              className="px-2 py-0.5 rounded-md bg-[var(--chrome-elevated)] text-[var(--text-primary)] font-mono tabular-nums tracking-tight"
            >
              {activeHex}
            </span>
          </div>
        </div>

        {(activeTab === 'palet' || activeTab === 'cincin') && (
          <SwatchFooterGrid
            activeHex={activeHex}
            recentColors={recentColors}
            onSelectSwatch={handleSelectSwatch}
          />
        )}
      </motion.div>
    </motion.section>
  );
}
