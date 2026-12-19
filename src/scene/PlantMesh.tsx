import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import type { FixturePart, OrganicKind } from '../types/model';

const MM = 1 / 1000;

/* ───────────────────────── náhoda (deterministická podľa polohy dielu) ───────────────────────── */

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const seedOf = (p: FixturePart) => Math.abs(Math.round(p.x * 73856093) ^ Math.round(p.y * 19349663) ^ Math.round(p.z * 83492791) ^ Math.round(p.h * 2654435761));

/* ───────────────────────── tvary listov ───────────────────────── */

type LeafShape = 'oval' | 'heart' | 'lance' | 'blade' | 'paddle' | 'round' | 'small' | 'grass';

/** šírka listu (polovica, ako podiel dĺžky) v mieste t ∈ ⟨0, 1⟩ od stopky po špičku */
const WIDTH: Record<LeafShape, (t: number) => number> = {
  oval: (t) => 0.3 * Math.pow(Math.sin(Math.PI * t), 0.8),
  heart: (t) => 0.42 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.85 + 0.15)), 0.75),
  lance: (t) => 0.11 * Math.pow(Math.sin(Math.PI * t), 0.7),
  blade: (t) => 0.075 * Math.pow(1 - Math.pow(t, 3), 0.8) * Math.min(1, 0.6 + t * 4),
  paddle: (t) => 0.2 * Math.pow(Math.sin(Math.PI * t), 0.55),
  round: (t) => 0.46 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.1)), 0.55),
  small: (t) => 0.16 * Math.sin(Math.PI * t),
  grass: (t) => 0.035 * (1 - t * 0.85),
};
/** ohnutie listu: priečne do „V“ (stredová žila) a pozdĺžne dozadu */
const BEND: Record<LeafShape, { fold: number; curl: number }> = {
  oval: { fold: 0.22, curl: 0.18 },
  heart: { fold: 0.18, curl: 0.22 },
  lance: { fold: 0.3, curl: 0.25 },
  blade: { fold: 0.35, curl: 0.04 },
  paddle: { fold: 0.2, curl: 0.12 },
  round: { fold: 0.14, curl: 0.2 },
  small: { fold: 0.2, curl: 0.15 },
  grass: { fold: 0.1, curl: 0.3 },
};

const leafCache = new Map<LeafShape, THREE.BufferGeometry>();
/** list dĺžky 1 pozdĺž +Y, šírka v X, líce smeruje na +Z */
function leafGeometry(shape: LeafShape): THREE.BufferGeometry {
  const hit = leafCache.get(shape);
  if (hit) return hit;
  const L = 10;
  const S = 4;
  const pos: number[] = [];
  const idx: number[] = [];
  const { fold, curl } = BEND[shape];
  for (let i = 0; i <= L; i++) {
    const t = i / L;
    const w = WIDTH[shape](t);
    for (let j = 0; j <= S; j++) {
      const s = (j / S) * 2 - 1;
      const x = s * w;
      pos.push(x, t - curl * 0.35 * t * t, fold * Math.abs(x) - curl * t * t);
    }
  }
  for (let i = 0; i < L; i++)
    for (let j = 0; j < S; j++) {
      const a = i * (S + 1) + j;
      const b = a + S + 1;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  leafCache.set(shape, g);
  return g;
}

/** stonka: valec polomeru 1 a výšky 1 so spodkom v počiatku */
const stemGeometry = (() => {
  const g = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true);
  g.translate(0, 0.5, 0);
  return g;
})();

/* ───────────────────────── skladanie inštancií ───────────────────────── */

const Y = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** natočenie: os listu do `dir`, líce čo najviac k `face` */
function leafQuat(dir: THREE.Vector3, face: THREE.Vector3) {
  const q = new THREE.Quaternion().setFromUnitVectors(Y, dir);
  const z = Z.clone().applyQuaternion(q);
  const w = face.clone().sub(dir.clone().multiplyScalar(face.dot(dir)));
  if (w.lengthSq() < 1e-8) return q;
  w.normalize();
  let ang = Math.acos(THREE.MathUtils.clamp(z.dot(w), -1, 1));
  if (new THREE.Vector3().crossVectors(z, w).dot(dir) < 0) ang = -ang;
  return new THREE.Quaternion().setFromAxisAngle(dir, ang).multiply(q);
}

