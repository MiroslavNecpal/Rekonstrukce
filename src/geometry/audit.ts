import { placedParts } from './yaw';
import type { Building, ViewState } from '../types/model';
import { isVisibleIn } from '../types/model';
import { doorFrame, openingTrim, openingsOf, panesOf, wallToBoxes, type WallBox } from './walls';
import { cladding } from './cladding';

/** Osovo zarovnaný kváder v mm (x, y = pôdorys, z = výška). */
export type AABB = { id: string; kind: 'wall' | 'trim' | 'pane' | 'fixture' | 'clad'; mat: string; fk?: string; /** pohyblivé čelo (dvierka, šuplík, veko) */ mover?: boolean; /** okrúhly diel (kruh vpísaný do x0–x1 × y0–y1) */ round?: boolean; x0: number; x1: number; y0: number; y1: number; z0: number; z1: number };

function fromWallBox(b: WallBox, kind: AABB['kind'], mat: string): AABB {
  const [px, py, pz] = b.position.map((v) => v * 1000);
  const [l, h, t] = b.size.map((v) => v * 1000);
  const rot = Math.abs(Math.sin(b.rotationY)) > 0.5; // stena pozdĺž Y
  const sx = rot ? t : l;
  const sy = rot ? l : t;
  const cy = -pz; // three.js z = −y pôdorysu
  return { id: b.id, kind, mat, x0: px - sx / 2, x1: px + sx / 2, y0: cy - sy / 2, y1: cy + sy / 2, z0: py - h / 2, z1: py + h / 2 };
}

/** Všetky kvádre, ktoré 3D scéna v danom stave vykreslí. */
export function sceneBoxes(building: Building, state: ViewState): AABB[] {
  const walls = building.walls.filter((w) => isVisibleIn(w.status, state));
  const outlines = building.rooms.map((r) => r.outline);
  const out: AABB[] = [];
  for (const w of walls) {
    const ops = openingsOf(w, building.openings, state);
    for (const b of wallToBoxes(w, ops, building.ceilingHeight)) out.push(fromWallBox(b, 'wall', `wall-${w.status}`));
    for (const o of ops) for (const b of openingTrim(w, o, outlines)) out.push(fromWallBox(b, 'trim', 'frame'));
    for (const o of ops) for (const b of doorFrame(w, o)) out.push(fromWallBox(b, 'trim', 'door-frame'));
    for (const b of panesOf(w, ops)) out.push(fromWallBox(b, 'pane', 'glass'));
  }
  for (const f of building.fixtures ?? []) {
    if (!f.states.includes(state)) continue;
    placedParts(f).forEach((p, i) => out.push({ id: `${f.id}#${i}`, kind: 'fixture', mat: p.mat, fk: f.kind, mover: !!(p.swing || p.slide || p.lift || p.tilt || p.arc || p.pivot), round: isDisk(p), x0: p.x, x1: p.x + p.w, y0: p.y, y1: p.y + p.d, z0: p.z, z1: p.z + p.h }));
  }
  if (state === 'new') {
    for (const c of cladding(building)) out.push({ id: c.id, kind: 'clad', mat: c.surface, x0: c.x, x1: c.x + c.w, y0: c.y, y1: c.y + c.d, z0: c.z, z1: c.z + c.h });
  }
  return out;
}

/** diel je kruh alebo ovál (stadión): všetky rohy zaoblené na polovicu kratšej strany */
const isDisk = (p: { w: number; d: number; r?: Partial<Record<string, number>> }) =>
  !!p.r && (['nw', 'ne', 'sw', 'se'] as const).every((k) => (p.r![k] ?? 0) >= Math.min(p.w, p.d) / 2 - 1);

/** prekryv obálok v pôdoryse naozaj zasahuje do okrúhleho dielu (nie iba do rohu jeho obálky) */
function touchesDisk(disk: AABB, other: AABB, min: number): boolean {
  const w = disk.x1 - disk.x0;
  const d = disk.y1 - disk.y0;
  const r = Math.min(w, d) / 2;
  // os stadióna (pri kruhu bod) a vzdialenosť od nej k prekryvu obálok
  const ax0 = disk.x0 + r;
  const ax1 = disk.x1 - r;
  const ay0 = disk.y0 + r;
  const ay1 = disk.y1 - r;
  const x0 = Math.max(disk.x0, other.x0);
  const x1 = Math.min(disk.x1, other.x1);
  const y0 = Math.max(disk.y0, other.y0);
  const y1 = Math.min(disk.y1, other.y1);
  const dx = Math.max(0, x0 - ax1, ax0 - x1);
  const dy = Math.max(0, y0 - ay1, ay0 - y1);
  return Math.hypot(dx, dy) < r - min;
}

const AX = [
  ['x0', 'x1', 'y', 'z'],
  ['y0', 'y1', 'x', 'z'],
  ['z0', 'z1', 'x', 'y'],
] as const;

