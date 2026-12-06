/**
 * Tokenizes SVG path 'd' string into commands and numeric arguments.
 * Properly handles negative sign delimiters (e.g. M10-20), exponential notation (e.g. 1e-4),
 * chained decimals (.5.5 -> 0.5, 0.5), and whitespace/comma separators.
 */
export function tokenizeSvgPath(d: string): (string | number)[] {
  const tokens: (string | number)[] = [];
  let i = 0;
  const n = d.length;

  while (i < n) {
    const ch = d[i];

    // Skip whitespace and commas
    if (ch === ' ' || ch === '\t' || ch === '\r' || ch === '\n' || ch === ',') {
      i++;
      continue;
    }

    // Command characters
    if (/[a-df-z]/i.test(ch) && ch.toLowerCase() !== 'e') {
      tokens.push(ch);
      i++;
      continue;
    }

    // Number parsing (including sign, digits, decimal point, exponent)
    if (ch === '+' || ch === '-' || ch === '.' || (ch >= '0' && ch <= '9')) {
      let numStr = '';

      if (ch === '+' || ch === '-') {
        numStr += ch;
        i++;
      }

      let hasDot = false;
      while (i < n) {
        const c = d[i];
        if (c >= '0' && c <= '9') {
          numStr += c;
          i++;
        } else if (c === '.' && !hasDot) {
          hasDot = true;
          numStr += c;
          i++;
        } else {
          break;
        }
      }

      // Check for exponent (e or E)
      if (i < n && (d[i] === 'e' || d[i] === 'E')) {
        const next = i + 1 < n ? d[i + 1] : '';
        if (next === '+' || next === '-' || (next >= '0' && next <= '9')) {
          numStr += d[i];
          i++;
          if (i < n && (d[i] === '+' || d[i] === '-')) {
            numStr += d[i];
            i++;
          }
          while (i < n && d[i] >= '0' && d[i] <= '9') {
            numStr += d[i];
            i++;
          }
        }
      }

      const val = parseFloat(numStr);
      if (!Number.isNaN(val)) {
        tokens.push(val);
      }
      continue;
    }

    i++;
  }

  return tokens;
}
