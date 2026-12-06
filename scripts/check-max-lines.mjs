import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const MAX_LINES = 250;
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const TARGET_DIRS = [
  { label: 'packages/core/src', dir: path.join(ROOT_DIR, 'packages', 'core', 'src'), checkPlacement: false },
  { label: 'apps/paint/src', dir: path.join(ROOT_DIR, 'apps', 'paint', 'src'), checkPlacement: true },
];

const PAINT_ROOT_ALLOWED = new Set(['main.tsx', 'App.tsx', 'vite-env.d.ts']);
const PAINT_DIRS_ALLOWED = new Set(['types', 'pages', 'data', 'services']);
const PAINT_COMPONENT_DIRS_ALLOWED = new Set(['ui', 'panels']);

function collectSourceFiles(dirPath) {
  if (!fs.existsSync(dirPath)) {
    return [];
  }
  const results = [];
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectSourceFiles(fullPath));
    } else if (entry.isFile() && /\.(ts|tsx)$/.test(entry.name)) {
      results.push(fullPath);
    }
  }
  return results;
}

function validatePaintPlacement(relPath) {
  const parts = relPath.split('/');
  if (parts.length === 1) {
    if (!PAINT_ROOT_ALLOWED.has(parts[0])) {
      return `Unexpected top-level file in apps/paint/src/: ${relPath} (expected main.tsx, App.tsx, or subfolder types/, pages/, components/ui/, components/panels/, data/, services/)`;
    }
    return null;
  }
  const topDir = parts[0];
  if (topDir === 'components') {
    if (parts.length < 3 || !PAINT_COMPONENT_DIRS_ALLOWED.has(parts[1])) {
      return `Component files must reside under apps/paint/src/components/ui/ or apps/paint/src/components/panels/: ${relPath}`;
    }
    return null;
  }
  if (!PAINT_DIRS_ALLOWED.has(topDir)) {
    return `Disallowed directory in apps/paint/src/: ${relPath} (allowed: types/, pages/, components/ui/, components/panels/, data/, services/)`;
  }
  if (topDir !== 'pages' && /Page\.tsx$/.test(parts[parts.length - 1])) {
    return `Page component must reside under apps/paint/src/pages/: ${relPath}`;
  }
  return null;
}

let totalFiles = 0;
let maxObserved = 0;
const violations = [];

for (const target of TARGET_DIRS) {
  const files = collectSourceFiles(target.dir);
  for (const filePath of files) {
    totalFiles += 1;
    const content = fs.readFileSync(filePath, 'utf8');
    const lineCount = content.split(/\r?\n/).length;
    if (lineCount > maxObserved) {
      maxObserved = lineCount;
    }
    const relFromRoot = path.relative(ROOT_DIR, filePath).replace(/\\/g, '/');
    if (lineCount > MAX_LINES) {
      violations.push(`Line cap exceeded (${lineCount} > ${MAX_LINES}): ${relFromRoot}`);
    }
    if (target.checkPlacement) {
      const relFromSrc = path.relative(target.dir, filePath).replace(/\\/g, '/');
      const placementError = validatePaintPlacement(relFromSrc);
      if (placementError) {
        violations.push(placementError);
      }
    }
  }
}

if (totalFiles === 0) {
  console.error('check-max-lines: No .ts/.tsx files found under packages/core/src/ or apps/paint/src/.');
  process.exit(1);
}

if (violations.length > 0) {
  console.error(`check-max-lines FAILED (${violations.length} violation(s)):`);
  for (const v of violations) {
    console.error(`  - ${v}`);
  }
  process.exit(1);
}

console.log(`check-max-lines PASSED: ${totalFiles} file(s) checked, max ${maxObserved} lines (limit ${MAX_LINES}).`);
