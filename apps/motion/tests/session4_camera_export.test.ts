import { describe, it, expect } from 'vitest';
import { projectPoint3D, calculateParallaxOffset, vec3 } from '../src/core/camera/camera3d';
import { serializeProject, deserializeProject } from '../src/core/export/projectSerializer';
import { ProjectDefinition } from '@studio/core/model/types';

describe('Session 4: 3D Camera, Perspective Depth & Project Export Pipeline', () => {
  it('projects 3D point onto 2D screen with perspective scale', () => {
    const point = vec3(0, 0, 0);
    const result = projectPoint3D(point, undefined, 1920, 1080);

    expect(result.visible).toBe(true);
    expect(result.point2D.x).toBeCloseTo(960);
    expect(result.point2D.y).toBeCloseTo(540);
    expect(result.scale).toBeCloseTo(1.0);
  });

  it('calculates depth-based parallax offsets', () => {
    const foregroundOffset = calculateParallaxOffset(500, 100, 50);
    const backgroundOffset = calculateParallaxOffset(-500, 100, 50);

    // Foreground shifts faster than background
    expect(Math.abs(foregroundOffset.x)).toBeGreaterThan(Math.abs(backgroundOffset.x));
  });

  it('serializes and deserializes project definition losslessly', () => {
    const mockProject: ProjectDefinition = {
      id: 'proj_s4',
      title: 'Session 4 Complete Project',
      width: 1080,
      height: 1920,
      fps: 60,
      totalFrames: 180,
      backgroundColor: '#0d1117',
      layers: [],
    };

    const json = serializeProject(mockProject);
    expect(json).toContain('Session 4 Complete Project');

    const restored = deserializeProject(json);
    expect(restored.id).toBe(mockProject.id);
    expect(restored.width).toBe(mockProject.width);
    expect(restored.layers.length).toBe(0);
  });
});
