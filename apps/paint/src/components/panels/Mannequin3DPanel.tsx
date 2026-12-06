import React, { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion-react/react';
import { LayoutGrid } from 'lucide-react';
import { DESIGN_TOKENS } from '../../data/designTokens';
import { SPRING_POPOVER } from '../../data/motionPresets';
import { BONE_HIERARCHY, type JointId, type PosePresetName } from '../../services/boneRigBuilder';
import { build3DHandMesh, type CspHandPose } from '../../services/cspConcept3dPrimitives';
import type { CspGridTheme } from '../../services/cspClayMaterial';
import { Mannequin3DController } from '../../services/mannequin3dService';
import { loadModel3DFile, type LoadedModel3D } from '../../services/model3dLoaderService';
import type { BodyArchetype, MannequinPose, RenderStyle3D } from '../../types/threeDAndFilterTypes';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Slider } from '../ui/Slider';
import { AssetStorePortalModal } from './AssetStorePortalModal';
import { Mannequin3DViewport, type Mannequin3DViewportHandle } from './Mannequin3DViewport';
import { Marketplace3DTab } from './Marketplace3DTab';

export interface Mannequin3DPanelProps {
  open: boolean;
  onClose: () => void;
  onBakeToCanvas?: (rgba: Uint8ClampedArray, w: number, h: number) => void;
}

const PRESETS: ReadonlyArray<{ id: PosePresetName; label: string }> = [
  { id: 'standing', label: 'Berdiri' }, { id: 'running', label: 'Lari' }, { id: 'sitting', label: 'Duduk' }, { id: 'action', label: 'Aksi' },
];
const ARCHETYPES: ReadonlyArray<{ id: BodyArchetype; label: string }> = [
  { id: 'female_anime', label: 'Anime 7.5H' }, { id: 'male', label: 'Pria 8H' }, { id: 'chibi', label: 'Chibi 3H' }, { id: 'loomis_head', label: 'Kepala' },
];
const STYLES: ReadonlyArray<{ id: RenderStyle3D; label: string }> = [
  { id: 'shaded', label: '3D Halus' }, { id: 'cel_toon', label: 'Cel Anime' }, { id: 'manga_lineart', label: 'Lineart CSP' },
];
const GRID_THEMES: ReadonlyArray<{ id: CspGridTheme; label: string }> = [
  { id: 'ver2_orange', label: 'Grid Ver.2' }, { id: 'ver1_blue', label: 'Grid Ver.1' }, { id: 'none', label: 'Polos' },
];
const HAND_POSES: ReadonlyArray<{ id: CspHandPose; label: string }> = [
  { id: 'open', label: 'Terbuka' }, { id: 'hold', label: 'Pegang' }, { id: 'fist', label: 'Mengepal' }, { id: 'point', label: 'Menunjuk' },
];

