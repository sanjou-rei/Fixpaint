import type { Marketplace3DItem } from '../types/threeDAndFilterTypes';
import { loadModel3DFile, parseGltfWithBinary, type LoadedModel3D } from './model3dLoaderService';

const POLYHAVEN_LIST_URL = 'https://api.polyhaven.com/assets?t=models';
const KHRONOS_CDN = 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models';

/**
 * Curated instant-load 3D characters & props (works offline-first + live CDN).
 * Combines CSP-style body archetypes, Khronos official GLBs, and featured Poly Haven CC0 props.
 */
export const FEATURED_3D_MARKETPLACE: ReadonlyArray<Marketplace3DItem> = [
  {
    id: 'builtin:female_anime',
    name: 'CSP Anime Figure 7.5 Kepala (Wanita)',
    category: 'character',
    source: 'builtin',
    license: 'Built-in Offline Rig',
    polyCountLabel: '18 Sendi · Instan',
  },
  {
    id: 'builtin:male',
    name: 'CSP Drawing Figure 8 Kepala (Pria)',
    category: 'character',
    source: 'builtin',
    license: 'Built-in Offline Rig',
    polyCountLabel: '18 Sendi · Instan',
  },
  {
    id: 'builtin:chibi',
    name: 'CSP Chibi / SD Mascot (3 Kepala)',
    category: 'character',
    source: 'builtin',
    license: 'Built-in Offline Rig',
    polyCountLabel: '18 Sendi · Instan',
  },
  {
    id: 'builtin:loomis_head',
    name: 'Kepala Potret Loomis & Leher',
    category: 'character',
    source: 'builtin',
    license: 'Built-in Offline Rig',
    polyCountLabel: 'Bust · Instan',
  },
  {
    id: 'khronos:RiggedFigure',
    name: 'Manekin Manusia GLB (Khronos 50KB)',
    category: 'character',
    source: 'khronos',
    license: 'CC-BY 4.0',
    downloadUrl: `${KHRONOS_CDN}/RiggedFigure/glTF-Binary/RiggedFigure.glb`,
    polyCountLabel: '50 KB · GLB',
  },
  {
    id: 'khronos:CesiumMan',
    name: 'Karakter Rigged CesiumMan (GLB)',
    category: 'character',
    source: 'khronos',
    license: 'CC-BY 4.0',
    downloadUrl: `${KHRONOS_CDN}/CesiumMan/glTF-Binary/CesiumMan.glb`,
    polyCountLabel: '438 KB · GLB',
  },
  {
    id: 'ph:ArmChair_01',
    name: 'Kursi Sofa Studio (ArmChair 01)',
    category: 'furniture',
    source: 'polyhaven',
    license: 'CC0 Public Domain',
    thumbnailUrl: 'https://cdn.polyhaven.com/asset_img/thumbs/ArmChair_01.png?width=256',
    polyCountLabel: 'CC0 · Poly Haven',
  },
  {
    id: 'ph:BarberShopChair_01',
    name: 'Kursi Salon Klasik (Barber Chair)',
    category: 'furniture',
    source: 'polyhaven',
    license: 'CC0 Public Domain',
    thumbnailUrl: 'https://cdn.polyhaven.com/asset_img/thumbs/BarberShopChair_01.png?width=256',
    polyCountLabel: 'CC0 · Poly Haven',
  },
  {
    id: 'ph:Camera_01',
    name: 'Kamera Retro Analog (Camera 01)',
    category: 'electronics',
    source: 'polyhaven',
    license: 'CC0 Public Domain',
    thumbnailUrl: 'https://cdn.polyhaven.com/asset_img/thumbs/Camera_01.png?width=256',
    polyCountLabel: 'CC0 · Poly Haven',
  },
  {
    id: 'ph:Lantern_01',
    name: 'Lentera Fantasi Komik (Lantern 01)',
    category: 'props',
    source: 'polyhaven',
    license: 'CC0 Public Domain',
    thumbnailUrl: 'https://cdn.polyhaven.com/asset_img/thumbs/Lantern_01.png?width=256',
    polyCountLabel: 'CC0 · Poly Haven',
  },
  {
    id: 'ph:Chandelier_01',
    name: 'Lampu Gantung Kastil (Chandelier)',
    category: 'props',
    source: 'polyhaven',
    license: 'CC0 Public Domain',
    thumbnailUrl: 'https://cdn.polyhaven.com/asset_img/thumbs/Chandelier_01.png?width=256',
    polyCountLabel: 'CC0 · Poly Haven',
  },
  {
    id: 'ph:CashRegister_01',
    name: 'Mesin Kasir Toko Vintage',
    category: 'electronics',
    source: 'polyhaven',
    license: 'CC0 Public Domain',
    thumbnailUrl: 'https://cdn.polyhaven.com/asset_img/thumbs/CashRegister_01.png?width=256',
    polyCountLabel: 'CC0 · Poly Haven',
  },
];

