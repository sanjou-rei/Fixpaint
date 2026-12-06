import { AnimatePresence, motion } from '../../../../data/gopaint/motionBridge';
import { DEFAULT_ADJUSTMENTS } from '../../../../data/gopaint/studioPresets';
import {
  AdjustmentValues,
  BottomDockState,
  SelectionTab,
  TransformTab,
} from '../../../../types/gopaint/studio';
import { BloomFilterBars } from '../adjustments/BloomFilterBars';
import { CurvesPanel } from '../adjustments/CurvesPanel';
import { ColorBalanceBottomBar, HsbBottomBar } from '../adjustments/HsbBalanceBars';
import { SelectionBar, TransformBar } from './TransformSelectionBar';

interface BottomDockHostProps {
  dock: BottomDockState;
  transformTab: TransformTab;
  selectionTab: SelectionTab;
  adjustments: AdjustmentValues;
  onTransformTabChange: (tab: TransformTab) => void;
  onSelectionTabChange: (tab: SelectionTab) => void;
  onTransformAction: (action: 'proyeksi' | 'balik' | 'putar' | 'reset') => void;
  onChangeAdjustments: (next: AdjustmentValues) => void;
  onCloseDock: () => void;
}

export function BottomDockHost({
  dock,
  transformTab,
  selectionTab,
  adjustments,
  onTransformTabChange,
  onSelectionTabChange,
  onTransformAction,
  onChangeAdjustments,
  onCloseDock,
}: BottomDockHostProps) {
  const dockKey = dock?.kind === 'adjustment' ? `adj-${dock.id}` : dock?.kind ?? 'empty';

  return (
    <AnimatePresence mode="wait">
      {dock && (
        <motion.div
          key={dockKey}
          initial={{ opacity: 0, y: 28, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 18, scale: 0.96, transition: { duration: 0.12 } }}
          transition={{ type: 'spring', stiffness: 460, damping: 32 }}
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 flex justify-center"
        >
          {dock.kind === 'transform' && (
            <TransformBar
              tab={transformTab}
              onTabChange={onTransformTabChange}
              onAction={onTransformAction}
            />
          )}

          {dock.kind === 'selection' && (
            <SelectionBar tab={selectionTab} onTabChange={onSelectionTabChange} />
          )}

          {dock.kind === 'adjustment' && dock.id === 'hsb' && (
            <HsbBottomBar
              values={adjustments.hsb}
              onChange={(hsb) => onChangeAdjustments({ ...adjustments, hsb })}
              onClose={onCloseDock}
            />
          )}

          {dock.kind === 'adjustment' && dock.id === 'color-balance' && (
            <ColorBalanceBottomBar
              tone={adjustments.balanceTone}
              balance={adjustments.balance}
              onToneChange={(balanceTone) => onChangeAdjustments({ ...adjustments, balanceTone })}
              onChangeTriple={(tone, next) =>
                onChangeAdjustments({
                  ...adjustments,
                  balance: { ...adjustments.balance, [tone]: next },
                })
              }
              onClose={onCloseDock}
            />
          )}

          {dock.kind === 'adjustment' && dock.id === 'curves' && (
            <CurvesPanel
              channel={adjustments.curveChannel}
              curves={adjustments.curves}
              onChannelChange={(curveChannel) =>
                onChangeAdjustments({ ...adjustments, curveChannel })
              }
              onUpdatePoints={(ch, pts) =>
                onChangeAdjustments({
                  ...adjustments,
                  curves: { ...adjustments.curves, [ch]: pts },
                })
              }
              onResetChannel={(ch) =>
                onChangeAdjustments({
                  ...adjustments,
                  curves: { ...adjustments.curves, [ch]: DEFAULT_ADJUSTMENTS.curves[ch] },
                })
              }
              onClose={onCloseDock}
            />
          )}

          {dock.kind === 'adjustment' &&
            dock.id !== 'hsb' &&
            dock.id !== 'color-balance' &&
            dock.id !== 'curves' && (
              <BloomFilterBars
                id={dock.id}
                values={adjustments}
                onChange={onChangeAdjustments}
                onClose={onCloseDock}
              />
            )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
