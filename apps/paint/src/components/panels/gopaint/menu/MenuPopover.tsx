import { AnimatePresence, motion } from '../../../../data/gopaint/motionBridge';
import { MenuTab } from '../../../../types/gopaint/studio';
import { SPRING_POPOVER } from '../../../../data/gopaint/studioPresets';
import { SegmentedTabs, TabOption } from '../ui/SegmentedTabs';
import { CanvasTabPanel } from './CanvasTabPanel';
import { DetailsTabPanel } from './DetailsTabPanel';
import { ExportTabPanel } from './ExportTabPanel';
import { MenuTabPanel } from './MenuTabPanel';

interface MenuPopoverProps {
  activeTab: MenuTab;
  onTabChange: (tab: MenuTab) => void;
  showGuides: boolean;
  onToggleGuides: () => void;
  animationAssist: boolean;
  onToggleAnimationAssist: () => void;
  timelapseEnabled: boolean;
  onToggleTimelapse: () => void;
  canvasRotation: number;
  canvasScale: number;
  onFlipHorizontal: () => void;
  onFlipVertical: () => void;
  onRotateCanvas: () => void;
  onToggleCanvasScale: () => void;
  onOpenImport: () => void;
  onToggleReference: () => void;
  onOpenExportModal?: (format?: string) => void;
  layerCount: number;
}

const MENU_TABS: readonly TabOption<MenuTab>[] = [
  { id: 'menu', label: 'Menu' },
  { id: 'kanvas', label: 'Kanvas' },
  { id: 'ekspor', label: 'Ekspor' },
  { id: 'perincian', label: 'Perincian' },
];

export function MenuPopover(props: MenuPopoverProps) {
  return (
    <motion.section
      aria-label="Panel menu kanvas"
      layout
      initial={{ opacity: 0, scale: 0.92, y: -10 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.92, y: -8, transition: { duration: 0.14 } }}
      transition={SPRING_POPOVER}
      style={{ transformOrigin: 'top right' }}
      className="fixed top-[66px] right-3.5 sm:right-5 z-30 w-[308px] sm:w-[328px] rounded-[20px] studio-chrome shadow-[0_22px_54px_rgba(0,0,0,0.45)] overflow-hidden"
    >
      <div className="p-3 pb-2">
        <SegmentedTabs
          tabs={MENU_TABS}
          activeId={props.activeTab}
          onChange={props.onTabChange}
          layoutId="menuTabPill"
          ariaLabel="Tab menu"
          pillBgClass="bg-[#3E3E42]"
        />
      </div>

      <div className="px-4 pb-4 pt-1">
        <AnimatePresence mode="wait" initial={false}>
          {props.activeTab === 'menu' && (
            <MenuTabPanel
              key="menu"
              showGuides={props.showGuides}
              onToggleGuides={props.onToggleGuides}
              animationAssist={props.animationAssist}
              onToggleAnimationAssist={props.onToggleAnimationAssist}
              timelapseEnabled={props.timelapseEnabled}
              onToggleTimelapse={props.onToggleTimelapse}
              onOpenImport={props.onOpenImport}
              onToggleReference={props.onToggleReference}
              onNavigateTab={props.onTabChange}
            />
          )}
          {props.activeTab === 'kanvas' && (
            <CanvasTabPanel
              key="kanvas"
              canvasRotation={props.canvasRotation}
              canvasScale={props.canvasScale}
              onFlipHorizontal={props.onFlipHorizontal}
              onFlipVertical={props.onFlipVertical}
              onRotateCanvas={props.onRotateCanvas}
              onToggleCanvasScale={props.onToggleCanvasScale}
            />
          )}
          {props.activeTab === 'ekspor' && (
            <ExportTabPanel key="ekspor" onExportFormat={props.onOpenExportModal} />
          )}
          {props.activeTab === 'perincian' && (
            <DetailsTabPanel
              key="perincian"
              layerCount={props.layerCount}
              onNavigateTab={props.onTabChange}
            />
          )}
        </AnimatePresence>
      </div>
    </motion.section>
  );
}
