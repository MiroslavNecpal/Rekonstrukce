import * as THREE from 'three';
import type { MaterialId } from '../types/model';

type Mat = { color: string; roughness: number; metalness?: number; opacity?: number; emissive?: string };

/** Povrchy súčasného stavu podľa fotiek. */
export const materials: Record<MaterialId, Mat> = {
  oak: { color: '#C49A62', roughness: 0.55 },
  lampion: { color: '#F7F0E2', roughness: 0.95, emissive: '#3B3222' },
  stoneware: { color: '#DDD6C8', roughness: 0.55 },
  'white-gloss': { color: '#F4F4F1', roughness: 0.12 },
  'white-matte': { color: '#F1F0EB', roughness: 0.8 },
  'sofa-grey': { color: '#5D5E60', roughness: 0.95 },
  'rug-dark': { color: '#273238', roughness: 1 },
  black: { color: '#1C1C1E', roughness: 0.35 },
  'glass-grey': { color: '#7E8A88', roughness: 0.08 },
  chrome: { color: '#D8DADC', roughness: 0.15, metalness: 1 },
  steel: { color: '#C4C7C9', roughness: 0.38, metalness: 0.55 },
  'leather-green': { color: '#6C7F76', roughness: 0.45 },
  radiator: { color: '#F6F6F3', roughness: 0.4 },
  curtain: { color: '#E7E6E1', roughness: 1, opacity: 0.82 },
  water: { color: '#7FB3BC', roughness: 0.05, opacity: 0.3 },
  'brown-wood': { color: '#4E2B1E', roughness: 0.5 },
  bulb: { color: '#FFE7B0', roughness: 0.2, emissive: '#FFC870' },
  // nový stav – odporúčané materiály z projektu interiéru
  hickory: { color: '#B98B5B', roughness: 0.6 }, // H3730 ST10 Hickory prírodný
  cashmere: { color: '#D6CCBD', roughness: 0.7 }, // K5981 Cashmere
  'ceramic-red': { color: '#9C4A39', roughness: 0.65 }, // K098 Ceramic Red
  'glass-clear': { color: '#DCE9EE', roughness: 0.03, opacity: 0.25 },
  'fabric-beige': { color: '#C9C0B0', roughness: 0.95 },
  bedding: { color: '#F3F0E9', roughness: 0.95 },
  upholstery: { color: '#6F7A41', roughness: 0.95 },
  'worktop-grey': { color: '#CFCDC8', roughness: 0.35 },
  travertine: { color: '#D8CFBF', roughness: 0.42 },
  'grey-gloss': { color: '#C8C8C4', roughness: 0.15 },
  // doplnky
  leaf: { color: '#4C7D3C', roughness: 0.7 },
  'leaf-dark': { color: '#2F5B30', roughness: 0.65 },
  'leaf-olive': { color: '#808F5C', roughness: 0.8 },
  spruce: { color: '#25492E', roughness: 0.9 },
  terracotta: { color: '#B4643E', roughness: 0.85 },
  'fruit-red': { color: '#C2332A', roughness: 0.4 },
  'fruit-orange': { color: '#E5872A', roughness: 0.5 },
  'fruit-yellow': { color: '#E8C644', roughness: 0.5 },
  gold: { color: '#D4AF37', roughness: 0.25, metalness: 0.8 },
  'dog-coat': { color: '#3F271D', roughness: 0.42 },
  // farby obrazov (doplnky)
  'art-navy': { color: '#25395A', roughness: 0.8 },
  'art-sky': { color: '#9DBBD3', roughness: 0.8 },
  'art-mustard': { color: '#D6A436', roughness: 0.8 },
  'art-blush': { color: '#E2B4A3', roughness: 0.8 },
  'art-teal': { color: '#2F6F6B', roughness: 0.8 },
  'art-sand': { color: '#E4D5B7', roughness: 0.85 },
  'art-charcoal': { color: '#3B3B3D', roughness: 0.8 },
  'art-sage': { color: '#A9B79C', roughness: 0.8 },
  'art-paper': { color: '#F7F4EC', roughness: 0.9 },
};

