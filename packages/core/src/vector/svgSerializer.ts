import { VectorPath } from './types';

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
