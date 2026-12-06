import { motion } from '../../../../data/gopaint/motionBridge';

interface SpringSwitchProps {
  checked: boolean;
  onToggle: () => void;
  ariaLabel: string;
}

export function SpringSwitch({ checked, onToggle, ariaLabel }: SpringSwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      onClick={onToggle}
      className={`relative flex items-center w-[42px] h-[24px] rounded-full p-[3px] transition-colors duration-200 cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] ${
        checked ? 'bg-[var(--accent)]' : 'bg-white/22'
      }`}
    >
      <motion.span
        layout
        transition={{ type: 'spring', stiffness: 520, damping: 32 }}
        className={`w-[18px] h-[18px] rounded-full bg-white shadow-sm ${
          checked ? 'ml-auto' : 'ml-0'
        }`}
      />
    </button>
  );
}
