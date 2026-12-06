import type * as ThreeTypes from 'three';
import type { BodyArchetype, MannequinPose, RenderStyle3D } from '../types/threeDAndFilterTypes';
import type { JointId } from './boneRigBuilder';
import { createCspAnatomicalMaterial, type CspGridTheme } from './cspClayMaterial';
import { ARCHETYPE_MODEL_URLS, bindHumanoidBones, loadThreeBundle, type BoundJoint, type ThreeBundle } from './threeDBoneBindingService';

export { ARCHETYPE_MODEL_URLS };

export class ThreeDMannequinEngine {
  private bundle: ThreeBundle | null = null;
  private renderer: ThreeTypes.WebGLRenderer | null = null;
  private scene: ThreeTypes.Scene | null = null;
  private camera: ThreeTypes.PerspectiveCamera | null = null;
  private keyLight: ThreeTypes.DirectionalLight | null = null;
  private floorPlane: ThreeTypes.Mesh | null = null;
  private floorGrid: ThreeTypes.GridHelper | null = null;
  private activeRoot: ThreeTypes.Object3D | null = null;
  private activeMat: ThreeTypes.MeshStandardMaterial | null = null;
  private jointMap = new Map<JointId, BoundJoint>();
  private modelSpanY = 1.75;
  private focusY = 0.9;
  private viewW = 280;
  private viewH = 192;
  private style: RenderStyle3D = 'shaded';
  private gridTheme: CspGridTheme = 'ver2_orange';
  private loadSeq = 0;

  async init(canvas: HTMLCanvasElement, w: number, h: number): Promise<void> {
    this.viewW = w;
    this.viewH = h;
    const bundle = await loadThreeBundle();
    this.bundle = bundle;
    const { THREE } = bundle;

    const renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      premultipliedAlpha: false,
      antialias: true,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, w / h, 0.05, 50);
    scene.add(new THREE.HemisphereLight(0xf8f9fc, 0x3b3e48, 1.05));

