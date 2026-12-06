import { PathCommand, CubicBezierCommand } from './types';

/**
 * Losslessly converts any PathCommand into an equivalent CubicBezierCommand (or M/Z).
 */
export function commandToCubic(
  cmd: PathCommand,
  prevPoint: { x: number; y: number }
): PathCommand {
  switch (cmd.type) {
    case 'M':
      return {
        type: 'M',
        x: cmd.x,
        y: cmd.y,
        points: [{ x: cmd.x, y: cmd.y }],
      };

    case 'L': {
      // Line to cubic: cp1 at 1/3, cp2 at 2/3
      const cp1x = prevPoint.x + (1 / 3) * (cmd.x - prevPoint.x);
      const cp1y = prevPoint.y + (1 / 3) * (cmd.y - prevPoint.y);
      const cp2x = prevPoint.x + (2 / 3) * (cmd.x - prevPoint.x);
      const cp2y = prevPoint.y + (2 / 3) * (cmd.y - prevPoint.y);
      return {
        type: 'C',
        cp1x,
        cp1y,
        cp2x,
        cp2y,
        x: cmd.x,
        y: cmd.y,
        points: [
          { x: cp1x, y: cp1y },
          { x: cp2x, y: cp2y },
          { x: cmd.x, y: cmd.y },
        ],
      };
    }

    case 'Q': {
      // Quad to cubic:
      // cp1 = p0 + 2/3 * (cpx - p0)
      // cp2 = p1 + 2/3 * (cpx - p1)
      const cp1x = prevPoint.x + (2 / 3) * (cmd.cpx - prevPoint.x);
      const cp1y = prevPoint.y + (2 / 3) * (cmd.cpy - prevPoint.y);
      const cp2x = cmd.x + (2 / 3) * (cmd.cpx - cmd.x);
      const cp2y = cmd.y + (2 / 3) * (cmd.cpy - cmd.y);
      return {
        type: 'C',
        cp1x,
        cp1y,
        cp2x,
        cp2y,
        x: cmd.x,
        y: cmd.y,
        points: [
          { x: cp1x, y: cp1y },
          { x: cp2x, y: cp2y },
          { x: cmd.x, y: cmd.y },
        ],
      };
    }

    case 'C':
      return {
        type: 'C',
        cp1x: cmd.cp1x,
        cp1y: cmd.cp1y,
        cp2x: cmd.cp2x,
        cp2y: cmd.cp2y,
        x: cmd.x,
        y: cmd.y,
        points: [
          { x: cmd.cp1x, y: cmd.cp1y },
          { x: cmd.cp2x, y: cmd.cp2y },
          { x: cmd.x, y: cmd.y },
        ],
      };

    case 'Z':
      return {
        type: 'Z',
        points: [],
      };
  }
}

export function getCommandEndPoint(
  cmd: PathCommand,
  prevPoint: { x: number; y: number }
): { x: number; y: number } {
  if (cmd.type === 'Z') {
    return { ...prevPoint };
  }
  return { x: cmd.x, y: cmd.y };
}

export function normalizeCommandsToCubic(commands: PathCommand[]): CubicBezierCommand[] {
  const result: CubicBezierCommand[] = [];
  let prev = { x: 0, y: 0 };

  for (const cmd of commands) {
    if (cmd.type === 'M') {
      prev = { x: cmd.x, y: cmd.y };
    } else if (cmd.type === 'Z') {
      // ignore or handle
    } else {
      const cubic = commandToCubic(cmd, prev) as CubicBezierCommand;
      result.push(cubic);
      prev = { x: cmd.x, y: cmd.y };
    }
  }

  return result;
}
