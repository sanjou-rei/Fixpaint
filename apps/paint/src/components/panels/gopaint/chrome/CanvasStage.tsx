import type { ReactNode } from 'react';
import { AnimatePresence, motion } from '../../../../data/gopaint/motionBridge';
import { AdjustmentValues, BottomDockState, SelectionTab, TransformTab } from '../../../../types/gopaint/studio';

interface CanvasStageProps {
  showGuides: boolean;
  canvasRotation: number;
  canvasFlipX: number;
  canvasFlipY: number;
  canvasScale: number;
  bottomDock: BottomDockState;
  transformTab: TransformTab;
  transformRotation: number;
  transformFlipX: number;
  selectionTab: SelectionTab;
  adjustments: AdjustmentValues;
  canvasSlot?: ReactNode;
  onCanvasTap: () => void;
}

export function CanvasStage({
  showGuides,
  canvasRotation,
  canvasFlipX,
  canvasFlipY,
  canvasScale,
  bottomDock,
  transformTab,
  transformRotation,
  transformFlipX,
  selectionTab,
  adjustments,
  canvasSlot,
  onCanvasTap,
}: CanvasStageProps) {
  const activeAdj = bottomDock?.kind === 'adjustment' ? bottomDock.id : null;

  const overlays = (
    <>
        <AnimatePresence>
          {showGuides && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="pointer-events-none absolute inset-0 studio-canvas-guides"
            />
          )}
        </AnimatePresence>

        {/* Transform Bounding Frame */}
        <AnimatePresence>
          {bottomDock?.kind === 'transform' && (
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.92 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
              className="pointer-events-none absolute inset-0 flex items-center justify-center"
            >
              <motion.div
                animate={{
                  rotate: transformRotation,
                  scaleX: transformFlipX,
                  skewX: transformTab === 'distorsi' ? -8 : 0,
                  borderRadius: transformTab === 'melengkung' ? '26px' : '4px',
                }}
                transition={{ type: 'spring', stiffness: 380, damping: 28 }}
                className="relative w-[48%] h-[54%] border-2 border-[var(--accent)] bg-[#0A84FF]/6 flex items-center justify-center"
              >
                {[
                  '-top-1.5 -left-1.5',
                  '-top-1.5 left-1/2 -translate-x-1/2',
                  '-top-1.5 -right-1.5',
                  'top-1/2 -right-1.5 -translate-y-1/2',
                  '-bottom-1.5 -right-1.5',
                  '-bottom-1.5 left-1/2 -translate-x-1/2',
                  '-bottom-1.5 -left-1.5',
                  'top-1/2 -left-1.5 -translate-y-1/2',
                ].map((posClass) => (
                  <span
                    key={posClass}
                    className={`absolute ${posClass} w-3 h-3 rounded-full bg-white border-2 border-[var(--accent)] shadow-sm`}
                  />
                ))}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Marching-Ants Selection Outline */}
        <AnimatePresence>
          {bottomDock?.kind === 'selection' && (
            <motion.div
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.92 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
              className="pointer-events-none absolute inset-0 flex items-center justify-center"
            >
              <div className="w-[52%] h-[56%] flex items-center justify-center">
                <svg viewBox="0 0 240 160" className="w-full h-full overflow-visible">
                  {selectionTab === 'elips' ? (
                    <ellipse
                      cx="120"
                      cy="80"
                      rx="108"
                      ry="68"
                      fill="rgba(10,132,255,0.06)"
                      stroke="#141413"
                      strokeWidth="1.6"
                      strokeDasharray="6 6"
                      className="animate-marching-ants"
                    />
                  ) : selectionTab === 'bebas' ? (
                    <path
                      d="M36 52 C70 10, 175 14, 206 58 C224 88, 198 144, 134 148 C72 152, 16 112, 36 52 Z"
                      fill="rgba(10,132,255,0.06)"
                      stroke="#141413"
                      strokeWidth="1.6"
                      strokeDasharray="6 6"
                      className="animate-marching-ants"
                    />
                  ) : (
                    <rect
                      x="14"
                      y="14"
                      width="212"
                      height="132"
                      rx={selectionTab === 'tongkat' ? 18 : 2}
                      fill="rgba(10,132,255,0.06)"
                      stroke="#141413"
                      strokeWidth="1.6"
                      strokeDasharray="6 6"
                      className="animate-marching-ants"
                    />
                  )}
                </svg>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Light Focus / Direction Reticle when Motion Blur, Perspective Blur, or Liquify is active */}
        <AnimatePresence>
          {(activeAdj === 'motion-blur' ||
            activeAdj === 'perspective-blur' ||
            activeAdj === 'liquify') && (
            <motion.div
              initial={{ opacity: 0, scale: 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.85 }}
              transition={{ type: 'spring', stiffness: 400, damping: 28 }}
              className="pointer-events-none absolute inset-0 flex items-center justify-center"
            >
              {activeAdj === 'motion-blur' && (
                <motion.div
                  animate={{ rotate: adjustments.motionBlur.angle }}
                  transition={{ type: 'spring', stiffness: 360, damping: 26 }}
                  className="flex items-center gap-2"
                >
                  <span className="w-2.5 h-2.5 rounded-full border-2 border-[var(--accent)] bg-white" />
                  <span className="w-24 h-0.5 bg-[var(--accent)]/80" />
                  <span className="w-0 h-0 border-y-[5px] border-y-transparent border-l-[9px] border-l-[var(--accent)]" />
                </motion.div>
              )}

              {activeAdj === 'perspective-blur' && (
                <div className="relative flex items-center justify-center">
                  <span className="w-28 h-28 rounded-full border border-dashed border-[var(--accent)]/60" />
                  <span className="absolute w-3.5 h-3.5 rounded-full bg-[var(--accent)] border-2 border-white shadow" />
                </div>
              )}

              {activeAdj === 'liquify' && (
                <motion.div
                  animate={{
                    width: 44 + adjustments.liquify.size * 1.1,
                    height: 44 + adjustments.liquify.size * 1.1,
                  }}
                  transition={{ type: 'spring', stiffness: 380, damping: 28 }}
                  className="rounded-full border-2 border-dashed border-[var(--accent)]/75 bg-[#0A84FF]/6 flex items-center justify-center"
                >
                  <span className="w-2 h-2 rounded-full bg-[var(--accent)]" />
                </motion.div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
    </>
  );

  return (
    <main
      onClick={onCanvasTap}
      className={
        canvasSlot
          ? 'relative w-full h-full flex items-center justify-center overflow-hidden'
          : 'w-full h-full flex items-center justify-center p-14 sm:p-20'
      }
    >
      {canvasSlot ? (
        <div className="relative w-full h-full flex items-center justify-center">
          {canvasSlot}
          {overlays}
        </div>
      ) : (
        <motion.div
          animate={{
            rotate: canvasRotation,
            scaleX: (canvasScale / 100) * canvasFlipX,
            scaleY: (canvasScale / 100) * canvasFlipY,
          }}
          transition={{ type: 'spring', stiffness: 320, damping: 28 }}
          className="relative w-full max-w-[820px] aspect-[16/10] bg-[var(--canvas-bg)] rounded-[4px] shadow-[0_12px_42px_rgba(0,0,0,0.14)] overflow-hidden flex items-center justify-center"
        >
          {overlays}
        </motion.div>
      )}
    </main>
  );
}
