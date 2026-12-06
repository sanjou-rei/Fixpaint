import React, { useEffect, useMemo, useState } from 'react';
import { Download, ExternalLink, LayoutGrid, Search, Sparkles } from 'lucide-react';
import { DESIGN_TOKENS } from '../../data/designTokens';
import { FEATURED_3D_MARKETPLACE, downloadMarketplaceModel3D, searchMarketplace3D } from '../../services/marketplace3dService';
import type { LoadedModel3D } from '../../services/model3dLoaderService';
import type { BodyArchetype, Marketplace3DItem } from '../../types/threeDAndFilterTypes';

export interface Marketplace3DTabProps {
  onSelectArchetype: (archetype: BodyArchetype) => void;
  onLoadMarketplaceModel: (model: LoadedModel3D) => void;
  onOpenPortal?: () => void;
}

type CategoryFilter = 'all' | Marketplace3DItem['category'];

const CAT_PILLS: ReadonlyArray<{ id: CategoryFilter; label: string }> = [
  { id: 'all', label: 'Semua' },
  { id: 'character', label: 'Karakter' },
  { id: 'furniture', label: 'Furnitur' },
  { id: 'props', label: 'Properti' },
  { id: 'electronics', label: 'Kamera/Alat' },
];

export const Marketplace3DTab: React.FC<Marketplace3DTabProps> = ({
  onSelectArchetype, onLoadMarketplaceModel, onOpenPortal,
}) => {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [remoteItems, setRemoteItems] = useState<Marketplace3DItem[]>([]);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    searchMarketplace3D('', 'all').then((res) => { if (active) setRemoteItems(res); });
    return () => { active = false; };
  }, []);

  const items = useMemo(() => {
    const base = remoteItems.length > 0 ? remoteItems : FEATURED_3D_MARKETPLACE;
    const q = query.trim().toLowerCase();
    return base.filter((it) => (category === 'all' || it.category === category) && (!q || it.name.toLowerCase().includes(q)));
  }, [remoteItems, query, category]);

  const handleUseItem = async (item: Marketplace3DItem) => {
    setErrorMsg(null);
    if (item.source === 'builtin') {
      onSelectArchetype(item.id.replace('builtin:', '') as BodyArchetype);
      return;
    }
    setLoadingId(item.id);
    try {
      onLoadMarketplaceModel(await downloadMarketplaceModel3D(item));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat aset 3D dari pasar');
    } finally {
      setLoadingId(null);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      {onOpenPortal && (
        <button
          type="button"
          onClick={onOpenPortal}
          style={{
            height: '34px', borderRadius: '8px', border: '1px solid rgba(56,189,248,0.45)',
            backgroundColor: '#16283d', color: '#7dd3fc', fontSize: '12px', fontWeight: 700,
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px', cursor: 'pointer',
          }}
        >
          <LayoutGrid size={14} /> Buka Portal Toko 3D (CSP &amp; 530+ Aset)
        </button>
      )}

      <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
        <Search size={14} style={{ position: 'absolute', left: '10px', color: '#8e8e93', pointerEvents: 'none' }} />
        <input
          type="search"
          aria-label="Cari model 3D di pasar"
          placeholder="Cari kursi, kamera, karakter (520+ CC0)..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          style={{ width: '100%', height: '34px', padding: '0 10px 0 30px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.1)', backgroundColor: '#1b1b1e', color: '#f2f2f4', fontSize: '12px', outline: 'none' }}
        />
      </div>

      <div style={{ display: 'flex', gap: '5px', overflowX: 'auto', paddingBottom: '2px' }}>
        {CAT_PILLS.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setCategory(cat.id)}
            style={{
              height: '26px', padding: '0 10px', borderRadius: DESIGN_TOKENS.radius.pill, border: 'none', whiteSpace: 'nowrap',
              backgroundColor: category === cat.id ? '#2b74f8' : '#303034', color: category === cat.id ? '#ffffff' : '#b8b8be', fontSize: '11px', fontWeight: 600, cursor: 'pointer',
            }}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {errorMsg && <div style={{ fontSize: '11px', color: DESIGN_TOKENS.colors.danger }}>{errorMsg}</div>}

      <div role="list" aria-label="Katalog Pasar Aset 3D" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', maxHeight: '250px', overflowY: 'auto', paddingRight: '2px' }}>
        {items.slice(0, 36).map((item) => {
          const busy = loadingId === item.id;
          return (
            <div key={item.id} role="listitem" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '6px', padding: '8px', borderRadius: '9px', backgroundColor: '#1c1c1f', border: '1px solid rgba(255,255,255,0.07)' }}>
              <div style={{ height: '68px', borderRadius: '6px', backgroundColor: '#141416', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                {item.thumbnailUrl ? (
                  <img src={item.thumbnailUrl} alt={item.name} loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                  <Sparkles size={20} color="#60a5fa" />
                )}
              </div>
              <div>
                <div style={{ fontSize: '11px', fontWeight: 600, color: '#f2f2f4', lineHeight: 1.25, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={item.name}>{item.name}</div>
                <div style={{ fontSize: '9.5px', color: '#8e8e93', marginTop: '2px' }}>{item.polyCountLabel ?? item.license}</div>
              </div>
              <button type="button" disabled={busy} onClick={() => handleUseItem(item)} style={{ height: '27px', borderRadius: '6px', border: 'none', cursor: busy ? 'wait' : 'pointer', backgroundColor: item.source === 'builtin' ? '#2c3b59' : '#2b74f8', color: '#ffffff', fontSize: '11px', fontWeight: 600, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}>
                <Download size={12} /> {busy ? 'Memuat...' : 'Pakai 3D'}
              </button>
            </div>
          );
        })}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
        <a href="https://hub.vroid.com/en/models" target="_blank" rel="noreferrer" style={{ height: '28px', borderRadius: '6px', backgroundColor: '#27272a', color: '#93c5fd', fontSize: '11px', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}>
          VRoid Hub (.vrm) <ExternalLink size={11} />
        </a>
        <a href="https://assets.clip-studio.com/en-us/search?type=3d" target="_blank" rel="noreferrer" style={{ height: '28px', borderRadius: '6px', backgroundColor: '#27272a', color: '#93c5fd', fontSize: '11px', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}>
          CSP Assets 3D <ExternalLink size={11} />
        </a>
      </div>
    </div>
  );
};
