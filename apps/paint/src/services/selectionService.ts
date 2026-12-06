/**
 * Deterministic 2D pixel selection mask operations (Rect, Ellipse, Lasso, Magic Wand).
 * Mask convention: 0 = unselected, 255 = selected.
 */
export interface SelectionMask {
  width: number;
  height: number;
  mask: Uint8Array;
}

export interface SelectionBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

function emptyMask(w: number, h: number): SelectionMask {
  const width = Math.max(0, Math.floor(w));
  const height = Math.max(0, Math.floor(h));
  return { width, height, mask: new Uint8Array(width * height) };
}

export function createRectSelection(
  w: number, h: number, x: number, y: number, rw: number, rh: number
): SelectionMask {
  const sel = emptyMask(w, h);
  const x0 = Math.max(0, Math.floor(Math.min(x, x + rw)));
  const y0 = Math.max(0, Math.floor(Math.min(y, y + rh)));
  const x1 = Math.min(sel.width, Math.ceil(Math.max(x, x + rw)));
  const y1 = Math.min(sel.height, Math.ceil(Math.max(y, y + rh)));
  for (let py = y0; py < y1; py++) {
    const row = py * sel.width;
    for (let px = x0; px < x1; px++) sel.mask[row + px] = 255;
  }
  return sel;
}

export function createEllipseSelection(
  w: number, h: number, cx: number, cy: number, rx: number, ry: number
): SelectionMask {
  const sel = emptyMask(w, h);
  const ax = Math.abs(rx), ay = Math.abs(ry);
  if (ax <= 0 || ay <= 0) return sel;
  const invRx2 = 1 / (ax * ax), invRy2 = 1 / (ay * ay);
  const x0 = Math.max(0, Math.floor(cx - ax)), x1 = Math.min(sel.width - 1, Math.ceil(cx + ax));
  const y0 = Math.max(0, Math.floor(cy - ay)), y1 = Math.min(sel.height - 1, Math.ceil(cy + ay));
  for (let py = y0; py <= y1; py++) {
    const dy = py + 0.5 - cy;
    const dy2 = dy * dy * invRy2;
    const row = py * sel.width;
    for (let px = x0; px <= x1; px++) {
      const dx = px + 0.5 - cx;
      if (dx * dx * invRx2 + dy2 <= 1) sel.mask[row + px] = 255;
    }
  }
  return sel;
}

function pointInPolygon(px: number, py: number, polygon: ReadonlyArray<[number, number]>): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i];
    const [xj, yj] = polygon[j];
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-12) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

export function createLassoSelection(
  w: number, h: number, polygon: Array<[number, number]>
): SelectionMask {
  const sel = emptyMask(w, h);
  if (polygon.length < 3 || sel.width === 0 || sel.height === 0) return sel;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [vx, vy] of polygon) {
    if (vx < minX) minX = vx;
    if (vy < minY) minY = vy;
    if (vx > maxX) maxX = vx;
    if (vy > maxY) maxY = vy;
  }
  const x0 = Math.max(0, Math.floor(minX)), y0 = Math.max(0, Math.floor(minY));
  const x1 = Math.min(sel.width - 1, Math.ceil(maxX)), y1 = Math.min(sel.height - 1, Math.ceil(maxY));
  for (let py = y0; py <= y1; py++) {
    const row = py * sel.width;
    for (let px = x0; px <= x1; px++) {
      if (pointInPolygon(px + 0.5, py + 0.5, polygon)) sel.mask[row + px] = 255;
    }
  }
  return sel;
}

export function createMagicWandSelection(
  rgba: Uint8ClampedArray, w: number, h: number, seedX: number, seedY: number, tolerance: number
): SelectionMask {
  const sel = emptyMask(w, h);
  const sx = Math.floor(seedX), sy = Math.floor(seedY);
  if (sx < 0 || sy < 0 || sx >= sel.width || sy >= sel.height) return sel;

  const tol = Math.max(0, tolerance);
  const si = (sy * sel.width + sx) * 4;
  const sr = rgba[si], sg = rgba[si + 1], sb = rgba[si + 2];
  const visited = new Uint8Array(sel.width * sel.height);
  const start = sy * sel.width + sx;
  const stack: number[] = [start];
  visited[start] = 1;

  while (stack.length > 0) {
    const pos = stack.pop()!;
    const idx = pos * 4;
    const diff = Math.max(
      Math.abs(rgba[idx] - sr), Math.abs(rgba[idx + 1] - sg), Math.abs(rgba[idx + 2] - sb)
    );
    if (diff > tol) continue;

    sel.mask[pos] = 255;
    const px = pos % sel.width;
    const py = (pos - px) / sel.width;
    if (px > 0 && !visited[pos - 1]) { visited[pos - 1] = 1; stack.push(pos - 1); }
    if (px + 1 < sel.width && !visited[pos + 1]) { visited[pos + 1] = 1; stack.push(pos + 1); }
    if (py > 0 && !visited[pos - sel.width]) { visited[pos - sel.width] = 1; stack.push(pos - sel.width); }
    if (py + 1 < sel.height && !visited[pos + sel.width]) { visited[pos + sel.width] = 1; stack.push(pos + sel.width); }
  }
  return sel;
}

export function invertSelection(sel: SelectionMask): SelectionMask {
  const mask = new Uint8Array(sel.mask.length);
  for (let i = 0; i < sel.mask.length; i++) mask[i] = sel.mask[i] > 0 ? 0 : 255;
  return { width: sel.width, height: sel.height, mask };
}

export function countSelectedPixels(sel: SelectionMask): number {
  let count = 0;
  for (let i = 0; i < sel.mask.length; i++) if (sel.mask[i] > 0) count++;
  return count;
}

export function getSelectionBounds(sel: SelectionMask): SelectionBounds | null {
  let minX = sel.width, minY = sel.height, maxX = -1, maxY = -1;
  for (let py = 0; py < sel.height; py++) {
    const row = py * sel.width;
    for (let px = 0; px < sel.width; px++) {
      if (sel.mask[row + px] > 0) {
        if (px < minX) minX = px;
        if (py < minY) minY = py;
        if (px > maxX) maxX = px;
        if (py > maxY) maxY = py;
      }
    }
  }
  return maxX < minX || maxY < minY ? null : { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 };
}