/** Názvy povrchov do tooltipu (keď ich variant nenahrádza dekorom z katalógu). */
export const MATERIAL_NAMES: Record<MaterialId, string> = {
  oak: 'dub',
  lampion: 'ryžový papier',
  stoneware: 'kamenina',
  'white-gloss': 'biela lesklá',
  'white-matte': 'biela matná (korpus)',
  'sofa-grey': 'látka sivá',
  'rug-dark': 'koberec tmavý',
  black: 'čierne sklo / čierna',
  'glass-grey': 'sklo dymové',
  chrome: 'chróm',
  steel: 'nerez',
  'leather-green': 'koža zelená',
  radiator: 'biela (radiátor)',
  curtain: 'záclona',
  water: 'voda (akvárium)',
  'brown-wood': 'drevo tmavohnedé',
  bulb: 'svetlo',
  hickory: 'H3730 ST10 Hickory prírodný',
  cashmere: 'K5981 Cashmere',
  'ceramic-red': 'K098 Ceramic Red',
  'glass-clear': 'číre sklo',
  'fabric-beige': 'látka béžová',
  bedding: 'posteľná bielizeň',
  upholstery: 'čalúnenie',
  'worktop-grey': 'pracovná doska sivá',
  travertine: 'travertín',
  'grey-gloss': 'sivá lesklá',
  leaf: 'listy',
  'leaf-dark': 'listy tmavé',
  'leaf-olive': 'listy olivovníka',
  spruce: 'ihličie',
  terracotta: 'terakota',
  'fruit-red': 'červená',
  'fruit-orange': 'oranžová',
  'fruit-yellow': 'žltá',
  gold: 'zlatá',
  'dog-coat': 'pes (čokoládový stavač)',
  'art-navy': 'tmavomodrá (obraz)',
  'art-sky': 'nebeská modrá (obraz)',
  'art-mustard': 'horčicová (obraz)',
  'art-blush': 'pudrová ružová (obraz)',
  'art-teal': 'petrolejová (obraz)',
  'art-sand': 'piesková (obraz)',
  'art-charcoal': 'grafitová (obraz)',
  'art-sage': 'šalviová (obraz)',
  'art-paper': 'papier (obraz)',
};

/** Tmavohnedé drevené rámy okien a parapety (fotky). */
export const FRAME_COLOR = '#43261A';

/**
 * Procedurálna textúra dubovej trojlamelovej parkety (bez sťahovania z internetu).
 * Jedna dlaždica textúry = 1,2 × 1,2 m; UV podlahy sú v metroch.
 */
export function parquetTexture(): THREE.CanvasTexture {
  const S = 1024;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const px = S / 1200; // px na mm
  const strip = 70 * px;
  const tones = ['#C99C63', '#BE8F55', '#D3A86F', '#B98A50', '#CFA266', '#C4955A'];
  for (let row = 0; row * strip < S; row++) {
    let x = -rnd() * 400 * px;
    while (x < S) {
      const len = (280 + rnd() * 320) * px;
      g.fillStyle = tones[Math.floor(rnd() * tones.length)];
      g.fillRect(x, row * strip, len, strip);
      // kresba dreva
      g.globalAlpha = 0.12;
      for (let k = 0; k < 5; k++) {
        g.fillStyle = rnd() > 0.5 ? '#8A5E2E' : '#E8C48E';
        g.fillRect(x, row * strip + rnd() * strip, len, 1 + rnd() * 2);
      }
      g.globalAlpha = 0.35;
      g.fillStyle = '#6E4A26';
      g.fillRect(x, row * strip, 1.5, strip); // čelná škára
      g.globalAlpha = 1;
      x += len;
    }
    g.fillStyle = 'rgba(90,60,30,0.35)';
    g.fillRect(0, row * strip, S, 1); // pozdĺžna škára
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1 / 1.2, 1 / 1.2);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** povrch dlaždice: lesk / mat / štruktúra (protišmyk) */
export type TileFinish = 'mat' | 'lesk' | 'štruktúra';
/** dlaždíc v textúre na stranu a pixelov na dlaždicu */
const TILE_N = 4;
const TILE_PX = 256;
/** šírka škáry (mm) – rektifikované aj malé glazované dlaždice ~2 mm */
const GROUT_MM = 2;
/** šírka zaoblenej hrany glazúry (mm) */
const BEVEL_MM = 2.5;

const lum = (hex: string) => {
  const n = parseInt(hex.replace('#', ''), 16);
  return (0.3 * ((n >> 16) & 255) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255)) / 255;
};
/** škárovačka: pri svetlých dlaždiciach svetlosivá, pri tmavých antracitová (ako sa bežne volí) */
export const groutColor = (tile: string) => (lum(tile) < 0.38 ? '#4F4D4A' : lum(tile) < 0.62 ? '#9E9A92' : '#CFCBC2');

