import { Mat3 } from '@studio/core';
import type { AbrBrushTip } from '../types/brushEngineTypes';
import type { WebGLStampBatchItem } from '../types/inputAndCanvasTypes';
import { DISPLAY_FRAGMENT_SHADER, DISPLAY_VERTEX_SHADER, SMUDGE_FRAGMENT_SHADER, STAMP_FRAGMENT_SHADER, STAMP_VERTEX_SHADER, compileShaderProgram, createFboTarget, createR8AlphaTexture, type FboTarget } from './brushStampShader';

const QUAD_VERTICES = new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]);

export class WebGLCanvasEngine {
  private canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext | null = null;
  private initError: string | null = null;
  private contextLost = false;
  private width: number;
  private height: number;
  private stampProgram: WebGLProgram | null = null;
  private smudgeProgram: WebGLProgram | null = null;
  private displayProgram: WebGLProgram | null = null;
  private quadVao: WebGLVertexArrayObject | null = null;
  private quadVbo: WebGLBuffer | null = null;
  private targets: [FboTarget, FboTarget] | null = null;
  private activeIdx = 0;
  private tipTextures = new Map<string, WebGLTexture>();
  private onLost = (e: Event) => { e.preventDefault(); this.contextLost = true; };
  private onRestored = () => { this.contextLost = false; this.initResources(); };

