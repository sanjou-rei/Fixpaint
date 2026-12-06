/**
 * Headless 2D rendering context shim to enable Canvas2DRenderer execution
 * in Node.js / Vitest headless test environments without DOM or native C++ dependencies.
 */
export class HeadlessContext2D {
  public canvas: any;
  public fillStyle: string | CanvasGradient | CanvasPattern = '#000000';
  public strokeStyle: string | CanvasGradient | CanvasPattern = '#000000';
  public lineWidth = 1;
  public lineCap: CanvasLineCap = 'butt';
  public lineJoin: CanvasLineJoin = 'miter';
  public miterLimit = 10;
  public lineDashOffset = 0;
  public globalAlpha = 1.0;
  public globalCompositeOperation: GlobalCompositeOperation = 'source-over';
  public filter = 'none';
  public shadowColor = 'transparent';
  public shadowBlur = 0;
  public shadowOffsetX = 0;
  public shadowOffsetY = 0;
  public font = '10px sans-serif';
  public textAlign: CanvasTextAlign = 'start';
  public textBaseline: CanvasTextBaseline = 'alphabetic';

  private stateStack: any[] = [];
  private currentTransform = [1, 0, 0, 1, 0, 0];
  private dashArray: number[] = [];
  private pixelBuffer: Uint8ClampedArray;

  constructor(public width: number, public height: number, canvasRef: any) {
    this.canvas = canvasRef;
    this.pixelBuffer = new Uint8ClampedArray(Math.max(1, width * height * 4));
  }

  save(): void {
    this.stateStack.push({
      fillStyle: this.fillStyle,
      strokeStyle: this.strokeStyle,
      lineWidth: this.lineWidth,
      lineCap: this.lineCap,
      lineJoin: this.lineJoin,
      miterLimit: this.miterLimit,
      lineDashOffset: this.lineDashOffset,
      globalAlpha: this.globalAlpha,
      globalCompositeOperation: this.globalCompositeOperation,
      filter: this.filter,
      shadowColor: this.shadowColor,
      shadowBlur: this.shadowBlur,
      shadowOffsetX: this.shadowOffsetX,
      shadowOffsetY: this.shadowOffsetY,
      font: this.font,
      textAlign: this.textAlign,
      textBaseline: this.textBaseline,
      transform: [...this.currentTransform],
      dashArray: [...this.dashArray],
    });
  }

  restore(): void {
    const state = this.stateStack.pop();
    if (state) {
      this.fillStyle = state.fillStyle;
      this.strokeStyle = state.strokeStyle;
      this.lineWidth = state.lineWidth;
      this.lineCap = state.lineCap;
      this.lineJoin = state.lineJoin;
      this.miterLimit = state.miterLimit;
      this.lineDashOffset = state.lineDashOffset;
      this.globalAlpha = state.globalAlpha;
      this.globalCompositeOperation = state.globalCompositeOperation;
      this.filter = state.filter;
      this.shadowColor = state.shadowColor;
      this.shadowBlur = state.shadowBlur;
      this.shadowOffsetX = state.shadowOffsetX;
      this.shadowOffsetY = state.shadowOffsetY;
      this.font = state.font ?? this.font;
      this.textAlign = state.textAlign ?? this.textAlign;
      this.textBaseline = state.textBaseline ?? this.textBaseline;
      this.currentTransform = state.transform;
      this.dashArray = state.dashArray;
    }
  }

  setTransform(a: number, b: number, c: number, d: number, e: number, f: number): void {
    this.currentTransform = [a, b, c, d, e, f];
  }

  transform(a: number, b: number, c: number, d: number, e: number, f: number): void {
    const [a1, b1, c1, d1, e1, f1] = this.currentTransform;
    this.currentTransform = [
      a1 * a + c1 * b,
      b1 * a + d1 * b,
      a1 * c + c1 * d,
      b1 * c + d1 * d,
      a1 * e + c1 * f + e1,
      b1 * e + d1 * f + f1,
    ];
  }

  resetTransform(): void {
    this.currentTransform = [1, 0, 0, 1, 0, 0];
  }

  scale(sx: number, sy: number): void {
    this.transform(sx, 0, 0, sy, 0, 0);
  }

  translate(tx: number, ty: number): void {
    this.transform(1, 0, 0, 1, tx, ty);
  }

  rotate(angle: number): void {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    this.transform(cos, sin, -sin, cos, 0, 0);
  }

