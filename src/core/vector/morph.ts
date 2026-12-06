import { VectorPath, PathCommand, PathMorphStrategy, CubicBezierCommand, Subpath } from './types';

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

export function getCommandEndPoint(cmd: PathCommand, prevPoint: { x: number; y: number }): { x: number; y: number } {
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

/**
 * Interpolates between two VectorPath instances at progress t.
 * Supports vertex-matched interpolation, heterogeneous command promotion to cubic Bézier,
 * and command count padding.
 */
export function interpolateVectorPath(
  pathA: VectorPath,
  pathB: VectorPath,
  t: number,
  strategy: PathMorphStrategy = 'promoteToCubic'
): VectorPath {
  if (t <= 0) {
    return {
      commands: pathA.commands.map((c) => ({ ...c, points: c.points ? [...c.points] : [] })),
      closed: pathA.closed,
      subpaths: pathA.subpaths ?? [{ commands: pathA.commands, closed: pathA.closed }],
    };
  }
  if (t >= 1) {
    return {
      commands: pathB.commands.map((c) => ({ ...c, points: c.points ? [...c.points] : [] })),
      closed: pathB.closed,
      subpaths: pathB.subpaths ?? [{ commands: pathB.commands, closed: pathB.closed }],
    };
  }

  let cmdsA = [...pathA.commands];
  let cmdsB = [...pathB.commands];

  // If command counts differ
  if (cmdsA.length !== cmdsB.length) {
    if (strategy === 'strict') {
      return t < 0.5 ? pathA : pathB;
    }

    // Pad shorter list by repeating the last non-Z command or creating zero-length command
    const targetLen = Math.max(cmdsA.length, cmdsB.length);

    const padList = (list: PathCommand[], targetCount: number): PathCommand[] => {
      const res = [...list];
      while (res.length < targetCount) {
        const last = res[res.length - 1];
        if (!last) {
          res.push({ type: 'M', x: 0, y: 0, points: [{ x: 0, y: 0 }] });
        } else if (last.type === 'Z') {
          // Insert duplicate before Z
          const secondLast = res.length >= 2 ? res[res.length - 2] : null;
          const endX = secondLast && secondLast.type !== 'Z' ? secondLast.x : 0;
          const endY = secondLast && secondLast.type !== 'Z' ? secondLast.y : 0;
          res.splice(res.length - 1, 0, {
            type: 'L',
            x: endX,
            y: endY,
            points: [{ x: endX, y: endY }],
          });
        } else {
          res.push({
            type: 'L',
            x: last.x,
            y: last.y,
            points: [{ x: last.x, y: last.y }],
          });
        }
      }
      return res;
    };

    cmdsA = padList(cmdsA, targetLen);
    cmdsB = padList(cmdsB, targetLen);
  }

  const resultCommands: PathCommand[] = [];
  let prevA = { x: 0, y: 0 };
  let prevB = { x: 0, y: 0 };

  const lerp = (a: number, b: number) => a + (b - a) * t;

  for (let i = 0; i < cmdsA.length; i++) {
    const a = cmdsA[i];
    const b = cmdsB[i];

    if (a.type === 'Z' && b.type === 'Z') {
      resultCommands.push({ type: 'Z', points: [] });
      continue;
    }

    if (a.type === 'M' && b.type === 'M') {
      const x = lerp(a.x, b.x);
      const y = lerp(a.y, b.y);
      resultCommands.push({
        type: 'M',
        x,
        y,
        points: [{ x, y }],
      });
      prevA = { x: a.x, y: a.y };
      prevB = { x: b.x, y: b.y };
      continue;
    }

    // If both are L
    if (a.type === 'L' && b.type === 'L') {
      const x = lerp(a.x, b.x);
      const y = lerp(a.y, b.y);
      resultCommands.push({
        type: 'L',
        x,
        y,
        points: [{ x, y }],
      });
      prevA = { x: a.x, y: a.y };
      prevB = { x: b.x, y: b.y };
      continue;
    }

    // If both are Q
    if (a.type === 'Q' && b.type === 'Q') {
      const cpx = lerp(a.cpx, b.cpx);
      const cpy = lerp(a.cpy, b.cpy);
      const x = lerp(a.x, b.x);
      const y = lerp(a.y, b.y);
      resultCommands.push({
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
      prevA = { x: a.x, y: a.y };
      prevB = { x: b.x, y: b.y };
      continue;
    }

    // If both are C
    if (a.type === 'C' && b.type === 'C') {
      const cp1x = lerp(a.cp1x, b.cp1x);
      const cp1y = lerp(a.cp1y, b.cp1y);
      const cp2x = lerp(a.cp2x, b.cp2x);
      const cp2y = lerp(a.cp2y, b.cp2y);
      const x = lerp(a.x, b.x);
      const y = lerp(a.y, b.y);
      resultCommands.push({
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
      prevA = { x: a.x, y: a.y };
      prevB = { x: b.x, y: b.y };
      continue;
    }

    // Mixed command types: promote both to Cubic
    const cubicA = commandToCubic(a, prevA) as CubicBezierCommand;
    const cubicB = commandToCubic(b, prevB) as CubicBezierCommand;

    const cp1x = lerp(cubicA.cp1x, cubicB.cp1x);
    const cp1y = lerp(cubicA.cp1y, cubicB.cp1y);
    const cp2x = lerp(cubicA.cp2x, cubicB.cp2x);
    const cp2y = lerp(cubicA.cp2y, cubicB.cp2y);
    const x = lerp(cubicA.x, cubicB.x);
    const y = lerp(cubicA.y, cubicB.y);

    resultCommands.push({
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

    prevA = getCommandEndPoint(a, prevA);
    prevB = getCommandEndPoint(b, prevB);
  }

  const subpaths: Subpath[] = [];
  let currentSubpathCmds: PathCommand[] = [];
  let currentClosed = false;

  for (const cmd of resultCommands) {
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

  return {
    commands: resultCommands,
    closed: pathA.closed || pathB.closed,
    subpaths,
  };
}

/**
 * Convenient alias matching Alight Motion naming.
 */
export const interpolatePath = interpolateVectorPath;