export const Mannequin3DPanel: React.FC<Mannequin3DPanelProps> = ({ open, onClose, onBakeToCanvas }) => {
  const controllerRef = useRef<Mannequin3DController>(new Mannequin3DController());
  const viewportRef = useRef<Mannequin3DViewportHandle | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [tab, setTab] = useState<'pose' | 'market'>('pose');
  const [portalOpen, setPortalOpen] = useState(false);
  const [fourSides, setFourSides] = useState(false);
  const [gridTheme, setGridTheme] = useState<CspGridTheme>('ver2_orange');
  const [pose, setPose] = useState<MannequinPose>(() => controllerRef.current.getPose());
  const [activePreset, setActivePreset] = useState<PosePresetName>('standing');
  const [selectedJoint, setSelectedJoint] = useState<JointId>('pelvis');
  const [loadedModel, setLoadedModel] = useState<LoadedModel3D | null>(null);
  const [externalGlbBuffer, setExternalGlbBuffer] = useState<ArrayBuffer | null>(null);
  const [modelError, setModelError] = useState<string | null>(null);

  const syncPose = () => setPose(controllerRef.current.getPose());
  const jointRot = pose.jointRotations[selectedJoint] ?? [0, 0, 0];

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const low = file.name.toLowerCase();
      const isGlb = low.endsWith('.glb') || low.endsWith('.vrm');
      const data = isGlb ? await file.arrayBuffer() : await file.text();
      const model = loadModel3DFile(file.name, data);
      setExternalGlbBuffer(isGlb && data instanceof ArrayBuffer ? data : null);
      controllerRef.current.setCustomModel(model);
      setLoadedModel(model);
      setModelError(null);
      syncPose();
    } catch (err) {
      setModelError(err instanceof Error ? err.message : 'Gagal memuat model 3D');
    }
  };

  const selectArchetype = (arch: BodyArchetype) => {
    controllerRef.current.setBodyArchetype(arch);
    setLoadedModel(null);
    setExternalGlbBuffer(null);
    syncPose();
    setTab('pose');
  };

  const loadProceduralModel = (m: LoadedModel3D) => {
    setExternalGlbBuffer(null);
    controllerRef.current.setCustomModel(m);
    setLoadedModel(m);
    syncPose();
    setTab('pose');
  };

  const isHand = Boolean(loadedModel?.name.startsWith('3D Hand'));

  return (
    <>
      <AnimatePresence>
      {open && (
      <motion.aside key="mannequin-3d-popover" aria-label="Manekin 3D" initial={{ opacity: 0, scale: 0.92, y: -10 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.92, y: -8, transition: { duration: 0.14 } }} transition={SPRING_POPOVER} style={{ position: 'fixed', top: '54px', right: '16px', width: '352px', maxHeight: 'calc(100vh - 70px)', overflowY: 'auto', backgroundColor: 'rgba(36, 36, 38, 0.95)', backdropFilter: 'blur(24px)', borderRadius: '18px', boxShadow: '0 22px 54px rgba(0, 0, 0, 0.48)', border: '1px solid rgba(255,255,255,0.12)', transformOrigin: 'top right', padding: '14px 16px 16px', display: 'flex', flexDirection: 'column', gap: '10px', color: DESIGN_TOKENS.colors.textPrimary, fontFamily: DESIGN_TOKENS.typography.fontSans, zIndex: 60 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ fontSize: '14px', fontWeight: 600 }}>Studio 3D CSP</span>
            <Badge variant="accent" mono>{loadedModel ? `${loadedModel.faceCount} tri` : `${BONE_HIERARCHY.length} Sendi`}</Badge>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
            <button type="button" onClick={() => setPortalOpen(true)} style={{ height: '24px', padding: '0 8px', borderRadius: '6px', border: '1px solid rgba(56,189,248,0.4)', backgroundColor: '#16283d', color: '#7dd3fc', fontSize: '10.5px', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '4px', cursor: 'pointer' }}>
              <LayoutGrid size={11} /> Portal Toko 3D
            </button>
            <button type="button" aria-label="Tutup Manekin 3D" onClick={onClose} style={{ background: 'transparent', border: 'none', color: DESIGN_TOKENS.colors.textSecondary, fontSize: '18px', padding: '4px 6px', cursor: 'pointer' }}>×</button>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px', padding: '3px', borderRadius: '8px', backgroundColor: '#1a1a1d' }}>
          <button type="button" onClick={() => setTab('pose')} style={{ height: '30px', borderRadius: '6px', border: 'none', backgroundColor: tab === 'pose' ? '#2b74f8' : 'transparent', color: tab === 'pose' ? '#fff' : '#a1a1aa', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}>Pose &amp; Kamera</button>
          <button type="button" onClick={() => setTab('market')} style={{ height: '30px', borderRadius: '6px', border: 'none', backgroundColor: tab === 'market' ? '#2b74f8' : 'transparent', color: tab === 'market' ? '#fff' : '#a1a1aa', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}>Pasar Aset 3D</button>
        </div>

        {tab === 'market' ? (
          <Marketplace3DTab onSelectArchetype={selectArchetype} onLoadMarketplaceModel={loadProceduralModel} onOpenPortal={() => setPortalOpen(true)} />
        ) : (
          <>
            <Mannequin3DViewport
              ref={viewportRef}
              controller={controllerRef.current}
              pose={pose}
              selectedJoint={selectedJoint}
              loadedModel={loadedModel}
              externalGlbBuffer={externalGlbBuffer}
              fourSides={fourSides}
              gridTheme={gridTheme}
              onToggleFourSides={() => setFourSides((f) => !f)}
              onResetView={() => {
                controllerRef.current.setCameraOrbit(0, 0);
                controllerRef.current.setCameraZoom(1);
                setLoadedModel(null);
                setExternalGlbBuffer(null);
                controllerRef.current.setCustomModel(null);
                syncPose();
              }}
              onSelectJoint={setSelectedJoint}
              onSyncPose={syncPose}
            />

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '4px' }}>
              {ARCHETYPES.map((a) => {
                const active = !loadedModel && (pose.bodyArchetype ?? 'male') === a.id;
                return <button key={a.id} type="button" onClick={() => selectArchetype(a.id)} style={{ height: '27px', border: 'none', borderRadius: '6px', backgroundColor: active ? '#2b3954' : '#2f2f33', color: active ? '#93c5fd' : '#b4b4bc', fontSize: '10.5px', fontWeight: 600, cursor: 'pointer' }}>{a.label}</button>;
              })}
            </div>

            {isHand && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '4px' }}>
                {HAND_POSES.map((hp) => (
                  <button key={hp.id} type="button" onClick={() => loadProceduralModel(build3DHandMesh(hp.id))} style={{ height: '26px', border: 'none', borderRadius: '6px', backgroundColor: loadedModel?.name.includes(`(${hp.id})`) ? '#2b74f8' : '#2f2f33', color: '#f2f2f4', fontSize: '10.5px', fontWeight: 600, cursor: 'pointer' }}>{hp.label}</button>
                ))}
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '4px', padding: '2px', borderRadius: '7px', backgroundColor: '#1b1b1e' }}>
              {STYLES.map((st) => (
                <button key={st.id} type="button" onClick={() => { controllerRef.current.setRenderStyle(st.id); syncPose(); }} style={{ height: '26px', border: 'none', borderRadius: '5px', backgroundColor: (pose.renderStyle ?? 'shaded') === st.id ? '#38383e' : 'transparent', color: (pose.renderStyle ?? 'shaded') === st.id ? '#ffffff' : '#9a9aa2', fontSize: '11px', fontWeight: 500, cursor: 'pointer' }}>{st.label}</button>
              ))}
            </div>

            {!loadedModel && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '4px', padding: '2px', borderRadius: '7px', backgroundColor: '#1b1b1e' }}>
                {GRID_THEMES.map((gt) => (
                  <button key={gt.id} type="button" onClick={() => setGridTheme(gt.id)} style={{ height: '24px', border: 'none', borderRadius: '5px', backgroundColor: gridTheme === gt.id ? '#38383e' : 'transparent', color: gridTheme === gt.id ? '#f59e0b' : '#9a9aa2', fontSize: '10.5px', fontWeight: 600, cursor: 'pointer' }}>{gt.label}</button>
                ))}
              </div>
            )}

            {(!loadedModel || externalGlbBuffer) && (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '5px' }}>
                  {PRESETS.map((p) => (
                    <button key={p.id} type="button" onClick={() => { controllerRef.current.applyPreset(p.id); setActivePreset(p.id); syncPose(); }} style={{ height: '28px', border: 'none', borderRadius: DESIGN_TOKENS.radius.pill, backgroundColor: activePreset === p.id ? '#2b74f8' : '#303033', color: activePreset === p.id ? '#fff' : '#b4b4bc', fontSize: '11.5px', fontWeight: 600, cursor: 'pointer' }}>{p.label}</button>
                  ))}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <label htmlFor="mannequin-joint-select" style={{ fontSize: '12px', color: DESIGN_TOKENS.colors.textSecondary }}>Sendi</label>
                  <select id="mannequin-joint-select" value={selectedJoint} onChange={(e) => setSelectedJoint(e.target.value as JointId)} style={{ flex: 1, height: '30px', borderRadius: DESIGN_TOKENS.radius.sm, backgroundColor: '#303033', color: '#f2f2f4', border: 'none', padding: '0 8px', fontSize: '12px' }}>
                    {BONE_HIERARCHY.map((bone) => <option key={bone.id} value={bone.id}>{bone.label}</option>)}
                  </select>
                </div>
                <Slider label="Rotasi X" value={jointRot[0]} min={-180} max={180} unit="°" onChange={(v) => { controllerRef.current.setJointRotation(selectedJoint, [v, jointRot[1], jointRot[2]]); syncPose(); }} />
                <Slider label="Rotasi Y" value={jointRot[1]} min={-180} max={180} unit="°" onChange={(v) => { controllerRef.current.setJointRotation(selectedJoint, [jointRot[0], v, jointRot[2]]); syncPose(); }} />
              </>
            )}

            <Slider label="Perspektif Manga (FOV)" value={pose.cameraFov} min={18} max={100} unit="°" onChange={(v) => { controllerRef.current.setCameraFov(v); syncPose(); }} />
            <Slider label="Zum Kamera" value={Math.round((pose.cameraZoom ?? 1) * 100)} min={45} max={250} unit="%" onChange={(v) => { controllerRef.current.setCameraZoom(v / 100); syncPose(); }} />
            <Slider label="Arah Cahaya" value={pose.lightAzimuth} min={-180} max={180} unit="°" onChange={(v) => { controllerRef.current.setLight(v, pose.lightElevation); syncPose(); }} />
            <input ref={fileInputRef} type="file" accept=".vrm,.glb,.gltf,.obj" onChange={handleFileChange} style={{ display: 'none' }} />
            {modelError && <span style={{ fontSize: '11px', color: DESIGN_TOKENS.colors.danger }}>{modelError}</span>}
            <div style={{ display: 'flex', gap: '8px', paddingTop: '2px' }}>
              <Button size="sm" variant="secondary" onClick={() => fileInputRef.current?.click()}>Impor .VRM/.GLB</Button>
              <Button size="sm" variant="primary" fullWidth onClick={() => {
                const rgba = viewportRef.current?.bakeToImageData(720, 720) ?? controllerRef.current.bakeToImageData(720, 720);
                onBakeToCanvas?.(rgba, 720, 720);
              }}>Tempel ke Kanvas</Button>
            </div>
          </>
        )}
      </motion.aside>
      )}
      </AnimatePresence>
      <AssetStorePortalModal open={portalOpen} onSelectArchetype={selectArchetype} onLoadModel3D={loadProceduralModel} onClose={() => setPortalOpen(false)} />
    </>
  );
};
