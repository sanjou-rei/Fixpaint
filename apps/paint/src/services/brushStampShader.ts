/**
 * GLSL ES 3.00 shaders for WebGL2 brush stamp dabs (elliptical shape, grain,
 * dual-brush mask, wet/burnt edges), wet-mix smudge, and viewport display.
 */

export const STAMP_VERTEX_SHADER = `#version 300 es
precision highp float;

layout(location = 0) in vec2 a_quad;

uniform vec2 u_canvasSize;
uniform vec2 u_pos;
uniform float u_size;
uniform float u_rotation;
uniform float u_roundness;

out vec2 v_uv;
out vec2 v_worldPos;

void main() {
  vec2 squeezed = vec2(a_quad.x, a_quad.y * clamp(u_roundness, 0.1, 1.0));
  float c = cos(u_rotation);
  float s = sin(u_rotation);
  vec2 rotated = vec2(squeezed.x * c - squeezed.y * s, squeezed.x * s + squeezed.y * c);
  vec2 worldPos = u_pos + rotated * (u_size * 0.5);
  vec2 clip = (worldPos / u_canvasSize) * 2.0 - 1.0;
  gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
  v_uv = a_quad * 0.5 + 0.5;
  v_worldPos = worldPos;
}
`;

const MASK_HELPER_GLSL = `
uniform int u_useTipTex;
uniform sampler2D u_tipTex;
uniform float u_hardness;
uniform int u_useGrainTex;
uniform sampler2D u_grainTex;
uniform float u_grainScale;
uniform float u_grainDepth;
uniform int u_grainMoving;
uniform int u_useDualTex;
uniform sampler2D u_dualTex;
uniform int u_dualMode;
uniform float u_dualScale;
uniform float u_wetEdges;
uniform float u_burntEdges;

float evaluateMask(vec2 uv, vec2 worldPos, out float edgeRing) {
  float dist = length(uv - vec2(0.5)) * 2.0;
  float mask = 1.0;
  if (u_useTipTex == 1) {
    mask = texture(u_tipTex, uv).r;
  } else {
    float inner = clamp(u_hardness * 0.88, 0.05, 0.92);
    mask = 1.0 - smoothstep(inner, 1.0, dist);
  }
  if (u_useDualTex == 1) {
    vec2 duv = clamp((uv - vec2(0.5)) / max(0.15, u_dualScale) + vec2(0.5), 0.0, 1.0);
    float dMask = texture(u_dualTex, duv).r;
    if (u_dualMode == 0) mask = mask * dMask;
    else if (u_dualMode == 1) mask = max(0.0, mask - (1.0 - dMask) * 0.75);
    else if (u_dualMode == 2) mask = 1.0 - (1.0 - mask) * (1.0 - dMask);
    else mask = max(mask, dMask * mask);
  }
  if (u_useGrainTex == 1 && u_grainDepth > 0.001) {
    vec2 gUv = u_grainMoving == 1 ? uv / max(0.1, u_grainScale) : worldPos / (64.0 * max(0.1, u_grainScale));
    float g = texture(u_grainTex, gUv).r;
    mask *= mix(1.0, g, clamp(u_grainDepth, 0.0, 1.0));
  }
  edgeRing = exp(-pow((dist - 0.82) / 0.14, 2.0)) * step(dist, 1.0);
  if (u_wetEdges > 0.001) {
    mask = clamp(mask * mix(1.0, 0.62 + edgeRing * 0.85, u_wetEdges), 0.0, 1.0);
  }
  return mask;
}
`;

export const STAMP_FRAGMENT_SHADER = `#version 300 es
precision highp float;

in vec2 v_uv;
in vec2 v_worldPos;
uniform vec4 u_color;
uniform float u_opacity;
${MASK_HELPER_GLSL}

out vec4 outColor;

void main() {
  float edgeRing = 0.0;
  float mask = evaluateMask(v_uv, v_worldPos, edgeRing);
  float alpha = clamp(u_color.a * u_opacity * mask, 0.0, 1.0);
  if (alpha <= 0.001) discard;
  vec3 rgb = u_color.rgb * (1.0 - edgeRing * u_burntEdges * 0.45);
  outColor = vec4(rgb * alpha, alpha);
}
`;

