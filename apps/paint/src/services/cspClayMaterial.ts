import type * as ThreeTypes from 'three';
import type { RenderStyle3D } from '../types/threeDAndFilterTypes';

export type CspGridTheme = 'ver2_orange' | 'ver1_blue' | 'none';

export interface CspThemePreset {
  baseColor: number;
  roughness: number;
  gridColor: [number, number, number];
  centerColor: [number, number, number];
  gridAlpha: number;
  hasCenterline: boolean;
}

export const CSP_THEME_PRESETS: Record<CspGridTheme, CspThemePreset> = {
  ver2_orange: {
    baseColor: 0xd6d8de,
    roughness: 0.62,
    gridColor: [0.42, 0.44, 0.48],
    centerColor: [0.89, 0.44, 0.21],
    gridAlpha: 0.72,
    hasCenterline: true,
  },
  ver1_blue: {
    baseColor: 0xb5bac4,
    roughness: 0.56,
    gridColor: [0.1, 0.22, 0.76],
    centerColor: [0.1, 0.22, 0.76],
    gridAlpha: 0.85,
    hasCenterline: true,
  },
  none: {
    baseColor: 0xd4d6dc,
    roughness: 0.58,
    gridColor: [0, 0, 0],
    centerColor: [0, 0, 0],
    gridAlpha: 0,
    hasCenterline: false,
  },
};

export function createCspAnatomicalMaterial(
  THREE: typeof ThreeTypes,
  style: RenderStyle3D,
  gridTheme: CspGridTheme,
  modelSpanY: number
): ThreeTypes.MeshStandardMaterial {
  const preset = CSP_THEME_PRESETS[gridTheme];
  const isLineart = style === 'manga_lineart';
  const isCel = style === 'cel_toon';

  const material = new THREE.MeshStandardMaterial({
    color: isLineart ? 0xfbfbfd : preset.baseColor,
    roughness: isLineart ? 0.92 : isCel ? 0.82 : preset.roughness,
    metalness: 0.03,
    emissive: isLineart ? 0x2a2a2e : 0x0a0a0c,
    emissiveIntensity: isLineart ? 0.55 : 0.08,
  });

  const step = Math.max(0.001, modelSpanY / 14.0);

  material.customProgramCacheKey = () => `csp_clay_${style}_${gridTheme}`;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uCspStep = { value: step };
    shader.uniforms.uGridColor = { value: new THREE.Vector3(...preset.gridColor) };
    shader.uniforms.uCenterColor = { value: new THREE.Vector3(...preset.centerColor) };
    shader.uniforms.uGridAlpha = { value: preset.gridAlpha };
    shader.uniforms.uHasCenter = { value: preset.hasCenterline ? 1.0 : 0.0 };
    shader.uniforms.uStyleMode = { value: isLineart ? 2.0 : isCel ? 1.0 : 0.0 };

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCspLocalPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCspLocalPos = vec3(position);');

    const fragUniforms = `
      #include <common>
      varying vec3 vCspLocalPos;
      uniform float uCspStep;
      uniform vec3 uGridColor;
      uniform vec3 uCenterColor;
      uniform float uGridAlpha;
      uniform float uHasCenter;
      uniform float uStyleMode;
    `;

    const fragOverlay = `
      #include <dithering_fragment>
      vec3 cspCoord = vCspLocalPos / max(uCspStep, 0.0001);
      vec3 cspCell = abs(fract(cspCoord - 0.5) - 0.5) / max(fwidth(cspCoord), vec3(0.0001));
      float cspGridLine = 1.0 - min(min(cspCell.x, min(cspCell.y, cspCell.z)), 1.0);

      float cspCenterPx = abs(cspCoord.x) / max(fwidth(cspCoord.x), 0.0001);
      float cspCenterLine = uHasCenter * (1.0 - smoothstep(0.55, 1.35, cspCenterPx));

      if (uStyleMode > 1.5) {
        float lum = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));
        float nv = abs(dot(normalize(vNormal), normalize(vViewPosition)));
        float rim = 1.0 - smoothstep(0.18, 0.38, nv);
        float tone = mix(0.98, 0.84, 1.0 - smoothstep(0.28, 0.58, lum));
        vec3 inkPaper = vec3(tone);
        inkPaper = mix(inkPaper, vec3(0.11, 0.11, 0.14), clamp(rim * 0.92 + cspGridLine * 0.35 * uGridAlpha, 0.0, 1.0));
        gl_FragColor.rgb = inkPaper;
      } else {
        if (uStyleMode > 0.5) {
          float lum = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));
          float band = lum > 0.64 ? 1.08 : (lum > 0.34 ? 0.78 : 0.48);
          vec3 baseNorm = gl_FragColor.rgb / max(lum, 0.05);
          gl_FragColor.rgb = clamp(baseNorm * band * 0.65, 0.0, 1.0);
        }
        if (uGridAlpha > 0.01) {
          gl_FragColor.rgb = mix(gl_FragColor.rgb, uGridColor, clamp(cspGridLine * uGridAlpha, 0.0, 1.0));
          gl_FragColor.rgb = mix(gl_FragColor.rgb, uCenterColor, clamp(cspCenterLine * 0.95, 0.0, 1.0));
        }
      }
    `;

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', fragUniforms)
      .replace('#include <dithering_fragment>', fragOverlay);
  };

  return material;
}
