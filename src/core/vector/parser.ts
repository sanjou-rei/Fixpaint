import { VectorPath, PathCommand, Subpath } from './types';

/**
 * Tokenizes SVG path 'd' string into commands and numeric arguments.
 * Properly handles negative sign delimiters (e.g. M10-20), exponential notation (e.g. 1e-4),
 * chained decimals (.5.5 -> 0.5, 0.5), and whitespace/comma separators.
 */
function tokenizeSvgPath(d: string): (string | number)[] {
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

/**
 * Parses an SVG path data string ('d' attribute) into a canonical VectorPath AST.
 */
export function parseSvgPath(d: string): VectorPath {
  const commands: PathCommand[] = [];
  const tokens = tokenizeSvgPath(d);
  let closed = false;

  let cx = 0;
  let cy = 0;
  let sx = 0;
  let sy = 0;
  let lastControlX: number | null = null;
  let lastControlY: number | null = null;
  let lastCmdType: string | null = null;

  let i = 0;
  while (i < tokens.length) {
    const token = tokens[i];
    if (typeof token !== 'string') {
      i++;
      continue;
    }

    const cmd = token;
    i++;

    const isRelative = cmd === cmd.toLowerCase() && cmd !== 'z';
    const typeUpper = cmd.toUpperCase();

    switch (typeUpper) {
      case 'M': {
        let isFirstCoord = true;
        while (i + 1 < tokens.length && typeof tokens[i] === 'number' && typeof tokens[i + 1] === 'number') {
          const rawX = tokens[i] as number;
          const rawY = tokens[i + 1] as number;
          i += 2;

          let x = rawX;
          let y = rawY;

          if (isFirstCoord) {
            // First pair is MoveTo
            if (isRelative) {
              if (commands.length === 0) {
                // If relative 'm' is very first command in path, it is treated as absolute
                x = rawX;
                y = rawY;
              } else {
                x = cx + rawX;
                y = cy + rawY;
              }
            }
            cx = x;
            cy = y;
            sx = x;
            sy = y;
            commands.push({
              type: 'M',
              x,
              y,
              points: [{ x, y }],
            });
            isFirstCoord = false;
          } else {
            // Subsequent pairs are implicit LineTo (L or l)
            if (isRelative) {
              x = cx + rawX;
              y = cy + rawY;
            }
            cx = x;
            cy = y;
            commands.push({
              type: 'L',
              x,
              y,
              points: [{ x, y }],
            });
          }
          lastControlX = null;
          lastControlY = null;
        }
        lastCmdType = 'M';
        break;
      }

      case 'L': {
        while (i + 1 < tokens.length && typeof tokens[i] === 'number' && typeof tokens[i + 1] === 'number') {
          const rawX = tokens[i] as number;
          const rawY = tokens[i + 1] as number;
          i += 2;

          const x = isRelative ? cx + rawX : rawX;
          const y = isRelative ? cy + rawY : rawY;
          cx = x;
          cy = y;
          commands.push({
            type: 'L',
            x,
            y,
            points: [{ x, y }],
          });
          lastControlX = null;
          lastControlY = null;
        }
        lastCmdType = 'L';
        break;
      }

      case 'H': {
        while (i < tokens.length && typeof tokens[i] === 'number') {
          const rawX = tokens[i] as number;
          i++;

          const x = isRelative ? cx + rawX : rawX;
          const y = cy;
          cx = x;
          commands.push({
            type: 'L',
            x,
            y,
            points: [{ x, y }],
          });
          lastControlX = null;
          lastControlY = null;
        }
        lastCmdType = 'L';
        break;
      }

      case 'V': {
        while (i < tokens.length && typeof tokens[i] === 'number') {
          const rawY = tokens[i] as number;
          i++;

          const x = cx;
          const y = isRelative ? cy + rawY : rawY;
          cy = y;
          commands.push({
            type: 'L',
            x,
            y,
            points: [{ x, y }],
          });
          lastControlX = null;
          lastControlY = null;
        }
        lastCmdType = 'L';
        break;
      }

      case 'C': {
        while (
          i + 5 < tokens.length &&
          typeof tokens[i] === 'number' &&
          typeof tokens[i + 1] === 'number' &&
          typeof tokens[i + 2] === 'number' &&
          typeof tokens[i + 3] === 'number' &&
          typeof tokens[i + 4] === 'number' &&
          typeof tokens[i + 5] === 'number'
        ) {
          const cp1x = isRelative ? cx + (tokens[i] as number) : (tokens[i] as number);
          const cp1y = isRelative ? cy + (tokens[i + 1] as number) : (tokens[i + 1] as number);
          const cp2x = isRelative ? cx + (tokens[i + 2] as number) : (tokens[i + 2] as number);
          const cp2y = isRelative ? cy + (tokens[i + 3] as number) : (tokens[i + 3] as number);
          const x = isRelative ? cx + (tokens[i + 4] as number) : (tokens[i + 4] as number);
          const y = isRelative ? cy + (tokens[i + 5] as number) : (tokens[i + 5] as number);
          i += 6;

          cx = x;
          cy = y;
          lastControlX = cp2x;
          lastControlY = cp2y;

          commands.push({
            type: 'C',
            cp1x,
            cp1y,
            cp2x,
            cp2y,
            x,
            y,
            points: [
              { x: cp1x, y: cp1y },
              { x: cp2x, y: cp2y },
              { x, y },
            ],
          });
        }
        lastCmdType = 'C';
        break;
      }

      case 'S': {
        while (
          i + 3 < tokens.length &&
          typeof tokens[i] === 'number' &&
          typeof tokens[i + 1] === 'number' &&
          typeof tokens[i + 2] === 'number' &&
          typeof tokens[i + 3] === 'number'
        ) {
          let cp1x: number;
          let cp1y: number;

          if (lastCmdType === 'C' && lastControlX !== null && lastControlY !== null) {
            cp1x = 2 * cx - lastControlX;
            cp1y = 2 * cy - lastControlY;
          } else {
            cp1x = cx;
            cp1y = cy;
          }

          const cp2x = isRelative ? cx + (tokens[i] as number) : (tokens[i] as number);
          const cp2y = isRelative ? cy + (tokens[i + 1] as number) : (tokens[i + 1] as number);
          const x = isRelative ? cx + (tokens[i + 2] as number) : (tokens[i + 2] as number);
          const y = isRelative ? cy + (tokens[i + 3] as number) : (tokens[i + 3] as number);
          i += 4;

          cx = x;
          cy = y;
          lastControlX = cp2x;
          lastControlY = cp2y;

          commands.push({
            type: 'C',
            cp1x,
            cp1y,
            cp2x,
            cp2y,
            x,
            y,
            points: [
              { x: cp1x, y: cp1y },
              { x: cp2x, y: cp2y },
              { x, y },
            ],
          });
          lastCmdType = 'C';
        }
        break;
      }

      case 'Q': {
        while (
          i + 3 < tokens.length &&
          typeof tokens[i] === 'number' &&
          typeof tokens[i + 1] === 'number' &&
          typeof tokens[i + 2] === 'number' &&
          typeof tokens[i + 3] === 'number'
        ) {
          const cpx = isRelative ? cx + (tokens[i] as number) : (tokens[i] as number);
          const cpy = isRelative ? cy + (tokens[i + 1] as number) : (tokens[i + 1] as number);
          const x = isRelative ? cx + (tokens[i + 2] as number) : (tokens[i + 2] as number);
          const y = isRelative ? cy + (tokens[i + 3] as number) : (tokens[i + 3] as number);
          i += 4;

          cx = x;
          cy = y;
          lastControlX = cpx;
          lastControlY = cpy;

          commands.push({
            type: 'Q',
            cpx,
            cpy,
            x,
            y,
            points: [
              { x: cpx, y: cpy },
              { x, y },
            ],
          });
        }
        lastCmdType = 'Q';
        break;
      }

      case 'T': {
        while (
          i + 1 < tokens.length &&
          typeof tokens[i] === 'number' &&
          typeof tokens[i + 1] === 'number'
        ) {
          let cpx: number;
          let cpy: number;

          if (lastCmdType === 'Q' && lastControlX !== null && lastControlY !== null) {
            cpx = 2 * cx - lastControlX;
            cpy = 2 * cy - lastControlY;
          } else {
            cpx = cx;
            cpy = cy;
          }

          const x = isRelative ? cx + (tokens[i] as number) : (tokens[i] as number);
          const y = isRelative ? cy + (tokens[i + 1] as number) : (tokens[i + 1] as number);
          i += 2;

          cx = x;
          cy = y;
          lastControlX = cpx;
          lastControlY = cpy;

          commands.push({
            type: 'Q',
            cpx,
            cpy,
            x,
            y,
            points: [
              { x: cpx, y: cpy },
              { x, y },
            ],
          });
          lastCmdType = 'Q';
        }
        break;
      }

      case 'Z': {
        commands.push({
          type: 'Z',
          points: [],
        });
        cx = sx;
        cy = sy;
        lastControlX = null;
        lastControlY = null;
        lastCmdType = 'Z';
        closed = true;
        break;
      }

      default:
        // Ignore unhandled commands like Arcs (A) if any
        break;
    }
  }

  const subpaths: Subpath[] = [];
  let currentSubpathCmds: PathCommand[] = [];
  let currentClosed = false;

  for (const cmd of commands) {
    if (cmd.type === 'M' && currentSubpathCmds.length > 0) {
      subpaths.push({ commands: currentSubpathCmds, closed: currentClosed });
      currentSubpathCmds = [];
      currentClosed = false;
    }
    currentSubpathCmds.push(cmd);
    if (cmd.type === 'Z') {
      currentClosed = true;
    }
  }
  if (currentSubpathCmds.length > 0) {
    subpaths.push({ commands: currentSubpathCmds, closed: currentClosed });
  }

  return { commands, closed, subpaths };
}

/**
 * Serializes a VectorPath back into a clean SVG 'd' path string.
 */
export function serializeSvgPath(path: VectorPath): string {
  const parts: string[] = [];

  for (const cmd of path.commands) {
    switch (cmd.type) {
      case 'M':
        parts.push(`M ${cmd.x} ${cmd.y}`);
        break;
      case 'L':
        parts.push(`L ${cmd.x} ${cmd.y}`);
        break;
      case 'C':
        parts.push(`C ${cmd.cp1x} ${cmd.cp1y} ${cmd.cp2x} ${cmd.cp2y} ${cmd.x} ${cmd.y}`);
        break;
      case 'Q':
        parts.push(`Q ${cmd.cpx} ${cmd.cpy} ${cmd.x} ${cmd.y}`);
        break;
      case 'Z':
        parts.push('Z');
        break;
    }
  }

  return parts.join(' ');
}