class Plant {
  leaves = new Map<LeafShape, { m: THREE.Matrix4; c: THREE.Color }[]>();
  stems: { m: THREE.Matrix4; c: THREE.Color }[] = [];
  private base: THREE.Color;
  r: () => number;
  constructor(base: THREE.Color, r: () => number) {
    this.base = base;
    this.r = r;
  }
  /** odtieň listu: jemné odchýlky, časť listov tmavšia (staršie) alebo svetlejšia (mladé) */
  tint(dark = 0) {
    const c = this.base.clone();
    const k = this.r();
    c.offsetHSL((this.r() - 0.5) * 0.03, (this.r() - 0.5) * 0.12, (this.r() - 0.5) * 0.12 - dark + (k > 0.85 ? 0.06 : k < 0.25 ? -0.06 : 0));
    return c;
  }
  leaf(shape: LeafShape, at: THREE.Vector3, dir: THREE.Vector3, face: THREE.Vector3, len: number, widthScale = 1, color?: THREE.Color) {
    const q = leafQuat(dir.clone().normalize(), face.clone().normalize());
    const m = new THREE.Matrix4().compose(at, q, V(len * widthScale, len, len));
    const list = this.leaves.get(shape) ?? [];
    list.push({ m, c: color ?? this.tint() });
    this.leaves.set(shape, list);
  }
  stem(a: THREE.Vector3, b: THREE.Vector3, radius: number, color?: THREE.Color) {
    const d = b.clone().sub(a);
    const len = d.length();
    if (len < 1e-5) return;
    const q = new THREE.Quaternion().setFromUnitVectors(Y, d.normalize());
    this.stems.push({ m: new THREE.Matrix4().compose(a, q, V(radius, len, radius)), c: color ?? this.tint(0.08) });
  }
  /** krivka ako rad stoniek; vráti body */
  curve(pts: THREE.Vector3[], radius: number, color?: THREE.Color) {
    for (let i = 1; i < pts.length; i++) this.stem(pts[i - 1], pts[i], radius, color);
    return pts;
  }
  /** listy v kopuli: stred (0, cy, 0), polomery rx/rz vodorovne, ry hore, od výšky y0 */
  dome(shape: LeafShape, n: number, cy: number, rx: number, ry: number, rz: number, len: number, opts: { y0?: number; down?: number; widthScale?: number } = {}) {
    const r = this.r;
    const y0 = opts.y0 ?? -Infinity;
    for (let i = 0; i < n; i++) {
      const th = r() * Math.PI * 2;
      // viac listov hore a po bokoch, menej dole
      const ph = Math.acos(1 - r() * (1 + (opts.down ?? 0.35)));
      const rr = 0.55 + 0.45 * Math.sqrt(r());
      const out = V(Math.sin(ph) * Math.cos(th), Math.cos(ph), Math.sin(ph) * Math.sin(th));
      const at = V(out.x * (rx - len * 0.45) * rr, Math.max(y0, cy + out.y * (ry - len * 0.45) * rr), out.z * (rz - len * 0.45) * rr);
      const dir = out.clone().add(V((r() - 0.5) * 0.7, 0.5 + r() * 0.4, (r() - 0.5) * 0.7)).normalize();
      const face = V(out.x * 0.4, 1, out.z * 0.4);
      this.leaf(shape, at, dir, face, len * (0.75 + r() * 0.5), opts.widthScale, this.tint(r() < 0.3 ? 0.06 : 0));
    }
  }
}

/* ───────────────────────── druhy rastlín ───────────────────────── */

