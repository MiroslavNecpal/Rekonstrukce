import * as THREE from 'three';

/**
 * Procedurálne textúry tkanín (kreslené v prehliadači, nič sa nesťahuje): látka (plátnová väzba),
 * manšestr (pozdĺžne rebrá), koberec (slučkový vlas) a záclona (jemná riedka väzba).
 * Každý druh má mapu jasu (násobí farbu dekoru – farba ostáva presne podľa výberu, iba sa
 * pridá kresba vlákien) a normálovú mapu (svetlo „zachytí“ väzbu). UV dielov sú v metroch,
 * opakovanie = 1 / skutočný rozmer vzorky.
 */
export type FabricKind = 'latka' | 'mansester' | 'koberec' | 'zaclona';

/** `n(dx, dy)` = periodický šum s bunkou dx × dy px v aktuálnom bode (dx, dy delia 256 – bez švov) */
type Spec = { meters: number; height: (x: number, y: number, n: (dx: number, dy?: number) => number) => number; contrast: number; normal: number };

const S = 256;
const TAU = Math.PI * 2;

/** periodická hodnotová šumová funkcia (opakuje sa po `period` bunkách – textúra nemá švy) */
function makeNoise(seed: number) {
  const hash = (i: number, j: number) => {
    let h = (i * 374761393 + j * 668265263 + seed * 982451653) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  };
  return (x: number, y: number, px: number, py: number) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const fx = x - xi;
    const fy = y - yi;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const mx = (v: number) => ((v % px) + px) % px;
    const my = (v: number) => ((v % py) + py) % py;
    const a = hash(mx(xi), my(yi));
    const b = hash(mx(xi + 1), my(yi));
    const c = hash(mx(xi), my(yi + 1));
    const d = hash(mx(xi + 1), my(yi + 1));
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  };
}

const SPECS: Record<FabricKind, Spec> = {
  // plátnová väzba: 24 nití na vzorku 40 mm (~1,7 mm niť), nite striedavo hore/dole + jemné chlpy
  latka: {
    meters: 0.04,
    contrast: 0.16,
    normal: 1.4,
    height: (x, y, n) => {
      const k = 24;
      const u = (x / S) * k;
      const v = (y / S) * k;
      const over = (Math.floor(u) + Math.floor(v)) % 2 === 0;
      const warp = Math.sin((u % 1) * Math.PI);
      const weft = Math.sin((v % 1) * Math.PI);
      return (over ? warp * 0.8 + weft * 0.2 : weft * 0.8 + warp * 0.2) * 0.75 + n(8) * 0.25;
    },
  },
  // široký manšestr (fotky radu Lucien: ~10 rebier na výšku sedáku): rebro 40 mm, zaoblené s tmavou drážkou
  mansester: {
    meters: 0.08,
    contrast: 0.3,
    normal: 9,
    height: (x, _y, n) => {
      const u = ((x / S) * 2) % 1;
      const rib = Math.pow(Math.max(0, Math.sin(u * Math.PI)), 0.6);
      return rib * 0.85 + n(4, 32) * 0.15;
    },
  },
  // koberec: slučkový vlas – husté nepravidelné hrčky, väčšie mramorovanie odtieňa
  koberec: {
    meters: 0.12,
    contrast: 0.3,
    normal: 3.2,
    height: (x, y, n) => {
      const k = 24;
      const u = (x / S) * k;
      const v = (y / S) * k + (Math.floor(u) % 2) * 0.5;
      const loop = Math.max(0, 1 - Math.hypot((u % 1) - 0.5, (v % 1) - 0.5) * 2);
      return loop * 0.55 + n(8) * 0.25 + n(32) * 0.2;
    },
  },
  // záclona: riedka jemná väzba (voál), takmer hladká
  zaclona: {
    meters: 0.02,
    contrast: 0.08,
    normal: 0.6,
    height: (x, y) => {
      const k = 16;
      return 0.5 * Math.sin((x / S) * k * TAU) * 0.5 + 0.5 * Math.sin((y / S) * k * TAU) * 0.5 + 0.5;
    },
  },
};

/**
 * Mramorovanie odtieňa vo veľkej mierke (vzorka 0,6 m): látka nie je nikdy úplne rovnomerná
 * (vlas, prehyby, ošúchanie) – na rozdiel od väzby je to vidieť aj z druhého konca izby.
 */
