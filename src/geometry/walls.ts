import type { ElementStatus, Opening, Point, ViewState, Wall } from '../types/model';
import { isVisibleIn } from '../types/model';

/** Kváder pre 3D scénu (metre, three.js súradnice: x, y = výška, z = -y z pôdorysu). */
export type WallBox = {
  id: string;
  position: [number, number, number];
  /** rozmery v metroch: dĺžka, výška, hrúbka */
  size: [number, number, number];
  /** rotácia okolo zvislej osi (rad) */
  rotationY: number;
  status: ElementStatus;
};

/** Sklo okna alebo balkónových dverí. */
export type Pane = WallBox & { openingId: string };

const MM = 1 / 1000;

export function wallLength(wall: Wall): number {
  return Math.hypot(wall.end.x - wall.start.x, wall.end.y - wall.start.y);
}

/** Bod na osi steny vo vzdialenosti `t` mm od začiatku. */
export function pointOnWall(wall: Wall, t: number): Point {
  const len = wallLength(wall);
  return {
    x: wall.start.x + ((wall.end.x - wall.start.x) * t) / len,
    y: wall.start.y + ((wall.end.y - wall.start.y) * t) / len,
  };
}

/** Otvory steny viditeľné v danom stave, zoradené podľa polohy. */
export function openingsOf(wall: Wall, openings: Opening[], state: ViewState): Opening[] {
  return openings
    .filter((o) => o.wallId === wall.id && isVisibleIn(o.status, state))
    .sort((a, b) => a.offset - b.offset);
}

/** Úseky steny bez otvorov (od, do) v mm od začiatku steny. */
export function solidIntervals(wall: Wall, openings: Opening[]): [number, number][] {
  const len = wallLength(wall);
  const out: [number, number][] = [];
  let cursor = 0;
  for (const o of openings) {
    if (o.offset > cursor) out.push([cursor, o.offset]);
    cursor = Math.max(cursor, o.offset + o.width);
  }
  if (cursor < len) out.push([cursor, len]);
  return out;
}

/** Obdĺžnik časti steny v pôdoryse (4 rohy v mm). */
export function wallPieceOutline(wall: Wall, from: number, to: number): Point[] {
  const len = wallLength(wall);
  const ux = (wall.end.x - wall.start.x) / len;
  const uy = (wall.end.y - wall.start.y) / len;
  const h = wall.thickness / 2;
  const nx = -uy * h;
  const ny = ux * h;
  const a = pointOnWall(wall, from);
  const b = pointOnWall(wall, to);
  return [
    { x: a.x + nx, y: a.y + ny },
    { x: b.x + nx, y: b.y + ny },
    { x: b.x - nx, y: b.y - ny },
    { x: a.x - nx, y: a.y - ny },
  ];
}

function box(
  id: string,
  wall: Wall,
  from: number,
  to: number,
  bottom: number,
  top: number,
  thickness = wall.thickness,
): WallBox {
  const mid = pointOnWall(wall, (from + to) / 2);
  return {
    id,
    size: [(to - from) * MM, (top - bottom) * MM, thickness * MM],
    position: [mid.x * MM, ((bottom + top) / 2) * MM, -mid.y * MM],
    rotationY: Math.atan2(wall.end.y - wall.start.y, wall.end.x - wall.start.x),
    status: wall.status,
  };
}

/**
 * Prevedie stenu na kvádre pre 3D: plné úseky po celej výške,
 * v otvoroch parapet (pod oknom) a preklad (nad otvorom).
 */
export function wallToBoxes(wall: Wall, openings: Opening[], ceilingHeight: number): WallBox[] {
  const height = wall.height ?? ceilingHeight;
  const boxes = solidIntervals(wall, openings).map(([a, b], i) =>
    box(`${wall.id}#${i}`, wall, a, b, 0, height),
  );
  for (const o of openings) {
    const from = o.offset;
    const to = o.offset + o.width;
    if (o.sill > 0) boxes.push(box(`${o.id}#sill`, wall, from, to, 0, Math.min(o.sill, height)));
    const head = o.sill + o.height;
    if (head < height) boxes.push(box(`${o.id}#head`, wall, from, to, head, height));
  }
  return boxes;
}

/** Sklá okien a balkónových dverí. */
export function panesOf(wall: Wall, openings: Opening[]): Pane[] {
  return openings
    .filter((o) => o.kind === 'window' || o.kind === 'balcony-door')
    .map((o) => ({
      ...box(`${o.id}#pane`, wall, o.offset, o.offset + o.width, o.sill, o.sill + o.height, 24),
      openingId: o.id,
    }));
}

