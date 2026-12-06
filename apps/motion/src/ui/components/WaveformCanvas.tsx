import React, { useRef, useEffect } from 'react';

export interface WaveformCanvasProps {
  peaks: number[];
  color?: string;
  height?: number;
  width?: number | string;
  className?: string;
}

/**
 * WaveformCanvas renders audio peak envelope visualizations
 * for timeline audio clips.
 */
export const WaveformCanvas: React.FC<WaveformCanvasProps> = ({
  peaks,
  color = '#10b981',
  height = 24,
  width = '100%',
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;

    ctx.clearRect(0, 0, w, h);

    if (!peaks || peaks.length === 0) return;

    const binCount = peaks.length;
    const barSpacing = w / binCount;
    const barWidth = Math.max(1, barSpacing - 0.5);

    ctx.fillStyle = color;

    for (let i = 0; i < binCount; i++) {
      const peak = Math.max(0, Math.min(1, peaks[i]));
      const barHeight = Math.max(2, peak * (h * 0.88));
      const x = i * barSpacing;
      const y = (h - barHeight) / 2;

      ctx.fillRect(x, y, barWidth, barHeight);
    }
  }, [peaks, color, height]);

  return (
    <canvas
      ref={canvasRef}
      className={`am-waveform-canvas ${className}`}
      width={typeof width === 'number' ? width : 300}
      height={height}
      style={{
        width: typeof width === 'number' ? `${width}px` : width,
        height: `${height}px`,
        display: 'block',
      }}
      data-testid="waveform-canvas"
      data-peaks-count={peaks?.length ?? 0}
    />
  );
};
