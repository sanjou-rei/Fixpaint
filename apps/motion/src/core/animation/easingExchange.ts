/**
 * Standard CSS named easing curves mapped to Alight Motion [x1, y1, x2, y2]
 */
export const CSS_NAMED_CURVES: Record<string, [number, number, number, number]> = {
  linear: [0.0, 0.0, 1.0, 1.0],
  ease: [0.25, 0.1, 0.25, 1.0],
  'ease-in': [0.42, 0.0, 1.0, 1.0],
  easein: [0.42, 0.0, 1.0, 1.0],
  'ease-out': [0.0, 0.0, 0.58, 1.0],
  easeout: [0.0, 0.0, 0.58, 1.0],
  'ease-in-out': [0.42, 0.0, 0.58, 1.0],
  easeinout: [0.42, 0.0, 0.58, 1.0],
};

/**
 * Converts an Alight Motion cubic Bézier curve 4-tuple [x1, y1, x2, y2] into a CSS cubic-bezier string.
 */
export function convertAmCurveToCss(curve: [number, number, number, number]): string {
  if (!Array.isArray(curve) || curve.length !== 4) {
    throw new Error('Alight Motion curve must be a 4-tuple [x1, y1, x2, y2]');
  }
  const [x1, y1, x2, y2] = curve;
  if (![x1, y1, x2, y2].every((n) => typeof n === 'number' && Number.isFinite(n))) {
    throw new Error('Alight Motion curve parameters must be finite numbers');
  }

  const formatNum = (n: number) => {
    const rounded = Math.round(n * 10000) / 10000;
    return String(rounded);
  };

  return `cubic-bezier(${formatNum(x1)}, ${formatNum(y1)}, ${formatNum(x2)}, ${formatNum(y2)})`;
}

/**
 * Converts a CSS easing curve string (functional cubic-bezier or named preset) into an Alight Motion 4-tuple.
 */
export function convertCssToAmCurve(cssString: string): [number, number, number, number] {
  if (typeof cssString !== 'string') {
    throw new Error('CSS easing curve must be a string');
  }

  const trimmed = cssString.trim().toLowerCase();

  // 1. Check named CSS presets
  if (CSS_NAMED_CURVES[trimmed]) {
    return [...CSS_NAMED_CURVES[trimmed]];
  }

  // 2. Parse cubic-bezier(...)
  const match = trimmed.match(/^cubic-bezier\s*\(([^)]+)\)$/);
  if (!match) {
    throw new Error(`Unsupported or invalid CSS easing curve string: "${cssString}"`);
  }

  const rawArgs = match[1].split(',');
  if (rawArgs.length !== 4) {
    throw new Error(`cubic-bezier expects 4 parameters, received ${rawArgs.length}: "${cssString}"`);
  }

  const parsed = rawArgs.map((arg) => {
    const val = parseFloat(arg.trim());
    if (isNaN(val)) {
      throw new Error(`Invalid numeric parameter in cubic-bezier: "${arg}"`);
    }
    return val;
  });

  return [parsed[0], parsed[1], parsed[2], parsed[3]];
}