/** Farebný význam stavu steny v danom pohľade. */
export function wallTone(status: ElementStatus, state: ViewState): 'neutral' | 'demolished' | 'new' {
  if (state === 'demolition' && status === 'demolished') return 'demolished';
  if (state === 'new' && status === 'new') return 'new';
  return 'neutral';
}

function inPolygon(p: Point, poly: Point[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

/** Kváder posunutý kolmo na os steny o `normal` mm (kladne = ľavá strana osi). */
function offsetBox(id: string, wall: Wall, from: number, to: number, bottom: number, top: number, thickness: number, normal: number): WallBox {
  const b = box(id, wall, from, to, bottom, top, thickness);
  const len = wallLength(wall);
  const nx = -(wall.end.y - wall.start.y) / len;
  const ny = (wall.end.x - wall.start.x) / len;
  b.position = [b.position[0] + nx * normal * MM, b.position[1], b.position[2] - ny * normal * MM];
  return b;
}

/**
 * Rám okna / balkónových dverí a vnútorný parapet. Strana interiéru sa určí
 * podľa toho, na ktorej strane steny leží niektorá z miestností.
 */
export function openingTrim(wall: Wall, opening: Opening, roomOutlines: Point[][]): WallBox[] {
  if (opening.kind !== 'window' && opening.kind !== 'balcony-door') return [];
  const F = 70; // šírka profilu rámu
  const D = 80; // hĺbka rámu
  const from = opening.offset;
  const to = opening.offset + opening.width;
  const bottom = opening.sill;
  const top = opening.sill + opening.height;
  const len = wallLength(wall);
  const mid = pointOnWall(wall, (from + to) / 2);
  const nx = -(wall.end.y - wall.start.y) / len;
  const ny = (wall.end.x - wall.start.x) / len;
  const probe = (s: number) => ({ x: mid.x + nx * s * (wall.thickness / 2 + 150), y: mid.y + ny * s * (wall.thickness / 2 + 150) });
  const side = roomOutlines.some((o) => inPolygon(probe(1), o)) ? 1 : -1;
  const id = opening.id;
  const out: WallBox[] = [
    offsetBox(`${id}#rL`, wall, from, from + F, bottom + F, top - F, D, 0),
    offsetBox(`${id}#rR`, wall, to - F, to, bottom + F, top - F, D, 0),
    offsetBox(`${id}#rT`, wall, from, to, top - F, top, D, 0),
    offsetBox(`${id}#rB`, wall, from, to, bottom + (bottom > 0 ? 25 : 0), bottom + F, D, 0),
  ];
  // stredný stĺpik pri širokých oknách
  if (opening.width > 1300) {
    const c = (from + to) / 2;
    out.push(offsetBox(`${id}#rM`, wall, c - F / 2, c + F / 2, bottom + F, top - F, D, 0));
  }
  if (bottom > 0) {
    // vnútorný parapet: od rámu po líce steny + 40 mm presah; doska leží NA murovanom
    // parapete (spodok = vrch muriva), aby sa plochy nekryli v jednej rovine
    const depth = wall.thickness / 2 + 40;
    out.push(offsetBox(`${id}#parapet`, wall, from, to, bottom, bottom + 25, depth, (side * depth) / 2));
  }
  return out;
}

/** Hrúbka dverného krídla (mm). */
export const LEAF_T = 40;
/** Obložka zárubne: šírka pohľadovej plochy a presah pred líce steny (mm). */
const ARCH_W = 60;
const ARCH_T = 15;

export type DoorLeaf = {
  id: string;
  /** os pántov v pôdoryse (mm) */
  hinge: Point;
  /** uhol krídla v pôdoryse (rad, od osi x proti smeru hodín): zatvorené / otvorené o 90° */
  closed: number;
  open: number;
  /** šírka, výška, spodok krídla (mm) */
  width: number;
  height: number;
  bottom: number;
  /** na ktorú stranu od osi pántov leží hrúbka krídla (v lokálnych súradniciach: ±1) */
  thicknessSide: 1 | -1;
  color: 'wall' | 'white' | 'anthracite' | 'hickory';
};

const TOWARD: Record<'x+' | 'x-' | 'y+' | 'y-', Point> = { 'x+': { x: 1, y: 0 }, 'x-': { x: -1, y: 0 }, 'y+': { x: 0, y: 1 }, 'y-': { x: 0, y: -1 } };

/**
 * Dverné krídlo z údajov otvoru: pánty pri líci steny na strane otvárania,
 * zatvorené krídlo leží v otvore, otvorené je otočené o 90° do miestnosti.
 */
export function doorLeaf(wall: Wall, opening: Opening): DoorLeaf | null {
  if (opening.kind !== 'door' || !opening.swing) return null;
  const len = wallLength(wall);
  const ux = (wall.end.x - wall.start.x) / len;
  const uy = (wall.end.y - wall.start.y) / len;
  const s = TOWARD[opening.swing.toward];
  const sideSign = Math.sign(-uy * s.x + ux * s.y) || 1; // na ktorú stranu osi steny sa otvára
  const nx = -uy * sideSign;
  const ny = ux * sideSign;
  const atStart = opening.swing.hinge === 'start';
  // obložková zárubňa zaberá 40 mm na každej strane otvoru, skrytá len 3 mm škáru
  const gap = opening.frame === 'classic' ? 40 : 3;
  const along = atStart ? opening.offset + gap : opening.offset + opening.width - gap;
  const face = wall.thickness / 2;
  const base = { x: wall.start.x + ux * along, y: wall.start.y + uy * along };
  // krídlo v rovine skrine: líce krídla = líce skrine, pánty sú na zadnej strane krídla (v smere otvárania)
  const hinge =
    opening.leafPlane === undefined
      ? { x: base.x + nx * face, y: base.y + ny * face }
      : Math.abs(ux) < 0.5
        ? { x: opening.leafPlane + s.x * LEAF_T, y: base.y }
        : { x: base.x, y: opening.leafPlane + s.y * LEAF_T };
  const dir = atStart ? { x: ux, y: uy } : { x: -ux, y: -uy };
  const closed = Math.atan2(dir.y, dir.x);
  const open = Math.atan2(s.y, s.x);
  // hrúbka krídla smeruje do steny (opačne ako otváranie); lokálna os z three.js = smer krídla otočený o −90°
  const cw = { x: dir.y, y: -dir.x };
  // os pántov je na strane otvárania, hrúbka krídla ide od nej proti smeru otvárania
  const thicknessSide = cw.x * s.x + cw.y * s.y > 0 ? -1 : 1;
  return {
    id: `${opening.id}#leaf`,
    hinge,
    closed,
    open,
    width: opening.width - 2 * gap,
    height: (opening.leafHeight ?? opening.height) - 10,
    bottom: 5,
    thicknessSide: thicknessSide as 1 | -1,
    color: opening.leaf ?? 'white',
  };
}

/** Obložková zárubňa: obložky na oboch lícach steny a ostenie v otvore. */
/**
 * Pás steny nad dverami (od hlavy dverí / zárubne po strop) na oboch stranách steny – v 3D vo farbe
 * dverného krídla, aby dvere s nadpražím pôsobili jednotne až po strop. Pri klasickej zárubni má šírku
 * po vonkajšie hrany obložky, pri skrytej presne šírku otvoru.
 */
export function doorLintel(wall: Wall, opening: Opening, ceiling: number): WallBox[] {
  if (opening.kind !== 'door') return [];
  const classic = opening.frame === 'classic';
  const from = opening.offset - (classic ? ARCH_W : 0);
  const to = opening.offset + opening.width + (classic ? ARCH_W : 0);
  const z0 = opening.sill + opening.height + (classic ? ARCH_W : 0);
  if (ceiling - z0 < 5) return [];
  return [1, -1].map((side) => offsetBox(`${opening.id}#lintel${side}`, wall, from, to, z0, ceiling, 2, side * (wall.thickness / 2 + 3)));
}

export function doorFrame(wall: Wall, opening: Opening): WallBox[] {
  if (opening.kind !== 'door' || opening.frame !== 'classic') return [];
  const from = opening.offset;
  const to = opening.offset + opening.width;
  const top = opening.height;
  const id = opening.id;
  const out: WallBox[] = [];
  for (const side of [1, -1]) {
    const n = side * (wall.thickness / 2 + ARCH_T / 2);
    out.push(
      offsetBox(`${id}#oL${side}`, wall, from - ARCH_W, from, 0, top + ARCH_W, ARCH_T, n),
      offsetBox(`${id}#oR${side}`, wall, to, to + ARCH_W, 0, top + ARCH_W, ARCH_T, n),
      offsetBox(`${id}#oT${side}`, wall, from, to, top, top + ARCH_W, ARCH_T, n),
    );
  }
  out.push(...doorReveal(wall, opening));
  return out;
}

/** Ostenie dverí: tenké dosky v ostení po celej hrúbke steny (bočné a horná) – v nadpraží a po bokoch v jednej farbe. */
export function doorReveal(wall: Wall, opening: Opening): WallBox[] {
  if (opening.kind !== 'door') return [];
  const from = opening.offset;
  const to = opening.offset + opening.width;
  const top = opening.height;
  const id = opening.id;
  return [
    offsetBox(`${id}#sL`, wall, from, from + 20, 0, top, wall.thickness, 0),
    offsetBox(`${id}#sR`, wall, to - 20, to, 0, top, wall.thickness, 0),
    offsetBox(`${id}#sT`, wall, from + 20, to - 20, top - 20, top, wall.thickness, 0),
  ];
}
