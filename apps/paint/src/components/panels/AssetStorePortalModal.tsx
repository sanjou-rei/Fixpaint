import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Box, Download, ExternalLink, Hand, Search, Sparkles, Star, Upload, User, X } from 'lucide-react';
import { DESIGN_TOKENS } from '../../data/designTokens';
import { buildCspConceptModel, type CspConceptModelId } from '../../services/cspConcept3dPrimitives';
import { FEATURED_3D_MARKETPLACE, downloadMarketplaceModel3D, searchMarketplace3D } from '../../services/marketplace3dService';
import { loadModel3DFile, type LoadedModel3D } from '../../services/model3dLoaderService';
import type { BodyArchetype, Marketplace3DItem } from '../../types/threeDAndFilterTypes';

export interface AssetStorePortalModalProps {
  open: boolean;
  onSelectArchetype: (archetype: BodyArchetype) => void;
  onLoadModel3D: (model: LoadedModel3D) => void;
  onClose: () => void;
}

type PortalTag = 'all' | 'character' | 'hand' | 'primitives' | 'furniture' | 'props';

interface PortalCard {
  id: string;
  name: string;
  author: string;
  tag: Exclude<PortalTag, 'all'>;
  badge: string;
  priceLabel: string;
  thumbnailUrl?: string;
  action:
    | { kind: 'archetype'; archetype: BodyArchetype }
    | { kind: 'concept'; modelId: CspConceptModelId }
    | { kind: 'remote'; item: Marketplace3DItem };
}

const BUILTIN_CSP_PORTAL_CARDS: ReadonlyArray<PortalCard> = [
  { id: 'csp-hand-open', name: '3D Hand Model (Terbuka)', author: 'CSP Concept Pack', tag: 'hand', badge: '3D Hand', priceLabel: 'Free · Instan', action: { kind: 'concept', modelId: 'hand_open' } },
  { id: 'csp-hand-hold', name: '3D Hand Model (Pegang Pena/Pedang)', author: 'CSP Concept Pack', tag: 'hand', badge: '3D Hand', priceLabel: 'Free · Instan', action: { kind: 'concept', modelId: 'hand_hold' } },
  { id: 'csp-hand-fist', name: '3D Hand Model (Mengepal)', author: 'CSP Concept Pack', tag: 'hand', badge: '3D Hand', priceLabel: 'Free · Instan', action: { kind: 'concept', modelId: 'hand_fist' } },
  { id: 'csp-katana', name: 'My 3D Sword (Katana + Sarung)', author: 'CSP Concept Pack', tag: 'props', badge: '3D Object', priceLabel: 'Free · Instan', action: { kind: 'concept', modelId: 'katana_sword' } },
  { id: 'csp-anime', name: 'Sheer Drawing Doll (Anime 7.5H)', author: 'Studio Rig 18-Sendi', tag: 'character', badge: '3D Character', priceLabel: 'Free · Instan', action: { kind: 'archetype', archetype: 'female_anime' } },
  { id: 'csp-male', name: '3D Drawing Figure (Pria 8H)', author: 'Studio Rig 18-Sendi', tag: 'character', badge: '3D Character', priceLabel: 'Free · Instan', action: { kind: 'archetype', archetype: 'male' } },
  { id: 'csp-chibi', name: 'Mini Character 3D Body (2.5H)', author: 'Studio Rig 18-Sendi', tag: 'character', badge: '3D Character', priceLabel: 'Free · Instan', action: { kind: 'archetype', archetype: 'chibi' } },
  { id: 'csp-wings', name: 'My 3D White Wings (Sayap)', author: 'CSP Concept Pack', tag: 'props', badge: '3D Object', priceLabel: 'Free · Instan', action: { kind: 'concept', modelId: 'white_wings' } },
  { id: 'csp-head', name: '3D Head Model (Loomis & Anime)', author: 'CSP Concept Pack', tag: 'character', badge: '3D Head', priceLabel: 'Free · Instan', action: { kind: 'archetype', archetype: 'loomis_head' } },
  { id: 'csp-room', name: '3D Background: Ruang Perspektif', author: 'CSP Primitives', tag: 'primitives', badge: '3D Background', priceLabel: 'Free · Instan', action: { kind: 'concept', modelId: 'prim_room' } },
  { id: 'csp-cube', name: '3D Primitive: Kubus Perspektif', author: 'CSP Primitives', tag: 'primitives', badge: '3D Primitive', priceLabel: 'Free · Instan', action: { kind: 'concept', modelId: 'prim_cube' } },
  { id: 'csp-cyl', name: '3D Primitive: Silinder & Pilar', author: 'CSP Primitives', tag: 'primitives', badge: '3D Primitive', priceLabel: 'Free · Instan', action: { kind: 'concept', modelId: 'prim_cylinder' } },
];