/** pixely škáry a hrany pre formát (min. 1 px škára, aby bola vidno aj pri veľkých formátoch) */
function tileGeom(size: number, sizeY: number) {
  const pxX = TILE_PX / size;
  const pxY = TILE_PX / sizeY;
  return { gx: Math.max(1, GROUT_MM * pxX), gy: Math.max(1, GROUT_MM * pxY), bx: Math.max(1.5, BEVEL_MM * pxX), by: Math.max(1.5, BEVEL_MM * pxY) };
}

/**
 * Glazovaná dlažba / obklad: dlaždice s 2 mm škárou, jemný rozdiel odtieňa medzi kusmi
 * (výrobná šarža), zaoblená hrana glazúry; `size` × `sizeY` = formát v mm.
 * Jedna textúra = 4 × 4 dlaždice; pri podlahe (UV v metroch) sa opakovanie nastaví samo,
 * pri kvádroch obkladu ho nastaví `repeatOnFace`. Reliéf (škáry, hrany, protišmyk) je v `tileNormalMap`.
 */
export function tileTexture(color: string, size: number, sizeY = size, finish: TileFinish = 'mat'): THREE.CanvasTexture {
  const W = TILE_N * TILE_PX;
  const c = document.createElement('canvas');
  c.width = c.height = W;
  const g = c.getContext('2d')!;
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const { gx, gy, bx, by } = tileGeom(size, sizeY);
  g.fillStyle = groutColor(color);
  g.fillRect(0, 0, W, W);
  for (let i = 0; i < TILE_N; i++)
    for (let j = 0; j < TILE_N; j++) {
      const x = i * TILE_PX + gx / 2;
      const y = j * TILE_PX + gy / 2;
      const w = TILE_PX - gx;
      const h = TILE_PX - gy;
      g.fillStyle = color;
      g.fillRect(x, y, w, h);
      // odtieň kusa ±2,5 %
      g.globalAlpha = rnd() * 0.05;
      g.fillStyle = rnd() > 0.5 ? '#ffffff' : '#000000';
      g.fillRect(x, y, w, h);
      // glazúra nie je dokonale rovnomerná: 3 mäkké prechody odtieňa cez veľkú časť dlaždice
      g.save();
      g.beginPath();
      g.rect(x, y, w, h);
      g.clip();
      g.globalAlpha = finish === 'lesk' ? 0.045 : 0.03;
      for (let k = 0; k < 3; k++) {
        const cx = x + rnd() * w;
        const cy = y + rnd() * h;
        const gr = g.createRadialGradient(cx, cy, 0, cx, cy, TILE_PX * (0.35 + rnd() * 0.4));
        const tone = rnd() > 0.5 ? '255,255,255' : '0,0,0';
        gr.addColorStop(0, `rgba(${tone},1)`);
        gr.addColorStop(1, `rgba(${tone},0)`);
        g.fillStyle = gr;
        g.fillRect(x, y, w, h);
      }
      g.restore();
      // zaoblená hrana: glazúra na hrane tenšia a tmavšia
      g.globalAlpha = 0.18;
      g.fillStyle = '#000000';
      g.fillRect(x, y + h - by, w, by);
      g.fillRect(x + w - bx, y, bx, h);
      g.globalAlpha = 0.12;
      g.fillStyle = '#ffffff';
      g.fillRect(x, y, w, by);
      g.fillRect(x, y, bx, h);
      g.globalAlpha = 1;
    }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1000 / (TILE_N * size), 1000 / (TILE_N * sizeY));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

