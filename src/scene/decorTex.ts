import { useMemo, useState } from 'react';
import * as THREE from 'three';
import { create } from 'zustand';

/**
 * Skutočné vzorky dekorov od výrobcov (EGGER raport, Kronospan fotka dekoru) – stiahne ich
 * `npm run dekory` do `public/dekory/` (necommituje sa). Bez nich sa dekor kreslí jednou farbou.
 * Textúra sa opakuje v skutočnej mierke: UV dielov sú v metroch a opakovanie = 1 / rozmer vzorky.
 */
/** `file` = náhľad do 1024 px (ponuky), `velky` = vzorka do 2048 px pre 3D */
export type DecorTex = { file: string; velky?: string; mmW: number; mmH: number; zdroj?: string };

const BASE = `${import.meta.env.BASE_URL}dekory/`;

export const useDecorTexIndex = create<{ index: Record<string, DecorTex>; loaded: boolean }>(() => ({ index: {}, loaded: false }));

let started = false;
function loadIndex() {
  if (started || typeof fetch === 'undefined') return;
  started = true;
  fetch(`${BASE}index.json`)
    .then((r) => (r.ok ? r.json() : {}))
    .then((index: Record<string, DecorTex>) => useDecorTexIndex.setState({ index, loaded: true }))
    .catch(() => useDecorTexIndex.setState({ loaded: true }));
}

/** URL vzorky dekoru (ponuka, karta), ak je stiahnutá; index načíta `useDecorTexLoaded` v App */
export function decorImageUrl(id: string | undefined): string | undefined {
  const t = id ? useDecorTexIndex.getState().index[id] : undefined;
  return t ? BASE + t.file : undefined;
}

/** načíta index vzoriek a prekreslí aplikáciu, keď je načítaný (náhľady v ponukách) */
export function useDecorTexLoaded(): boolean {
  loadIndex();
  return useDecorTexIndex((s) => s.loaded);
}

const cache = new Map<string, THREE.Texture>();
const loader = new THREE.TextureLoader();

/** Textúra dekoru v skutočnej mierke (null = vzorka nie je stiahnutá → kresliť farbou) */
export function useDecorMap(id: string | undefined): THREE.Texture | null {
  loadIndex();
  const t = useDecorTexIndex((s) => (id ? s.index[id] : undefined));
  const [, bump] = useState(0);
  const tex = useMemo(() => {
    if (!id || !t) return null;
    const hit = cache.get(id);
    if (hit) return hit;
    const hotovo = () => bump((n) => n + 1);
    const x = loader.load(BASE + (t.velky ?? t.file), hotovo, undefined, () => {
      // veľká vzorka chýba → náhľad
      if (!t.velky) return;
      loader.load(BASE + t.file, (maly) => {
        x.image = maly.image;
        x.needsUpdate = true;
        hotovo();
      });
    });
    x.colorSpace = THREE.SRGBColorSpace;
    x.wrapS = x.wrapT = THREE.RepeatWrapping;
    x.anisotropy = 8;
    x.repeat.set(1000 / t.mmW, 1000 / t.mmH);
    cache.set(id, x);
    return x;
  }, [id, t]);
  return tex;
}

