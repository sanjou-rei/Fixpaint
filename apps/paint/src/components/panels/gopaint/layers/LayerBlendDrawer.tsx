import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from '../../../../data/gopaint/motionBridge';
import { Circle, Contrast, Moon, Palette, Sparkles, Sun } from 'lucide-react';
import { clamp } from '../../../../data/gopaint/colorMath';
import { BLEND_MODE_OPTIONS } from '../../../../data/gopaint/studioPresets';
import { BlendCategory, LayerItem } from '../../../../types/gopaint/studio';
import { GradientSlider } from '../ui/GradientSlider';

interface LayerBlendDrawerProps {
  layer: LayerItem;
  onChangeBlendMode: (blendMode: string) => void;
  onChangeOpacity: (opacity: number) => void;
}

const WHEEL_HEIGHT = 176;
const ITEM_HEIGHT = 36;
const WHEEL_PAD = (WHEEL_HEIGHT - ITEM_HEIGHT) / 2;

const CATEGORY_ICONS: Record<BlendCategory, typeof Circle> = {
  normal: Circle,
  darken: Moon,
  lighten: Sun,
  contrast: Contrast,
  invert: Sparkles,
  component: Palette,
};

function BlendCategoryIcon({ category, active }: { category: BlendCategory; active?: boolean }) {
  const Icon = CATEGORY_ICONS[category] ?? Circle;
  return (
    <Icon
      className={`w-3.5 h-3.5 shrink-0 transition-colors ${active ? 'text-white' : 'text-[var(--text-muted)]'}`}
      aria-hidden="true"
    />
  );
}