    const key = new THREE.DirectionalLight(0xffffff, 1.9);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, { near: 0.3, far: 10, left: -1.6, right: 1.6, top: 2.4, bottom: -0.4 });
    key.shadow.bias = -0.0004;
    scene.add(key);

    const rim = new THREE.DirectionalLight(0xd9e3ff, 0.52);
    rim.position.set(-2.4, 2.2, -2.5);
    scene.add(rim);

    const floorGeo = new THREE.PlaneGeometry(6, 6);
    floorGeo.rotateX(-Math.PI / 2);
    const floorPlane = new THREE.Mesh(floorGeo, new THREE.ShadowMaterial({ opacity: 0.36 }));
    floorPlane.receiveShadow = true;
    scene.add(floorPlane);

    const floorGrid = new THREE.GridHelper(2.4, 12, 0x42424d, 0x2a2a32);
    floorGrid.position.y = -0.002;
    scene.add(floorGrid);

    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.keyLight = key;
    this.floorPlane = floorPlane;
    this.floorGrid = floorGrid;
  }

  async loadArchetype(archetype: BodyArchetype): Promise<void> {
    if (!this.bundle || !this.scene) return;
    const seq = ++this.loadSeq;
    const loader = new this.bundle.GLTFLoader();
    const gltf = await loader.loadAsync(ARCHETYPE_MODEL_URLS[archetype]);
    if (seq !== this.loadSeq) return;
    this.attachModel(gltf.scene, archetype === 'chibi', archetype === 'loomis_head');
  }

  async loadExternalBuffer(buffer: ArrayBuffer): Promise<void> {
    if (!this.bundle || !this.scene) return;
    const seq = ++this.loadSeq;
    const loader = new this.bundle.GLTFLoader();
    const gltf = await loader.parseAsync(buffer, '');
    if (seq !== this.loadSeq) return;
    this.attachModel(gltf.scene, false, false);
  }

  private attachModel(root: ThreeTypes.Object3D, isChibi: boolean, isHeadOnly: boolean): void {
    if (!this.bundle || !this.scene) return;
    const { THREE } = this.bundle;
    this.clearActiveModel();

    root.updateMatrixWorld(true);
    const rawSize = new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3());
    const rawH = Math.max(0.01, rawSize.y);
    const targetH = isHeadOnly ? 0.72 : isChibi ? 1.32 : 1.75;
    const s = targetH / rawH;
    root.scale.set(isChibi ? s * 1.1 : s, s, isChibi ? s * 1.1 : s);

    root.updateMatrixWorld(true);
    const scaledBox = new THREE.Box3().setFromObject(root);
    const center = scaledBox.getCenter(new THREE.Vector3());
    root.position.set(-center.x, isHeadOnly ? -scaledBox.min.y + 0.42 : -scaledBox.min.y, -center.z);

    this.modelSpanY = rawH;
    this.focusY = isHeadOnly ? 0.76 : isChibi ? 0.68 : 0.9;
    this.activeRoot = root;
    this.jointMap = bindHumanoidBones(root, isChibi);
    this.applyMaterial();
    this.scene.add(root);
  }

  private applyMaterial(): void {
    if (!this.bundle || !this.activeRoot) return;
    this.activeMat?.dispose();
    const mat = createCspAnatomicalMaterial(this.bundle.THREE, this.style, this.gridTheme, this.modelSpanY);
    this.activeMat = mat;
    this.activeRoot.traverse((obj) => {
      const mesh = obj as ThreeTypes.Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.material = mat;
      }
    });
  }

  updateAndRender(pose: MannequinPose, gridTheme: CspGridTheme): void {
    if (!this.bundle || !this.renderer || !this.scene || !this.camera) return;
    const { THREE } = this.bundle;
    const nextStyle = pose.renderStyle ?? 'shaded';
    if (nextStyle !== this.style || gridTheme !== this.gridTheme) {
      this.style = nextStyle;
      this.gridTheme = gridTheme;
      this.applyMaterial();
    }
    const deg2rad = Math.PI / 180;
    const euler = new THREE.Euler();
    const deltaQ = new THREE.Quaternion();
    for (const [jId, bound] of this.jointMap.entries()) {
      const rot = pose.jointRotations[jId] ?? [0, 0, 0];
      euler.set(rot[0] * deg2rad, rot[1] * deg2rad, rot[2] * deg2rad, 'XYZ');
      deltaQ.setFromEuler(euler);
      bound.bone.quaternion.copy(bound.baseQuat).multiply(deltaQ);
    }

    const yaw = (pose.cameraYawDeg ?? 0) * deg2rad;
    const pitch = Math.max(-65, Math.min(65, pose.cameraPitchDeg ?? 10)) * deg2rad;
    const zoom = Math.max(0.45, Math.min(2.6, pose.cameraZoom ?? 1));
    const dist = (this.focusY < 0.85 && this.modelSpanY < 1 ? 1.48 : 2.38) / zoom;
    this.camera.fov = Math.max(18, Math.min(75, pose.cameraFov || 34));
    this.camera.aspect = this.viewW / this.viewH;
    this.camera.updateProjectionMatrix();
    this.camera.position.set(
      Math.sin(yaw) * Math.cos(pitch) * dist,
      this.focusY + Math.sin(pitch) * dist,
      Math.cos(yaw) * Math.cos(pitch) * dist
    );
    this.camera.lookAt(0, this.focusY, 0);

    if (this.keyLight) {
      const az = pose.lightAzimuth * deg2rad;
      const el = Math.max(12, pose.lightElevation) * deg2rad;
      this.keyLight.position.set(Math.sin(az) * Math.cos(el) * 3.6, Math.sin(el) * 3.6 + 0.4, Math.cos(az) * Math.cos(el) * 3.6);
    }
    this.renderer.setClearColor(0x17171a, 1);
    this.renderer.render(this.scene, this.camera);
  }

  private resetViewAfterBake(): void {
    if (!this.renderer || !this.scene || !this.camera) return;
    if (this.floorGrid) this.floorGrid.visible = true;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(this.viewW, this.viewH, false);
    this.camera.aspect = this.viewW / this.viewH;
    this.camera.updateProjectionMatrix();
    this.renderer.setClearColor(0x17171a, 1);
    this.renderer.render(this.scene, this.camera);
  }

  hasActiveModel(): boolean {
    return this.activeRoot !== null;
  }

  bakeToImageData(outW: number, outH: number): Uint8ClampedArray {
    if (!this.renderer || !this.scene || !this.camera) return new Uint8ClampedArray(outW * outH * 4);
    if (this.floorGrid) this.floorGrid.visible = false;
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(outW, outH, false);
    this.camera.aspect = outW / outH;
    this.camera.updateProjectionMatrix();
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.render(this.scene, this.camera);

    const gl = this.renderer.getContext();
    const raw = new Uint8Array(outW * outH * 4);
    gl.readPixels(0, 0, outW, outH, gl.RGBA, gl.UNSIGNED_BYTE, raw);
    const out = new Uint8ClampedArray(outW * outH * 4);
    const rowBytes = outW * 4;
    for (let y = 0; y < outH; y++) out.set(raw.subarray((outH - 1 - y) * rowBytes, (outH - y) * rowBytes), y * rowBytes);
    this.resetViewAfterBake();
    return out;
  }

  private clearActiveModel(): void {
    if (!this.activeRoot || !this.scene) return;
    this.scene.remove(this.activeRoot);
    this.activeRoot.traverse((obj) => {
      const m = obj as ThreeTypes.Mesh;
      if (m.isMesh) m.geometry?.dispose();
    });
    this.activeRoot = null;
    this.jointMap.clear();
  }

  dispose(): void {
    this.loadSeq++;
    this.clearActiveModel();
    this.activeMat?.dispose();
    this.floorPlane?.geometry.dispose();
    (this.floorPlane?.material as ThreeTypes.Material | undefined)?.dispose();
    this.floorGrid?.dispose();
    this.renderer?.dispose();
    this.renderer = null;
    this.scene = null;
  }
}
