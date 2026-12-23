import * as THREE from 'three';
import type { FixturePart, PartShape } from '../types/model';

/**
 * Skutočné tvary dielov (`FixturePart.shape`): sústružená tyč, sedák s oblým obrysom, ohýbané operadlo
 * a čalúnený vankúš. Geometria je v metroch, stred v strede obálky dielu; osi x = pôdorys x, y = hore,
 * z = −pôdorys y. UV sú v metroch (drevo má vlákna v smere v, manšestr rebrá kolmo na u).
 * Rovnakú geometriu používa živý 3D pohľad aj realistický výpočet.
 */
const MM = 0.001;
const cache = new Map<string, THREE.BufferGeometry>();

export function partGeometry(part: FixturePart): THREE.BufferGeometry {
  const s = part.shape!;
  const key = `${part.w}|${part.d}|${part.h}|${JSON.stringify(s)}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const g = build(part.w, part.d, part.h, s);
  cache.set(key, g);
  // pri ťahaní rozmerov gauča vznikajú stále nové tvary – staršie uvoľniť
  if (cache.size > 400) {
    const [k, old] = cache.entries().next().value!;
    cache.delete(k);
    old.dispose();
  }
  return g;
}

function build(w: number, d: number, h: number, s: PartShape): THREE.BufferGeometry {
  if (s.kind === 'rod') return rod(w, d, h, s);
  if (s.kind === 'pad') return pad(w, d, h, s);
  if (s.kind === 'bend') return bend(w, d, h, s);
  if (s.kind === 'lathe') return lathe(h, s);
  return cushion(w, d, h, s);
}

function lathe(h: number, s: Extract<PartShape, { kind: 'lathe' }>) {
  const g = new THREE.LatheGeometry(s.profile.map(([r, z]) => new THREE.Vector2(Math.max(r, 0.01) * MM, (z - h / 2) * MM)), 56);
  const uv = g.getAttribute('uv') as THREE.BufferAttribute;
  const obvod = 2 * Math.PI * Math.max(...s.profile.map(([r]) => r)) * MM;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * obvod, uv.getY(i) * h * MM);
  return g;
}

type V3 = [number, number, number];

/** pôdorysné mm od rohu dielu → metre od stredu obálky */
const toScene = (w: number, d: number, h: number) => ([x, y, z]: V3): V3 => [(x - w / 2) * MM, (z - h / 2) * MM, -(y - d / 2) * MM];

function rod(w: number, d: number, h: number, s: Extract<PartShape, { kind: 'rod' }>) {
  const at = toScene(w, d, h);
  const a = new THREE.Vector3(...at(s.from));
  const b = new THREE.Vector3(...at(s.to));
  const len = a.distanceTo(b);
  if (s.square) {
    // hranol: každý koniec vodorovný štvorec vo svojom bode
    const g = new THREE.BoxGeometry(1, 1, 1);
    const pos = g.getAttribute('position') as THREE.BufferAttribute;
    const uv = g.getAttribute('uv') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const end = pos.getY(i) > 0 ? { c: b, r: s.r1 * MM } : { c: a, r: s.r0 * MM };
      const side = i < 8 || i >= 16; // bočné steny (nie čelá hore a dole)
      uv.setXY(i, (uv.getX(i) - 0.5) * 2 * end.r, side ? uv.getY(i) * len : (uv.getY(i) - 0.5) * 2 * end.r);
      pos.setXYZ(i, end.c.x + Math.sign(pos.getX(i)) * end.r, end.c.y, end.c.z + Math.sign(pos.getZ(i)) * end.r);
    }
    g.computeVertexNormals();
    // už to nie je kváder podľa parametrov (realistický pohľad by ho nahradil rovným)
    return new THREE.BufferGeometry().copy(g);
  }
  const g = new THREE.CylinderGeometry(s.r1 * MM, s.r0 * MM, len, 16, 1);
  const uv = g.getAttribute('uv') as THREE.BufferAttribute;
  const round = 2 * Math.PI * Math.max(s.r0, s.r1) * MM;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * round, uv.getY(i) * len);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()));
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return g;
}

/**
 * Doska s ľubovoľným oblým obrysom a zaoblenou hranou: prstence od stredovej úsečky po obrys, oblá hrana
 * a rovnako späť. `lift(k)` pridá výšku hornej strany (k = 0 stred … 1 okraj). Súradnice (a, b, c), c = hrúbka.
 */
function slab(outline: [number, number][], core: (p: [number, number]) => [number, number], t: number, edge: number, lift: (k: number) => number, map: (a: number, b: number, c: number) => V3, grainB: boolean) {
  const N = outline.length;
  const E = Math.min(edge, t / 2);
  const rings: { k: number; inset: number; c: number; top: boolean }[] = [];
  const inner = [0, 0.2, 0.4, 0.6, 0.8, 0.92, 1];
  for (const k of inner) rings.push({ k, inset: E, c: t / 2, top: true });
  for (let i = 1; i < 8; i++) {
    const f = (i / 8) * Math.PI;
    const c = Math.cos(f);
    rings.push({ k: 1, inset: E * (1 - Math.sin(f)), c: Math.sign(Math.round(c * 1e6)) * (t / 2 - E) + E * c, top: false });
  }
  for (const k of [...inner].reverse()) rings.push({ k, inset: E, c: -t / 2, top: false });
  const pos: number[] = [];
  const uv: number[] = [];
  for (const r of rings)
    for (const p of outline) {
      const m = core(p);
      const dx = p[0] - m[0];
      const dy = p[1] - m[1];
      const L = Math.hypot(dx, dy) || 1;
      const f = (r.k * Math.max(0, L - r.inset)) / L;
      const a = m[0] + dx * f;
      const b = m[1] + dy * f;
      pos.push(...map(a, b, r.c + (r.top ? lift(r.k) : 0)));
      uv.push(...(grainB ? [a * MM, b * MM] : [b * MM, a * MM]));
    }
  const idx: number[] = [];
  for (let i = 0; i < rings.length - 1; i++)
    for (let j = 0; j < N; j++) {
      const j2 = (j + 1) % N;
      const [p, q, r, s] = [i * N + j, i * N + j2, (i + 1) * N + j, (i + 1) * N + j2];
      idx.push(p, r, q, q, r, s);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function pad(w: number, d: number, h: number, s: Extract<PartShape, { kind: 'pad' }>) {
  const at = toScene(w, d, h);
  const crown = s.crown ?? 0;
  const t = h - Math.max(0, crown);
  const e = 2 / s.n;
  const pw = (v: number) => Math.sign(v) * Math.abs(v) ** e;
  const outline = Array.from({ length: 72 }, (_, i): [number, number] => {
    const f = (i / 72) * 2 * Math.PI;
    const y = (d / 2) * pw(Math.sin(f));
    // zadná strana (−y) užšia
    const k = 1 - (1 - (s.back ?? 1)) * (0.5 - y / d);
    return [(w / 2) * pw(Math.cos(f)) * k, y];
  });
  return slab(outline, () => [0, 0], t, s.edge, (k) => crown * (1 - k * k), (a, b, c) => at([a + w / 2, b + d / 2, c + t / 2]), true);
}

function bend(w: number, d: number, h: number, s: Extract<PartShape, { kind: 'bend' }>) {
  const at = toScene(w, d, h);
  const slope = Math.atan((4 * s.bow) / w);
  const half = w / 2 - (s.t / 2) * Math.sin(slope);
  // tabuľka dĺžky oblúka: rozvinutá doska → poloha na parabole
  const M = 64;
  const len = [0];
  for (let i = 1; i <= M; i++) len.push(len[i - 1] + Math.hypot(half / M, s.bow * ((i / M) ** 2 - ((i - 1) / M) ** 2)));
  const L = len[M];
  const param = (a: number) => {
    const q = Math.min(L, Math.abs(a));
    let i = 1;
    while (i < M && len[i] < q) i++;
    return (Math.sign(a) * (i - 1 + (q - len[i - 1]) / (len[i] - len[i - 1]))) / M;
  };
  const r = Math.min(s.round, h / 2, L);
  const outline: [number, number][] = [];
  const side = (n: number, f: (k: number) => [number, number]) => { for (let i = 0; i < n; i++) outline.push(f(i / n)); };
  const arc = (cx: number, cy: number, from: number) => side(8, (k) => [cx + r * Math.cos(from + (k * Math.PI) / 2), cy + r * Math.sin(from + (k * Math.PI) / 2)]);
  const nx = 28;
  const ny = 6;
  arc(L - r, h / 2 - r, 0);
  side(nx, (k) => [L - r - 2 * (L - r) * k, h / 2]);
  arc(-L + r, h / 2 - r, Math.PI / 2);
  side(ny, (k) => [-L, h / 2 - r - (h - 2 * r) * k]);
  arc(-L + r, -h / 2 + r, Math.PI);
  side(nx, (k) => [-L + r + 2 * (L - r) * k, -h / 2]);
  arc(L - r, -h / 2 + r, 1.5 * Math.PI);
  side(ny, (k) => [L, -h / 2 + r + (h - 2 * r) * k]);
  const cx = Math.max(0, L - h / 2);
  const lean = s.lean ?? 0;
  const map = (a: number, b: number, c: number): V3 => {
    const q = param(a);
    const f = Math.atan((2 * s.bow * q) / half);
    const z = (b + h / 2) / h;
    // c > 0 = predná strana (+y)
    return at([w / 2 + q * half - Math.sin(f) * c, s.t / 2 + s.bow * q * q + Math.cos(f) * c + lean * (1 - z), b + h / 2 - (s.droop ?? 0) * q ** 4]);
  };
  // rozvinutá doska (a, b, c) → orientácia trojuholníkov sa zobrazením obráti
  const g = slab(outline, (p) => [Math.max(-cx, Math.min(cx, p[0])), 0], s.t, s.edge, () => 0, map, false);
  const ix = g.getIndex()!;
  for (let i = 0; i < ix.count; i += 3) {
    const k = ix.getX(i);
    ix.setX(i, ix.getX(i + 1));
    ix.setX(i + 1, k);
  }
  g.computeVertexNormals();
  return g;
}

/** čalúnený diel: oblé hrany, vypuklé plochy, prešitie (švy) a jemné nerovnosti látky; ostáva v obálke dielu */
function cushion(wMm: number, dMm: number, hMm: number, s: Extract<PartShape, { kind: 'cushion' }>) {
  const size = [wMm * MM, hMm * MM, dMm * MM];
  const pol = size.map((q) => q / 2);
  const r = Math.min(s.r * MM, ...pol.map((q) => q * 0.98));
  const crown = (s.crown ?? 6) * MM;
  const count = [s.seams?.x ?? 1, s.seams?.z ?? 1, s.seams?.y ?? 1];
  const depth = (s.depth ?? 5) * MM;
  const sharp = s.sharp ?? 1;
  // deliace čiary plôch: husto v oblej hrane a pri švoch, inde po ~4 cm
  const lines = pol.map((p, axis) => {
    const c = p - r;
    const out = new Set<number>();
    const add = (v: number) => out.add(Math.round(v * 1e5) / 1e5);
    for (let k = 0; k <= 5; k++) {
      const e = c + r * Math.tan((k / 5) * (Math.PI / 4));
      add(e);
      add(-e);
    }
    const n = Math.max(2, Math.ceil((2 * c) / (sharp > 1 ? 0.04 : 0.025)));
    for (let k = 1; k < n; k++) add(-c + (2 * c * k) / n);
    for (let k = 1; k < count[axis]; k++) for (const o of sharp > 1 ? [0, 0.003, 0.007, 0.014] : [0, 0.006, 0.014]) for (const sg of [-1, 1]) add(-p + (2 * p * k) / count[axis] + sg * o);
    return [...out].filter((v) => Math.abs(v) <= p + 1e-6).sort((a, b) => a - b);
  });
  const phase = (size[0] * 31 + size[2] * 17 + size[1] * 7) % 6.28;
  const lean = s.lean ?? 0;
  // horná plocha: rebrá manšestru idú pozdĺž steny, na opierke pozdĺž opierky
  const narrow = size[2] < 0.45 && size[0] > size[2];
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const same = new Map<string, number[]>();
  for (let os = 0; os < 3; os++)
    for (const sg of [1, -1]) {
      const a = (os + 1) % 3;
      const b = (os + 2) % 3;
      const A = lines[a];
      const B = lines[b];
      const base = pos.length / 3;
      for (const pb of B)
        for (const pa of A) {
          const p = [0, 0, 0];
          p[os] = sg * pol[os];
          p[a] = pa;
          p[b] = pb;
          const k = p.map((q) => q.toFixed(5)).join();
          (same.get(k) ?? same.set(k, []).get(k)!).push(pos.length / 3);
          const core = p.map((q, i) => Math.max(-pol[i] + r, Math.min(pol[i] - r, q)));
          const v = p.map((q, i) => q - core[i]);
          const l = Math.hypot(...v) || 1;
          let drop = 0.0012 + crown * Math.max((Math.abs(pa) / pol[a]) ** 3, (Math.abs(pb) / pol[b]) ** 3);
          for (const q of [a, b]) {
            if (count[q] < 2) continue;
            const c = ((p[q] + pol[q]) / (2 * pol[q])) * count[q];
            const near = Math.round(c);
            if (near === 0 || near === count[q]) continue;
            const off = Math.abs(c - near) * 2; // 0 na šve … 1 v strede poľa
            const mm = (Math.abs(c - near) / count[q]) * size[q];
            // úzky šev (sharp > 1) alebo nafúknuté polia (puf)
            drop = Math.max(drop, drop * 0.5 + depth * (sharp > 1 ? Math.exp(-((mm / 0.006) ** 2)) + 0.35 * Math.exp(-mm / 0.03) : 1 - Math.sqrt(1 - (1 - off) ** 2)));
          }
          drop += 0.0009 * (Math.sin(p[0] * 23 + p[1] * 9 + p[2] * 14 + phase) * Math.sin(p[2] * 17 - p[0] * 11 + phase * 2));
          if (s.folds) {
            // voľné záhyby: niekoľko vĺn rôznych smerov, ostrejšie hrebene
            const vlna = (x: number, y: number, z: number, f: number) => 1 - Math.abs(Math.sin(p[0] * x + p[2] * y + p[1] * z + f + 0.9 * Math.sin(p[0] * 3.1 - p[2] * 4.3 + f)));
            drop += s.folds * MM * (1 - (0.45 * vlna(5.1, 7.7, 6, phase) ** 2 + 0.33 * vlna(-8.3, 5.9, 9, phase * 2) ** 3 + 0.22 * vlna(13.7, -11.3, 7, phase * 3) ** 2));
          }
          const q = core.map((c, i) => c + (v[i] / l) * (r - Math.max(0, drop)));
          const zf = (q[1] + pol[1]) / size[1];
          const x = -pol[0] + (q[0] + pol[0]) * (1 - (lean / wMm) * zf);
          pos.push(x, q[1], q[2]);
          if (os === 1) uv.push(...(narrow ? [size[1] + pol[2] - Math.abs(p[2]), p[0]] : [size[1] + pol[0] - p[0], p[2]]));
          else uv.push(p[1] + pol[1], os === 0 ? p[2] : p[0]);
        }
      for (let j = 0; j < B.length - 1; j++)
        for (let i = 0; i < A.length - 1; i++) {
          const q = base + j * A.length + i;
          const [p0, p1, p2, p3] = [q, q + 1, q + A.length, q + A.length + 1];
          if (sg > 0) idx.push(p0, p1, p3, p0, p3, p2);
          else idx.push(p0, p3, p1, p0, p2, p3);
        }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  // plochy majú na hranách vlastné vrcholy (kvôli UV) – normály spriemerovať, aby hrana ostala hladká
  const nrm = g.getAttribute('normal') as THREE.BufferAttribute;
  const sum = new THREE.Vector3();
  const one = new THREE.Vector3();
  for (const ids of same.values()) {
    if (ids.length < 2) continue;
    sum.set(0, 0, 0);
    for (const i of ids) sum.add(one.fromBufferAttribute(nrm, i));
    sum.normalize();
    for (const i of ids) nrm.setXYZ(i, sum.x, sum.y, sum.z);
  }
  return g;
}