const TAG_FILTERS: ReadonlyArray<{ id: PortalTag; label: string }> = [
  { id: 'all', label: 'type:3d (Semua)' },
  { id: 'character', label: 'type:character' },
  { id: 'hand', label: 'type:hand' },
  { id: 'primitives', label: 'type:primitive' },
  { id: 'furniture', label: 'type:furniture' },
  { id: 'props', label: 'type:props' },
];

export const AssetStorePortalModal: React.FC<AssetStorePortalModalProps> = ({
  open, onSelectArchetype, onLoadModel3D, onClose,
}) => {
  const [query, setQuery] = useState('');
  const [tag, setTag] = useState<PortalTag>('all');
  const [remoteItems, setRemoteItems] = useState<Marketplace3DItem[]>(() => FEATURED_3D_MARKETPLACE.filter((i) => i.source !== 'builtin'));
  const [favorites, setFavorites] = useState<Record<string, boolean>>({});
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    let live = true;
    searchMarketplace3D('', 'all').then((res) => { if (live) setRemoteItems(res.filter((i) => i.source !== 'builtin')); });
    return () => { live = false; };
  }, [open]);

  const cards = useMemo<PortalCard[]>(() => {
    const mappedRemote: PortalCard[] = remoteItems.map((it) => ({
      id: it.id,
      name: it.name,
      author: it.source === 'khronos' ? 'Khronos Official GLB' : 'Poly Haven (CC0)',
      tag: it.category === 'character' ? 'character' : it.category === 'furniture' ? 'furniture' : 'props',
      badge: it.source === 'khronos' ? '3D GLB' : '3D Prop CC0',
      priceLabel: 'Free · CC0',
      thumbnailUrl: it.thumbnailUrl,
      action: { kind: 'remote', item: it },
    }));
    const all = [...BUILTIN_CSP_PORTAL_CARDS, ...mappedRemote];
    const q = query.trim().toLowerCase();
    return all.filter((c) => (tag === 'all' || c.tag === tag) && (!q || c.name.toLowerCase().includes(q) || c.author.toLowerCase().includes(q)));
  }, [remoteItems, query, tag]);

  if (!open) return null;

  const cspLiveSearchUrl = `https://assets.clip-studio.com/en-us/search?type=3d${query.trim() ? `&word=${encodeURIComponent(query.trim())}` : ''}`;

  const handleActivate = async (card: PortalCard) => {
    setErrorMsg(null);
    if (card.action.kind === 'archetype') { onSelectArchetype(card.action.archetype); onClose(); return; }
    if (card.action.kind === 'concept') { onLoadModel3D(buildCspConceptModel(card.action.modelId)); onClose(); return; }
    setLoadingId(card.id);
    try {
      const m = await downloadMarketplaceModel3D(card.action.item);
      onLoadModel3D(m);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat aset 3D');
    } finally {
      setLoadingId(null);
    }
  };

  return (
    <div role="dialog" aria-modal="true" aria-label="Portal Toko Aset 3D" style={{ position: 'fixed', inset: 0, zIndex: 70, backgroundColor: '#1a1a1d', color: '#f2f2f4', fontFamily: DESIGN_TOKENS.typography.fontSans, display: 'flex', flexDirection: 'column' }}>
      <header style={{ height: '54px', padding: '0 20px', borderBottom: '1px solid rgba(255,255,255,0.08)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', backgroundColor: '#222226' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <Sparkles size={18} color="#38bdf8" />
          <span style={{ fontSize: '15px', fontWeight: 700, letterSpacing: '0.04em' }}>3D ASSETS PORTAL · CSP &amp; CC0</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <a href={cspLiveSearchUrl} target="_blank" rel="noreferrer" style={{ height: '32px', padding: '0 12px', borderRadius: '8px', backgroundColor: '#2b74f8', color: '#ffffff', fontSize: '12px', fontWeight: 600, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            Port ke Clip Studio Assets <ExternalLink size={13} />
          </a>
          <a href="https://hub.vroid.com/en/models" target="_blank" rel="noreferrer" style={{ height: '32px', padding: '0 12px', borderRadius: '8px', backgroundColor: '#303036', color: '#93c5fd', fontSize: '12px', fontWeight: 600, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            VRoid Hub (.vrm) <ExternalLink size={13} />
          </a>
          <button type="button" onClick={() => fileRef.current?.click()} style={{ height: '32px', padding: '0 12px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.14)', backgroundColor: '#2a2a30', color: '#f2f2f4', fontSize: '12px', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
            <Upload size={13} /> Impor .VRM/.GLB/.OBJ
          </button>
          <button type="button" aria-label="Tutup Portal Aset 3D" onClick={onClose} style={{ width: '32px', height: '32px', border: 'none', background: 'transparent', color: '#d4d4d8', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
            <X size={20} />
          </button>
        </div>
      </header>

      <input ref={fileRef} type="file" accept=".vrm,.glb,.gltf,.obj" style={{ display: 'none' }} onChange={async (e) => {
        const f = e.target.files?.[0];
        e.target.value = '';
        if (!f) return;
        try {
          const low = f.name.toLowerCase();
          const data = low.endsWith('.glb') || low.endsWith('.vrm') ? await f.arrayBuffer() : await f.text();
          onLoadModel3D(loadModel3DFile(f.name, data));
          onClose();
        } catch (err) { setErrorMsg(err instanceof Error ? err.message : 'Format 3D tidak valid'); }
      }} />

      <div style={{ padding: '12px 20px', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px', backgroundColor: '#202024', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
        <div style={{ position: 'relative', flex: '1 1 280px', maxWidth: '460px' }}>
          <Search size={15} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#8e8e93' }} />
          <input type="search" aria-label="Cari aset 3D di portal" placeholder="Cari Hand, Sword, Anime, Chair, Room (530+ aset 3D)..." value={query} onChange={(e) => setQuery(e.target.value)} style={{ width: '100%', height: '36px', padding: '0 12px 0 36px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.12)', backgroundColor: '#151518', color: '#f2f2f4', fontSize: '13px', outline: 'none' }} />
        </div>
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          {TAG_FILTERS.map((t) => (
            <button key={t.id} type="button" onClick={() => setTag(t.id)} style={{ height: '30px', padding: '0 12px', borderRadius: '6px', border: 'none', backgroundColor: tag === t.id ? '#38bdf8' : '#2e2e34', color: tag === t.id ? '#09101a' : '#d4d4d8', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}>
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {errorMsg && <div style={{ padding: '8px 20px', backgroundColor: 'rgba(239,68,68,0.16)', color: '#fca5a5', fontSize: '12px' }}>{errorMsg}</div>}

      <div style={{ flex: 1, overflowY: 'auto', padding: '18px 20px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(215px, 1fr))', gap: '14px' }}>
          {cards.slice(0, 60).map((card) => {
            const busy = loadingId === card.id;
            const starred = Boolean(favorites[card.id]);
            return (
              <div key={card.id} style={{ borderRadius: '10px', backgroundColor: '#252529', border: '1px solid rgba(255,255,255,0.08)', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
                <div style={{ height: '132px', backgroundColor: '#18181b', display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative' }}>
                  {card.thumbnailUrl ? (
                    <img src={card.thumbnailUrl} alt={card.name} loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  ) : card.tag === 'hand' ? (
                    <Hand size={42} color="#38bdf8" strokeWidth={1.4} />
                  ) : card.tag === 'character' ? (
                    <User size={42} color="#60a5fa" strokeWidth={1.4} />
                  ) : (
                    <Box size={42} color="#a78bfa" strokeWidth={1.4} />
                  )}
                  <span style={{ position: 'absolute', top: '8px', left: '8px', padding: '2px 7px', borderRadius: '4px', backgroundColor: 'rgba(15,23,42,0.82)', color: '#7dd3fc', fontSize: '10px', fontWeight: 600 }}>{card.badge}</span>
                  <button type="button" aria-label={`Favorit ${card.name}`} onClick={() => setFavorites((p) => ({ ...p, [card.id]: !p[card.id] }))} style={{ position: 'absolute', top: '6px', right: '6px', width: '26px', height: '26px', borderRadius: '50%', border: 'none', backgroundColor: 'rgba(0,0,0,0.45)', color: starred ? '#f59e0b' : '#a1a1aa', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
                    <Star size={13} fill={starred ? '#f59e0b' : 'none'} />
                  </button>
                </div>
                <div style={{ padding: '10px 12px 12px', display: 'flex', flexDirection: 'column', gap: '6px', flex: 1, justifyContent: 'space-between' }}>
                  <div>
                    <div style={{ fontSize: '12.5px', fontWeight: 600, color: '#f4f4f6', lineHeight: 1.3 }}>{card.name}</div>
                    <div style={{ fontSize: '11px', color: '#9ca3af', marginTop: '2px' }}>{card.author}</div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '4px' }}>
                    <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#34d399' }}>{card.priceLabel}</span>
                    <button type="button" disabled={busy} onClick={() => handleActivate(card)} style={{ height: '28px', padding: '0 10px', borderRadius: '6px', border: 'none', backgroundColor: '#2b74f8', color: '#ffffff', fontSize: '11.5px', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '4px', cursor: busy ? 'wait' : 'pointer' }}>
                      <Download size={12} /> {busy ? 'Memuat...' : 'Pakai'}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