const span = (a: AABB, ax: 'x' | 'y' | 'z'): [number, number] => [a[`${ax}0`], a[`${ax}1`]];
const ov = (a: [number, number], b: [number, number]) => Math.min(a[1], b[1]) - Math.max(a[0], b[0]);
const inside = (p: { x: number; y: number; z: number }, b: AABB) =>
  p.x > b.x0 && p.x < b.x1 && p.y > b.y0 && p.y < b.y1 && p.z > b.z0 && p.z < b.z1;

export type Finding = { type: 'z-fighting' | 'štrbina' | 'nedorovnané' | 'prerastanie'; a: string; b: string; detail: string };

/**
 * Audit povrchov a hrán: blikanie (dve viditeľné plochy v jednej rovine s prekryvom),
 * štrbiny medzi stenami 1–30 mm, nábytok 1–15 mm od steny, prerastanie nábytku.
 */
export function auditScene(building: Building, state: ViewState): Finding[] {
  const boxes = sceneBoxes(building, state).filter((b) => b.kind !== 'pane');
  const findings: Finding[] = [];
  const occluded = (p: { x: number; y: number; z: number }, skip: AABB[]) => boxes.some((b) => !skip.includes(b) && inside(p, b));

  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i];
      const b = boxes[j];
      if (a.id.split('#')[0] === b.id.split('#')[0] && a.kind === 'fixture') continue; // diely jedného kusu
      for (const [lo, hi, u, v] of AX) {
        const ou = ov(span(a, u), span(b, u));
        const ovv = ov(span(a, v), span(b, v));
        if (ou <= 1 || ovv <= 1) continue;
        // 1) koplanárne plochy rovnakej orientácie
        // rovnaký materiál v jednej rovine sa vykreslí rovnako – neblikne
        for (const side of (a.mat === b.mat ? [] : [lo, hi]) as ('x0' | 'x1' | 'y0' | 'y1' | 'z0' | 'z1')[]) {
          if (Math.abs(a[side] - b[side]) > 0.5) continue;
          const sign = side === lo ? -1 : 1;
          const mu = (Math.max(span(a, u)[0], span(b, u)[0]) + Math.min(span(a, u)[1], span(b, u)[1])) / 2;
          const mv = (Math.max(span(a, v)[0], span(b, v)[0]) + Math.min(span(a, v)[1], span(b, v)[1])) / 2;
          const axis = lo[0] as 'x' | 'y' | 'z';
          const p = { x: 0, y: 0, z: 0, [axis]: a[side] + sign * 0.5, [u]: mu, [v]: mv } as { x: number; y: number; z: number };
          if (axis === 'z' && side === lo && a[side] <= 0.5) continue; // spodok na podlahe
          if (!occluded(p, [a, b])) findings.push({ type: 'z-fighting', a: a.id, b: b.id, detail: `${side}=${a[side]} (${Math.round(ou)}×${Math.round(ovv)} mm)` });
        }
        // 2) medzery
        const axis = lo[0] as 'x' | 'y' | 'z';
        const gap = Math.max(a[lo] - b[hi], b[lo] - a[hi]);
        // medzera, ktorú vypĺňa iný prvok (obklad, doplnková stena), nie je štrbina
        const gapMid = {
          x: 0,
          y: 0,
          z: 0,
          [axis]: (Math.min(a[hi], b[hi]) + Math.max(a[lo], b[lo])) / 2,
          [u]: (Math.max(span(a, u)[0], span(b, u)[0]) + Math.min(span(a, u)[1], span(b, u)[1])) / 2,
          [v]: (Math.max(span(a, v)[0], span(b, v)[0]) + Math.min(span(a, v)[1], span(b, v)[1])) / 2,
        } as { x: number; y: number; z: number };
        if (axis !== 'z' && gap > 0.5 && !occluded(gapMid, [a, b])) {
          if (a.kind === 'wall' && b.kind === 'wall' && gap < 30) findings.push({ type: 'štrbina', a: a.id, b: b.id, detail: `${axis}: ${gap.toFixed(1)} mm` });
          const fw = (a.kind === 'fixture' && b.kind === 'wall') || (b.kind === 'fixture' && a.kind === 'wall');
          // škára 2–5 mm medzi pohyblivým čelom a stenou je zámerná (čelo nesmie drhnúť o omietku)
          const joint = (a.mover || b.mover) && gap >= 2 && gap <= 5;
          if (fw && gap < 15 && !joint) findings.push({ type: 'nedorovnané', a: a.id, b: b.id, detail: `${axis}: ${gap.toFixed(1)} mm` });
        }
      }
      // 3) prerastanie rôznych kusov nábytku
      // koberec a textil: nábytok na ňom stojí
      if (a.kind === 'fixture' && b.kind === 'fixture' && a.fk !== 'textile' && b.fk !== 'textile') {
        const d = [ov(span(a, 'x'), span(b, 'x')), ov(span(a, 'y'), span(b, 'y')), ov(span(a, 'z'), span(b, 'z'))];
        const real = (!a.round || touchesDisk(a, b, 5)) && (!b.round || touchesDisk(b, a, 5));
        if (d.every((x) => x > 5) && real) findings.push({ type: 'prerastanie', a: a.id, b: b.id, detail: d.map((x) => Math.round(x)).join(' × ') + ' mm' });
      }
    }
  }
  return findings;
}

