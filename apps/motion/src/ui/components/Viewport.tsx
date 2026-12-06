import React, { useEffect, useRef } from 'react';
import { ProjectDefinition } from '@studio/core/model/types';
import { Canvas2DRenderer } from '../../core/renderer/canvas2d';

interface ViewportProps {
  project: ProjectDefinition;
  currentFrame: number;
  zoom?: number;
}

export const Viewport: React.FC<ViewportProps> = ({ project, currentFrame, zoom = 1.0 }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<Canvas2DRenderer | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (!rendererRef.current) {
      rendererRef.current = new Canvas2DRenderer(ctx, project.width, project.height);
    } else {
      rendererRef.current.setContext(ctx, project.width, project.height);
    }

    rendererRef.current.renderProjectAtFrame(project, currentFrame);
  }, [project, currentFrame]);

  return (
    <div className="am-viewport-container">
      <div className="am-viewport-stage" style={{ transform: `scale(${zoom})` }}>
        <canvas
          ref={canvasRef}
          width={project.width}
          height={project.height}
          className="am-viewport-canvas"
          style={{
            aspectRatio: `${project.width} / ${project.height}`,
          }}
        />
      </div>
      <div className="am-viewport-info">
        <span>{project.width} × {project.height}</span>
        <span>{project.fps} FPS</span>
        <span>Frame {currentFrame} / {project.totalFrames}</span>
      </div>
    </div>
  );
};