/** w, d, h v metroch; počiatok = stred spodku obrysu; x = pôdorys x, y = hore, z = −pôdorys y */
function grow(kind: Exclude<OrganicKind, 'pot' | 'cactus'>, P: Plant, w: number, d: number, h: number) {
  const r = P.r;
  const R = Math.min(w, d) / 2;
  const rx = w / 2;
  const rz = d / 2;
  switch (kind) {
    case 'bush': {
      const len = THREE.MathUtils.clamp(Math.min(2 * R, h) * 0.34, 0.03, 0.12);
      const n = Math.round(THREE.MathUtils.clamp((rx * rz * h * 4) / (len * len * len) * 0.6, 90, 320));
      // stonky zo stredu, listy v plnej kopuli (aj po bokoch a mierne dolu cez okraj kvetináča)
      for (let i = 0; i < 7; i++) {
        const th = r() * Math.PI * 2;
        P.stem(V(0, 0, 0), V(Math.cos(th) * rx * 0.5, h * (0.35 + r() * 0.3), -Math.sin(th) * rz * 0.5), 0.0025);
      }
      P.dome('oval', n, h * 0.38, rx, h * 0.62, rz, len, { y0: len * 0.15, down: 0.75 });
      break;
    }
    case 'sword': {
      const n = 10 + Math.floor(r() * 5);
      for (let i = 0; i < n; i++) {
        const th = (i / n) * Math.PI * 2 + r() * 0.5;
        const lean = 0.04 + r() * 0.26;
        const len = h * (0.62 + r() * 0.38);
        const dir = V(Math.cos(th) * lean, 1, -Math.sin(th) * lean).normalize();
        // aby špička nevyšla z obrysu
        const reach = Math.min(1, (R * 0.9) / Math.max(0.001, len * Math.sin(Math.acos(dir.y)) + R * 0.3));
        const at = V(Math.cos(th) * R * 0.3 * r(), 0, -Math.sin(th) * R * 0.3 * r());
        const face = V(Math.cos(th + Math.PI / 2 + (r() - 0.5)), 0, -Math.sin(th + Math.PI / 2 + (r() - 0.5)));
        P.leaf('blade', at, V(dir.x * reach, dir.y, dir.z * reach), face, len, 1.1 + r() * 0.5, P.tint(i % 3 === 0 ? 0.08 : i % 3 === 1 ? -0.03 : 0));
      }
      break;
    }
    case 'trailing':
    case 'vine': {
      const tuft = kind === 'trailing' ? Math.min(h * 0.4, R * 0.75) : 0;
      const top = h - tuft;
      const len = THREE.MathUtils.clamp(R * 0.32, 0.03, 0.06);
      if (tuft > 0) P.dome('heart', Math.round(THREE.MathUtils.clamp((rx * rz) / (len * len) * 2.2, 25, 120)), top + tuft * 0.15, rx * 0.95, tuft * 0.85, rz * 0.95, len, { y0: top, down: 0.1 });
      const strands = kind === 'trailing' ? 4 + Math.floor(r() * 3) : 2 + Math.floor(r() * 2);
      for (let i = 0; i < strands; i++) {
        const th = (i / strands) * Math.PI * 2 + r() * 0.8;
        const r0 = kind === 'trailing' ? R * 0.55 : R * 0.3 * r();
        const drop = top * (0.45 + r() * 0.55);
        const out = kind === 'trailing' ? Math.min(R * 0.4, rx - r0, rz - r0) : 0;
        const pts: THREE.Vector3[] = [];
        const steps = Math.max(4, Math.round(drop / 0.05));
        for (let k = 0; k <= steps; k++) {
          const t = k / steps;
          const rad = r0 + out * Math.sin(Math.min(1, t * 3) * (Math.PI / 2));
          const wob = Math.sin(t * 9 + i) * Math.min(0.015, R * 0.08);
          pts.push(V(Math.cos(th) * rad + wob, top + tuft * 0.1 - drop * t, -Math.sin(th) * rad + wob));
        }
        P.curve(pts, 0.0018);
        pts.forEach((p, k) => {
          if (k === 0) return;
          const side = k % 2 ? 1 : -1;
          const outward = V(Math.cos(th), 0, -Math.sin(th));
          const tang = V(-Math.sin(th), 0, -Math.cos(th)).multiplyScalar(side);
          const dir = outward.clone().multiplyScalar(0.6).add(tang).add(V(0, 0.35 - r() * 0.5, 0)).normalize();
          P.leaf('heart', p, dir, outward.clone().add(V(0, 0.4, 0)), len * (0.6 + 0.4 * (1 - k / pts.length)) * (0.8 + r() * 0.4));
        });
      }
      break;
    }
    case 'climber': {
      // tenká rovina (mriežka): stonky sa vinú nahor, listy ležia v rovine
      const thinX = w < d;
      const span = thinX ? d : w;
      const n = Math.max(3, Math.round(span / 0.14));
      const len = 0.05;
      for (let i = 0; i < n; i++) {
        const u0 = -span / 2 + (span * (i + 0.5)) / n;
        const hTop = h * (0.55 + r() * 0.45);
        const pts: THREE.Vector3[] = [];
        const steps = Math.round(hTop / 0.06);
        for (let k = 0; k <= steps; k++) {
          const t = k / steps;
          const u = THREE.MathUtils.clamp(u0 + Math.sin(t * 7 + i * 2) * 0.05, -span / 2 + 0.03, span / 2 - 0.03);
          pts.push(thinX ? V(0, t * hTop, -u) : V(u, t * hTop, 0));
        }
        P.curve(pts, 0.0025);
        pts.forEach((p, k) => {
          if (k === 0 || r() < 0.15) return;
          const side = k % 2 ? 1 : -1;
          const across = thinX ? V(0, 0, side) : V(side, 0, 0);
          const normal = thinX ? V(side * 0.2 + (r() < 0.5 ? 1 : -1), 0, 0) : V(0, 0, r() < 0.5 ? 1 : -1);
          const off = (thinX ? w : d) * 0.3 * (r() - 0.5);
          const at = p.clone().add(thinX ? V(off, 0, 0) : V(0, 0, off));
          P.leaf('heart', at, across.clone().add(V(0, 0.6, 0)).normalize(), normal, len * (0.7 + r() * 0.6));
        });
      }
      break;
    }
    case 'grass': {
      const n = Math.round(THREE.MathUtils.clamp(w * d * 3000, 8, 40));
      for (let i = 0; i < n; i++) {
        const at = V((r() - 0.5) * w * 0.8, 0, (r() - 0.5) * d * 0.8);
        const dir = V((r() - 0.5) * 0.25, 1, (r() - 0.5) * 0.25).normalize();
        P.leaf('grass', at, dir, V(r() - 0.5, 0, r() - 0.5), h * (0.6 + r() * 0.4), 1 + r());
      }
      break;
    }
    case 'monstera':
    case 'paddle': {
      const n = kind === 'monstera' ? 7 + Math.floor(r() * 3) : 6 + Math.floor(r() * 3);
      for (let i = 0; i < n; i++) {
        const th = (i / n) * Math.PI * 2 + r() * 0.6;
        const leafLen = kind === 'monstera' ? Math.min(R * 0.75, h * 0.38) * (0.75 + r() * 0.35) : h * (0.3 + r() * 0.08);
        const tipH = kind === 'monstera' ? h * (0.45 + r() * 0.4) : h * (0.5 + r() * 0.22);
        const out = (kind === 'monstera' ? R - leafLen * 0.55 : R * 0.6) * (0.55 + r() * 0.45);
        const end = V(Math.cos(th) * out, tipH, -Math.sin(th) * out);
        const mid = V(Math.cos(th) * out * 0.35, tipH * 0.6, -Math.sin(th) * out * 0.35);
        P.curve([V(0, 0, 0), mid, end], kind === 'monstera' ? 0.006 : 0.008);
        const outward = V(Math.cos(th), 0, -Math.sin(th));
        const dir = kind === 'monstera' ? outward.clone().add(V(0, 0.35, 0)).normalize() : outward.clone().multiplyScalar(0.35).add(V(0, 1, 0)).normalize();
        const face = kind === 'monstera' ? V(0, 1, 0).add(outward.clone().multiplyScalar(0.3)) : outward.clone().applyAxisAngle(Y, Math.PI / 2);
        P.leaf(kind === 'monstera' ? 'round' : 'paddle', end, dir, face, leafLen, 1, P.tint(i % 2 ? 0.05 : 0));
      }
      break;
    }
    case 'zz': {
      const n = 6 + Math.floor(r() * 3);
      for (let i = 0; i < n; i++) {
        const th = (i / n) * Math.PI * 2 + r() * 0.5;
        const len = h * (0.7 + r() * 0.3);
        const lean = (R * (0.5 + r() * 0.4)) / len;
        const dir = V(Math.cos(th) * lean, 1, -Math.sin(th) * lean).normalize();
        const pts = [0, 0.33, 0.66, 1].map((t) => dir.clone().multiplyScalar(len * t).add(V(0, 0, 0)));
        P.curve(pts, 0.005);
        const outward = V(Math.cos(th), 0, -Math.sin(th));
        for (let k = 0; k < 7; k++) {
          const t = 0.3 + k * 0.1;
          const at = dir.clone().multiplyScalar(len * t);
          for (const s of [-1, 1]) {
            const side = outward.clone().applyAxisAngle(Y, (s * Math.PI) / 2);
            P.leaf('oval', at, side.clone().add(dir.clone().multiplyScalar(0.8)).normalize(), outward.clone().add(V(0, 0.6, 0)), Math.min(0.08, R * 0.3) * (1 - k * 0.05), 1.2, P.tint(0.04));
          }
        }
      }
      break;
    }
    case 'palm': {
      const n = 8 + Math.floor(r() * 3);
      const trunkTop = h * 0.45;
      P.curve([V(0, 0, 0), V(0, trunkTop, 0)], 0.012);
      for (let i = 0; i < n; i++) {
        const th = (i / n) * Math.PI * 2 + r() * 0.4;
        const outward = V(Math.cos(th), 0, -Math.sin(th));
        const reach = R * (0.75 + r() * 0.2);
        const rise = h - trunkTop;
        const pts: THREE.Vector3[] = [];
        for (let k = 0; k <= 8; k++) {
          const t = k / 8;
          pts.push(outward.clone().multiplyScalar(reach * t).add(V(0, trunkTop * (0.7 + r() * 0.05) + rise * (Math.sin(t * Math.PI * 0.85) * 0.95 - t * 0.25), 0)));
        }
        P.curve(pts, 0.0035);
        for (let k = 2; k < pts.length; k++) {
          const tang = pts[k].clone().sub(pts[k - 1]).normalize();
          for (const s of [-1, 1]) {
            const side = new THREE.Vector3().crossVectors(tang, Y).normalize().multiplyScalar(s);
            const dir = side.clone().add(tang.clone().multiplyScalar(0.5)).add(V(0, -0.45, 0)).normalize();
            P.leaf('lance', pts[k], dir, V(0, 1, 0), reach * 0.38 * (1 - k * 0.06), 1);
          }
        }
      }
      break;
    }
    case 'ficus':
    case 'olive': {
      const trunk = new THREE.Color(kind === 'olive' ? '#7A6A55' : '#6B4E36');
      const crownY = h * (kind === 'olive' ? 0.62 : 0.6);
      const pts = [V(0, 0, 0), V(R * 0.06, h * 0.25, 0), V(-R * 0.05, h * 0.45, R * 0.04), V(0, crownY, 0)];
      P.curve(pts, kind === 'olive' ? 0.016 : 0.014, trunk);
      // větve
      for (let i = 0; i < 5; i++) {
        const th = r() * Math.PI * 2;
        P.stem(V(0, crownY - h * 0.05, 0), V(Math.cos(th) * R * 0.45, crownY + h * 0.12 * r(), -Math.sin(th) * R * 0.45), 0.006, trunk);
      }
      const cy = crownY + (h - crownY) * 0.45;
      if (kind === 'olive') P.dome('small', 420, cy, rx, (h - crownY) * 0.95, rz, Math.min(0.06, R * 0.18), { down: 0.9 });
      else P.dome('oval', 70, cy, rx, (h - crownY) * 0.9, rz, Math.min(0.2, R * 0.45), { down: 0.8, widthScale: 1.25 });
      break;
    }
  }
}

