import {
  ProjectDefinition,
  TransformDefinition,
  ShapeDefinition,
  TextDefinition,
  StyleDefinition,
  MatteDefinition,
  EffectDefinition,
  AudioTrackDefinition,
  AnimatedProperty,
} from '@studio/core/model/types';
import { CameraDefinition } from '@studio/core/camera/types';
import { escapeXml, serializeValue } from './xmlTree';

export { deserializeProjectFromXml } from './xmlParser';

function serializeProp(name: string, prop: AnimatedProperty<any> | undefined, indent = '      '): string {
  if (!prop) return '';
  const valStr = escapeXml(serializeValue(prop.value));
  if (!prop.keyframes || prop.keyframes.length === 0) {
    return `${indent}<property name="${name}" value="${valStr}"/>\n`;
  }
  let out = `${indent}<property name="${name}" value="${valStr}">\n`;
  for (const kf of prop.keyframes) {
    const kfVal = escapeXml(serializeValue(kf.value));
    let attrs = `frame="${kf.frame}" value="${kfVal}"`;
    if (kf.time !== undefined) attrs += ` time="${kf.time}"`;
    if (kf.easing) {
      attrs += ` easing="${kf.easing.type}"`;
      if (kf.easing.params) attrs += ` params="${kf.easing.params.join(',')}"`;
    }
    out += `${indent}  <keyframe ${attrs}/>\n`;
  }
  out += `${indent}</property>\n`;
  return out;
}

function serializeTransform(t: TransformDefinition, indent = '      '): string {
  let out = `${indent}<transform>\n`;
  out += serializeProp('position', t.position, `${indent}  `);
  out += serializeProp('scale', t.scale, `${indent}  `);
  out += serializeProp('rotation', t.rotation, `${indent}  `);
  out += serializeProp('pivot', t.pivot, `${indent}  `);
  out += serializeProp('opacity', t.opacity, `${indent}  `);
  out += `${indent}</transform>\n`;
  return out;
}

function serializeShape(s: ShapeDefinition, indent = '      '): string {
  if (s.type === 'rectangle') {
    let attrs = `type="rectangle" width="${s.width}" height="${s.height}"`;
    if (s.cornerRadius !== undefined) attrs += ` cornerRadius="${s.cornerRadius}"`;
    return `${indent}<shape ${attrs}/>\n`;
  }
  if (s.type === 'circle') return `${indent}<shape type="circle" radius="${s.radius}"/>\n`;
  if (s.type === 'ellipse') return `${indent}<shape type="ellipse" radiusX="${s.radiusX}" radiusY="${s.radiusY}"/>\n`;
  if (s.type === 'star') {
    return `${indent}<shape type="star" points="${s.points}" outerRadius="${s.outerRadius}" innerRadius="${s.innerRadius}"/>\n`;
  }
  if (s.type === 'polygon') return `${indent}<shape type="polygon" points="${s.points}" radius="${s.radius}"/>\n`;
  if (s.type === 'path') {
    let out = `${indent}<shape type="path" closed="${s.closed ?? true}">\n`;
    for (const cmd of s.commands) {
      let attrs = `type="${cmd.type}"`;
      if (cmd.x !== undefined) attrs += ` x="${cmd.x}" y="${cmd.y}"`;
      if (cmd.cp1x !== undefined) attrs += ` cp1x="${cmd.cp1x}" cp1y="${cmd.cp1y}"`;
      if (cmd.cp2x !== undefined) attrs += ` cp2x="${cmd.cp2x}" cp2y="${cmd.cp2y}"`;
      if (cmd.points) attrs += ` points="${cmd.points.map((p) => `${p.x},${p.y}`).join(' ')}"`;
      out += `${indent}  <command ${attrs}/>\n`;
    }
    out += `${indent}</shape>\n`;
    return out;
  }
  return '';
}

