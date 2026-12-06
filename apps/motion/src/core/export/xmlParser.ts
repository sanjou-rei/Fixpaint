import {
  ProjectDefinition,
  LayerDefinition,
  TransformDefinition,
  ShapeDefinition,
  TextDefinition,
  StyleDefinition,
  EffectDefinition,
  AudioTrackDefinition,
  AnimatedProperty,
  Keyframe,
  EasingType,
} from '@studio/core/model/types';
import { CameraDefinition } from '@studio/core/camera/types';
import { XmlElement, parseXmlTree, getChild, getChildren, parseValue } from './xmlTree';

function parseProp<T>(elem: XmlElement | undefined, defaultVal: T): AnimatedProperty<T> {
  if (!elem) return { value: defaultVal };
  const baseVal = elem.attributes.value !== undefined ? parseValue(elem.attributes.value) : defaultVal;
  const kfNodes = getChildren(elem, 'keyframe');
  if (kfNodes.length === 0) return { value: baseVal };

  const keyframes: Keyframe<T>[] = kfNodes.map((kf) => {
    const frame = Number(kf.attributes.frame) || 0;
    const val = parseValue(kf.attributes.value);
    const item: Keyframe<T> = { frame, value: val };
    if (kf.attributes.time !== undefined) item.time = Number(kf.attributes.time);
    if (kf.attributes.easing) {
      const type = kf.attributes.easing as EasingType;
      if (type === 'cubicBezier' || kf.attributes.params) {
        let params: [number, number, number, number] = [0.25, 0.1, 0.25, 1.0];
        if (kf.attributes.params) {
          const parts = kf.attributes.params.split(',').map(Number);
          if (parts.length === 4 && !parts.some(isNaN)) {
            params = [parts[0], parts[1], parts[2], parts[3]];
          }
        }
        item.easing = { type: 'cubicBezier', params };
      } else {
        item.easing = { type };
      }
    }
    return item;
  });
  return { value: baseVal, keyframes };
}

function parseShape(elem: XmlElement): ShapeDefinition | undefined {
  const t = elem.attributes.type;
  if (t === 'rectangle') {
    return {
      type: 'rectangle',
      width: Number(elem.attributes.width) || 100,
      height: Number(elem.attributes.height) || 100,
      cornerRadius: elem.attributes.cornerRadius ? Number(elem.attributes.cornerRadius) : undefined,
    };
  }
  if (t === 'circle') return { type: 'circle', radius: Number(elem.attributes.radius) || 50 };
  if (t === 'ellipse') return { type: 'ellipse', radiusX: Number(elem.attributes.radiusX) || 50, radiusY: Number(elem.attributes.radiusY) || 50 };
  if (t === 'star') return { type: 'star', points: Number(elem.attributes.points) || 5, outerRadius: Number(elem.attributes.outerRadius) || 50, innerRadius: Number(elem.attributes.innerRadius) || 25 };
  if (t === 'polygon') return { type: 'polygon', points: Number(elem.attributes.points) || 5, radius: Number(elem.attributes.radius) || 50 };
  if (t === 'path') {
    const commands = getChildren(elem, 'command').map((c) => ({
      type: c.attributes.type as any,
      x: c.attributes.x ? Number(c.attributes.x) : undefined,
      y: c.attributes.y ? Number(c.attributes.y) : undefined,
      cp1x: c.attributes.cp1x ? Number(c.attributes.cp1x) : undefined,
      cp1y: c.attributes.cp1y ? Number(c.attributes.cp1y) : undefined,
      cp2x: c.attributes.cp2x ? Number(c.attributes.cp2x) : undefined,
      cp2y: c.attributes.cp2y ? Number(c.attributes.cp2y) : undefined,
      points: c.attributes.points ? c.attributes.points.split(' ').map((pt) => { const [x, y] = pt.split(',').map(Number); return { x, y }; }) : undefined,
    }));
    return { type: 'path', commands, closed: elem.attributes.closed !== 'false' };
  }
  return undefined;
}