/* ───────────────────────── komponenty ───────────────────────── */

function useInstanced(plant: Plant | null, roughness: number) {
  const meshes = useMemo(() => {
    if (!plant) return [];
    const out: THREE.InstancedMesh[] = [];
    const leafMat = new THREE.MeshStandardMaterial({ roughness: Math.min(roughness, 0.62), side: THREE.DoubleSide });
    for (const [shape, list] of plant.leaves) {
      const im = new THREE.InstancedMesh(leafGeometry(shape), leafMat, list.length);
      list.forEach((l, i) => {
        im.setMatrixAt(i, l.m);
        im.setColorAt(i, l.c);
      });
      im.castShadow = true;
      im.receiveShadow = true;
      out.push(im);
    }
    if (plant.stems.length) {
      const sm = new THREE.InstancedMesh(stemGeometry, new THREE.MeshStandardMaterial({ roughness: 0.8 }), plant.stems.length);
      plant.stems.forEach((s, i) => {
        sm.setMatrixAt(i, s.m);
        sm.setColorAt(i, s.c);
      });
      sm.castShadow = true;
      out.push(sm);
    }
    out.forEach((m) => m.computeBoundingSphere());
    return out;
  }, [plant, roughness]);
  useEffect(
    () => () =>
      meshes.forEach((m) => {
        (m.material as THREE.Material).dispose();
        m.dispose();
      }),
    [meshes],
  );
  return meshes;
}