  clearRect(_x: number, _y: number, _w: number, _h: number): void {}
  fillRect(_x: number, _y: number, _w: number, _h: number): void {}
  strokeRect(_x: number, _y: number, _w: number, _h: number): void {}
  beginPath(): void {}
  closePath(): void {}
  moveTo(_x: number, _y: number): void {}
  lineTo(_x: number, _y: number): void {}
  arc(_cx: number, _cy: number, _r: number, _sa: number, _ea: number, _ccw?: boolean): void {}
  arcTo(_x1: number, _y1: number, _x2: number, _y2: number, _r: number): void {}
  ellipse(_cx: number, _cy: number, _rx: number, _ry: number, _rot: number, _sa: number, _ea: number, _ccw?: boolean): void {}
  bezierCurveTo(_cp1x: number, _cp1y: number, _cp2x: number, _cp2y: number, _x: number, _y: number): void {}
  quadraticCurveTo(_cpx: number, _cpy: number, _x: number, _y: number): void {}
  rect(_x: number, _y: number, _w: number, _h: number): void {}
  roundRect(_x: number, _y: number, _w: number, _h: number, _r?: any): void {}
  fill(): void {}
  stroke(): void {}
  clip(): void {}
  fillText(_text: string, _x: number, _y: number): void {}
  strokeText(_text: string, _x: number, _y: number): void {}

  measureText(text: string): TextMetrics {
    return { width: text.length * 10, actualBoundingBoxAscent: 10, actualBoundingBoxDescent: 2 } as any;
  }

  createLinearGradient(_x0: number, _y0: number, _x1: number, _y1: number): CanvasGradient {
    return { addColorStop(_offset: number, _color: string) {} } as any;
  }

  createRadialGradient(_x0: number, _y0: number, _r0: number, _x1: number, _y1: number, _r1: number): CanvasGradient {
    return { addColorStop(_offset: number, _color: string) {} } as any;
  }

  createPattern(_image: any, _repetition: string | null): CanvasPattern | null {
    return { setTransform(_transform?: any) {} } as any;
  }

  drawImage(_image: any, _dx: number, _dy: number, _dw?: number, _dh?: number): void {}

  setLineDash(segments: number[]): void {
    this.dashArray = [...segments];
  }

  getLineDash(): number[] {
    return [...this.dashArray];
  }

  getImageData(_sx: number, _sy: number, sw: number, sh: number): ImageData {
    const length = Math.max(1, sw * sh * 4);
    const data = this.pixelBuffer.length >= length ? this.pixelBuffer.subarray(0, length) : new Uint8ClampedArray(length);
    return { data, width: sw, height: sh, colorSpace: 'srgb' } as any;
  }

  putImageData(imagedata: ImageData, _dx: number, _dy: number): void {
    if (imagedata && imagedata.data) {
      const len = Math.min(this.pixelBuffer.length, imagedata.data.length);
      this.pixelBuffer.set(imagedata.data.subarray(0, len));
    }
  }

  createImageData(sw: number, sh: number): ImageData {
    return { data: new Uint8ClampedArray(sw * sh * 4), width: sw, height: sh, colorSpace: 'srgb' } as any;
  }
}

/**
 * Creates an offscreen canvas instance conforming to HTMLCanvasElement in both
 * browser DOM and Node.js / Vitest headless environments.
 */
export function createExportCanvas(width: number, height: number): HTMLCanvasElement {
  if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas;
  }

  // Headless mock HTMLCanvasElement for Node / Vitest
  let ctxInstance: HeadlessContext2D | null = null;
  const headlessCanvas: any = {
    width,
    height,
    getContext: (type: string) => {
      if (type === '2d') {
        if (!ctxInstance) {
          ctxInstance = new HeadlessContext2D(width, height, headlessCanvas);
        }
        return ctxInstance as unknown as CanvasRenderingContext2D;
      }
      return null;
    },
    toDataURL: (type = 'image/png') => {
      return `data:${type};base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==`;
    },
    toBlob: (callback: (blob: Blob | null) => void, type = 'image/png') => {
      if (typeof callback === 'function') {
        const dummyBuffer = new Uint8Array([0x89, 0x50, 0x4e, 0x47]);
        const blob = typeof Blob !== 'undefined' ? new Blob([dummyBuffer], { type }) : null;
        callback(blob);
      }
    },
  };

  return headlessCanvas as HTMLCanvasElement;
}