let cachedPolyHavenItems: Marketplace3DItem[] | null = null;

interface PolyHavenEntry {
  name?: string;
  categories?: string[];
  polycount?: number;
}

function mapPolyHavenCategory(cats: string[] = []): Marketplace3DItem['category'] {
  const joined = cats.join(' ').toLowerCase();
  if (joined.includes('furniture') || joined.includes('seating') || joined.includes('table')) return 'furniture';
  if (joined.includes('electronics') || joined.includes('camera') || joined.includes('appliance')) return 'electronics';
  return 'props';
}

/**
 * Queries live Poly Haven CC0 3D asset API (522+ models) merged with instant built-in & Khronos models.
 */
export async function searchMarketplace3D(
  query = '',
  category: 'all' | Marketplace3DItem['category'] = 'all'
): Promise<Marketplace3DItem[]> {
  if (!cachedPolyHavenItems && typeof fetch === 'function') {
    try {
      const resp = await fetch(POLYHAVEN_LIST_URL);
      if (resp.ok) {
        const raw = (await resp.json()) as Record<string, PolyHavenEntry>;
        cachedPolyHavenItems = Object.entries(raw).slice(0, 120).map(([slug, meta]) => ({
          id: `ph:${slug}`,
          name: meta.name || slug.replace(/_/g, ' '),
          category: mapPolyHavenCategory(meta.categories),
          source: 'polyhaven',
          license: 'CC0 Public Domain',
          thumbnailUrl: `https://cdn.polyhaven.com/asset_img/thumbs/${slug}.png?width=256`,
          polyCountLabel: meta.polycount ? `${Math.max(1, Math.round(meta.polycount / 1000))}k tris · CC0` : 'CC0 · Poly Haven',
        }));
      }
    } catch {
      // Offline on MatePad — fall back cleanly to FEATURED_3D_MARKETPLACE
    }
  }

  const seen = new Set(FEATURED_3D_MARKETPLACE.map((i) => i.id));
  const combined = [
    ...FEATURED_3D_MARKETPLACE,
    ...(cachedPolyHavenItems ?? []).filter((i) => !seen.has(i.id)),
  ];
  const q = query.trim().toLowerCase();
  return combined.filter((item) => {
    if (category !== 'all' && item.category !== category) return false;
    return !q || item.name.toLowerCase().includes(q) || item.id.toLowerCase().includes(q);
  });
}

interface PolyHavenFilesResponse {
  gltf?: Record<string, { gltf?: { url?: string; include?: Record<string, { url?: string }> } }>;
}

/**
 * Downloads and decodes a live 3D model from Khronos (.glb) or Poly Haven (.gltf + .bin) into LoadedModel3D.
 */
export async function downloadMarketplaceModel3D(item: Marketplace3DItem): Promise<LoadedModel3D> {
  if (item.source === 'khronos' && item.downloadUrl) {
    const res = await fetch(item.downloadUrl);
    if (!res.ok) throw new Error(`Gagal mengunduh GLB (${res.status})`);
    return loadModel3DFile(`${item.name}.glb`, await res.arrayBuffer());
  }

  if (item.source === 'polyhaven') {
    const slug = item.id.replace(/^ph:/, '');
    const metaRes = await fetch(`https://api.polyhaven.com/files/${slug}`);
    if (!metaRes.ok) throw new Error(`Gagal membaca manifest Poly Haven (${metaRes.status})`);
    const filesJson = (await metaRes.json()) as PolyHavenFilesResponse;
    const resTier = filesJson.gltf?.['1k'] ?? filesJson.gltf?.['2k'] ?? Object.values(filesJson.gltf ?? {})[0];
    const gltfEntry = resTier?.gltf;
    if (!gltfEntry?.url) throw new Error(`Model ${slug} tidak memiliki paket glTF.`);

    const binKey = Object.keys(gltfEntry.include ?? {}).find((k) => k.toLowerCase().endsWith('.bin'));
    const binUrl = binKey ? gltfEntry.include?.[binKey]?.url : undefined;
    const [gltfResp, binResp] = await Promise.all([
      fetch(gltfEntry.url),
      binUrl ? fetch(binUrl) : Promise.resolve(null),
    ]);
    if (!gltfResp.ok) throw new Error(`Gagal mengunduh ${slug}.gltf`);
    const gltfText = await gltfResp.text();
    const binBytes = binResp && binResp.ok ? new Uint8Array(await binResp.arrayBuffer()) : undefined;
    return parseGltfWithBinary(gltfText, 'gltf', `${slug}.gltf`, binBytes);
  }

  throw new Error(`Item ${item.id} adalah figur internal.`);
}
