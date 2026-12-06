import { Mat3 } from '@studio/core/math/mat3';
import { TextDefinition, TextLayoutResult, ResolvedGlyph } from './types';

/**
 * Computes multi-line text layout with tracking, leading, alignment,
 * and deterministic headless advance estimation fallback (0.6 * fontSize).
 */
export function layoutText(
  textDef: TextDefinition,
  measureFn?: (char: string, font: string) => number
): TextLayoutResult {
  const text = textDef.text || '';
  const fontSize = Math.max(1, textDef.fontSize || 16);
  const font = `${textDef.fontStyle || 'normal'} ${textDef.fontWeight || 'normal'} ${fontSize}px ${textDef.fontFamily || 'sans-serif'}`;
  const tracking = Number.isFinite(textDef.tracking) ? textDef.tracking : 0;

  // Leading: line height ratio (e.g. 1.2) or fixed px (> 3)
  const rawLeading = Number.isFinite(textDef.leading) ? textDef.leading : 1.2;
  const lineHeight = rawLeading > 3 ? rawLeading : fontSize * (rawLeading > 0 ? rawLeading : 1.2);

  const lines = text.split('\n');
  const glyphs: ResolvedGlyph[] = [];
  const lineMetrics: { y: number; width: number; charCount: number }[] = [];

  const charAdvance = (char: string): number => {
    if (measureFn) {
      try {
        const measured = measureFn(char, font);
        if (Number.isFinite(measured) && measured >= 0) {
          return measured;
        }
      } catch {
        // Fall back to headless default
      }
    }
    // Headless deterministic advance estimator: 0.6 * fontSize
    return fontSize * 0.6;
  };

  let globalCharIndex = 0;
  let maxLineWidth = 0;

  for (let lineIndex = 0; lineIndex < lines.length; lineIndex++) {
    const lineStr = lines[lineIndex];
    const chars = Array.from(lineStr);

    // Calculate natural advances for each character
    const advances = chars.map((ch) => charAdvance(ch));

    // Calculate total line width
    let lineWidth = 0;
    if (chars.length > 0) {
      const sumAdvances = advances.reduce((sum, w) => sum + w, 0);
      lineWidth = sumAdvances + Math.max(0, chars.length - 1) * tracking;
    }
    if (lineWidth > maxLineWidth) {
      maxLineWidth = lineWidth;
    }

    const lineY = lineIndex * lineHeight;
    lineMetrics.push({ y: lineY, width: lineWidth, charCount: chars.length });

    // Alignment horizontal start position
    let lineStartX = 0;
    if (textDef.align === 'center') {
      lineStartX = -lineWidth / 2;
    } else if (textDef.align === 'right') {
      lineStartX = -lineWidth;
    }

    let currentX = lineStartX;
    for (let charInLine = 0; charInLine < chars.length; charInLine++) {
      const ch = chars[charInLine];
      const adv = advances[charInLine];
      const baseX = currentX;
      const baseY = lineY;

      // Base matrix places glyph at (baseX, baseY)
      const matrix = Mat3.translation(baseX, baseY);

      glyphs.push({
        char: ch,
        index: globalCharIndex,
        lineIndex,
        baseX,
        baseY,
        offsetX: 0,
        offsetY: 0,
        scaleX: 1.0,
        scaleY: 1.0,
        rotation: 0.0,
        opacity: 1.0,
        matrix,
        basePosition: { x: baseX, y: baseY },
      });

      currentX += adv + tracking;
      globalCharIndex++;
    }
  }

  const totalHeight = lines.length * lineHeight;

  return {
    glyphs,
    totalWidth: maxLineWidth,
    totalHeight,
    width: maxLineWidth,
    height: totalHeight,
    bounds: {
      min: { x: 0, y: 0 },
      max: { x: maxLineWidth, y: totalHeight },
    },
    lines: lineMetrics,
    font,
    fontSize,
    fontFamily: textDef.fontFamily || 'sans-serif',
    fontWeight: textDef.fontWeight || 'normal',
    fontStyle: textDef.fontStyle || 'normal',
  };
}
