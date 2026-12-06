import React from 'react';
import { Minus, Plus } from 'lucide-react';

export interface CameraNumericFieldProps {
  label: string;
  value: number;
  onChange: (val: number) => void;
  step?: number;
  min?: number;
  max?: number;
  unit?: string;
  disabled?: boolean;
  decimalPlaces?: number;
  testId?: string;
}

export const CameraNumericField: React.FC<CameraNumericFieldProps> = ({
  label,
  value,
  onChange,
  step = 10,
  min = -10000,
  max = 10000,
  unit,
  disabled = false,
  decimalPlaces = 0,
  testId,
}) => {
  const handleStep = (direction: number) => {
    if (disabled) return;
    const next = Math.max(min, Math.min(max, value + direction * step));
    onChange(Number(next.toFixed(decimalPlaces)));
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    if (!isNaN(val)) {
      onChange(Math.max(min, Math.min(max, Number(val.toFixed(decimalPlaces)))));
    }
  };

  return (
    <div className={`am-camera-numeric-field ${disabled ? 'disabled' : ''}`}>
      <span className="am-camera-field-label">{label}</span>
      <div className="am-camera-stepper-box">
        <button
          type="button"
          className="am-stepper-btn"
          onClick={() => handleStep(-1)}
          disabled={disabled || value <= min}
          title={`Decrease ${label}`}
        >
          <Minus size={10} />
        </button>
        <input
          type="number"
          className="am-camera-field-input"
          value={Number.isFinite(value) ? value : 0}
          step={step}
          min={min}
          max={max}
          onChange={handleInputChange}
          disabled={disabled}
          data-testid={testId}
        />
        {unit && <span className="am-camera-field-unit">{unit}</span>}
        <button
          type="button"
          className="am-stepper-btn"
          onClick={() => handleStep(1)}
          disabled={disabled || value >= max}
          title={`Increase ${label}`}
        >
          <Plus size={10} />
        </button>
      </div>
    </div>
  );
};