function parseText(elem: XmlElement): TextDefinition {
  const content = getChild(elem, 'content')?.text ?? elem.attributes.text ?? '';
  const animsElem = getChild(elem, 'animators');
  const animators = animsElem ? getChildren(animsElem, 'animator').map((a) => {
    const tfNode = getChild(a, 'rangeTransform');
    return {
      id: a.attributes.id,
      name: a.attributes.name,
      start: Number(a.attributes.start) || 0,
      end: Number(a.attributes.end) || 1,
      offset: a.attributes.offset ? Number(a.attributes.offset) : undefined,
      shape: a.attributes.shape as any,
      unit: a.attributes.unit as any,
      smoothness: a.attributes.smoothness ? Number(a.attributes.smoothness) : undefined,
      transform: tfNode ? {
        position: tfNode.attributes.position ? parseValue(tfNode.attributes.position) : undefined,
        scale: tfNode.attributes.scale ? parseValue(tfNode.attributes.scale) : undefined,
        rotation: tfNode.attributes.rotation ? Number(tfNode.attributes.rotation) : undefined,
        opacity: tfNode.attributes.opacity ? Number(tfNode.attributes.opacity) : undefined,
        color: tfNode.attributes.color,
      } : undefined,
    };
  }) : undefined;

  return {
    text: content,
    fontFamily: elem.attributes.fontFamily || 'sans-serif',
    fontSize: Number(elem.attributes.fontSize) || 24,
    fontWeight: elem.attributes.fontWeight,
    fontStyle: elem.attributes.fontStyle as any,
    tracking: Number(elem.attributes.tracking) || 0,
    leading: Number(elem.attributes.leading) || 1.2,
    align: (elem.attributes.align as any) || 'left',
    animators,
  };
}

function parseStyle(elem: XmlElement | undefined): StyleDefinition {
  if (!elem) return { fill: '#00f0ff', stroke: null, strokeWidth: 0 };
  const fill = elem.attributes.fill === 'none' ? null : (elem.attributes.fill ?? null);
  const stroke = elem.attributes.stroke === 'none' ? null : (elem.attributes.stroke ?? null);
  return {
    fill,
    stroke,
    strokeWidth: Number(elem.attributes.strokeWidth) || 0,
    lineCap: elem.attributes.lineCap as any,
    lineJoin: elem.attributes.lineJoin as any,
    miterLimit: elem.attributes.miterLimit ? Number(elem.attributes.miterLimit) : undefined,
    dashArray: elem.attributes.dashArray ? elem.attributes.dashArray.split(',').map(Number) : undefined,
    dashOffset: elem.attributes.dashOffset ? Number(elem.attributes.dashOffset) : undefined,
  };
}

function parseCamera(elem: XmlElement): CameraDefinition {
  const getP = (n: string) => getChildren(elem, 'property').find((p) => p.attributes.name === n);
  return {
    enabled: elem.attributes.enabled !== 'false',
    near: Number(elem.attributes.near) || 1,
    far: Number(elem.attributes.far) || 10000,
    position: parseProp(getP('position'), { x: 0, y: 0, z: -1000 }),
    target: parseProp(getP('target'), { x: 0, y: 0, z: 0 }),
    fov: parseProp(getP('fov'), 60),
    focalLength: parseProp(getP('focalLength'), 1000),
    aperture: parseProp(getP('aperture'), 2.8),
    focalPlane: parseProp(getP('focalPlane'), 500),
    depthOfField: parseProp(getP('depthOfField'), false),
  };
}

function parseAudio(elem: XmlElement): AudioTrackDefinition[] {
  return getChildren(elem, 'track').map((t) => ({
    id: t.attributes.id || 'track-1',
    name: t.attributes.name || 'Audio Track',
    muted: t.attributes.muted === 'true',
    solo: t.attributes.solo === 'true',
    volume: Number(t.attributes.volume) ?? 1.0,
    clips: getChildren(t, 'clip').map((c) => ({
      id: c.attributes.id || 'clip-1',
      name: c.attributes.name || 'Audio Clip',
      startFrame: Number(c.attributes.startFrame) || 0,
      durationFrames: Number(c.attributes.durationFrames) || 180,
      sourceUrl: c.attributes.sourceUrl,
      sourceOffsetSeconds: c.attributes.sourceOffsetSeconds ? Number(c.attributes.sourceOffsetSeconds) : undefined,
      muted: c.attributes.muted === 'true',
      solo: c.attributes.solo === 'true',
      volume: parseProp(getChildren(c, 'property').find((p) => p.attributes.name === 'volume'), 1.0),
    })),
  }));
}

