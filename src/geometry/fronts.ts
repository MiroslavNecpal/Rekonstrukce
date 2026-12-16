import type { Building, FixturePart, Point, ViewState } from '../types/model';

/** Otočné dvierka nábytku: os pántov, uhly a rozmery (mm). */
export type FrontLeaf = {
  hinge: Point;
  closed: number;
  open: number;
  width: number;
  thickness: number;
  z: number;
  h: number;
  /** strana hrúbky v lokálnych súradniciach (+1 / −1) */
  side: 1 | -1;
  /** spoločné id dielov jedných dvierok */
  door?: string;
};

const DIR = { 'x+': { x: 1, y: 0 }, 'x-': { x: -1, y: 0 }, 'y+': { x: 0, y: 1 }, 'y-': { x: 0, y: -1 } } as const;

/**
 * Dvierka sa otáčajú okolo zvislej hrany na líci (strana otvárania), otvorené sú o 90°
 * – voľná hrana smeruje do miestnosti.
 */
export function frontLeaf(p: FixturePart): FrontLeaf | null {
  if (!p.swing) return null;
  const n = DIR[p.swing.toward];
  const alongX = n.y !== 0; // čelo leží pozdĺž x, otvára sa v smere y
  const a0 = alongX ? p.x : p.y;
  const a1 = alongX ? p.x + p.w : p.y + p.d;
  // pri dieli s osou `at` (rám sklenených dvierok) sa šírka meria od osi po vzdialenejší okraj
  const width = p.swing.at === undefined ? a1 - a0 : Math.max(Math.abs(a1 - p.swing.at), Math.abs(p.swing.at - a0));

  const thickness = alongX ? p.d : p.w;
  const atStart = p.swing.hinge === 'start';
  const faceN = alongX ? (n.y > 0 ? p.y + p.d : p.y) : n.x > 0 ? p.x + p.w : p.x;
  const axis = p.swing.at ?? (alongX ? (atStart ? p.x : p.x + p.w) : atStart ? p.y : p.y + p.d);
  const hinge = alongX ? { x: axis, y: faceN } : { x: faceN, y: axis };
  const dir = alongX ? { x: atStart ? 1 : -1, y: 0 } : { x: 0, y: atStart ? 1 : -1 };
  const closed = Math.atan2(dir.y, dir.x);
  const open = Math.atan2(n.y, n.x);
  const cw = { x: dir.y, y: -dir.x };
  const side = cw.x * n.x + cw.y * n.y > 0 ? -1 : 1;
  return { hinge, closed, open, width, thickness, z: p.z, h: p.h, side, door: p.swing.door };
}

/** Body krídla pri danom uhle (na kontrolu kolízií), bez prvých 30 mm pri pántoch. */
export function frontPoints(l: FrontLeaf, angle: number): Point[] {
  const d = { x: Math.cos(angle), y: Math.sin(angle) };
  const nrm = { x: d.y * l.side, y: -d.x * l.side };
  const out: Point[] = [];
  for (let s = 30; s <= l.width - 1; s += 15)
    for (const t of [1, l.thickness - 1]) out.push({ x: l.hinge.x + d.x * s + nrm.x * t, y: l.hinge.y + d.y * s + nrm.y * t });
  return out;
}

/** Uhol krídla vo fáze t (0 = zatvorené, 1 = otvorené o 90°). */
export function frontAngle(l: FrontLeaf, t: number): number {
  const delta = Math.atan2(Math.sin(l.open - l.closed), Math.cos(l.open - l.closed));
  return l.closed + delta * t;
}

/** Kľúč dvierok: diely s rovnakou osou pántov a výškou sa otvárajú spolu. */
export const frontKey = (fixtureId: string, l: FrontLeaf) => `${fixtureId}@${l.door ?? `${Math.round(l.hinge.x)},${Math.round(l.hinge.y)},${l.z}`}`;

/** Kľúč pohyblivého dielu (dvierka, šuplík, veko) alebo null pre pevný diel. */
export function moverKey(fixtureId: string, p: FixturePart): string | null {
  if (p.swing) return frontKey(fixtureId, frontLeaf(p)!);
  if (p.slide) return `${fixtureId}@${p.slide.door}`;
  if (p.lift) return `${fixtureId}@${p.lift.door}`;
  if (p.tilt) return `${fixtureId}@${p.tilt.door}`;
  if (p.arc) return `${fixtureId}@${p.arc.door}`;
  if (p.pivot) return `${fixtureId}@${p.pivot.door}`;
  return null;
}

/** Dvierka, šuplíky a veká v danom stave: kľúč + názov (diely jedného kusa sa zlúčia). */
export function cabinetFronts(building: Building, state: ViewState): { key: string; label: string }[] {
  const out = new Map<string, string>();
  for (const f of building.fixtures ?? []) {
    if (!f.states.includes(state)) continue;
    for (const p of f.parts) {
      const key = moverKey(f.id, p);
      if (!key || out.has(key)) continue;
      out.set(key, (p.swing ?? p.slide ?? p.lift ?? p.tilt ?? p.arc ?? p.pivot)!.label ?? f.label);
    }
  }
  return [...out].map(([key, label]) => ({ key, label }));
}