  constructor(canvas: HTMLCanvasElement, width = 1024, height = 1024) {
    this.canvas = canvas;
    this.width = Math.max(1, Math.floor(width));
    this.height = Math.max(1, Math.floor(height));
    canvas.addEventListener('webglcontextlost', this.onLost);
    canvas.addEventListener('webglcontextrestored', this.onRestored);

    const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: true });
    if (!gl) { this.initError = 'WebGL2 context unavailable'; return; }
    this.gl = gl;
    this.initResources();
  }

  private initResources(): void {
    if (!this.gl) return;
    const gl = this.gl;
    try {
      this.stampProgram = compileShaderProgram(gl, STAMP_VERTEX_SHADER, STAMP_FRAGMENT_SHADER);
      this.smudgeProgram = compileShaderProgram(gl, STAMP_VERTEX_SHADER, SMUDGE_FRAGMENT_SHADER);
      this.displayProgram = compileShaderProgram(gl, DISPLAY_VERTEX_SHADER, DISPLAY_FRAGMENT_SHADER);
      this.quadVao = gl.createVertexArray();
      this.quadVbo = gl.createBuffer();
      gl.bindVertexArray(this.quadVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.quadVbo);
      gl.bufferData(gl.ARRAY_BUFFER, QUAD_VERTICES, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.bindVertexArray(null);
      this.targets = [createFboTarget(gl, this.width, this.height), createFboTarget(gl, this.width, this.height)];
      this.fillCanvas([0, 0, 0, 0]);
      this.renderToScreen();
      this.initError = null;
    } catch (err) {
      this.initError = err instanceof Error ? err.message : String(err);
    }
  }

  isReady(): boolean {
    return this.gl !== null && !this.contextLost && this.initError === null && this.targets !== null;
  }

  getInitError(): string | null { return this.initError; }

  resize(width: number, height: number): void {
    const w = Math.max(1, Math.floor(width)), h = Math.max(1, Math.floor(height));
    if (w === this.width && h === this.height) return;
    this.width = w;
    this.height = h;
    if (!this.gl || !this.targets) return;
    for (const target of this.targets) {
      this.gl.deleteFramebuffer(target.fbo);
      this.gl.deleteTexture(target.tex);
    }
    this.targets = [createFboTarget(this.gl, w, h), createFboTarget(this.gl, w, h)];
    this.fillCanvas([0, 0, 0, 0]);
  }

  uploadBrushTip(tip: AbrBrushTip, repeat = false): void {
    if (!this.gl || this.contextLost) return;
    const prev = this.tipTextures.get(tip.id);
    if (prev) this.gl.deleteTexture(prev);
    const tex = createR8AlphaTexture(this.gl, tip.width, tip.height, tip.alphaMask, repeat || tip.id.startsWith('grain-'));
    if (tex) this.tipTextures.set(tip.id, tex);
  }

  drawStampBatch(items: ReadonlyArray<WebGLStampBatchItem>, options?: { eraser?: boolean; smudge?: boolean; alphaLock?: boolean }): void {
    if (!this.isReady() || !this.gl || !this.targets || items.length === 0) return;
    const gl = this.gl;
    const useSmudge = Boolean(options?.smudge);
    const prog = useSmudge ? this.smudgeProgram : this.stampProgram;
    if (!prog) return;
    if (useSmudge) this.copyActiveToInactive();
    const dst = this.targets[this.activeIdx], src = this.targets[1 - this.activeIdx];

    gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fbo);
    gl.viewport(0, 0, this.width, this.height);
    gl.enable(gl.BLEND);
    if (options?.eraser) gl.blendFuncSeparate(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE_MINUS_SRC_ALPHA);
    else if (options?.alphaLock) gl.blendFuncSeparate(gl.DST_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
    else gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    gl.useProgram(prog);
    gl.bindVertexArray(this.quadVao);
    gl.uniform2f(gl.getUniformLocation(prog, 'u_canvasSize'), this.width, this.height);
    if (useSmudge) {
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, src.tex);
      gl.uniform1i(gl.getUniformLocation(prog, 'u_srcCanvas'), 1);
    }

    for (const item of items) {
      const tipTex = item.tipTextureId ? this.tipTextures.get(item.tipTextureId) : undefined;
      const grainTex = item.grainTextureId ? this.tipTextures.get(item.grainTextureId) : undefined;
      const dualTex = item.dualTextureId ? this.tipTextures.get(item.dualTextureId) : undefined;

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tipTex ?? null);
      gl.uniform1i(gl.getUniformLocation(prog, 'u_tipTex'), 0);
      gl.uniform1i(gl.getUniformLocation(prog, 'u_useTipTex'), tipTex ? 1 : 0);

      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, grainTex ?? null);
      gl.uniform1i(gl.getUniformLocation(prog, 'u_grainTex'), 2);
      gl.uniform1i(gl.getUniformLocation(prog, 'u_useGrainTex'), grainTex ? 1 : 0);
      gl.uniform1f(gl.getUniformLocation(prog, 'u_grainScale'), item.grainScale ?? 0.25);
      gl.uniform1f(gl.getUniformLocation(prog, 'u_grainDepth'), item.grainDepth ?? 0);
      gl.uniform1i(gl.getUniformLocation(prog, 'u_grainMoving'), item.grainMoving === false ? 0 : 1);

      gl.activeTexture(gl.TEXTURE3);
      gl.bindTexture(gl.TEXTURE_2D, dualTex ?? null);
      gl.uniform1i(gl.getUniformLocation(prog, 'u_dualTex'), 3);
      gl.uniform1i(gl.getUniformLocation(prog, 'u_useDualTex'), dualTex ? 1 : 0);
      gl.uniform1i(gl.getUniformLocation(prog, 'u_dualMode'), item.dualMode ?? 0);
      gl.uniform1f(gl.getUniformLocation(prog, 'u_dualScale'), item.dualScale ?? 0.75);

      gl.uniform2f(gl.getUniformLocation(prog, 'u_pos'), item.x, item.y);
      gl.uniform1f(gl.getUniformLocation(prog, 'u_size'), Math.max(0.5, item.size));
      gl.uniform1f(gl.getUniformLocation(prog, 'u_rotation'), item.rotation);
      gl.uniform1f(gl.getUniformLocation(prog, 'u_roundness'), item.roundness ?? 1);
      gl.uniform1f(gl.getUniformLocation(prog, 'u_hardness'), item.hardness ?? 0.8);
      gl.uniform1f(gl.getUniformLocation(prog, 'u_wetEdges'), item.wetEdges ?? 0);
      gl.uniform1f(gl.getUniformLocation(prog, 'u_burntEdges'), item.burntEdges ?? 0);
      gl.uniform4fv(gl.getUniformLocation(prog, 'u_color'), item.colorRgba);
      gl.uniform1f(gl.getUniformLocation(prog, 'u_opacity'), item.opacity);
      if (useSmudge) gl.uniform1f(gl.getUniformLocation(prog, 'u_smudgeMix'), item.smudgeMix ?? 0.5);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }
    gl.bindVertexArray(null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  private copyActiveToInactive(): void {
    if (!this.gl || !this.targets) return;
    const gl = this.gl;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.targets[this.activeIdx].fbo);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.targets[1 - this.activeIdx].fbo);
    gl.blitFramebuffer(0, 0, this.width, this.height, 0, 0, this.width, this.height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
  }

  renderToScreen(viewportMatrix?: Mat3): void {
    if (!this.isReady() || !this.gl || !this.targets || !this.displayProgram) return;
    const gl = this.gl;
    const m = (viewportMatrix ?? Mat3.identity()).elements;
    const tx = (m[4] / Math.max(1, this.width)) * 2;
    const ty = -(m[5] / Math.max(1, this.height)) * 2;
    const mat3Col = new Float32Array([m[0], m[1], 0, m[2], m[3], 0, tx, ty, 1]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width || this.width, this.canvas.height || this.height);
    gl.disable(gl.BLEND);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(this.displayProgram);
    gl.bindVertexArray(this.quadVao);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.targets[this.activeIdx].tex);
    gl.uniform1i(gl.getUniformLocation(this.displayProgram, 'u_canvasTex'), 0);
    gl.uniformMatrix3fv(gl.getUniformLocation(this.displayProgram, 'u_viewMatrix'), false, mat3Col);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.bindVertexArray(null);
  }

  fillCanvas(rgba: [number, number, number, number]): void {
    if (!this.gl || !this.targets) return;
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.targets[this.activeIdx].fbo);
    gl.clearColor(rgba[0], rgba[1], rgba[2], rgba[3]);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  readPixelRgba(x: number, y: number): [number, number, number, number] {
    if (!this.isReady() || !this.gl || !this.targets) return [0, 0, 0, 0];
    const px = Math.max(0, Math.min(this.width - 1, Math.floor(x)));
    const py = Math.max(0, Math.min(this.height - 1, this.height - 1 - Math.floor(y)));
    const buf = new Uint8Array(4);
    this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, this.targets[this.activeIdx].fbo);
    this.gl.readPixels(px, py, 1, 1, this.gl.RGBA, this.gl.UNSIGNED_BYTE, buf);
    this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, null);
    return [buf[0] / 255, buf[1] / 255, buf[2] / 255, buf[3] / 255];
  }

  captureSnapshot(): Uint8Array | null {
    if (!this.isReady() || !this.gl || !this.targets) return null;
    const buf = new Uint8Array(this.width * this.height * 4);
    this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, this.targets[this.activeIdx].fbo);
    this.gl.readPixels(0, 0, this.width, this.height, this.gl.RGBA, this.gl.UNSIGNED_BYTE, buf);
    this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, null);
    return buf;
  }

  restoreSnapshot(snapshot: Uint8Array): void {
    if (!this.isReady() || !this.gl || !this.targets || snapshot.length !== this.width * this.height * 4) return;
    this.gl.bindTexture(this.gl.TEXTURE_2D, this.targets[this.activeIdx].tex);
    this.gl.texSubImage2D(this.gl.TEXTURE_2D, 0, 0, 0, this.width, this.height, this.gl.RGBA, this.gl.UNSIGNED_BYTE, snapshot);
    this.gl.bindTexture(this.gl.TEXTURE_2D, null);
  }

  dispose(): void {
    this.canvas.removeEventListener('webglcontextlost', this.onLost);
    this.canvas.removeEventListener('webglcontextrestored', this.onRestored);
    if (!this.gl) return;
    const gl = this.gl;
    if (this.targets) {
      for (const t of this.targets) { gl.deleteFramebuffer(t.fbo); gl.deleteTexture(t.tex); }
      this.targets = null;
    }
    for (const tex of this.tipTextures.values()) gl.deleteTexture(tex);
    this.tipTextures.clear();
    if (this.quadVbo) gl.deleteBuffer(this.quadVbo);
    if (this.quadVao) gl.deleteVertexArray(this.quadVao);
    if (this.stampProgram) gl.deleteProgram(this.stampProgram);
    if (this.smudgeProgram) gl.deleteProgram(this.smudgeProgram);
    if (this.displayProgram) gl.deleteProgram(this.displayProgram);
    this.gl = null;
  }
}