function serializeText(t: TextDefinition, indent = '      '): string {
  let attrs = `fontFamily="${escapeXml(t.fontFamily)}" fontSize="${t.fontSize}" tracking="${t.tracking}" leading="${t.leading}" align="${t.align}"`;
  if (t.fontWeight !== undefined) attrs += ` fontWeight="${escapeXml(String(t.fontWeight))}"`;
  if (t.fontStyle !== undefined) attrs += ` fontStyle="${t.fontStyle}"`;
  let out = `${indent}<text ${attrs}>\n`;
  out += `${indent}  <content>${escapeXml(t.text)}</content>\n`;
  const anims = t.animators ?? (t as any).rangeAnimators;
  if (anims && anims.length > 0) {
    out += `${indent}  <animators>\n`;
    for (const a of anims) {
      let aAttrs = `start="${a.start}" end="${a.end}"`;
      if (a.id) aAttrs += ` id="${escapeXml(a.id)}"`;
      if (a.name) aAttrs += ` name="${escapeXml(a.name)}"`;
      if (a.offset !== undefined) aAttrs += ` offset="${a.offset}"`;
      if (a.shape) aAttrs += ` shape="${a.shape}"`;
      if (a.unit) aAttrs += ` unit="${a.unit}"`;
      if (a.smoothness !== undefined) aAttrs += ` smoothness="${a.smoothness}"`;
      out += `${indent}    <animator ${aAttrs}>\n`;
      if (a.transform) {
        let tAttrs = '';
        if (a.transform.position) tAttrs += ` position="${a.transform.position.x},${a.transform.position.y}"`;
        if (a.transform.scale) tAttrs += ` scale="${a.transform.scale.x},${a.transform.scale.y}"`;
        if (a.transform.rotation !== undefined) tAttrs += ` rotation="${a.transform.rotation}"`;
        if (a.transform.opacity !== undefined) tAttrs += ` opacity="${a.transform.opacity}"`;
        if (a.transform.color) tAttrs += ` color="${escapeXml(a.transform.color)}"`;
        out += `${indent}      <rangeTransform${tAttrs}/>\n`;
      }
      out += `${indent}    </animator>\n`;
    }
    out += `${indent}  </animators>\n`;
  }
  out += `${indent}</text>\n`;
  return out;
}

function serializeStyle(s: StyleDefinition, indent = '      '): string {
  let attrs = `strokeWidth="${s.strokeWidth}"`;
  attrs += s.fill !== undefined && s.fill !== null ? ` fill="${escapeXml(s.fill)}"` : ` fill="none"`;
  attrs += s.stroke !== undefined && s.stroke !== null ? ` stroke="${escapeXml(s.stroke)}"` : ` stroke="none"`;
  if (s.lineCap) attrs += ` lineCap="${s.lineCap}"`;
  if (s.lineJoin) attrs += ` lineJoin="${s.lineJoin}"`;
  if (s.miterLimit !== undefined) attrs += ` miterLimit="${s.miterLimit}"`;
  if (s.dashArray && s.dashArray.length > 0) attrs += ` dashArray="${s.dashArray.join(',')}"`;
  if (s.dashOffset !== undefined) attrs += ` dashOffset="${s.dashOffset}"`;
  return `${indent}<style ${attrs}/>\n`;
}

function serializeMatte(m: MatteDefinition, indent = '      '): string {
  let attrs = `type="${m.type}"`;
  if (m.matteLayerId) attrs += ` matteLayerId="${escapeXml(m.matteLayerId)}"`;
  return `${indent}<matte ${attrs}/>\n`;
}

function serializeEffects(effects: EffectDefinition[], indent = '      '): string {
  if (!effects || effects.length === 0) return '';
  let out = `${indent}<effects>\n`;
  for (const eff of effects) {
    out += `${indent}  <effect type="${eff.type}">\n`;
    for (const [k, v] of Object.entries(eff)) {
      if (k !== 'type') out += serializeProp(k, v as AnimatedProperty<any>, `${indent}    `);
    }
    out += `${indent}  </effect>\n`;
  }
  out += `${indent}</effects>\n`;
  return out;
}

function serializeCamera(cam: CameraDefinition, indent = '  '): string {
  let out = `${indent}<camera enabled="${cam.enabled}" near="${cam.near}" far="${cam.far}">\n`;
  out += serializeProp('position', cam.position, `${indent}  `);
  out += serializeProp('target', cam.target, `${indent}  `);
  out += serializeProp('fov', cam.fov, `${indent}  `);
  out += serializeProp('focalLength', cam.focalLength, `${indent}  `);
  out += serializeProp('aperture', cam.aperture, `${indent}  `);
  out += serializeProp('focalPlane', cam.focalPlane, `${indent}  `);
  out += serializeProp('depthOfField', cam.depthOfField, `${indent}  `);
  out += `${indent}</camera>\n`;
  return out;
}

