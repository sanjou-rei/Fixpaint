import { VectorPath, PathCommand, Subpath } from './types';
import { tokenizeSvgPath } from './tokenizer';
import { consumeSvgCommand, SvgParseState } from './parseCommands';

export { serializeSvgPath } from './svgSerializer';

/**
 * Parses an SVG path data string ('d' attribute) into a canonical VectorPath AST.
 */
export function parseSvgPath(d: string): VectorPath {
  const tokens = tokenizeSvgPath(d);
  const state: SvgParseState = {
    commands: [],
    closed: false,
    cx: 0,
    cy: 0,
    sx: 0,
    sy: 0,
    lastControlX: null,
    lastControlY: null,
    lastCmdType: null,
  };

  let i = 0;
  while (i < tokens.length) {
    const token = tokens[i];
    if (typeof token !== 'string') {
      i++;
      continue;
    }
    i++;
    i = consumeSvgCommand(tokens, i, token, state);
  }

  const subpaths: Subpath[] = [];
  let currentSubpathCmds: PathCommand[] = [];
  let currentClosed = false;

  for (const cmd of state.commands) {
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

  return { commands: state.commands, closed: state.closed, subpaths };
}
