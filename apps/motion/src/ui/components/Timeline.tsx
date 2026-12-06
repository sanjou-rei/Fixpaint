import React, { useRef, useMemo } from 'react';
import { ProjectDefinition, LayerDefinition, Keyframe } from '@studio/core/model/types';
import { Eye, EyeOff, Layers, Shapes, Volume2, VolumeX, Music } from 'lucide-react';
import { WaveformCanvas } from './WaveformCanvas';
import { generateSyntheticWaveform } from '../../core/audio/waveform';

export interface TimelineProps {
  project: ProjectDefinition;
  currentFrame: number;
  selectedLayerId: string | null;
  onSelectLayer: (layerId: string) => void;
  onSeek: (frame: number) => void;
  onToggleVisibility: (layerId: string) => void;
  onToggleAudioTrackMute?: (trackId: string) => void;
  onToggleAudioTrackSolo?: (trackId: string) => void;
  onUpdateAudioTrackVolume?: (trackId: string, volume: number) => void;
}

export const Timeline: React.FC<TimelineProps> = ({
  project,
  currentFrame,
  selectedLayerId,
  onSelectLayer,
  onSeek,
  onToggleVisibility,
  onToggleAudioTrackMute,
  onToggleAudioTrackSolo,
  onUpdateAudioTrackVolume,
}) => {
  const rulerRef = useRef<HTMLDivElement | null>(null);

  const totalFrames = project.totalFrames;
  const audioTracks = project.audioTracks ?? [];

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = rulerRef.current;
    if (!el) return;

    const rect = el.getBoundingClientRect();
    const updateFrame = (clientX: number) => {
      const offsetX = Math.max(0, Math.min(rect.width, clientX - rect.left));
      const targetFrame = Math.round((offsetX / rect.width) * (totalFrames - 1));
      onSeek(targetFrame);
    };

    updateFrame(e.clientX);

    const onPointerMove = (moveEvent: PointerEvent) => {
      updateFrame(moveEvent.clientX);
    };

    const onPointerUp = () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
  };

  // Collect keyframe markers for a layer
  const getKeyframesForLayer = (layer: LayerDefinition): number[] => {
    const framesSet = new Set<number>();
    const checkProp = (prop: { keyframes?: Keyframe<any>[] }) => {
      if (prop.keyframes) {
        prop.keyframes.forEach((kf) => framesSet.add(kf.frame));
      }
    };

    checkProp(layer.transform.position);
    checkProp(layer.transform.scale);
    checkProp(layer.transform.rotation);
    checkProp(layer.transform.opacity);
    checkProp(layer.transform.pivot);

    return Array.from(framesSet).sort((a, b) => a - b);
  };

  const playheadPercent = (currentFrame / (totalFrames - 1)) * 100;

  // Ruler tick interval: every 15 or 30 frames
  const tickStep = project.fps >= 60 ? 30 : 15;
  const tickCount = Math.floor(totalFrames / tickStep);
  const ticks = Array.from({ length: tickCount + 1 }, (_, i) => i * tickStep).filter(
    (f) => f <= totalFrames
  );

  // Precompute synthetic waveforms for audio clips to avoid re-generating per render
  const clipWaveforms = useMemo(() => {
    const map = new Map<string, number[]>();
    for (const track of audioTracks) {
      for (const clip of track.clips) {
        const durationSec = (clip.durationFrames ?? 60) / (project.fps || 30);
        const wf = generateSyntheticWaveform(durationSec, project.fps || 30);
        map.set(clip.id, wf.peaks);
      }
    }
    return map;
  }, [audioTracks, project.fps]);

  // Helper for rendering compositing & effects badges on layer headers
  const renderBadges = (layer: LayerDefinition) => {
    const badges: React.ReactNode[] = [];

    if (layer.blendMode && layer.blendMode !== 'normal') {
      const modeStr = String(layer.blendMode);
      const short = modeStr.slice(0, 3).toUpperCase();
      badges.push(
        <span key="blend" className="am-comp-badge am-badge-blend" title={`Blend: ${modeStr}`}>
          {short}
        </span>
      );
    }

    if (layer.matte && layer.matte.type !== 'none') {
      const matteSymbols: Record<string, string> = {
        alpha: 'α',
        'alpha-inverted': 'α⁻¹',
        luma: 'L',
        'luma-inverted': 'L⁻¹',
      };
      badges.push(
        <span key="matte" className="am-comp-badge am-badge-matte" title={`Matte: ${layer.matte.type}`}>
          {matteSymbols[layer.matte.type] ?? 'M'}
        </span>
      );
    }

    if (layer.effects && layer.effects.length > 0) {
      badges.push(
        <span key="fx" className="am-comp-badge am-badge-fx" title={`${layer.effects.length} Visual Effects`}>
          FX({layer.effects.length})
        </span>
      );
    }

    return badges;
  };

  return (
    <div className="am-timeline-container" data-testid="timeline-container">
      {/* Track Headers Panel */}
      <div className="am-timeline-headers">
        {/* Visual Layers Header Section */}
        <div className="am-timeline-headers-title">
          <Layers size={14} style={{ marginRight: 6 }} />
          <span>Layers ({project.layers.length})</span>
        </div>

        <div className="am-timeline-layer-list">
          {project.layers.map((layer) => (
            <div
              key={layer.id}
              className={`am-timeline-layer-item ${selectedLayerId === layer.id ? 'selected' : ''}`}
              onClick={() => onSelectLayer(layer.id)}
              data-testid={`layer-item-${layer.id}`}
            >
              <button
                className="am-layer-vis-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleVisibility(layer.id);
                }}
                title={layer.visible ? 'Hide Layer' : 'Show Layer'}
                aria-label={`Toggle visibility for ${layer.name}`}
              >
                {layer.visible ? <Eye size={14} /> : <EyeOff size={14} className="dimmed" />}
              </button>

              <Shapes size={13} className="am-layer-type-icon" />
              <span className="am-layer-name">{layer.name}</span>

              {/* Compositing / Matte / FX Badges */}
              <div className="am-layer-badges-container">{renderBadges(layer)}</div>
            </div>
          ))}
        </div>

        {/* Audio Tracks Header Section (R3 / R4) */}
        {audioTracks.length > 0 && (
          <>
            <div className="am-timeline-headers-title am-audio-header-title">
              <Music size={13} style={{ marginRight: 6, color: '#10b981' }} />
              <span>Audio Tracks ({audioTracks.length})</span>
            </div>

            <div className="am-timeline-audio-list">
              {audioTracks.map((track) => (
                <div key={track.id} className="am-timeline-audio-item" data-testid={`audio-track-header-${track.id}`}>
                  <div className="am-audio-track-info">
                    <Volume2 size={13} className="am-audio-icon" />
                    <span className="am-audio-track-name" title={track.name}>
                      {track.name}
                    </span>
                  </div>

                  {/* Mute (M) / Solo (S) / Volume controls */}
                  <div className="am-audio-track-controls">
                    <button
                      className={`am-btn-track-toggle am-btn-mute ${track.muted ? 'active' : ''}`}
                      onClick={() => onToggleAudioTrackMute?.(track.id)}
                      title={track.muted ? 'Unmute Track' : 'Mute Track (M)'}
                      aria-label={`Mute track ${track.name}`}
                    >
                      {track.muted ? <VolumeX size={11} /> : 'M'}
                    </button>

                    <button
                      className={`am-btn-track-toggle am-btn-solo ${track.solo ? 'active' : ''}`}
                      onClick={() => onToggleAudioTrackSolo?.(track.id)}
                      title={track.solo ? 'Disable Solo' : 'Solo Track (S)'}
                      aria-label={`Solo track ${track.name}`}
                    >
                      S
                    </button>

                    <input
                      type="range"
                      className="am-audio-vol-slider"
                      min="0"
                      max="1"
                      step="0.05"
                      value={track.volume ?? 1.0}
                      onChange={(e) => {
                        const v = parseFloat(e.target.value);
                        onUpdateAudioTrackVolume?.(track.id, v);
                      }}
                      title={`Volume: ${Math.round((track.volume ?? 1.0) * 100)}%`}
                    />
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Tracks Scrubber Canvas & Keyframes */}
      <div className="am-timeline-body" ref={rulerRef} onPointerDown={handlePointerDown}>
        {/* Time Ruler */}
        <div className="am-timeline-ruler">
          {ticks.map((tickFrame) => {
            const pct = (tickFrame / (totalFrames - 1)) * 100;
            return (
              <div key={tickFrame} className="am-ruler-tick" style={{ left: `${pct}%` }}>
                <span className="am-ruler-label">{tickFrame}f</span>
                <div className="am-ruler-mark" />
              </div>
            );
          })}
        </div>

        {/* Playhead Indicator Line spanning across video and audio tracks */}
        <div className="am-playhead-line" style={{ left: `${playheadPercent}%` }} data-testid="timeline-playhead">
          <div className="am-playhead-head" />
        </div>

        {/* Visual Layers Keyframe Bars */}
        <div className="am-timeline-tracks">
          {project.layers.map((layer) => {
            const kfList = getKeyframesForLayer(layer);
            const isSelected = selectedLayerId === layer.id;

            return (
              <div
                key={layer.id}
                className={`am-track-row ${isSelected ? 'selected' : ''}`}
                onClick={() => onSelectLayer(layer.id)}
              >
                {/* Active range bar */}
                <div
                  className="am-track-range-bar"
                  style={{
                    left: `${((layer.startFrame ?? 0) / (totalFrames - 1)) * 100}%`,
                    width: `${(((layer.endFrame ?? totalFrames) - (layer.startFrame ?? 0)) / (totalFrames - 1)) * 100}%`,
                  }}
                />

                {/* Keyframe diamond markers */}
                {kfList.map((kfFrame) => {
                  const kfPct = (kfFrame / (totalFrames - 1)) * 100;
                  return (
                    <div
                      key={kfFrame}
                      className="am-keyframe-diamond"
                      style={{ left: `${kfPct}%` }}
                      title={`Keyframe at frame ${kfFrame}`}
                    />
                  );
                })}
              </div>
            );
          })}
        </div>

        {/* Audio Track Scrubber Lanes (R3 / R4) */}
        {audioTracks.length > 0 && (
          <div className="am-timeline-audio-tracks">
            {/* Audio separator bar matching header */}
            <div className="am-audio-ruler-sep" />

            {audioTracks.map((track) => (
              <div
                key={track.id}
                className={`am-audio-track-lane ${track.muted ? 'muted' : ''} ${track.solo ? 'solo' : ''}`}
                data-testid={`audio-track-lane-${track.id}`}
              >
                {track.clips.map((clip) => {
                  const clipStart = clip.startFrame ?? 0;
                  const clipDuration = clip.durationFrames ?? totalFrames - clipStart;
                  const leftPct = (clipStart / (totalFrames - 1)) * 100;
                  const widthPct = Math.max(1, (clipDuration / (totalFrames - 1)) * 100);
                  const peaks = clipWaveforms.get(clip.id) ?? [];

                  return (
                    <div
                      key={clip.id}
                      className="am-audio-clip-bar"
                      style={{
                        left: `${leftPct}%`,
                        width: `${widthPct}%`,
                      }}
                      title={`${clip.name} (${clipDuration} frames)`}
                      data-testid={`audio-clip-${clip.id}`}
                    >
                      <div className="am-audio-clip-label">{clip.name}</div>
                      <WaveformCanvas
                        peaks={peaks}
                        height={20}
                        color={track.muted ? '#5a6172' : '#10b981'}
                        className="am-clip-waveform"
                      />
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
