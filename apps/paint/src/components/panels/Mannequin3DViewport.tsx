import React, { useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { DESIGN_TOKENS } from '../../data/designTokens';
import type { JointId } from '../../services/boneRigBuilder';
import type { CspGridTheme } from '../../services/cspClayMaterial';
import type { Mannequin3DController } from '../../services/mannequin3dService';
import type { LoadedModel3D } from '../../services/model3dLoaderService';
import { ThreeDMannequinEngine } from '../../services/threeDMannequinEngine';
import type { BodyArchetype, MannequinPose } from '../../types/threeDAndFilterTypes';

export const PREVIEW_W = 320;
export const PREVIEW_H = 228;

export interface Mannequin3DViewportHandle {
  bakeToImageData: (w: number, h: number) => Uint8ClampedArray;
}

export interface Mannequin3DViewportProps {
  controller: Mannequin3DController;
  pose: MannequinPose;
  selectedJoint: JointId;
  loadedModel: LoadedModel3D | null;
  externalGlbBuffer: ArrayBuffer | null;
  fourSides: boolean;
  gridTheme: CspGridTheme;
  onToggleFourSides: () => void;
  onResetView: () => void;
  onSelectJoint: (joint: JointId) => void;
  onSyncPose: () => void;
}

function drawFourSidesOr2D(ctrl: Mannequin3DController, ctx: CanvasRenderingContext2D, selectedJoint: JointId, fourSides: boolean): void {
  if (!fourSides) { ctrl.renderToCanvas(ctx, PREVIEW_W, PREVIEW_H, selectedJoint); return; }
  const cur = ctrl.getPose();
  const hw = PREVIEW_W / 2, hh = PREVIEW_H / 2;
  const views: ReadonlyArray<{ label: string; ox: number; oy: number; yaw: number; pitch: number }> = [
    { label: 'Perspektif', ox: 0, oy: 0, yaw: cur.cameraYawDeg ?? 0, pitch: cur.cameraPitchDeg ?? 0 },
    { label: 'Depan', ox: hw, oy: 0, yaw: 0, pitch: 0 },
    { label: 'Samping', ox: 0, oy: hh, yaw: 90, pitch: 0 },
    { label: 'Atas', ox: hw, oy: hh, yaw: 0, pitch: 70 },
  ];
  ctx.clearRect(0, 0, PREVIEW_W, PREVIEW_H);
  for (const v of views) {
    ctx.save(); ctx.beginPath(); ctx.rect(v.ox, v.oy, hw, hh); ctx.clip(); ctx.translate(v.ox, v.oy);
    ctrl.setCameraOrbit(v.yaw, v.pitch);
    ctrl.renderToCanvas(ctx, hw, hh, selectedJoint);
    ctx.fillStyle = 'rgba(255,255,255,0.68)'; ctx.font = '10px sans-serif'; ctx.fillText(v.label, 6, 13);
    ctx.restore();
  }
  ctrl.setCameraOrbit(cur.cameraYawDeg ?? 0, cur.cameraPitchDeg ?? 0);
  ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(hw, 0); ctx.lineTo(hw, PREVIEW_H); ctx.moveTo(0, hh); ctx.lineTo(PREVIEW_W, hh); ctx.stroke();
}

export const Mannequin3DViewport = React.forwardRef<Mannequin3DViewportHandle, Mannequin3DViewportProps>(({
  controller, pose, selectedJoint, loadedModel, externalGlbBuffer, fourSides, gridTheme,
  onToggleFourSides, onResetView, onSelectJoint, onSyncPose,
}, ref) => {
  const canvas2dRef = useRef<HTMLCanvasElement | null>(null);
  const canvas3dRef = useRef<HTMLCanvasElement | null>(null);
  const threeRef = useRef<ThreeDMannequinEngine | null>(null);
  const loadedArchetypeRef = useRef<BodyArchetype | ArrayBuffer | null>(null);
  const dragRef = useRef<{ x: number; y: number; mode: 'joint' | 'orbit'; jointId?: JointId } | null>(null);
  const [threeReady, setThreeReady] = useState(false);
  const [threeFailed, setThreeFailed] = useState(false);
  const [modelLoadedKey, setModelLoadedKey] = useState<string>('');
  const latestPoseRef = useRef(pose);
  const latestGridRef = useRef(gridTheme);
  latestPoseRef.current = pose;
  latestGridRef.current = gridTheme;

  const useThreeMode = !fourSides && (!loadedModel || Boolean(externalGlbBuffer)) && !threeFailed;
  const archetype: BodyArchetype = pose.bodyArchetype ?? 'female_anime';
  const expectedModelKey = externalGlbBuffer ? 'ext' : archetype;

  useEffect(() => {
    const canvas3d = canvas3dRef.current;
    if (!canvas3d) return;
    let cancelled = false;
    const engine = new ThreeDMannequinEngine();
    threeRef.current = engine;
    engine.init(canvas3d, PREVIEW_W, PREVIEW_H)
      .then(() => {
        if (!cancelled) {
          engine.updateAndRender(latestPoseRef.current, latestGridRef.current);
          setThreeReady(true);
        }
      })
      .catch(() => { if (!cancelled) setThreeFailed(true); });
    return () => { cancelled = true; engine.dispose(); threeRef.current = null; setThreeReady(false); setModelLoadedKey(''); };
  }, []);

  useEffect(() => {
    const engine = threeRef.current;
    if (!threeReady || !engine || !useThreeMode) return;
    let cancelled = false;
    const key: BodyArchetype | ArrayBuffer = externalGlbBuffer ?? archetype;
    const load = async () => {
      try {
        if (loadedArchetypeRef.current !== key) {
          setModelLoadedKey('');
          if (externalGlbBuffer) await engine.loadExternalBuffer(externalGlbBuffer.slice(0));
          else await engine.loadArchetype(archetype);
          loadedArchetypeRef.current = key;
        }
        if (!cancelled) {
          engine.updateAndRender(latestPoseRef.current, latestGridRef.current);
          setModelLoadedKey(expectedModelKey);
        }
      } catch { if (!cancelled) setThreeFailed(true); }
    };
    void load();
    return () => { cancelled = true; };
  }, [threeReady, useThreeMode, archetype, externalGlbBuffer, expectedModelKey]);

  useEffect(() => {
    const engine = threeRef.current;
    if (threeReady && engine && useThreeMode && engine.hasActiveModel()) {
      engine.updateAndRender(pose, gridTheme);
    }
  }, [threeReady, useThreeMode, pose, gridTheme]);

  const draw2D = useCallback(() => {
    const canvas = canvas2dRef.current, ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (canvas.width !== Math.round(PREVIEW_W * dpr)) { canvas.width = Math.round(PREVIEW_W * dpr); canvas.height = Math.round(PREVIEW_H * dpr); }
    ctx.save(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawFourSidesOr2D(controller, ctx, selectedJoint, fourSides);
    ctx.restore();
  }, [controller, selectedJoint, fourSides]);

  useEffect(() => {
    if (!useThreeMode) draw2D();
  }, [useThreeMode, draw2D, pose, loadedModel]);

  useImperativeHandle(ref, () => ({
    bakeToImageData: (w: number, h: number) => {
      if (useThreeMode && threeReady && threeRef.current?.hasActiveModel()) {
        return threeRef.current.bakeToImageData(w, h);
      }
      return controller.bakeToImageData(w, h);
    },
  }), [useThreeMode, threeReady, controller]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.setPointerCapture(e.pointerId);
    const hit = !fourSides ? controller.pickJointAt(e.clientX - rect.left, e.clientY - rect.top, PREVIEW_W, PREVIEW_H, 22) : null;
    if (hit && hit !== 'pelvis') { onSelectJoint(hit); dragRef.current = { x: e.clientX, y: e.clientY, mode: 'joint', jointId: hit }; }
    else { dragRef.current = { x: e.clientX, y: e.clientY, mode: 'orbit' }; }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    d.x = e.clientX; d.y = e.clientY;
    const curPose = controller.getPose();
    if (d.mode === 'joint' && d.jointId) {
      const cur = curPose.jointRotations[d.jointId] ?? [0, 0, 0];
      controller.setJointRotation(d.jointId, [Math.max(-160, Math.min(160, Math.round(cur[0] + dy * 0.85))), cur[1], Math.max(-160, Math.min(160, Math.round(cur[2] - dx * 0.85)))]);
    } else {
      controller.setCameraOrbit((curPose.cameraYawDeg ?? 0) + dx * 0.7, (curPose.cameraPitchDeg ?? 0) + dy * 0.55);
    }
    onSyncPose();
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    dragRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
  };

  return (
    <div style={{ position: 'relative', width: `${PREVIEW_W}px`, height: `${PREVIEW_H}px` }}>
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        onWheel={(e) => { e.preventDefault(); controller.setCameraZoom((pose.cameraZoom ?? 1) * (e.deltaY < 0 ? 1.08 : 0.92)); onSyncPose(); }}
        style={{ position: 'relative', width: `${PREVIEW_W}px`, height: `${PREVIEW_H}px`, borderRadius: DESIGN_TOKENS.radius.md, backgroundColor: '#17171a', overflow: 'hidden', cursor: 'grab', touchAction: 'none' }}
      >
        <canvas ref={canvas2dRef} width={PREVIEW_W} height={PREVIEW_H} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: useThreeMode ? 'none' : 'block' }} />
        <canvas ref={canvas3dRef} width={PREVIEW_W} height={PREVIEW_H} aria-label="Three.js Mannequin Viewport" data-model-ready={modelLoadedKey === expectedModelKey ? 'true' : 'false'} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: useThreeMode ? 'block' : 'none' }} />
      </div>
      <div style={{ position: 'absolute', top: '8px', right: '8px', display: 'flex', gap: '5px' }}>
        <button type="button" onClick={onToggleFourSides} style={{ height: '26px', padding: '0 8px', borderRadius: '999px', border: 'none', backgroundColor: fourSides ? '#2b74f8' : 'rgba(38,38,42,0.85)', color: '#ffffff', fontSize: '10.5px', fontWeight: 600, cursor: 'pointer' }}>4 Sisi</button>
        <button type="button" title="Reset Kamera" aria-label="Reset Kamera 3D" onClick={onResetView} style={{ width: '26px', height: '26px', borderRadius: '50%', border: 'none', backgroundColor: 'rgba(38,38,42,0.85)', color: '#e4e4e7', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
          <RotateCcw size={12} />
        </button>
      </div>
      {!fourSides && (
        <span style={{ position: 'absolute', bottom: '6px', left: '8px', fontSize: '10px', color: 'rgba(255,255,255,0.55)', pointerEvents: 'none' }}>
          {loadedModel ? (loadedModel.vrmTitle || loadedModel.name) : 'Sentuh sendi · Geser latar untuk orbit 3D'}
        </span>
      )}
    </div>
  );
});