/** kvetináč: sústružený profil (zúžený spodok, okraj) a zemina */
function Pot({ w, d, h, color, roughness }: { w: number; d: number; h: number; color: string; roughness: number }) {
  const geo = useMemo(() => {
    const rt = Math.min(w, d) / 2;
    const rb = rt * 0.76;
    const lip = Math.min(0.012, h * 0.08);
    const pts = [
      [0, 0],
      [rb * 0.96, 0],
      [rb, h * 0.03],
      [rt * 0.96, h - lip * 1.6],
      [rt, h - lip * 1.4],
      [rt, h],
      [rt * 0.9, h],
      [rt * 0.88, h - lip * 2],
      [0, h - lip * 2],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    return new THREE.LatheGeometry(pts, 48);
  }, [w, d, h]);
  useEffect(() => () => geo.dispose(), [geo]);
  const rt = Math.min(w, d) / 2;
  return (
    <>
      <mesh geometry={geo} castShadow receiveShadow>
        <meshStandardMaterial color={color} roughness={roughness} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, h - Math.min(0.012, h * 0.08) * 2.6, 0]} rotation-x={-Math.PI / 2} receiveShadow>
        <circleGeometry args={[rt * 0.88, 32]} />
        <meshStandardMaterial color="#4A3626" roughness={1} />
      </mesh>
    </>
  );
}