const normalCache = new Map<string, THREE.Texture>();
/**
 * Reliéf dlažby (normal map v rovnakom rozložení ako `tileTexture`): škára je zapustená, hrana
 * glazúry zaoblená, protišmyková dlaždica má zrnitý povrch – svetlo potom chytá škáry a hrany.
 */
export function tileNormalMap(size: number, sizeY = size, finish: TileFinish = 'mat'): THREE.Texture {
  const key = `${size}x${sizeY}:${finish}`;
  const hit = normalCache.get(key);
  if (hit) return hit.clone();
  const W = TILE_N * TILE_PX;
  const { gx, gy, bx, by } = tileGeom(size, sizeY);
  const height = new Float32Array(W * W);
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const grain = finish === 'štruktúra' ? 0.18 : finish === 'mat' ? 0.025 : 0.008;
  for (let y = 0; y < W; y++)
    for (let x = 0; x < W; x++) {
      const u = (x % TILE_PX) - gx / 2;
      const v = (y % TILE_PX) - gy / 2;
      const w = TILE_PX - gx;
      const h = TILE_PX - gy;
      let z: number;
      if (u < 0 || v < 0 || u >= w || v >= h) z = 0;
      else {
        const ex = Math.min(u, w - 1 - u) / bx;
        const ey = Math.min(v, h - 1 - v) / by;
        const e = Math.min(1, ex, ey);
        z = Math.sin((e * Math.PI) / 2) + (rnd() - 0.5) * grain;
      }
      height[y * W + x] = z;
    }
  const c = document.createElement('canvas');
  c.width = c.height = W;
  const g = c.getContext('2d')!;
  const img = g.createImageData(W, W);
  const k = 2.2; // sila reliéfu
  // kladenie: každý kus je naklonený o zlomok stupňa inak – odlesk sa na stene láme po dlaždiciach
  const tilt = Array.from({ length: TILE_N * TILE_N * 2 }, () => (rnd() - 0.5) * (Math.max(size, sizeY) <= 300 ? 0.035 : 0.006));
  for (let y = 0; y < W; y++)
    for (let x = 0; x < W; x++) {
      const hx = height[y * W + ((x + 1) % W)] - height[y * W + ((x - 1 + W) % W)];
      const hy = height[((y + 1) % W) * W + x] - height[((y - 1 + W) % W) * W + x];
      const kus = (Math.floor(y / TILE_PX) * TILE_N + Math.floor(x / TILE_PX)) * 2;
      let nx = -hx * k + tilt[kus];
      let ny = hy * k + tilt[kus + 1];
      const nz = 1;
      const l = Math.hypot(nx, ny, nz);
      nx /= l;
      ny /= l;
      const i = (y * W + x) * 4;
      img.data[i] = (nx * 0.5 + 0.5) * 255;
      img.data[i + 1] = (ny * 0.5 + 0.5) * 255;
      img.data[i + 2] = (nz / l) * 0.5 * 255 + 127.5;
      img.data[i + 3] = 255;
    }
  g.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1000 / (TILE_N * size), 1000 / (TILE_N * sizeY));
  tex.anisotropy = 8;
  normalCache.set(key, tex);
  return tex.clone();
}

/** drsnosť glazúry podľa povrchu */
export const tileRoughness = (finish: TileFinish) => (finish === 'lesk' ? 0.12 : finish === 'mat' ? 0.55 : 0.85);

/** Textúra obkladu na plochu `length` × `height` mm (vlastná kópia s opakovaním). */
export function repeatOnFace(base: THREE.Texture, tile: [number, number], length: number, height: number): THREE.Texture {
  const t = base.clone();
  t.repeat.set(length / (TILE_N * tile[0]), height / (TILE_N * tile[1]));
  t.needsUpdate = true;
  return t;
}