export function LayerBlendDrawer({
  layer,
  onChangeBlendMode,
  onChangeOpacity,
}: LayerBlendDrawerProps) {
  const [showWheel, setShowWheel] = useState(false);
  const activeIdx = Math.max(
    0,
    BLEND_MODE_OPTIONS.findIndex((opt) => opt.label === layer.blendMode),
  );
  const [centeredIdx, setCenteredIdx] = useState(activeIdx);

  const scrollRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef({ active: false, startY: 0, startTop: 0, moved: false });
  const suppressClickRef = useRef(false);

  const currentCategory: BlendCategory = BLEND_MODE_OPTIONS[activeIdx]?.category ?? 'normal';

  useEffect(() => {
    setCenteredIdx(activeIdx);
  }, [activeIdx]);

  useEffect(() => {
    if (!showWheel || !scrollRef.current) return;
    scrollRef.current.scrollTop = activeIdx * ITEM_HEIGHT;
  }, [showWheel]);

  const handleWheelScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const idx = clamp(Math.round(el.scrollTop / ITEM_HEIGHT), 0, BLEND_MODE_OPTIONS.length - 1);
    if (idx !== centeredIdx) {
      setCenteredIdx(idx);
      const nextLabel = BLEND_MODE_OPTIONS[idx].label;
      if (nextLabel !== layer.blendMode) onChangeBlendMode(nextLabel);
    }
  };

  const snapWheel = () => {
    const el = scrollRef.current;
    if (!el) return;
    const idx = clamp(Math.round(el.scrollTop / ITEM_HEIGHT), 0, BLEND_MODE_OPTIONS.length - 1);
    el.scrollTo({ top: idx * ITEM_HEIGHT, behavior: 'smooth' });
  };

  return (
    <motion.div
      data-testid={`layer-drawer-${layer.id}`}
      initial={{ height: 0, opacity: 0 }}
      animate={{ height: 'auto', opacity: 1 }}
      exit={{ height: 0, opacity: 0 }}
      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
      className="overflow-hidden"
    >
      <div className="mt-1 mb-1 rounded-xl bg-[#1A1A1C] border border-white/8 p-2.5">
        <AnimatePresence mode="wait" initial={false}>
          {!showWheel ? (
            <motion.div
              key="summary"
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.14 }}
              className="flex flex-col gap-2.5"
            >
              <div className="flex flex-col gap-1">
                <span className="text-[11px] font-medium text-[var(--text-muted)] px-0.5">
                  Mode paduan
                </span>
                <motion.button
                  type="button"
                  data-testid="blend-mode-trigger"
                  whileTap={{ scale: 0.98 }}
                  onClick={() => setShowWheel(true)}
                  aria-label={`Ubah mode paduan, saat ini ${layer.blendMode}`}
                  className="flex items-center gap-2 px-2.5 py-2 rounded-lg bg-[#2C2C30] hover:bg-[#35353A] transition-colors cursor-pointer text-left"
                >
                  <BlendCategoryIcon category={currentCategory} />
                  <span className="text-[12.5px] font-medium text-[var(--text-primary)]">
                    {layer.blendMode}
                  </span>
                </motion.button>
              </div>

              <div className="flex flex-col gap-1 px-0.5">
                <div className="flex items-center justify-between text-[11.5px]">
                  <span className="text-[var(--text-muted)]">Opasitas</span>
                  <span className="text-[var(--text-primary)] font-medium tabular-nums">
                    {layer.opacity}%
                  </span>
                </div>
                <GradientSlider
                  label={`Opasitas ${layer.name}`}
                  value={layer.opacity}
                  min={0}
                  max={100}
                  accentFill
                  compact
                  showBadge={false}
                  onChange={onChangeOpacity}
                />
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="blend-wheel"
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.97 }}
              transition={{ duration: 0.16 }}
              className="relative overflow-hidden rounded-xl bg-[#151517]"
              style={{ height: WHEEL_HEIGHT }}
            >
              <div
                data-testid="blend-wheel-highlight"
                aria-hidden="true"
                className="pointer-events-none absolute left-1 right-1 top-1/2 -translate-y-1/2 rounded-xl bg-[var(--accent)] shadow-[0_4px_16px_rgba(10,132,255,0.35)]"
                style={{ height: ITEM_HEIGHT }}
              />
              <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-11 z-20 bg-gradient-to-b from-[#151517] via-[#151517]/65 to-transparent" />
              <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-11 z-20 bg-gradient-to-t from-[#151517] via-[#151517]/65 to-transparent" />

              <div
                ref={scrollRef}
                role="listbox"
                data-testid="blend-wheel-list"
                aria-label="Daftar mode paduan"
                onScroll={handleWheelScroll}
                onPointerDown={(e) => {
                  const el = scrollRef.current;
                  if (!el) return;
                  dragRef.current = { active: true, startY: e.clientY, startTop: el.scrollTop, moved: false };
                }}
                onPointerMove={(e) => {
                  const el = scrollRef.current;
                  if (!el || !dragRef.current.active) return;
                  const dy = e.clientY - dragRef.current.startY;
                  if (!dragRef.current.moved && Math.abs(dy) <= 4) return;
                  if (!dragRef.current.moved) {
                    dragRef.current.moved = true;
                    suppressClickRef.current = true;
                    if (!e.currentTarget.hasPointerCapture(e.pointerId)) {
                      e.currentTarget.setPointerCapture(e.pointerId);
                    }
                  }
                  el.scrollTop = dragRef.current.startTop - dy;
                }}
                onPointerUp={(e) => {
                  if (!dragRef.current.active) return;
                  dragRef.current.active = false;
                  if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
                  if (dragRef.current.moved) {
                    snapWheel();
                    window.setTimeout(() => { suppressClickRef.current = false; }, 50);
                  }
                }}
                onPointerCancel={() => { dragRef.current.active = false; snapWheel(); }}
                className="relative z-10 h-full overflow-y-auto snap-y snap-mandatory no-scrollbar cursor-grab active:cursor-grabbing select-none"
                style={{ paddingTop: WHEEL_PAD, paddingBottom: WHEEL_PAD }}
              >
                {BLEND_MODE_OPTIONS.map(({ label, category }, idx) => {
                  const dist = Math.abs(idx - centeredIdx);
                  const isCentered = dist === 0;
                  return (
                    <button
                      key={label}
                      type="button"
                      role="option"
                      aria-selected={isCentered}
                      onClick={() => {
                        if (suppressClickRef.current) return;
                        if (isCentered) { setShowWheel(false); return; }
                        setCenteredIdx(idx);
                        onChangeBlendMode(label);
                        scrollRef.current?.scrollTo({ top: idx * ITEM_HEIGHT, behavior: 'smooth' });
                      }}
                      style={{ height: ITEM_HEIGHT }}
                      className={`w-full snap-center flex items-center gap-2.5 px-3.5 text-left transition-all duration-150 cursor-pointer ${
                        isCentered
                          ? 'text-white font-semibold text-[13px] opacity-100 scale-100'
                          : dist === 1
                          ? 'text-white/80 font-normal text-[12.5px] opacity-80 scale-[0.97]'
                          : 'text-white/55 font-normal text-[12px] opacity-55 scale-[0.94]'
                      }`}
                    >
                      <BlendCategoryIcon category={category} active={isCentered} />
                      <span className="truncate">{label}</span>
                    </button>
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
