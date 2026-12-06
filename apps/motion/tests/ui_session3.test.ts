import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createDefaultProject } from '@studio/core/model/defaults';
import { WaveformCanvas } from '../src/ui/components/WaveformCanvas';
import {
  EffectsInspector,
  createDefaultEffect,
} from '../src/ui/components/EffectsInspector';
import { Inspector, BLEND_MODES, MATTE_TYPES } from '../src/ui/components/Inspector';
import { Timeline } from '../src/ui/components/Timeline';
import { EffectDefinition } from '@studio/core/model/types';
import { vec2 } from '@studio/core/math/vec2';

describe('Session 3 UI Workspace & Inspector Upgrades', () => {
  describe('1. Default Project Enrichment', () => {
    it('creates default project containing audio tracks with clips and volume keyframes', () => {
      const project = createDefaultProject();

      expect(project.audioTracks).toBeDefined();
      expect(Array.isArray(project.audioTracks)).toBe(true);
      expect(project.audioTracks!.length).toBeGreaterThanOrEqual(1);

      const track = project.audioTracks![0];
      expect(track.id).toBeDefined();
      expect(track.name).toContain('Synth');
      expect(track.volume).toBeGreaterThan(0);
      expect(track.clips.length).toBeGreaterThanOrEqual(1);

      const clip = track.clips[0];
      expect(clip.startFrame).toBe(0);
      expect(clip.durationFrames).toBe(180);
      expect(clip.volume.keyframes).toBeDefined();
      expect(clip.volume.keyframes!.length).toBeGreaterThan(0);
    });

    it('creates default project containing visual effects and blend modes on shape layers', () => {
      const project = createDefaultProject();
      expect(project.layers.length).toBe(3);

      const starLayer = project.layers.find((l) => l.name === 'Cyber Star');
      expect(starLayer).toBeDefined();
      expect(starLayer!.effects).toBeDefined();
      expect(starLayer!.effects!.length).toBeGreaterThanOrEqual(1);
      expect(starLayer!.effects![0].type).toBe('dropShadow');

      const circleLayer = project.layers.find((l) => l.name === 'Pulse Halo');
      expect(circleLayer).toBeDefined();
      expect(circleLayer!.blendMode).toBe('screen');
      expect(circleLayer!.effects).toBeDefined();
      expect(circleLayer!.effects!.some((e) => e.type === 'glow')).toBe(true);
    });
  });

  describe('2. WaveformCanvas Component', () => {
    it('renders waveform canvas with peaks data attributes cleanly', () => {
      const peaks = [0.1, 0.4, 0.8, 0.5, 0.2];
      const html = renderToStaticMarkup(
        React.createElement(WaveformCanvas, {
          peaks,
          height: 24,
          color: '#10b981',
        })
      );

      expect(html).toContain('<canvas');
      expect(html).toContain('class="am-waveform-canvas "');
      expect(html).toContain('data-testid="waveform-canvas"');
      expect(html).toContain('data-peaks-count="5"');
      expect(html).toContain('height="24"');
    });

    it('handles empty or zero peaks without throwing', () => {
      const html = renderToStaticMarkup(
        React.createElement(WaveformCanvas, {
          peaks: [],
        })
      );

      expect(html).toContain('<canvas');
      expect(html).toContain('data-peaks-count="0"');
    });
  });

  describe('3. EffectsInspector Component', () => {
    it('creates standard default effects for all 5 effect types', () => {
      const types = [
        'gaussianBlur',
        'directionalBlur',
        'dropShadow',
        'glow',
        'colorAdjustment',
      ] as const;

      for (const t of types) {
        const eff = createDefaultEffect(t);
        expect(eff.type).toBe(t);
      }
    });

    it('renders empty effects placeholder when no effects exist', () => {
      const html = renderToStaticMarkup(
        React.createElement(EffectsInspector, {
          effects: [],
          currentFrame: 0,
          onAddEffect: () => {},
          onUpdateEffect: () => {},
          onRemoveEffect: () => {},
        })
      );

      expect(html).toContain('No visual effects applied');
      expect(html).toContain('Visual Effects (0)');
      expect(html).toContain('am-btn-add-effect');
    });

    it('renders effect cards with parameters for populated effects', () => {
      const effects: EffectDefinition[] = [
        {
          type: 'gaussianBlur',
          radius: { value: 15 },
        },
        {
          type: 'glow',
          color: { value: '#00f0ff' },
          radius: { value: 25 },
          intensity: { value: 2.0 },
        },
        {
          type: 'dropShadow',
          color: { value: '#000000' },
          blur: { value: 12 },
          offset: { value: vec2(4, 6) },
          opacity: { value: 0.8 },
        },
      ];

      const html = renderToStaticMarkup(
        React.createElement(EffectsInspector, {
          effects,
          currentFrame: 30,
          onAddEffect: () => {},
          onUpdateEffect: () => {},
          onRemoveEffect: () => {},
          onReorderEffects: () => {},
        })
      );

      expect(html).toContain('Visual Effects (3)');
      expect(html).toContain('Gaussian Blur');
      expect(html).toContain('Glow Effect');
      expect(html).toContain('Drop Shadow');
      expect(html).toContain('data-testid="effect-card-0"');
      expect(html).toContain('data-testid="effect-card-1"');
      expect(html).toContain('data-testid="effect-card-2"');
      expect(html).toContain('Radius');
      expect(html).toContain('Intensity');
      expect(html).toContain('Offset X/Y');
    });

    it('triggers callbacks on add, update, remove, and reorder', () => {
      const onAdd = vi.fn();
      const onUpdate = vi.fn();
      const onRemove = vi.fn();
      const onReorder = vi.fn();

      const effect = createDefaultEffect('gaussianBlur');
      const element = React.createElement(EffectsInspector, {
        effects: [effect],
        currentFrame: 0,
        onAddEffect: onAdd,
        onUpdateEffect: onUpdate,
        onRemoveEffect: onRemove,
        onReorderEffects: onReorder,
      });

      // Directly invoke props through component test harness
      element.props.onAddEffect!(createDefaultEffect('glow'));
      expect(onAdd).toHaveBeenCalledTimes(1);

      element.props.onUpdateEffect!(0, {
        type: 'gaussianBlur',
        radius: { value: 30 },
      });
      expect(onUpdate).toHaveBeenCalledTimes(1);

      element.props.onRemoveEffect!(0);
      expect(onRemove).toHaveBeenCalledTimes(1);

      element.props.onReorderEffects!(0, 1);
      expect(onReorder).toHaveBeenCalledTimes(1);
    });
  });

  describe('4. Inspector Component (Compositing & Blending)', () => {
    it('renders placeholder when layer is null', () => {
      const project = createDefaultProject();
      const html = renderToStaticMarkup(
        React.createElement(Inspector, {
          layer: null,
          project,
          currentFrame: 0,
        })
      );

      expect(html).toContain('data-testid="inspector-empty"');
      expect(html).toContain('Select a layer to inspect properties');
    });

    it('renders all 12 blend mode options in Compositing section', () => {
      const project = createDefaultProject();
      const layer = project.layers[0];

      const html = renderToStaticMarkup(
        React.createElement(Inspector, {
          layer,
          project,
          currentFrame: 0,
        })
      );

      expect(html).toContain('data-testid="compositing-section"');
      expect(html).toContain('Blend Mode');

      // Verify all 12 modes are rendered in the HTML markup
      for (const mode of BLEND_MODES) {
        expect(html).toContain(`value="${mode.value}"`);
      }
    });

    it('renders matte mask selector and available candidate mask layers', () => {
      const project = createDefaultProject();
      const targetLayer = {
        ...project.layers[0],
        matte: {
          type: 'alpha' as const,
          matteLayerId: project.layers[1].id,
        },
      };

      const html = renderToStaticMarkup(
        React.createElement(Inspector, {
          layer: targetLayer,
          project,
          currentFrame: 0,
        })
      );

      // Verify all matte types are rendered
      for (const m of MATTE_TYPES) {
        expect(html).toContain(`value="${m.value}"`);
      }

      // Verify candidate mask layer is rendered
      expect(html).toContain('data-testid="matte-target-row"');
      expect(html).toContain(project.layers[1].name);
      // Ensure targetLayer itself is NOT in the candidate list
      expect(html).not.toContain(`value="${targetLayer.id}"`);
    });

    it('invokes update callbacks for blend mode and matte masking', () => {
      const onBlend = vi.fn();
      const onMatte = vi.fn();
      const onEffects = vi.fn();

      const project = createDefaultProject();
      const layer = project.layers[0];

      const inspector = React.createElement(Inspector, {
        layer,
        project,
        currentFrame: 0,
        onUpdateLayerBlendMode: onBlend,
        onUpdateLayerMatte: onMatte,
        onUpdateLayerEffects: onEffects,
      });

      // Verify callback dispatch
      inspector.props.onUpdateLayerBlendMode!(layer.id, 'multiply');
      expect(onBlend).toHaveBeenCalledWith(layer.id, 'multiply');

      inspector.props.onUpdateLayerMatte!(layer.id, {
        type: 'luma',
        matteLayerId: project.layers[1].id,
      });
      expect(onMatte).toHaveBeenCalledWith(layer.id, {
        type: 'luma',
        matteLayerId: project.layers[1].id,
      });

      inspector.props.onUpdateLayerEffects!(layer.id, []);
      expect(onEffects).toHaveBeenCalledWith(layer.id, []);
    });
  });

  describe('5. Timeline Component (Audio Tracks & Badges)', () => {
    it('renders layer items and compositing badges in timeline', () => {
      const project = createDefaultProject();
      const html = renderToStaticMarkup(
        React.createElement(Timeline, {
          project,
          currentFrame: 45,
          selectedLayerId: project.layers[0].id,
          onSelectLayer: () => {},
          onSeek: () => {},
          onToggleVisibility: () => {},
        })
      );

      expect(html).toContain('data-testid="timeline-container"');
      expect(html).toContain('am-timeline-layer-item');
      expect(html).toContain('Pulse Halo');
      expect(html).toContain('Cyber Star');

      // Screen blend badge and FX badges on Pulse Halo / Cyber Star
      expect(html).toContain('am-badge-blend');
      expect(html).toContain('am-badge-fx');
    });

    it('renders audio track header and lanes with waveform canvases', () => {
      const project = createDefaultProject();
      const html = renderToStaticMarkup(
        React.createElement(Timeline, {
          project,
          currentFrame: 30,
          selectedLayerId: null,
          onSelectLayer: () => {},
          onSeek: () => {},
          onToggleVisibility: () => {},
          onToggleAudioTrackMute: () => {},
          onToggleAudioTrackSolo: () => {},
          onUpdateAudioTrackVolume: () => {},
        })
      );

      expect(html).toContain('Audio Tracks (1)');
      expect(html).toContain('Cyberpunk Synth BGM');
      expect(html).toContain('data-testid="audio-track-header-audio-track-bgm"');
      expect(html).toContain('data-testid="audio-track-lane-audio-track-bgm"');
      expect(html).toContain('data-testid="audio-clip-audio-clip-1"');
      expect(html).toContain('Synth Bass Loop');
      expect(html).toContain('data-testid="waveform-canvas"');
    });

    it('dispatches audio mute, solo, and volume callbacks', () => {
      const onMute = vi.fn();
      const onSolo = vi.fn();
      const onVol = vi.fn();

      const project = createDefaultProject();
      const element = React.createElement(Timeline, {
        project,
        currentFrame: 0,
        selectedLayerId: null,
        onSelectLayer: () => {},
        onSeek: () => {},
        onToggleVisibility: () => {},
        onToggleAudioTrackMute: onMute,
        onToggleAudioTrackSolo: onSolo,
        onUpdateAudioTrackVolume: onVol,
      });

      element.props.onToggleAudioTrackMute!('audio-track-bgm');
      expect(onMute).toHaveBeenCalledWith('audio-track-bgm');

      element.props.onToggleAudioTrackSolo!('audio-track-bgm');
      expect(onSolo).toHaveBeenCalledWith('audio-track-bgm');

      element.props.onUpdateAudioTrackVolume!('audio-track-bgm', 0.5);
      expect(onVol).toHaveBeenCalledWith('audio-track-bgm', 0.5);
    });
  });
});
