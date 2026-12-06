import { describe, it, expect, vi } from 'vitest';
import {
  toCanvasCompositeOperation,
  blendChannel,
  blendPixelRgba,
} from '@studio/core/blending';
import {
  evaluateEffect,
  buildCanvasFilterString,
  applyDirectionalBlur,
} from '@studio/core/effects';
import {
  convertLumaToAlpha,
  maskPixels,
} from '@studio/core/masking';
import {
  extractWaveformPeaks,
  generateSyntheticWaveform,
  AudioMixer,
  isWebAudioSupported,
  WebAudioDriver,
  HeadlessAudioDriver,
  AudioTrackDefinition,
} from '../src/core/audio';
import { CanvasSpy } from '../src/core/renderer/spy';
import { ProjectDefinition } from '@studio/core/model/types';
import { vec2 } from '@studio/core/math/vec2';

describe('Session 3: Effects Processing, Audio Integration & Masking/Compositing', () => {
  describe('1. Blend Modes & Compositing Engine', () => {
    it('maps all 12 Alight Motion blend modes to valid Canvas 2D operations', () => {
      expect(toCanvasCompositeOperation('normal')).toBe('source-over');
      expect(toCanvasCompositeOperation('multiply')).toBe('multiply');
      expect(toCanvasCompositeOperation('screen')).toBe('screen');
      expect(toCanvasCompositeOperation('overlay')).toBe('overlay');
      expect(toCanvasCompositeOperation('darken')).toBe('darken');
      expect(toCanvasCompositeOperation('lighten')).toBe('lighten');
      expect(toCanvasCompositeOperation('color-dodge')).toBe('color-dodge');
      expect(toCanvasCompositeOperation('color-burn')).toBe('color-burn');
      expect(toCanvasCompositeOperation('hard-light')).toBe('hard-light');
      expect(toCanvasCompositeOperation('soft-light')).toBe('soft-light');
      expect(toCanvasCompositeOperation('difference')).toBe('difference');
      expect(toCanvasCompositeOperation('exclusion')).toBe('exclusion');

      // Default fallback
      expect(toCanvasCompositeOperation(undefined)).toBe('source-over');
      expect(toCanvasCompositeOperation('unknown-mode')).toBe('source-over');
    });

    it('computes exact W3C pixel blend channel formulas', () => {
      // Multiply: Cb * Cs
      expect(blendChannel(0.0, 1.0, 'multiply')).toBe(0.0);
      expect(blendChannel(1.0, 1.0, 'multiply')).toBe(1.0);
      expect(blendChannel(0.5, 0.5, 'multiply')).toBeCloseTo(0.25);

      // Screen: Cb + Cs - Cb * Cs
      expect(blendChannel(0.0, 1.0, 'screen')).toBe(1.0);
      expect(blendChannel(0.5, 0.5, 'screen')).toBeCloseTo(0.75);

      // Darken & Lighten
      expect(blendChannel(0.4, 0.8, 'darken')).toBe(0.4);
      expect(blendChannel(0.4, 0.8, 'lighten')).toBe(0.8);

      // Difference & Exclusion
      expect(blendChannel(0.8, 0.3, 'difference')).toBeCloseTo(0.5);
      expect(blendChannel(0.5, 0.5, 'exclusion')).toBeCloseTo(0.5);
    });

    it('blends RGBA pixels with alpha transparency and opacity scaling', () => {
      const dest: [number, number, number, number] = [200, 100, 50, 255];
      const src: [number, number, number, number] = [100, 200, 255, 255];

      const blended = blendPixelRgba(dest, src, 'multiply', 1.0);
      expect(blended[3]).toBe(255);
      // Normalized multiply: (200/255) * (100/255) * 255 = ~78
      expect(blended[0]).toBeLessThan(200);

      // Zero opacity preserves destination exactly
      const unchanged = blendPixelRgba(dest, src, 'multiply', 0.0);
      expect(unchanged).toEqual(dest);
    });
  });

  describe('2. Visual Effects Pipeline', () => {
    it('evaluates animated visual effect parameters at keyframe intervals', () => {
      const blurEffect = {
        type: 'gaussianBlur' as const,
        radius: {
          value: 0,
          keyframes: [
            { frame: 0, value: 0 },
            { frame: 30, value: 20 },
          ],
        },
      };

      const at0 = evaluateEffect(blurEffect, 0);
      expect(at0.type).toBe('gaussianBlur');
      expect((at0 as any).radius).toBe(0);

      const at15 = evaluateEffect(blurEffect, 15);
      expect((at15 as any).radius).toBeCloseTo(10);

      const at30 = evaluateEffect(blurEffect, 30);
      expect((at30 as any).radius).toBe(20);
    });

    it('builds CSS filter string from evaluated effects', () => {
      const filterStr = buildCanvasFilterString([
        { type: 'gaussianBlur', radius: 8.5 },
        {
          type: 'colorAdjustment',
          brightness: 0.2,
          contrast: 0.1,
          saturation: 0.5,
          hueShift: Math.PI / 2, // 90 deg
        },
      ]);

      expect(filterStr).toContain('blur(8.50px)');
      expect(filterStr).toContain('brightness(1.20)');
      expect(filterStr).toContain('contrast(1.10)');
      expect(filterStr).toContain('saturate(1.50)');
      expect(filterStr).toContain('hue-rotate(90.0deg)');
    });

    it('builds CSS filter string with dropShadow and glow preserving stack order and opacity', () => {
      const filterStr = buildCanvasFilterString([
        { type: 'gaussianBlur', radius: 10 },
        {
          type: 'dropShadow',
          color: '#ff0000',
          blur: 5,
          offset: vec2(2, 3),
          opacity: 0.5,
        },
        {
          type: 'glow',
          color: '#00ffff',
          radius: 8,
          intensity: 1.0,
        },
      ]);

      expect(filterStr).toContain('blur(10.00px)');
      expect(filterStr).toContain('drop-shadow(2.0px 3.0px 5.0px rgba(255, 0, 0, 0.5))');
      expect(filterStr).toContain('drop-shadow(0.0px 0.0px 8.0px #00ffff)');

      // Verify array ordering: blur then dropShadow then glow
      const idxBlur = filterStr.indexOf('blur');
      const idxShadow = filterStr.indexOf('drop-shadow(2.0px');
      const idxGlow = filterStr.indexOf('drop-shadow(0.0px');
      expect(idxBlur).toBeLessThan(idxShadow);
      expect(idxShadow).toBeLessThan(idxGlow);
    });

    it('accumulates multi-pass directional blur along angle and distance', () => {
      const drawCalls: any[] = [];
      const mockCtx = {
        save: () => {},
        restore: () => {},
        drawImage: (...args: any[]) => {
          drawCalls.push(args);
        },
        globalAlpha: 1.0,
        globalCompositeOperation: 'source-over',
      } as unknown as CanvasRenderingContext2D;

      const mockSource = {} as CanvasImageSource;

      // Distance <= 0: direct single draw call
      applyDirectionalBlur(mockCtx, mockSource, 0, 0, 800, 600);
      expect(drawCalls.length).toBe(1);

      // Distance > 0: multi-pass accumulation blits
      drawCalls.length = 0;
      applyDirectionalBlur(mockCtx, mockSource, 10, Math.PI / 4, 800, 600);
      expect(drawCalls.length).toBeGreaterThanOrEqual(5);
    });
  });

  describe('3. Matte Masking Engine', () => {
    it('converts RGB luminance to alpha channel with Rec. 601 coefficients', () => {
      // White pixel (255, 255, 255, 255) -> 100% luma -> 255 alpha
      const whiteBuffer = new Uint8ClampedArray([255, 255, 255, 255]);
      convertLumaToAlpha(whiteBuffer, false);
      expect(whiteBuffer[3]).toBe(255);

      // Black pixel (0, 0, 0, 255) -> 0% luma -> 0 alpha
      const blackBuffer = new Uint8ClampedArray([0, 0, 0, 255]);
      convertLumaToAlpha(blackBuffer, false);
      expect(blackBuffer[3]).toBe(0);

      // Inverted black pixel -> 100% alpha
      const blackInverted = new Uint8ClampedArray([0, 0, 0, 255]);
      convertLumaToAlpha(blackInverted, true);
      expect(blackInverted[3]).toBe(255);
    });

    it('masks target pixels using alpha and inverted alpha modes', () => {
      const target = new Uint8ClampedArray([255, 0, 0, 200]);
      const maskOpaque = new Uint8ClampedArray([0, 0, 0, 255]);
      const maskTransparent = new Uint8ClampedArray([0, 0, 0, 0]);

      // Alpha mask with opaque mask retains alpha
      const target1 = new Uint8ClampedArray(target);
      maskPixels(target1, maskOpaque, 'alpha');
      expect(target1[3]).toBe(200);

      // Alpha mask with transparent mask zeroes alpha
      const target2 = new Uint8ClampedArray(target);
      maskPixels(target2, maskTransparent, 'alpha');
      expect(target2[3]).toBe(0);

      // Alpha-inverted mask with opaque mask zeroes alpha
      const target3 = new Uint8ClampedArray(target);
      maskPixels(target3, maskOpaque, 'alpha-inverted');
      expect(target3[3]).toBe(0);

      // Alpha-inverted mask with transparent mask retains alpha
      const target4 = new Uint8ClampedArray(target);
      maskPixels(target4, maskTransparent, 'alpha-inverted');
      expect(target4[3]).toBe(200);
    });
  });

  describe('4. Audio Engine & Multi-Track Mixer', () => {
    it('extracts normalized waveform peak envelopes from raw audio samples', () => {
      const samples = new Float32Array([0.1, -0.8, 0.4, 0.9, -0.3, 0.0]);
      const waveform = extractWaveformPeaks(samples, 2);

      expect(waveform.peaks.length).toBe(2);
      expect(waveform.peaks[0]).toBeCloseTo(0.8);
      expect(waveform.peaks[1]).toBeCloseTo(0.9);
      expect(waveform.samplesPerPeak).toBe(3);
    });

    it('generates deterministic synthetic waveform data', () => {
      const waveform = generateSyntheticWaveform(2.0, 30);
      expect(waveform.peaks.length).toBe(60);
      for (const p of waveform.peaks) {
        expect(p).toBeGreaterThanOrEqual(0.0);
        expect(p).toBeLessThanOrEqual(1.0);
      }
    });

    it('mixes multi-track audio and calculates volume envelopes and time offsets', () => {
      const mixer = new AudioMixer(0.8); // 80% master volume

      const tracks = [
        {
          id: 'track-1',
          name: 'BGM Track',
          volume: 1.0,
          clips: [
            {
              id: 'clip-bgm',
              name: 'Theme Song',
              startFrame: 0,
              durationFrames: 60,
              sourceOffsetSeconds: 5.0,
              volume: {
                value: 1.0,
                keyframes: [
                  { frame: 0, value: 0.0 },
                  { frame: 30, value: 1.0 },
                ],
              },
            },
          ],
        },
      ];

      // At frame 0: volume is 0
      const at0 = mixer.evaluateActiveClips(tracks, 0, 30);
      expect(at0.length).toBe(1);
      expect(at0[0].volume).toBe(0.0);
      expect(at0[0].playbackOffset).toBe(5.0);

      // At frame 30: clip volume is 1.0 -> final volume = 0.8 * 1.0 * 1.0 = 0.8
      const at30 = mixer.evaluateActiveClips(tracks, 30, 30);
      expect(at30.length).toBe(1);
      expect(at30[0].volume).toBeCloseTo(0.8);
      expect(at30[0].playbackOffset).toBeCloseTo(6.0); // 5.0 + 30/30 = 6.0s

      // At frame 70: past clip duration -> no active clips
      const at70 = mixer.evaluateActiveClips(tracks, 70, 30);
      expect(at70.length).toBe(0);

      // Muted mixer returns empty
      mixer.setMuted(true);
      expect(mixer.evaluateActiveClips(tracks, 30, 30)).toEqual([]);
    });

    it('evaluates track-level and clip-level solo precedence cleanly', () => {
      const mixer = new AudioMixer(1.0);

      const tracks: AudioTrackDefinition[] = [
        {
          id: 'track-bgm',
          name: 'BGM Track',
          volume: 0.8,
          clips: [
            {
              id: 'clip-bgm-1',
              name: 'Background Music',
              startFrame: 0,
              durationFrames: 100,
              volume: { value: 1.0 },
            },
          ],
        },
        {
          id: 'track-voice',
          name: 'Voice Track',
          solo: true,
          volume: 1.0,
          clips: [
            {
              id: 'clip-voice-1',
              name: 'Dialogue',
              startFrame: 10,
              durationFrames: 50,
              volume: { value: 1.0 },
            },
          ],
        },
        {
          id: 'track-sfx',
          name: 'SFX Track',
          volume: 0.5,
          clips: [
            {
              id: 'clip-sfx-1',
              name: 'Impact Sound',
              startFrame: 0,
              durationFrames: 30,
              volume: { value: 1.0 },
            },
          ],
        },
      ];

      // At frame 20: Track 2 has solo: true, so only clip-voice-1 should be active
      const at20 = mixer.evaluateActiveClips(tracks, 20, 30);
      expect(at20.length).toBe(1);
      expect(at20[0].clipId).toBe('clip-voice-1');
      expect(at20[0].trackId).toBe('track-voice');

      // If both Voice and BGM are soloed, both should be active, but SFX is excluded
      tracks[0].solo = true;
      const at20DualSolo = mixer.evaluateActiveClips(tracks, 20, 30);
      expect(at20DualSolo.length).toBe(2);
      const activeClipIds = at20DualSolo.map((c) => c.clipId);
      expect(activeClipIds).toContain('clip-bgm-1');
      expect(activeClipIds).toContain('clip-voice-1');
      expect(activeClipIds).not.toContain('clip-sfx-1');

      // Test clip-level solo precedence within tracks:
      // Reset track solo, add second clip to BGM with solo: true
      tracks[0].solo = false;
      tracks[1].solo = false;
      tracks[0].clips.push({
        id: 'clip-bgm-solo',
        name: 'Solo Guitar Riff',
        startFrame: 0,
        durationFrames: 60,
        solo: true,
        volume: { value: 1.0 },
      });

      const at20ClipSolo = mixer.evaluateActiveClips(tracks, 20, 30);
      // Only the clip with solo === true is returned
      expect(at20ClipSolo.length).toBe(1);
      expect(at20ClipSolo[0].clipId).toBe('clip-bgm-solo');

      // If a soloed track is muted, it yields no clips (clean mute precedence)
      tracks[0].clips.pop(); // remove solo clip
      tracks[1].solo = true;
      tracks[1].muted = true;
      expect(mixer.evaluateActiveClips(tracks, 20, 30)).toEqual([]);
    });

    it('checks isWebAudioSupported and handles WebAudioDriver headless fallback gracefully in Node/Vitest', async () => {
      // In headless Node/Vitest, window.AudioContext is undefined
      expect(typeof isWebAudioSupported()).toBe('boolean');
      expect(isWebAudioSupported()).toBe(false);

      const driver = new WebAudioDriver();
      await driver.init();
      expect(driver.isInitialized()).toBe(true);

      driver.setMasterVolume(0.75);
      expect(driver.getMasterVolume()).toBeCloseTo(0.75);

      const testClip = {
        id: 'clip-headless-test',
        name: 'Headless Clip',
        startFrame: 0,
        durationFrames: 60,
        volume: { value: 1.0 },
      };

      // In Node environment, playClip and stopAll must gracefully no-op without ReferenceError
      expect(() => driver.playClip(testClip, 1.5)).not.toThrow();
      expect(() => driver.stopAll()).not.toThrow();
      expect(() => driver.dispose()).not.toThrow();
    });

    it('wires AudioContext and gain controls when custom audio context is provided to WebAudioDriver', async () => {
      const setGainSpy = vi.fn();
      const mockGainNode = {
        gain: { value: 1.0, setValueAtTime: setGainSpy },
        connect: vi.fn(),
        disconnect: vi.fn(),
      };
      const mockContext = {
        state: 'suspended',
        currentTime: 0.5,
        resume: vi.fn().mockResolvedValue(undefined),
        createGain: vi.fn().mockReturnValue(mockGainNode),
        createBufferSource: vi.fn().mockReturnValue({
          connect: vi.fn(),
          disconnect: vi.fn(),
          stop: vi.fn(),
        }),
        destination: {},
        close: vi.fn().mockResolvedValue(undefined),
      };

      const driver = new WebAudioDriver(mockContext as any);
      await driver.init();

      expect(mockContext.resume).toHaveBeenCalled();
      expect(mockContext.createGain).toHaveBeenCalled();
      expect(mockGainNode.connect).toHaveBeenCalledWith(mockContext.destination);

      driver.setMasterVolume(0.4);
      expect(setGainSpy).toHaveBeenCalledWith(0.4, 0.5);

      const clip = {
        id: 'clip-mock',
        name: 'Mock Clip',
        startFrame: 0,
        durationFrames: 30,
        volume: { value: 0.8 },
      };

      driver.playClip(clip, 0);
      expect(mockContext.createBufferSource).toHaveBeenCalled();
      expect(driver.getActiveSourcesCount()).toBe(1);

      driver.stopAll();
      expect(driver.getActiveSourcesCount()).toBe(0);

      driver.dispose();
      expect(mockContext.close).toHaveBeenCalled();
    });

    it('manages playback state with HeadlessAudioDriver', async () => {
      const headless = new HeadlessAudioDriver();
      await headless.init();

      headless.setMasterVolume(0.9);
      expect(headless.getMasterVolume()).toBeCloseTo(0.9);

      const clip = {
        id: 'clip-headless-1',
        name: 'Audio 1',
        startFrame: 0,
        durationFrames: 100,
        volume: { value: 1.0 },
      };

      headless.playClip(clip, 2.0);
      const playing = headless.getPlayingClips();
      expect(playing.size).toBe(1);
      expect(playing.get('clip-headless-1')?.offset).toBe(2.0);

      headless.stopAll();
      expect(headless.getPlayingClips().size).toBe(0);
    });
  });

  describe('5. CanvasSpy Pipeline Verification for Session 3', () => {
    it('records blend mode and visual effects in CanvasSpy during project rendering', () => {
      const spy = new CanvasSpy();

      const project: ProjectDefinition = {
        id: 'session3-demo',
        title: 'Session 3 Demo',
        width: 1920,
        height: 1080,
        fps: 30,
        totalFrames: 100,
        backgroundColor: '#000000',
        layers: [
          {
            id: 'layer-fx',
            name: 'Layer with FX',
            type: 'shape',
            startFrame: 0,
            endFrame: 100,
            visible: true,
            blendMode: 'screen',
            effects: [
              {
                type: 'gaussianBlur',
                radius: { value: 15 },
              },
            ],
            transform: {
              position: { value: vec2(100, 100) },
              scale: { value: vec2(1, 1) },
              rotation: { value: 0 },
              pivot: { value: vec2(0, 0) },
              opacity: { value: 1 },
            },
            shape: {
              type: 'circle',
              radius: 50,
            },
            style: {
              fill: '#00ffcc',
              stroke: null,
              strokeWidth: 0,
            },
          },
        ],
      };

      spy.renderProjectAtFrame(project, 0);

      const blendCalls = spy.getCalls('setBlendMode');
      expect(blendCalls.length).toBe(1);
      expect(blendCalls[0].args.blendMode).toBe('screen');

      const fxCalls = spy.getCalls('setEffects');
      expect(fxCalls.length).toBe(1);
      expect(fxCalls[0].args.effects[0].type).toBe('gaussianBlur');
      expect(fxCalls[0].args.resolvedEffects).toBeDefined();
    });

    it('records resolved effects with animated keyframe interpolation in setEffects', () => {
      const spy = new CanvasSpy();
      const project: ProjectDefinition = {
        id: 'fx-resolved-demo',
        title: 'FX Demo',
        width: 1920,
        height: 1080,
        fps: 30,
        totalFrames: 100,
        backgroundColor: '#000000',
        layers: [
          {
            id: 'layer-1',
            name: 'Layer 1',
            type: 'shape',
            startFrame: 0,
            endFrame: 100,
            visible: true,
            effects: [
              {
                type: 'gaussianBlur',
                radius: {
                  value: 0,
                  keyframes: [
                    { frame: 0, value: 0 },
                    { frame: 30, value: 30 },
                  ],
                },
              },
            ],
            transform: {
              position: { value: vec2(0, 0) },
              scale: { value: vec2(1, 1) },
              rotation: { value: 0 },
              pivot: { value: vec2(0, 0) },
              opacity: { value: 1 },
            },
            shape: { type: 'circle', radius: 40 },
            style: { fill: '#ffffff', stroke: null, strokeWidth: 0 },
          },
        ],
      };

      spy.renderProjectAtFrame(project, 15);
      const fxCalls = spy.getCalls('setEffects');
      expect(fxCalls.length).toBe(1);
      expect(fxCalls[0].args.resolvedEffects).toBeDefined();
      expect(fxCalls[0].args.resolvedEffects[0].radius).toBeCloseTo(15);
    });

    it('records setMatte and applyMatte with consumed layer deduplication', () => {
      const spy = new CanvasSpy();
      const project: ProjectDefinition = {
        id: 'matte-demo',
        title: 'Matte Demo',
        width: 1920,
        height: 1080,
        fps: 30,
        totalFrames: 100,
        backgroundColor: '#000000',
        layers: [
          {
            id: 'mask-layer',
            name: 'Matte Mask Shape',
            type: 'shape',
            startFrame: 0,
            endFrame: 100,
            visible: true,
            transform: {
              position: { value: vec2(100, 100) },
              scale: { value: vec2(1, 1) },
              rotation: { value: 0 },
              pivot: { value: vec2(0, 0) },
              opacity: { value: 1 },
            },
            shape: { type: 'circle', radius: 50 },
            style: { fill: '#ffffff', stroke: null, strokeWidth: 0 },
          },
          {
            id: 'target-layer',
            name: 'Target Layer',
            type: 'shape',
            startFrame: 0,
            endFrame: 100,
            visible: true,
            matte: {
              type: 'alpha',
              matteLayerId: 'mask-layer',
            },
            transform: {
              position: { value: vec2(100, 100) },
              scale: { value: vec2(1, 1) },
              rotation: { value: 0 },
              pivot: { value: vec2(0, 0) },
              opacity: { value: 1 },
            },
            shape: { type: 'rectangle', width: 100, height: 100 },
            style: { fill: '#ff0055', stroke: null, strokeWidth: 0 },
          },
        ],
      };

      spy.renderProjectAtFrame(project, 0);

      // setMatte recorded for target layer
      const setMatteCalls = spy.getCalls('setMatte');
      expect(setMatteCalls.length).toBe(1);
      expect(setMatteCalls[0].args.type).toBe('alpha');
      expect(setMatteCalls[0].args.matteLayerId).toBe('mask-layer');

      // applyMatte recorded during project composition
      const applyMatteCalls = spy.getCalls('applyMatte');
      expect(applyMatteCalls.length).toBe(1);
      expect(applyMatteCalls[0].args.targetLayerId).toBe('target-layer');
      expect(applyMatteCalls[0].args.sourceLayerId).toBe('mask-layer');
      expect(applyMatteCalls[0].args.matteType).toBe('alpha');

      // mask-layer is consumed so it is only drawn once inside the matte pass
      expect(spy.countCalls('drawCircle')).toBe(1);
      expect(spy.countCalls('drawRectangle')).toBe(1);
    });
  });
});