const MOTTLE: Record<FabricKind, number> = { latka: 0.1, mansester: 0.12, koberec: 0.24, zaclona: 0.04 };
const mottleCache = new Map<FabricKind, THREE.CanvasTexture>();
function mottle(kind: FabricKind) {
  const hit = mottleCache.get(kind);
  if (hit) return hit;
  const raw = makeNoise(kind.length * 13 + 1);
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  const im = g.createImageData(S, S);
  const amp = MOTTLE[kind];
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const v = raw(x / 64, y / 64, 4, 4) * 0.55 + raw(x / 16, y / 16, 16, 16) * 0.3 + raw(x / 4, y / 4, 64, 64) * 0.15;
      const b = Math.round(255 * (1 - amp + amp * v));
      const i = (y * S + x) * 4;
      im.data[i] = im.data[i + 1] = im.data[i + 2] = b;
      im.data[i + 3] = 255;
    }
  g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1 / 0.6, 1 / 0.6);
  t.anisotropy = 8;
  mottleCache.set(kind, t);
  return t;
}

/** vlastnosti povrchu tkaniny: zamatový lesk (sheen) pri pohľade zboku, drsnosť, sila reliéfu */
export const FABRIC_LOOK: Record<FabricKind, { sheen: number; sheenRoughness: number; roughness: number; normalScale: number }> = {
  latka: { sheen: 0.7, sheenRoughness: 0.75, roughness: 0.92, normalScale: 0.8 },
  mansester: { sheen: 1, sheenRoughness: 0.45, roughness: 0.85, normalScale: 1.2 },
  koberec: { sheen: 0.5, sheenRoughness: 0.9, roughness: 1, normalScale: 1.4 },
  zaclona: { sheen: 0.4, sheenRoughness: 0.6, roughness: 0.9, normalScale: 0.4 },
};

const cache = new Map<FabricKind, { map: THREE.CanvasTexture; normal: THREE.CanvasTexture; mottle: THREE.CanvasTexture; meters: number }>();

function build(kind: FabricKind) {
  const sp = SPECS[kind];
  const raw = makeNoise(kind.length * 7 + 3);
  const h = new Float32Array(S * S);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) h[y * S + x] = sp.height(x, y, (dx, dy = dx) => raw(x / dx, y / dy, S / dx, S / dy));
  let lo = Infinity;
  let hi = -Infinity;
  for (const v of h) {
    lo = Math.min(lo, v);
    hi = Math.max(hi, v);
  }
  const span = hi - lo || 1;
  const mapC = document.createElement('canvas');
  const nrmC = document.createElement('canvas');
  mapC.width = mapC.height = nrmC.width = nrmC.height = S;
  const mg = mapC.getContext('2d')!;
  const ng = nrmC.getContext('2d')!;
  const mi = mg.createImageData(S, S);
  const ni = ng.createImageData(S, S);
  const at = (x: number, y: number) => (h[((y + S) % S) * S + ((x + S) % S)] - lo) / span;
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const i = (y * S + x) * 4;
      const t = at(x, y);
      // jas okolo 1: vrcholy nití svetlé, drážky tmavšie
      const b = Math.round(255 * (1 - sp.contrast + sp.contrast * t));
      mi.data[i] = mi.data[i + 1] = mi.data[i + 2] = b;
      mi.data[i + 3] = 255;
      const dx = (at(x + 1, y) - at(x - 1, y)) * sp.normal;
      const dy = (at(x, y + 1) - at(x, y - 1)) * sp.normal;
      const len = Math.hypot(dx, dy, 1);
      ni.data[i] = Math.round(((-dx / len) * 0.5 + 0.5) * 255);
      ni.data[i + 1] = Math.round(((dy / len) * 0.5 + 0.5) * 255);
      ni.data[i + 2] = Math.round(((1 / len) * 0.5 + 0.5) * 255);
      ni.data[i + 3] = 255;
    }
  mg.putImageData(mi, 0, 0);
  ng.putImageData(ni, 0, 0);
  const map = new THREE.CanvasTexture(mapC);
  map.colorSpace = THREE.SRGBColorSpace;
  const normal = new THREE.CanvasTexture(nrmC);
  for (const t of [map, normal]) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1 / sp.meters, 1 / sp.meters);
    t.anisotropy = 8;
  }
  return { map, normal, mottle: mottle(kind), meters: sp.meters };
}

/** textúry tkaniny (zdieľané, vytvorené pri prvom použití) */
export function fabricTextures(kind: FabricKind) {
  let t = cache.get(kind);
  if (!t) {
    t = build(kind);
    cache.set(kind, t);
  }
  return t;
}
