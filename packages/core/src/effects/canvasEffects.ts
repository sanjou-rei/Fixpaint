import { ResolvedEffect } from './types';

interface ParsedRGBA {
  r: number;
  g: number;
  b: number;
  a: number;
}

/**
 * Parses hex (#rgb, #rrggbb, #rrggbbaa) or rgb/rgba color strings into numeric RGBA components.
 */
function parseColorToRgba(str: string): ParsedRGBA | null {
  const trimmed = str.trim();
  if (trimmed.startsWith('#')) {
    let hex = trimmed.slice(1);
    if (hex.length === 3) {
      hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
    }
    if (hex.length === 6) {
      const num = parseInt(hex, 16);
      return {
        r: (num >> 16) & 255,
        g: (num >> 8) & 255,
        b: num & 255,
        a: 1.0,
      };
    }
    if (hex.length === 8) {
      const num = parseInt(hex, 16);
      return {
        r: (num >> 24) & 255,
        g: (num >> 16) & 255,
        b: (num >> 8) & 255,
        a: (num & 255) / 255,
      };
    }
  }

  const rgbaMatch = trimmed.match(
    /rgba?\s*\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)/
  );
  if (rgbaMatch) {
    return {
      r: parseInt(rgbaMatch[1], 10),
      g: parseInt(rgbaMatch[2], 10),
      b: parseInt(rgbaMatch[3], 10),
      a: rgbaMatch[4] !== undefined ? parseFloat(rgbaMatch[4]) : 1.0,
    };
  }

  return null;
}

/**
 * Resolves color string with opacity modulation into valid CSS color string.
 */
export function resolveColorWithOpacity(colorStr: string, opacity: number): string {
  const clampedOpacity = Math.max(0, Math.min(1, opacity));
  const parsed = parseColorToRgba(colorStr);
  if (!parsed) {
    return colorStr;
  }
  const finalAlpha = Math.max(0, Math.min(1, parsed.a * clampedOpacity));
  if (finalAlpha >= 0.999) {
    const toHex = (n: number) => n.toString(16).padStart(2, '0');
    return `#${toHex(parsed.r)}${toHex(parsed.g)}${toHex(parsed.b)}`;
  }
  return `rgba(${parsed.r}, ${parsed.g}, ${parsed.b}, ${Number(finalAlpha.toFixed(3))})`;
}

/**
 * Builds standard CSS filter string from resolved effects for Canvas 2D ctx.filter.
 * Preserves exact array ordering and supports Gaussian blur, color adjustment,
 * drop shadows with opacity modulation, and glow.
 */
export function buildCanvasFilterString(effects: ResolvedEffect[]): string {
  const filters: string[] = [];

  for (const eff of effects) {
    if (eff.type === 'gaussianBlur') {
      if (eff.radius > 0) {
        filters.push(`blur(${eff.radius.toFixed(2)}px)`);
      }
    } else if (eff.type === 'colorAdjustment') {
      const b = 1.0 + Math.max(-1.0, Math.min(2.0, eff.brightness));
      const c = 1.0 + Math.max(-1.0, Math.min(2.0, eff.contrast));
      const s = 1.0 + Math.max(-1.0, Math.min(3.0, eff.saturation));
      const hDeg = (eff.hueShift * 180) / Math.PI;

      filters.push(`brightness(${b.toFixed(2)})`);
      filters.push(`contrast(${c.toFixed(2)})`);
      filters.push(`saturate(${s.toFixed(2)})`);
      if (Math.abs(hDeg) > 0.01) {
        filters.push(`hue-rotate(${hDeg.toFixed(1)}deg)`);
      }
    } else if (eff.type === 'dropShadow') {
      const ox = eff.offset.x.toFixed(1);
      const oy = eff.offset.y.toFixed(1);
      const blur = Math.max(0, eff.blur).toFixed(1);
      const color = resolveColorWithOpacity(eff.color, eff.opacity);
      filters.push(`drop-shadow(${ox}px ${oy}px ${blur}px ${color})`);
    } else if (eff.type === 'glow') {
      const blur = Math.max(0, eff.radius * Math.max(0.1, eff.intensity)).toFixed(1);
      const glowAlpha = Math.max(0, Math.min(1, eff.intensity));
      const color = resolveColorWithOpacity(eff.color, glowAlpha);
      filters.push(`drop-shadow(0.0px 0.0px ${blur}px ${color})`);
      if (eff.intensity > 1.0) {
        const extraReps = Math.min(3, Math.floor(eff.intensity) - 1);
        for (let i = 0; i < extraReps; i++) {
          filters.push(`drop-shadow(0.0px 0.0px ${blur}px ${color})`);
        }
      }
    }
  }

  return filters.length > 0 ? filters.join(' ') : 'none';
}

/**
 * Applies shadow or glow properties from effects onto Canvas 2D context.
 */
export function applyCanvasShadowEffects(
  ctx: CanvasRenderingContext2D,
  effects: ResolvedEffect[]
): void {
  for (const eff of effects) {
    if (eff.type === 'dropShadow') {
      ctx.shadowColor = resolveColorWithOpacity(eff.color, eff.opacity);
      ctx.shadowBlur = eff.blur;
      ctx.shadowOffsetX = eff.offset.x;
      ctx.shadowOffsetY = eff.offset.y;
      break;
    } else if (eff.type === 'glow') {
      ctx.shadowColor = resolveColorWithOpacity(eff.color, Math.min(1, eff.intensity));
      ctx.shadowBlur = eff.radius * Math.max(0.1, eff.intensity);
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 0;
      break;
    }
  }
}

/**
 * Offscreen multi-pass accumulation blit helper for Canvas 2D directional blur along angle and distance.
 */
export function applyDirectionalBlur(
  ctx: CanvasRenderingContext2D,
  source: CanvasImageSource,
  distance: number,
  angle: number,
  width: number,
  height: number
): void {
  if (distance <= 0) {
    ctx.drawImage(source, 0, 0, width, height);
    return;
  }

  const totalDx = distance * Math.cos(angle);
  const totalDy = distance * Math.sin(angle);
  const numSamples = Math.min(16, Math.max(5, Math.ceil(distance)));

  const weights: number[] = [];
  let totalWeight = 0;
  for (let i = 0; i < numSamples; i++) {
    const t = (i / (numSamples - 1)) - 0.5;
    const w = Math.exp(-2 * Math.pow(2 * t, 2));
    weights.push(w);
    totalWeight += w;
  }

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  for (let i = 0; i < numSamples; i++) {
    const t = (i / (numSamples - 1)) - 0.5;
    const dx = t * totalDx;
    const dy = t * totalDy;
    const alpha = weights[i] / totalWeight;

    ctx.globalAlpha = Math.max(0.001, Math.min(1.0, alpha));
    ctx.drawImage(source, dx, dy, width, height);
  }

  ctx.restore();
}

/**
 * Applies resolved filter and shadow effects directly to a Canvas 2D rendering context.
 * Returns the applied CSS filter string.
 */
export function applyCanvasEffects(
  ctx: CanvasRenderingContext2D,
  effects: ResolvedEffect[]
): string {
  applyCanvasShadowEffects(ctx, effects);
  const filterString = buildCanvasFilterString(effects);
  ctx.filter = filterString;
  return filterString;
}