function serializeAudio(tracks: AudioTrackDefinition[], indent = '  '): string {
  if (!tracks || tracks.length === 0) return '';
  let out = `${indent}<audioTracks>\n`;
  for (const trk of tracks) {
    let tAttrs = `id="${escapeXml(trk.id)}" name="${escapeXml(trk.name)}" volume="${trk.volume}"`;
    if (trk.muted !== undefined) tAttrs += ` muted="${trk.muted}"`;
    if (trk.solo !== undefined) tAttrs += ` solo="${trk.solo}"`;
    out += `${indent}  <track ${tAttrs}>\n`;
    for (const clip of trk.clips) {
      let cAttrs = `id="${escapeXml(clip.id)}" name="${escapeXml(clip.name)}" startFrame="${clip.startFrame}" durationFrames="${clip.durationFrames}"`;
      if (clip.sourceUrl) cAttrs += ` sourceUrl="${escapeXml(clip.sourceUrl)}"`;
      if (clip.sourceOffsetSeconds !== undefined) cAttrs += ` sourceOffsetSeconds="${clip.sourceOffsetSeconds}"`;
      if (clip.muted !== undefined) cAttrs += ` muted="${clip.muted}"`;
      if (clip.solo !== undefined) cAttrs += ` solo="${clip.solo}"`;
      out += `${indent}    <clip ${cAttrs}>\n`;
      out += serializeProp('volume', clip.volume, `${indent}      `);
      out += `${indent}    </clip>\n`;
    }
    out += `${indent}  </track>\n`;
  }
  out += `${indent}</audioTracks>\n`;
  return out;
}

export function serializeProjectToXml(project: ProjectDefinition): string {
  if (!project || typeof project !== 'object') {
    throw new Error('Invalid project structure for XML serialization');
  }

  let out = `<?xml version="1.0" encoding="UTF-8"?>\n`;
  const bg = escapeXml(project.backgroundColor || '#000000');
  const title = escapeXml(project.title || 'Untitled');
  out += `<scene id="${escapeXml(project.id)}" title="${title}" width="${project.width}" height="${project.height}" fps="${project.fps}" totalFrames="${project.totalFrames}" backgroundColor="${bg}">\n`;

  if (project.camera) out += serializeCamera(project.camera, '  ');

  out += `  <layers>\n`;
  for (const layer of project.layers) {
    let lAttrs = `id="${escapeXml(layer.id)}" type="${layer.type}" name="${escapeXml(layer.name)}" startFrame="${layer.startFrame}" endFrame="${layer.endFrame}" visible="${layer.visible}"`;
    if (layer.locked !== undefined) lAttrs += ` locked="${layer.locked}"`;
    if (layer.blendMode) lAttrs += ` blendMode="${escapeXml(layer.blendMode)}"`;
    if (layer.parentId) lAttrs += ` parentId="${escapeXml(layer.parentId)}"`;
    if (typeof layer.zDepth === 'number') lAttrs += ` zDepth="${layer.zDepth}"`;

    out += `    <layer ${lAttrs}>\n`;
    if (layer.transform) out += serializeTransform(layer.transform, '      ');
    if (typeof layer.zDepth === 'object') out += serializeProp('zDepth', layer.zDepth, '      ');
    if (layer.shape) out += serializeShape(layer.shape, '      ');
    if (layer.text) out += serializeText(layer.text, '      ');
    if (layer.style) out += serializeStyle(layer.style, '      ');
    if (layer.matte) out += serializeMatte(layer.matte, '      ');
    if (layer.effects) out += serializeEffects(layer.effects, '      ');
    out += `    </layer>\n`;
  }
  out += `  </layers>\n`;

  if (project.audioTracks && project.audioTracks.length > 0) {
    out += serializeAudio(project.audioTracks, '  ');
  }

  out += `</scene>`;
  return out;
}
