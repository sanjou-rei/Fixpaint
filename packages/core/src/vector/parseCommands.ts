import { PathCommand } from './types';

export interface SvgParseState {
  commands: PathCommand[];
  closed: boolean;
  cx: number;
  cy: number;
  sx: number;
  sy: number;
  lastControlX: number | null;
  lastControlY: number | null;
  lastCmdType: string | null;
}

function hasNumbers(tokens: (string | number)[], index: number, count: number): boolean {
  if (index + count - 1 >= tokens.length) return false;
  for (let offset = 0; offset < count; offset++) {
    if (typeof tokens[index + offset] !== 'number') return false;
  }
  return true;
}

function pushLine(state: SvgParseState, x: number, y: number): void {
  state.cx = x;
  state.cy = y;
  state.commands.push({ type: 'L', x, y, points: [{ x, y }] });
  state.lastControlX = null;
  state.lastControlY = null;
}

function pushCubic(
  state: SvgParseState,
  cp1x: number,
  cp1y: number,
  cp2x: number,
  cp2y: number,
  x: number,
  y: number
): void {
  state.cx = x;
  state.cy = y;
  state.lastControlX = cp2x;
  state.lastControlY = cp2y;
  state.commands.push({
    type: 'C',
    cp1x,
    cp1y,
    cp2x,
    cp2y,
    x,
    y,
    points: [{ x: cp1x, y: cp1y }, { x: cp2x, y: cp2y }, { x, y }],
  });
}

function pushQuad(
  state: SvgParseState,
  cpx: number,
  cpy: number,
  x: number,
  y: number
): void {
  state.cx = x;
  state.cy = y;
  state.lastControlX = cpx;
  state.lastControlY = cpy;
  state.commands.push({
    type: 'Q',
    cpx,
    cpy,
    x,
    y,
    points: [{ x: cpx, y: cpy }, { x, y }],
  });
}

export function consumeSvgCommand(
  tokens: (string | number)[],
  startIndex: number,
  cmd: string,
  state: SvgParseState
): number {
  let i = startIndex;
  const isRelative = cmd === cmd.toLowerCase() && cmd !== 'z';
  const typeUpper = cmd.toUpperCase();

  switch (typeUpper) {
    case 'M': {
      let isFirstCoord = true;
      while (hasNumbers(tokens, i, 2)) {
        const rawX = tokens[i] as number;
        const rawY = tokens[i + 1] as number;
        i += 2;
        if (isFirstCoord) {
          const x = isRelative && state.commands.length > 0 ? state.cx + rawX : rawX;
          const y = isRelative && state.commands.length > 0 ? state.cy + rawY : rawY;
          state.cx = x;
          state.cy = y;
          state.sx = x;
          state.sy = y;
          state.commands.push({ type: 'M', x, y, points: [{ x, y }] });
          state.lastControlX = null;
          state.lastControlY = null;
          isFirstCoord = false;
        } else {
          pushLine(state, isRelative ? state.cx + rawX : rawX, isRelative ? state.cy + rawY : rawY);
        }
      }
      state.lastCmdType = 'M';
      break;
    }
    case 'L': {
      while (hasNumbers(tokens, i, 2)) {
        const rawX = tokens[i] as number;
        const rawY = tokens[i + 1] as number;
        i += 2;
        pushLine(state, isRelative ? state.cx + rawX : rawX, isRelative ? state.cy + rawY : rawY);
      }
      state.lastCmdType = 'L';
      break;
    }
    case 'H': {
      while (hasNumbers(tokens, i, 1)) {
        const rawX = tokens[i] as number;
        i += 1;
        pushLine(state, isRelative ? state.cx + rawX : rawX, state.cy);
      }
      state.lastCmdType = 'L';
      break;
    }
    case 'V': {
      while (hasNumbers(tokens, i, 1)) {
        const rawY = tokens[i] as number;
        i += 1;
        pushLine(state, state.cx, isRelative ? state.cy + rawY : rawY);
      }
      state.lastCmdType = 'L';
      break;
    }
    case 'C': {
      while (hasNumbers(tokens, i, 6)) {
        const cp1x = isRelative ? state.cx + (tokens[i] as number) : (tokens[i] as number);
        const cp1y = isRelative ? state.cy + (tokens[i + 1] as number) : (tokens[i + 1] as number);
        const cp2x = isRelative ? state.cx + (tokens[i + 2] as number) : (tokens[i + 2] as number);
        const cp2y = isRelative ? state.cy + (tokens[i + 3] as number) : (tokens[i + 3] as number);
        const x = isRelative ? state.cx + (tokens[i + 4] as number) : (tokens[i + 4] as number);
        const y = isRelative ? state.cy + (tokens[i + 5] as number) : (tokens[i + 5] as number);
        i += 6;
        pushCubic(state, cp1x, cp1y, cp2x, cp2y, x, y);
      }
      state.lastCmdType = 'C';
      break;
    }
    case 'S': {
      while (hasNumbers(tokens, i, 4)) {
        const hasPrev = state.lastCmdType === 'C' && state.lastControlX !== null && state.lastControlY !== null;
        const cp1x = hasPrev ? 2 * state.cx - state.lastControlX! : state.cx;
        const cp1y = hasPrev ? 2 * state.cy - state.lastControlY! : state.cy;
        const cp2x = isRelative ? state.cx + (tokens[i] as number) : (tokens[i] as number);
        const cp2y = isRelative ? state.cy + (tokens[i + 1] as number) : (tokens[i + 1] as number);
        const x = isRelative ? state.cx + (tokens[i + 2] as number) : (tokens[i + 2] as number);
        const y = isRelative ? state.cy + (tokens[i + 3] as number) : (tokens[i + 3] as number);
        i += 4;
        pushCubic(state, cp1x, cp1y, cp2x, cp2y, x, y);
        state.lastCmdType = 'C';
      }
      break;
    }
    case 'Q': {
      while (hasNumbers(tokens, i, 4)) {
        const cpx = isRelative ? state.cx + (tokens[i] as number) : (tokens[i] as number);
        const cpy = isRelative ? state.cy + (tokens[i + 1] as number) : (tokens[i + 1] as number);
        const x = isRelative ? state.cx + (tokens[i + 2] as number) : (tokens[i + 2] as number);
        const y = isRelative ? state.cy + (tokens[i + 3] as number) : (tokens[i + 3] as number);
        i += 4;
        pushQuad(state, cpx, cpy, x, y);
      }
      state.lastCmdType = 'Q';
      break;
    }
    case 'T': {
      while (hasNumbers(tokens, i, 2)) {
        const hasPrev = state.lastCmdType === 'Q' && state.lastControlX !== null && state.lastControlY !== null;
        const cpx = hasPrev ? 2 * state.cx - state.lastControlX! : state.cx;
        const cpy = hasPrev ? 2 * state.cy - state.lastControlY! : state.cy;
        const x = isRelative ? state.cx + (tokens[i] as number) : (tokens[i] as number);
        const y = isRelative ? state.cy + (tokens[i + 1] as number) : (tokens[i + 1] as number);
        i += 2;
        pushQuad(state, cpx, cpy, x, y);
        state.lastCmdType = 'Q';
      }
      break;
    }
    case 'Z': {
      state.commands.push({ type: 'Z', points: [] });
      state.cx = state.sx;
      state.cy = state.sy;
      state.lastControlX = null;
      state.lastControlY = null;
      state.lastCmdType = 'Z';
      state.closed = true;
      break;
    }
    default:
      break;
  }

  return i;
}