/** Poloha otočnej police vo fáze t: posun osi (pri `out` v prvej polovici) a uhol v radiánoch (v druhej). */
export function pivotPose(p: FixturePart, t: number): { dx: number; dy: number; angle: number } {
  const v = p.pivot!;
  const s1 = v.out ? Math.min(1, t * 2) : 0;
  const s2 = v.out ? Math.max(0, t * 2 - 1) : t;
  const d = v.out ? DIR[v.out.toward] : { x: 0, y: 0 };
  const dist = v.out?.dist ?? 0;
  return { dx: d.x * dist * s1, dy: d.y * dist * s1, angle: ((v.angle * Math.PI) / 180) * s2 };
}

/** Obdĺžnik (pôdorys) otočnej police vo fáze t – obal otočených rohov dielu. */
export function pivotBox(p: FixturePart, t: number): FixturePart {
  const v = p.pivot!;
  const { dx, dy, angle: a } = pivotPose(p, t);
  const pts = [[p.x, p.y], [p.x + p.w, p.y], [p.x, p.y + p.d], [p.x + p.w, p.y + p.d]].map(([x, y]) => ({
    x: v.x + dx + (x - v.x) * Math.cos(a) - (y - v.y) * Math.sin(a),
    y: v.y + dy + (x - v.x) * Math.sin(a) + (y - v.y) * Math.cos(a),
  }));
  const xs = pts.map((q) => q.x);
  const ys = pts.map((q) => q.y);
  const x0 = Math.round(Math.min(...xs));
  const y0 = Math.round(Math.min(...ys));
  return { ...p, x: x0, y: y0, w: Math.round(Math.max(...xs)) - x0, d: Math.round(Math.max(...ys)) - y0 };
}

/** Posun šuplíka vo fáze t (mm v pôdoryse). */
export function slideOffset(p: FixturePart, t: number): Point {
  const { toward, dist, then } = p.slide!;
  const d = DIR[toward];
  if (!then) return { x: d.x * dist * t, y: d.y * dist * t };
  // dve fázy rovnakou rýchlosťou: najprv von o `dist`, potom nabok o `then.dist`
  const s = t * (dist + then.dist);
  const a = Math.min(s, dist);
  const b = Math.max(0, s - dist);
  const e = DIR[then.toward];
  return { x: d.x * a + e.x * b, y: d.y * a + e.y * b };
}

/**
 * Veko: os otáčania na hornej hrane dielu na strane `hinge`, vo fáze t zdvihnuté o angle·t.
 * Vráti os (bod v pôdoryse + z) a koncové body voľnej hrany (na kontrolu, či nenarazí).
 */
export function liftPose(p: FixturePart, t: number) {
  const l = p.lift!;
  const n = DIR[l.hinge];
  const alongX = n.y !== 0; // os pántov leží pozdĺž x
  const axis = alongX ? (n.y > 0 ? p.y + p.d : p.y) : n.x > 0 ? p.x + p.w : p.x;
  const depth = alongX ? p.d : p.w;
  const a = ((l.angle ?? 85) * Math.PI) / 180 * t;
  // voľná hrana: od osi smerom −n o depth·cos, hore o depth·sin
  const free = axis - (alongX ? n.y : n.x) * depth * Math.cos(a);
  return { alongX, axis, z: p.z + p.h, angle: a, free, freeZ: p.z + p.h + depth * Math.sin(a) };
}


/**
 * Sklápacie dvierka (umývačka) otvorené o 90°: ležia vodorovne pred lícom, pod osou na spodnej hrane.
 * Vráti obal dielu v otvorenej polohe (na kontrolu kolízií).
 */
export function tiltOpenBox(p: FixturePart): FixturePart {
  const t = p.tilt!;
  const n = DIR[t.toward];
  const alongX = n.y !== 0;
  const thick = alongX ? p.d : p.w;
  // vzdialenosť dielu od líca (vnútro dvierok je za čelom) a výška nad osou
  const back = alongX ? (n.y > 0 ? t.at - (p.y + p.d) : p.y - t.at) : n.x > 0 ? t.at - (p.x + p.w) : p.x - t.at;
  const up0 = p.z - t.z;
  const up1 = p.z + p.h - t.z;
  const out0 = t.at + (alongX ? n.y : n.x) * up0;
  const out1 = t.at + (alongX ? n.y : n.x) * up1;
  const z1 = t.z - back;
  const z0 = z1 - thick;
  const a0 = Math.min(out0, out1);
  const a1 = Math.max(out0, out1);
  return alongX ? { ...p, y: a0, d: a1 - a0, z: z0, h: z1 - z0 } : { ...p, x: a0, w: a1 - a0, z: z0, h: z1 - z0 };
}
