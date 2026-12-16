import * as THREE from 'three';
import { MarchingCubes } from 'three/examples/jsm/objects/MarchingCubes.js';

/**
 * Organický model psa – čokoládový krátkosrstý stavač so šedivou papuľou (podľa fotiek).
 * Telo je vzdialenostné pole (SDF) z hladko zlúčených kapsúl a elipsoidov, z ktorého marching cubes
 * vypočíta jednu súvislú sieť s farbou po vrcholoch (srsť, šedivá papuľa a obočie, nos, svetlý pásik na hrudi).
 * Súradnice v metroch, počiatok na zemi pod stredom psa, pes hľadí na +z, y hore.
 */
export type DogPose = 'dog-sit' | 'dog-lie';

type V = [number, number, number];
type Sdf = (x: number, y: number, z: number) => number;

// ── primitívy ──
/** kapsula s rôznym polomerom na koncoch (round cone, Quilez) */
function cone(a: V, b: V, r1: number, r2: number): Sdf {
  const bax = b[0] - a[0], bay = b[1] - a[1], baz = b[2] - a[2];
  const l2 = bax * bax + bay * bay + baz * baz;
  const rr = r1 - r2;
  const a2 = l2 - rr * rr;
  const il2 = 1 / l2;
  return (x, y, z) => {
    const pax = x - a[0], pay = y - a[1], paz = z - a[2];
    const yv = pax * bax + pay * bay + paz * baz;
    const zv = yv - l2;
    const cx = pax * l2 - bax * yv, cy = pay * l2 - bay * yv, cz = paz * l2 - baz * yv;
    const x2 = cx * cx + cy * cy + cz * cz;
    const y2 = yv * yv * l2;
    const z2 = zv * zv * l2;
    const k = Math.sign(rr) * rr * rr * x2;
    if (Math.sign(zv) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - r2;
    if (Math.sign(yv) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - r1;
    return (Math.sqrt(x2 * a2 * il2) + yv * rr) * il2 - r1;
  };
}
/** elipsoid (približná vzdialenosť), voliteľne natočený okolo x (sklon) */
function ell(c: V, r: V, pitch = 0): Sdf {
  const cs = Math.cos(pitch), sn = Math.sin(pitch);
  return (x, y, z) => {
    const px = x - c[0];
    let py = y - c[1];
    let pz = z - c[2];
    if (pitch) [py, pz] = [py * cs - pz * sn, py * sn + pz * cs];
    const k0 = Math.hypot(px / r[0], py / r[1], pz / r[2]);
    const k1 = Math.hypot(px / (r[0] * r[0]), py / (r[1] * r[1]), pz / (r[2] * r[2]));
    return k1 === 0 ? -Math.min(...r) : (k0 * (k0 - 1)) / k1;
  };
}
const smin = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
/** hladké zjednotenie skupín (každá skupina má vlastnú mäkkosť spoja) */
function union(parts: { f: Sdf; k: number }[]): Sdf {
  return (x, y, z) => {
    let d = parts[0].f(x, y, z);
    for (let i = 1; i < parts.length; i++) d = smin(d, parts[i].f(x, y, z), parts[i].k);
    return d;
  };
}
/** posun a sklon (okolo x) – hlava a jej farby sú zadané v súradniciach hlavy */
function frame(o: V, pitch: number) {
  const cs = Math.cos(pitch), sn = Math.sin(pitch);
  return (x: number, y: number, z: number): V => {
    const py = y - o[1], pz = z - o[2];
    return [x - o[0], py * cs + pz * sn, -py * sn + pz * cs];
  };
}

// ── hlava (súradnice hlavy: stred lebky, +z dopredu) ──
// stavač: dlhá rovná papuľa (~ dĺžka lebky), výrazný stop, ploché čelo, ovisnuté pery
const NOSE_C: V = [0, 0.006, 0.17];
const headRaw: Sdf = union([
  // lebka s klenutým čelom
  { f: ell([0, 0.012, -0.015], [0.054, 0.058, 0.076]), k: 0 },
  // nadočnicové oblúky – výrazný stop nad papuľou
  ...[-1, 1].map((s) => ({ f: ell([s * 0.03, 0.028, 0.042], [0.021, 0.017, 0.022]), k: 0.025 })),
  // chrbát nosa rovný, nižšie ako čelo; papuľa užšia ako lebka, na konci hranatá
  { f: cone([0, -0.006, 0.06], [0, -0.008, 0.148], 0.029, 0.026), k: 0.03 },
  { f: ell([0, -0.03, 0.1], [0.028, 0.036, 0.066]), k: 0.03 },
  // ovisnuté pery (pri kútikoch nižšie) a spodná čeľusť
  { f: cone([0, -0.056, 0.04], [0, -0.048, 0.15], 0.025, 0.019), k: 0.025 },
  ...[-1, 1].map((s) => ({ f: ell([s * 0.022, -0.058, 0.075], [0.014, 0.022, 0.03]), k: 0.02 })),
  // lícne svaly
  { f: ell([0, -0.016, 0.0], [0.058, 0.046, 0.052]), k: 0.02 },
  // nos (pečeňový, široký, vpredu nad papuľou)
  { f: ell(NOSE_C, [0.025, 0.019, 0.018]), k: 0.01 },
]);
/** hlava o 8 % väčšia (stavač má výraznú hlavu) */
const HS = 1.08;
const head: Sdf = (x, y, z) => headRaw(x / HS, y / HS, z / HS) * HS;
const sm = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** farba hlavy (súradnice hlavy): plynulo šedivá papuľa a brada, šedivé obočie, pečeňový nos */
function headPaint(p: V, out: THREE.Color) {
  const [x, y, z] = [p[0] / HS, p[1] / HS, p[2] / HS];
  out.copy(PALETTE[COAT]);
  // šedivá papuľa: spodok a boky papule a brada, smerom hore k chrbátu nosa tmavne
  const muzzle = sm(0.03, 0.1, z) * sm(0.008, -0.028, y + (Math.abs(x) - 0.018) * 0.4);
  // obočie – malé svetlé škvrny nad očami
  const brow = sm(0.014, 0.006, Math.hypot(Math.abs(x) - 0.03, (y - 0.038) * 1.4, z - 0.05));
  out.lerp(PALETTE[GREY], Math.max(muzzle * 0.85, brow * 0.6));
  // nos
  // pehy – drobné tmavé bodky na šedivej papuli (typické pre stavača)
  if (muzzle > 0.4) {
    const h = Math.sin(Math.floor(x * 420) * 12.9898 + Math.floor(y * 420) * 78.233 + Math.floor(z * 420) * 37.719) * 43758.5453;
    if (h - Math.floor(h) > 0.94) out.lerp(PALETTE[COAT], 0.35);
  }
  out.lerp(PALETTE[NOSE], sm(1.2, 1.0, Math.hypot(x / 0.025, (y - NOSE_C[1]) / 0.019, (z - NOSE_C[2]) / 0.018)));
  // nozdry
  out.lerp(PALETTE[NOSTRIL], sm(0.008, 0.004, Math.hypot(Math.abs(x) - 0.011, y - NOSE_C[1] + 0.002, z - NOSE_C[2] - 0.016)));
}
/** oko a začiatok ucha v súradniciach hlavy (pravá strana, ľavá zrkadlovo) – kreslí `DogMesh` */
/** smer pohľadu oka (pravá strana) */
export const EYE_DIR: V = [0.78, 0.05, 0.62];
export const EYE: V = (() => {
  // oko leží na povrchu hlavy pod obočím a hľadí viac dopredu: od stredu lebky šikmo von, kým nie sme na povrchu
  const d = EYE_DIR;
  const o = [0, 0.012 * HS, 0.03 * HS];
  let t = 0;
  while (t < 0.12 && head(o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t) < 0) t += 0.0005;
  t -= 0.0035;
  return [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t];
})();

// ── farby (index do palety) ──
const COAT = 0;
const GREY = 1;
const NOSE = 2;
const CHEST = 3;
const NOSTRIL = 4;
const PALETTE = ['#3D271E', '#9C928A', '#2E1F1B', '#8C7B70', '#0E0907'].map((h) => new THREE.Color(h));

type Pose = { body: Sdf; headAt: V; headPitch: number; paint: (x: number, y: number, z: number, out: THREE.Color) => void; box: [V, V] };

/** labka: chodidlo a štyri prsty vpredu (hladko spojené) */
const paw = (c: V) => [
  { f: ell([c[0], 0.02, c[2] - 0.008], [0.028, 0.021, 0.036]), k: 0.02 },
  ...[-1.5, -0.5, 0.5, 1.5].map((i) => ({ f: ell([c[0] + i * 0.0135, 0.014, c[2] + 0.03 - Math.abs(i) * 0.006], [0.009, 0.014, 0.014]), k: 0.008 })),
];

/** 4 nohy, labky so šedivými prstami sú cez `paint` */
function sitting(): Pose {
  const headAt: V = [0, 0.77, 0.1];
  const headPitch = 0.08;
  const parts = [
    // zadok na zemi
    { f: ell([0, 0.12, -0.16], [0.092, 0.11, 0.1]), k: 0 },
    // chrbát šikmo od zadku ku kohútiku
    { f: cone([0, 0.2, -0.15], [0, 0.5, -0.01], 0.082, 0.085), k: 0.06 },
    // hlboký úzky hrudník (spodok ~ laket 0.30), vpredu predhrudie
    { f: ell([0, 0.43, 0.05], [0.076, 0.14, 0.1], 0.35), k: 0.05 },
    // brucho vtiahnuté medzi hrudníkom a stehnami
    { f: cone([0, 0.38, -0.01], [0, 0.24, -0.12], 0.066, 0.072), k: 0.05 },
    ...[-1, 1].flatMap((s) => [
      // plece a ramenná kosť (od pleca šikmo dozadu k laktu)
      { f: ell([s * 0.058, 0.46, 0.035], [0.034, 0.09, 0.058], 0.3), k: 0.04 },
      { f: cone([s * 0.056, 0.43, 0.085], [s * 0.056, 0.3, 0.045], 0.038, 0.028), k: 0.035 },
      // predná noha: rovný samostatný stĺpik od laktu k labke
      { f: cone([s * 0.056, 0.3, 0.05], [s * 0.056, 0.045, 0.072], 0.025, 0.018), k: 0.012 },
      ...paw([s * 0.056, 0, 0.098]),
      // stehno: od bedra dopredu ku kolenu, ležiace pozdĺž boku
      { f: cone([s * 0.072, 0.19, -0.15], [s * 0.088, 0.115, 0.0], 0.082, 0.05), k: 0.04 },
      // predkolenie od kolena dozadu k päte na zemi
      { f: cone([s * 0.092, 0.11, -0.005], [s * 0.094, 0.034, -0.175], 0.034, 0.021), k: 0.025 },
      // záprstie ležiace na zemi od päty dopredu k labke
      { f: cone([s * 0.094, 0.026, -0.18], [s * 0.094, 0.02, -0.035], 0.021, 0.017), k: 0.015 },
      ...paw([s * 0.094, 0, -0.012]),
    ]),
    // štíhly krk
    { f: cone([0, 0.52, 0.035], [0, 0.72, 0.09], 0.064, 0.047), k: 0.05 },
    // chvost na zemi
    { f: cone([0, 0.07, -0.24], [0.07, 0.016, -0.44], 0.022, 0.011), k: 0.03 },
  ];
  return {
    body: union(parts),
    headAt,
    headPitch,
    // tenký svetlý pásik na hrudi (ako na fotke)
    paint: (x, y, z, out) => {
      paws(x, y, z, out);
      if (z > 0.1) out.lerp(PALETTE[CHEST], 0.4 * sm(0.006, 0.002, Math.abs(x + Math.sin(y * 40) * 0.003)) * sm(0.3, 0.34, y) * sm(0.48, 0.42, y));
    },
    box: [[-0.2, -0.01, -0.5], [0.2, 0.9, 0.35]],
  };
}

function lying(): Pose {
  // poloha „sfinga“: hlava zdvihnutá, predné nohy vystreté, zadné zložené pod telom
  const headAt: V = [0, 0.27, 0.24];
  const headPitch = 0.15;
  const parts = [
    // hlboký hrudník vpredu
    { f: ell([0, 0.15, 0.04], [0.095, 0.135, 0.13]), k: 0 },
    // vtiahnuté brucho a bedrá
    { f: cone([0, 0.15, -0.06], [0, 0.13, -0.3], 0.085, 0.078), k: 0.05 },
    // panva
    { f: ell([0, 0.14, -0.36], [0.085, 0.1, 0.1]), k: 0.05 },
    ...[-1, 1].flatMap((s) => [
      // stehno po boku: od bedra dopredu ku kolenu
      { f: cone([s * 0.08, 0.13, -0.38], [s * 0.1, 0.09, -0.2], 0.075, 0.05), k: 0.04 },
      // predkolenie od kolena dozadu k päte, záprstie na zemi dopredu k labke
      { f: cone([s * 0.105, 0.075, -0.2], [s * 0.112, 0.03, -0.43], 0.03, 0.02), k: 0.025 },
      { f: cone([s * 0.115, 0.024, -0.44], [s * 0.12, 0.02, -0.28], 0.02, 0.017), k: 0.015 },
      ...paw([s * 0.12, 0, -0.26]),
      // plece a ramenná kosť k laktu na zemi
      { f: cone([s * 0.065, 0.2, 0.08], [s * 0.066, 0.055, 0.1], 0.045, 0.03), k: 0.04 },
      // predlaktie vystreté dopredu po zemi
      { f: cone([s * 0.066, 0.035, 0.1], [s * 0.068, 0.024, 0.31], 0.027, 0.02), k: 0.015 },
      ...paw([s * 0.068, 0, 0.33]),
    ]),
    // krk vztýčený k zdvihnutej hlave
    { f: cone([0, 0.2, 0.04], [0, 0.25, 0.19], 0.062, 0.048), k: 0.05 },
    // chvost na zemi
    { f: cone([0.02, 0.07, -0.45], [0.16, 0.016, -0.64], 0.022, 0.011), k: 0.03 },
  ];
  return { body: union(parts), headAt, headPitch, paint: paws, box: [[-0.22, -0.01, -0.72], [0.22, 0.34, 0.5]] };
}
/** šedivejúce prsty labiek (starší pes) – len jemne */
const paws = (_x: number, y: number, _z: number, out: THREE.Color) => {
  out.copy(PALETTE[COAT]).lerp(PALETTE[GREY], 0.35 * sm(0.03, 0.012, y));
};

/** pole psa: telo + hlava; farba podľa oblasti */
function build(pose: Pose, res: number): { geometry: THREE.BufferGeometry; headAt: V; headPitch: number } {
  const toHead = frame(pose.headAt, pose.headPitch);
  const sdf: Sdf = (x, y, z) => {
    const [hx, hy, hz] = toHead(x, y, z);
    return smin(pose.body(x, y, z), head(hx, hy, hz), 0.045);
  };
  const [lo, hi] = pose.box;
  const c: V = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2];
  const H = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2 + 0.02;
  const mc = new MarchingCubes(res, new THREE.MeshBasicMaterial(), false, true, 300000);
  mc.isolation = 0;
  const half = res / 2;
  const tint = new THREE.Color();
  const cell = (2 * H) / res;
  const at = (i: number) => (i - half) / half;
  // podlaha reže labky naplocho
  const field = (x: number, y: number, z: number) => Math.max(sdf(x, y, z), -y);
  // hrubý prechod (každý 4. bod): ďaleko od povrchu sa jemná mriežka nepočíta (pole je ~ vzdialenosť)
  const S = 4;
  const cr = Math.ceil(res / S) + 1;
  const coarse = new Float32Array(cr * cr * cr);
  for (let k = 0; k < cr; k++)
    for (let j = 0; j < cr; j++)
      for (let i = 0; i < cr; i++)
        coarse[(k * cr + j) * cr + i] = field(c[0] + at(i * S) * H, c[1] + at(j * S) * H, c[2] + at(k * S) * H);
  const far = S * cell * 1.8;
  const band = 2.5 * cell;
  for (let k = 0; k < res; k++) {
    const z = c[2] + at(k) * H;
    const ck = Math.round(k / S);
    for (let j = 0; j < res; j++) {
      const y = c[1] + at(j) * H;
      const cj = Math.round(j / S);
      for (let i = 0; i < res; i++) {
        const q = k * res * res + j * res + i;
        const dc = coarse[(ck * cr + cj) * cr + Math.round(i / S)];
        if (Math.abs(dc) > far) {
          mc.field[q] = -dc;
          continue;
        }
        const x = c[0] + at(i) * H;
        const d = field(x, y, z);
        mc.field[q] = -d;
        if (Math.abs(d) < band) {
          const hp = toHead(x, y, z);
          const inHead = head(hp[0], hp[1], hp[2]) < pose.body(x, y, z);
          if (inHead) headPaint(hp, tint);
          else pose.paint(x, y, z, tint);
          // jemné žíhanie srsti
          const n = 0.94 + 0.06 * Math.sin(x * 90 + Math.sin(z * 70) * 2) * Math.sin(y * 80 + z * 40);
          mc.palette[q * 3] = tint.r * n;
          mc.palette[q * 3 + 1] = tint.g * n;
          mc.palette[q * 3 + 2] = tint.b * n;
        }
      }
    }
  }
  mc.update();
  const n = mc.count;
  const pos = new Float32Array(n * 3);
  const nor = new Float32Array(n * 3);
  const col = new Float32Array(n * 3);
  for (let v = 0; v < n; v++) {
    for (let a = 0; a < 3; a++) pos[v * 3 + a] = c[a] + mc.positionArray[v * 3 + a] * H;
    const nx = mc.normalArray[v * 3], ny = mc.normalArray[v * 3 + 1], nz = mc.normalArray[v * 3 + 2];
    const l = Math.hypot(nx, ny, nz) || 1;
    nor[v * 3] = nx / l;
    nor[v * 3 + 1] = ny / l;
    nor[v * 3 + 2] = nz / l;
    col.set(mc.colorArray!.subarray(v * 3, v * 3 + 3), v * 3);
  }
  mc.geometry.dispose();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeBoundingSphere();
  return { geometry: g, headAt: pose.headAt, headPitch: pose.headPitch };
}

const cache = new Map<DogPose, ReturnType<typeof build>>();
/** sieť psa pre polohu (počíta sa raz, potom z cache) */
export function dogShape(pose: DogPose) {
  let hit = cache.get(pose);
  if (!hit) {
    hit = build(pose === 'dog-sit' ? sitting() : lying(), 128);
    cache.set(pose, hit);
  }
  return hit;
}