/**
 * Známe konflikty v projekte, ktoré treba vyriešiť s architektkou – audit ich hlási
 * zvlášť, nie ako chybu modelu.
 */
export const KNOWN_CONFLICTS: { a: string; b: string; reason: string }[] = [
  {
    a: 'f-radiator-rohove-okno',
    b: 'n-sedaci-parapet',
    reason: 'severný koniec sedacieho parapetu zasahuje do stávajúceho radiátora pod rohovým oknom – projekt: „nutno zjistit, zda lze demontovat stávající"',
  },
];

export const isKnownConflict = (f: Finding) =>
  KNOWN_CONFLICTS.some(
    (k) => (f.a.startsWith(k.a) && f.b.startsWith(k.b)) || (f.a.startsWith(k.b) && f.b.startsWith(k.a)),
  );

export type EdgeFinding = { type: 'škára' | 'nezarovnané čelo' | 'medzera medzi kusmi'; a: string; b: string; detail: string };

/** Škára medzi modulmi nábytku na mieru (mm). */
export const JOINT = { min: 2, max: 4 };

/**
 * Hrany nábytku: škáry medzi modulmi, zarovnanie čiel susedných modulov,
 * medzery medzi rôznymi kusmi.
 */
export function auditFurniture(building: Building, state: ViewState): EdgeFinding[] {
  const out: EdgeFinding[] = [];
  const parts = (building.fixtures ?? [])
    .filter((f) => f.states.includes(state) && f.kind !== 'textile' && f.kind !== 'light')
    .flatMap((f) => placedParts(f).map((p, i) => ({ id: `${f.id}#${i}`, fid: f.id, kind: f.kind, p })));
  const sp = (p: (typeof parts)[number]['p'], ax: 'x' | 'y' | 'z'): [number, number] =>
    ax === 'x' ? [p.x, p.x + p.w] : ax === 'y' ? [p.y, p.y + p.d] : [p.z, p.z + p.h];
  const ov = (a: [number, number], b: [number, number]) => Math.min(a[1], b[1]) - Math.max(a[0], b[0]);

  for (let i = 0; i < parts.length; i++) {
    for (let j = i + 1; j < parts.length; j++) {
      const A = parts[i];
      const B = parts[j];
      for (const [ax, o1, o2] of [['x', 'y', 'z'], ['y', 'x', 'z']] as const) {
        const [a0, a1] = sp(A.p, ax);
        const [b0, b1] = sp(B.p, ax);
        const gap = Math.max(b0 - a1, a0 - b1);
        if (gap < -0.5 || gap > 15) continue;
        const ovZ = ov(sp(A.p, o2), sp(B.p, o2));
        const ovO = ov(sp(A.p, o1), sp(B.p, o1));
        if (ovZ <= 50 || ovO <= 50) continue; // nemajú spoločnú plochu
        const same = A.fid === B.fid;
        const sameMat = A.p.mat === B.p.mat;
        // susedné moduly jedného kusu z rovnakého materiálu a rovnakej výšky = skrinky vedľa seba
        // (tyče stoličky a vankúše gauča moduly nie sú – diel s vlastným tvarom má iba obálku)
        const module = same && sameMat && !A.p.shape && !B.p.shape && A.p.z === B.p.z && A.p.h === B.p.h;
        if (module && gap > 0.5 && (gap < JOINT.min || gap > JOINT.max)) {
          out.push({ type: 'škára', a: A.id, b: B.id, detail: `${ax}: ${gap.toFixed(1)} mm (má byť ${JOINT.min}–${JOINT.max})` });
        }
        // zaoblený koncový modul je sám čelom – môže byť hlbší ako korpusy za čelami
        if (module && gap >= -0.5 && !A.p.r && !B.p.r) {
          const [c0, c1] = sp(A.p, o1);
          const [d0, d1] = sp(B.p, o1);
          const off = Math.max(Math.abs(c0 - d0), Math.abs(c1 - d1)); // čelo aj zadná strana
          if (off > 0.5 && off < 30) out.push({ type: 'nezarovnané čelo', a: A.id, b: B.id, detail: `${o1}: ${off.toFixed(1)} mm` });
        }
        if (!same && gap > 0.5 && gap < 15 && A.kind !== 'radiator' && B.kind !== 'radiator') {
          out.push({ type: 'medzera medzi kusmi', a: A.id, b: B.id, detail: `${ax}: ${gap.toFixed(1)} mm` });
        }
      }
    }
  }

  return out;
}