export const SMUDGE_FRAGMENT_SHADER = `#version 300 es
precision highp float;

in vec2 v_uv;
in vec2 v_worldPos;
uniform vec4 u_color;
uniform float u_opacity;
uniform float u_smudgeMix;
uniform sampler2D u_srcCanvas;
uniform vec2 u_canvasSize;
uniform vec2 u_pos;
uniform float u_size;
${MASK_HELPER_GLSL}

out vec4 outColor;

void main() {
  float edgeRing = 0.0;
  float mask = evaluateMask(v_uv, v_worldPos, edgeRing);
  vec2 samplePx = u_pos + (v_uv - vec2(0.5)) * u_size;
  vec2 canvasUv = vec2(samplePx.x / u_canvasSize.x, 1.0 - (samplePx.y / u_canvasSize.y));
  vec4 underlying = texture(u_srcCanvas, clamp(canvasUv, 0.0, 1.0));
  vec3 baseRgb = underlying.a > 0.001 ? (underlying.rgb / underlying.a) : u_color.rgb;
  vec3 mixedRgb = mix(u_color.rgb, baseRgb, clamp(u_smudgeMix, 0.0, 1.0));
  mixedRgb *= (1.0 - edgeRing * (u_wetEdges * 0.22 + u_burntEdges * 0.4));
  float alpha = clamp(max(u_color.a, underlying.a) * u_opacity * mask, 0.0, 1.0);
  if (alpha <= 0.001) discard;
  outColor = vec4(mixedRgb * alpha, alpha);
}
`;

export const DISPLAY_VERTEX_SHADER = `#version 300 es
precision highp float;
layout(location = 0) in vec2 a_quad;
uniform mat3 u_viewMatrix;
out vec2 v_uv;
void main() {
  vec3 transformed = u_viewMatrix * vec3(a_quad, 1.0);
  gl_Position = vec4(transformed.xy, 0.0, 1.0);
  v_uv = a_quad * 0.5 + 0.5;
}
`;

export const DISPLAY_FRAGMENT_SHADER = `#version 300 es
precision highp float;
in vec2 v_uv;
uniform sampler2D u_canvasTex;
out vec4 outColor;
void main() {
  outColor = texture(u_canvasTex, v_uv);
}
`;

function compileSingleShader(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error('Failed to allocate WebGL2 shader object.');
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(shader) || 'Unknown shader compile error';
    gl.deleteShader(shader);
    throw new Error(`WebGL2 shader compile failed: ${info}`);
  }
  return shader;
}

export function compileShaderProgram(gl: WebGL2RenderingContext, vertexSource: string, fragmentSource: string): WebGLProgram {
  const vs = compileSingleShader(gl, gl.VERTEX_SHADER, vertexSource);
  const fs = compileSingleShader(gl, gl.FRAGMENT_SHADER, fragmentSource);
  const program = gl.createProgram();
  if (!program) {
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    throw new Error('Failed to allocate WebGL2 program.');
  }
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const info = gl.getProgramInfoLog(program) || 'Unknown link error';
    gl.deleteProgram(program);
    throw new Error(`WebGL2 program link failed: ${info}`);
  }
  return program;
}

export interface FboTarget {
  fbo: WebGLFramebuffer;
  tex: WebGLTexture;
}

export function createFboTarget(gl: WebGL2RenderingContext, width: number, height: number): FboTarget {
  const tex = gl.createTexture();
  const fbo = gl.createFramebuffer();
  if (!tex || !fbo) {
    if (tex) gl.deleteTexture(tex);
    if (fbo) gl.deleteFramebuffer(fbo);
    throw new Error('Unable to allocate WebGL2 ping-pong target.');
  }
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.bindTexture(gl.TEXTURE_2D, null);
  return { fbo, tex };
}

export function createR8AlphaTexture(
  gl: WebGL2RenderingContext,
  width: number,
  height: number,
  alphaMask: Uint8Array,
  repeat = false
): WebGLTexture | null {
  const tex = gl.createTexture();
  if (!tex) return null;
  const wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, width, height, 0, gl.RED, gl.UNSIGNED_BYTE, alphaMask);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
  gl.bindTexture(gl.TEXTURE_2D, null);
  return tex;
}