export function deserializeProjectFromXml(xmlStr: string): ProjectDefinition {
  const root = parseXmlTree(xmlStr);
  if (root.tag !== 'scene') {
    throw new Error(`Invalid project XML: root element must be <scene>, found <${root.tag}>`);
  }

  const proj: ProjectDefinition = {
    id: root.attributes.id || 'proj-import',
    title: root.attributes.title || 'Imported Project',
    width: Number(root.attributes.width) || 1920,
    height: Number(root.attributes.height) || 1080,
    fps: Number(root.attributes.fps) || 60,
    totalFrames: Number(root.attributes.totalFrames) || 180,
    backgroundColor: root.attributes.backgroundColor || '#000000',
    layers: [],
  };

  const camNode = getChild(root, 'camera');
  if (camNode) proj.camera = parseCamera(camNode);

  const layersNode = getChild(root, 'layers');
  const layerNodes = layersNode ? getChildren(layersNode, 'layer') : getChildren(root, 'layer');

  proj.layers = layerNodes.map((ln) => {
    const tfNode = getChild(ln, 'transform');
    const getTfProp = (n: string) => tfNode ? getChildren(tfNode, 'property').find((p) => p.attributes.name === n) : undefined;
    const transform: TransformDefinition = {
      position: parseProp(getTfProp('position'), { x: 0, y: 0 }),
      scale: parseProp(getTfProp('scale'), { x: 1, y: 1 }),
      rotation: parseProp(getTfProp('rotation'), 0),
      pivot: parseProp(getTfProp('pivot'), { x: 0, y: 0 }),
      opacity: parseProp(getTfProp('opacity'), 1.0),
    };

    const shapeNode = getChild(ln, 'shape');
    const textNode = getChild(ln, 'text');
    const styleNode = getChild(ln, 'style');
    const matteNode = getChild(ln, 'matte');
    const effectsNode = getChild(ln, 'effects');

    const zDepthProp = getChildren(ln, 'property').find((p) => p.attributes.name === 'zDepth');
    const zDepth = zDepthProp
      ? parseProp(zDepthProp, 0)
      : ln.attributes.zDepth !== undefined
      ? Number(ln.attributes.zDepth)
      : undefined;

    const layer: LayerDefinition = {
      id: ln.attributes.id || 'layer-1',
      name: ln.attributes.name || 'Layer',
      type: (ln.attributes.type as any) || 'shape',
      startFrame: Number(ln.attributes.startFrame) || 0,
      endFrame: Number(ln.attributes.endFrame) || proj.totalFrames,
      visible: ln.attributes.visible !== 'false',
      locked: ln.attributes.locked === 'true',
      blendMode: ln.attributes.blendMode || 'normal',
      parentId: ln.attributes.parentId,
      zDepth,
      transform,
      style: parseStyle(styleNode),
    };

    if (shapeNode) layer.shape = parseShape(shapeNode);
    if (textNode) layer.text = parseText(textNode);
    if (matteNode) layer.matte = { type: (matteNode.attributes.type as any) || 'none', matteLayerId: matteNode.attributes.matteLayerId };
    if (effectsNode) {
      layer.effects = getChildren(effectsNode, 'effect').map((eff) => {
        const obj: any = { type: eff.attributes.type };
        for (const p of getChildren(eff, 'property')) obj[p.attributes.name] = parseProp(p, 0);
        return obj as EffectDefinition;
      });
    }
    return layer;
  });

  const audioNode = getChild(root, 'audioTracks');
  if (audioNode) proj.audioTracks = parseAudio(audioNode);

  return proj;
}