/** kaktus: rebrovaný stĺp so zaobleným vrchom a jedno rameno */
function Cactus({ w, d, h, color }: { w: number; d: number; h: number; color: string }) {
  const geo = useMemo(() => {
    const g = new THREE.CylinderGeometry(1, 1, 1, 48, 16);
    const p = g.attributes.position as THREE.BufferAttribute;
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const t = v.y + 0.5;
      const dome = t > 0.8 ? Math.sqrt(Math.max(0, 1 - ((t - 0.8) / 0.2) ** 2)) : 1;
      const rib = 1 + 0.08 * Math.cos(Math.atan2(v.z, v.x) * 10);
      const k = dome * rib;
      p.setXYZ(i, v.x * k, t, v.z * k);
    }
    g.computeVertexNormals();
    return g;
  }, []);
  useEffect(() => () => geo.dispose(), [geo]);
  const R = Math.min(w, d) / 2;
  const main = R * 0.55;
  return (
    <>
      <mesh geometry={geo} position={[-R * 0.2, 0, 0]} scale={[main, h, main]} castShadow receiveShadow>
        <meshStandardMaterial color={color} roughness={0.7} />
      </mesh>
      <mesh geometry={geo} position={[R * 0.55, h * 0.35, 0]} scale={[main * 0.55, h * 0.4, main * 0.55]} castShadow>
        <meshStandardMaterial color={color} roughness={0.7} />
      </mesh>
      <mesh position={[R * 0.25, h * 0.4, 0]} rotation-z={Math.PI / 2} scale={[main * 0.4, R * 0.55, main * 0.4]} castShadow>
        <cylinderGeometry args={[1, 1, 1, 16]} />
        <meshStandardMaterial color={color} roughness={0.7} />
      </mesh>
    </>
  );
}

function Foliage({ part, kind, color, roughness, w, d, h }: { part: FixturePart; kind: Exclude<OrganicKind, 'pot' | 'cactus'>; color: string; roughness: number; w: number; d: number; h: number }) {
  const plant = useMemo(() => {
    const P = new Plant(new THREE.Color(color), rng(seedOf(part)));
    grow(kind, P, w, d, h);
    return P;
  }, [part, kind, color, w, d, h]);
  const meshes = useInstanced(plant, roughness);
  return (
    <>
      {meshes.map((m) => (
        <primitive key={m.uuid} object={m} />
      ))}
    </>
  );
}

/**
 * Organický diel (kvetináč, rastlina, kaktus) v obryse dielu. Rastliny sú inštancované listy
 * s náhodou podľa polohy – rovnaký diel vyzerá vždy rovnako.
 */
export function OrganicPart({ part, color, roughness }: { part: FixturePart; color: string; roughness: number }) {
  const w = part.w * MM;
  const d = part.d * MM;
  const h = part.h * MM;
  const kind = part.organic!;
  return (
    <group position={[(part.x + part.w / 2) * MM, part.z * MM, -(part.y + part.d / 2) * MM]}>
      {kind === 'pot' ? (
        <Pot w={w} d={d} h={h} color={color} roughness={roughness} />
      ) : kind === 'cactus' ? (
        <Cactus w={w} d={d} h={h} color={color} />
      ) : (
        <Foliage part={part} kind={kind} color={color} roughness={roughness} w={w} d={d} h={h} />
      )}
    </group>
  );
}
