import React from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Repeat,
  RotateCcw,
} from 'lucide-react';

interface ControlsProps {
  isPlaying: boolean;
  isLooping: boolean;
  currentFrame: number;
  totalFrames: number;
  fps: number;
  onTogglePlay: () => void;
  onStepForward: () => void;
  onStepBackward: () => void;
  onToggleLoop: () => void;
  onReset: () => void;
}

export const Controls: React.FC<ControlsProps> = ({
  isPlaying,
  isLooping,
  currentFrame,
  totalFrames,
  fps,
  onTogglePlay,
  onStepForward,
  onStepBackward,
  onToggleLoop,
  onReset,
}) => {
  const formatTimecode = (frame: number, frameRate: number): string => {
    const totalSec = frame / frameRate;
    const mins = Math.floor(totalSec / 60);
    const secs = Math.floor(totalSec % 60);
    const subFrames = frame % frameRate;
    const pad = (n: number) => n.toString().padStart(2, '0');
    return `${pad(mins)}:${pad(secs)}.${pad(subFrames)}`;
  };

  return (
    <div className="am-controls-bar">
      <div className="am-timecode-badge">
        <span className="am-tc-main">{formatTimecode(currentFrame, fps)}</span>
        <span className="am-tc-sub">
          {currentFrame} / {totalFrames} F
        </span>
      </div>

      <div className="am-transport-buttons">
        <button
          className="am-btn-icon"
          onClick={onReset}
          title="Rewind to Start"
        >
          <RotateCcw size={16} />
        </button>

        <button
          className="am-btn-icon"
          onClick={onStepBackward}
          title="Step 1 Frame Back"
        >
          <SkipBack size={16} />
        </button>

        <button
          className={`am-btn-icon am-btn-play ${isPlaying ? 'active' : ''}`}
          onClick={onTogglePlay}
          title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
        >
          {isPlaying ? <Pause size={18} /> : <Play size={18} style={{ marginLeft: 2 }} />}
        </button>

        <button
          className="am-btn-icon"
          onClick={onStepForward}
          title="Step 1 Frame Forward"
        >
          <SkipForward size={16} />
        </button>

        <button
          className={`am-btn-icon ${isLooping ? 'active' : ''}`}
          onClick={onToggleLoop}
          title={isLooping ? 'Loop Enabled' : 'Loop Disabled'}
        >
          <Repeat size={16} />
        </button>
      </div>

      <div className="am-fps-badge">
        <span>{fps} FPS</span>
      </div>
    </div>
  );
};
