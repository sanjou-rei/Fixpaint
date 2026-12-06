import React, { useRef, useState } from 'react';
import { DESIGN_TOKENS } from '../../data/designTokens';

export interface ColorWheelProps {
  hsv: [number, number, number];
  onChange: (hsv: [number, number, number]) => void;
}

const WHEEL_SIZE = 212;
const RING_THICKNESS = 24;
const INNER_DIAMETER = WHEEL_SIZE - RING_THICKNESS * 2;
const SV_SIZE = 108;
const CENTER = WHEEL_SIZE / 2;
const RING_MID_RADIUS = CENTER - RING_THICKNESS / 2;

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function wrapHue(h: number): number {
  const m = h % 360;
  return m < 0 ? m + 360 : m;
}

export const ColorWheel: React.FC<ColorWheelProps> = ({ hsv, onChange }) => {
  const [h, s, v] = hsv;
  const ringRef = useRef<HTMLDivElement | null>(null);
  const svRef = useRef<HTMLDivElement | null>(null);
  const [dragMode, setDragMode] = useState<'hue' | 'sv' | null>(null);
  const [focusedPart, setFocusedPart] = useState<'hue' | 'sv' | null>(null);

  const updateHueFromPointer = (clientX: number, clientY: number) => {
    const rect = ringRef.current?.getBoundingClientRect();
    if (!rect) return;
    const dx = clientX - (rect.left + rect.width / 2);
    const dy = clientY - (rect.top + rect.height / 2);
    const nextH = wrapHue((Math.atan2(dy, dx) * 180) / Math.PI);
    onChange([nextH, s, v]);
  };

  const updateSvFromPointer = (clientX: number, clientY: number) => {
    const rect = svRef.current?.getBoundingClientRect();
    if (!rect) return;
    const nextS = clamp((clientX - rect.left) / Math.max(1, rect.width), 0, 1);
    const nextV = clamp(1 - (clientY - rect.top) / Math.max(1, rect.height), 0, 1);
    onChange([h, nextS, nextV]);
  };

  const handleRingPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = ringRef.current?.getBoundingClientRect();
    if (!rect) return;
    const dx = e.clientX - (rect.left + rect.width / 2);
    const dy = e.clientY - (rect.top + rect.height / 2);
    const dist = Math.hypot(dx, dy);
    if (dist < INNER_DIAMETER / 2 - 4 || dist > CENTER + 8) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragMode('hue');
    updateHueFromPointer(e.clientX, e.clientY);
  };

  const handleSvPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragMode('sv');
    updateSvFromPointer(e.clientX, e.clientY);
  };

  const handleHueKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 15 : 5;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault();
      onChange([wrapHue(h + step), s, v]);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault();
      onChange([wrapHue(h - step), s, v]);
    }
  };

  const handleSvKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const step = e.shiftKey ? 0.1 : 0.03;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      onChange([h, clamp(s + step, 0, 1), v]);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      onChange([h, clamp(s - step, 0, 1), v]);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      onChange([h, s, clamp(v + step, 0, 1)]);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      onChange([h, s, clamp(v - step, 0, 1)]);
    }
  };

  const hueRad = (h * Math.PI) / 180;
  const hueMarkerX = CENTER + Math.cos(hueRad) * RING_MID_RADIUS;
  const hueMarkerY = CENTER + Math.sin(hueRad) * RING_MID_RADIUS;

  return (
    <div style={{ display: 'flex', justifyContent: 'center', padding: '4px 0' }}>
      <div
        ref={ringRef}
        role="slider"
        tabIndex={0}
        aria-label="Hue wheel"
        aria-valuemin={0}
        aria-valuemax={360}
        aria-valuenow={Math.round(h)}
        onKeyDown={handleHueKeyDown}
        onFocus={() => setFocusedPart('hue')}
        onBlur={() => setFocusedPart((p) => (p === 'hue' ? null : p))}
        onPointerDown={handleRingPointerDown}
        onPointerMove={(e) => {
          if (dragMode === 'hue') updateHueFromPointer(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          if (dragMode === 'hue') {
            if (e.currentTarget.hasPointerCapture(e.pointerId)) {
              e.currentTarget.releasePointerCapture(e.pointerId);
            }
            setDragMode(null);
          }
        }}
        style={{
          position: 'relative',
          width: `${WHEEL_SIZE}px`,
          height: `${WHEEL_SIZE}px`,
          borderRadius: '50%',
          background:
            'conic-gradient(from 90deg, #ff0000 0deg, #ffff00 60deg, #00ff00 120deg, #00ffff 180deg, #0000ff 240deg, #ff00ff 300deg, #ff0000 360deg)',
          boxShadow:
            focusedPart === 'hue'
              ? `0 0 0 3px ${DESIGN_TOKENS.colors.accent}, 0 8px 24px rgba(0,0,0,0.45)`
              : '0 8px 24px rgba(0,0,0,0.45)',
          outline: 'none',
          touchAction: 'none',
          cursor: dragMode === 'hue' ? 'grabbing' : 'crosshair',
          userSelect: 'none',
        }}
      >
        <div
          style={{
            position: 'absolute',
            top: `${RING_THICKNESS}px`,
            left: `${RING_THICKNESS}px`,
            width: `${INNER_DIAMETER}px`,
            height: `${INNER_DIAMETER}px`,
            borderRadius: '50%',
            backgroundColor: DESIGN_TOKENS.colors.surfaceElevated,
            border: `1px solid ${DESIGN_TOKENS.colors.borderStrong}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <div
            ref={svRef}
            role="slider"
            tabIndex={0}
            aria-label="Saturation and Value pad"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(s * 100)}
            aria-valuetext={`Saturation ${Math.round(s * 100)}%, Value ${Math.round(v * 100)}%`}
            onKeyDown={handleSvKeyDown}
            onFocus={(e) => {
              e.stopPropagation();
              setFocusedPart('sv');
            }}
            onBlur={() => setFocusedPart((p) => (p === 'sv' ? null : p))}
            onPointerDown={handleSvPointerDown}
            onPointerMove={(e) => {
              if (dragMode === 'sv') {
                e.stopPropagation();
                updateSvFromPointer(e.clientX, e.clientY);
              }
            }}
            onPointerUp={(e) => {
              if (dragMode === 'sv') {
                e.stopPropagation();
                if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                  e.currentTarget.releasePointerCapture(e.pointerId);
                }
                setDragMode(null);
              }
            }}
            style={{
              position: 'relative',
              width: `${SV_SIZE}px`,
              height: `${SV_SIZE}px`,
              borderRadius: DESIGN_TOKENS.radius.sm,
              backgroundColor: `hsl(${h}, 100%, 50%)`,
              backgroundImage:
                'linear-gradient(to top, #000000, rgba(0, 0, 0, 0)), linear-gradient(to right, #ffffff, rgba(255, 255, 255, 0))',
              border: `1px solid ${
                focusedPart === 'sv' ? DESIGN_TOKENS.colors.accent : DESIGN_TOKENS.colors.borderStrong
              }`,
              boxShadow: focusedPart === 'sv' ? `0 0 0 2px ${DESIGN_TOKENS.colors.accent}` : 'none',
              outline: 'none',
              touchAction: 'none',
              cursor: dragMode === 'sv' ? 'grabbing' : 'crosshair',
            }}
          >
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                left: `${s * 100}%`,
                top: `${(1 - v) * 100}%`,
                width: '14px',
                height: '14px',
                borderRadius: '50%',
                border: '2px solid #ffffff',
                boxShadow: '0 0 0 1.5px rgba(0, 0, 0, 0.75)',
                transform: 'translate(-50%, -50%)',
                pointerEvents: 'none',
              }}
            />
          </div>
        </div>

        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            left: `${hueMarkerX}px`,
            top: `${hueMarkerY}px`,
            width: '16px',
            height: '16px',
            borderRadius: '50%',
            backgroundColor: `hsl(${h}, 100%, 50%)`,
            border: '2.5px solid #ffffff',
            boxShadow: '0 2px 6px rgba(0,0,0,0.65)',
            transform: 'translate(-50%, -50%)',
            pointerEvents: 'none',
          }}
        />
      </div>
    </div>
  );
};
