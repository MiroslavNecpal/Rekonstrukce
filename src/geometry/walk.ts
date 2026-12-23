import type { Building, Point, Room, ViewState } from '../types/model';
import { isVisibleIn } from '../types/model';
import { polygonCentroid } from './area';
import { openingsOf, solidIntervals, wallPieceOutline } from './walls';

/** Výška očí pri prechádzke (mm). */
export const EYE_HEIGHT = 1600;
/** Polomer „tela" pri kolízii so stenami (mm). */
export const BODY_RADIUS = 220;

/** Prekážka v pôdoryse: obdĺžnik zadaný 4 rohmi. */
export type Obstacle = Point[];

/**
 * Prekážky pre prechádzku v danom stave: plné úseky stien, parapety okien a nábytok.
 * Dvere a balkónové dvere sú priechodné.
 */
export function obstacles(building: Building, state: ViewState): Obstacle[] {
  const out: Obstacle[] = [];
  for (const w of building.walls) {
    if (!isVisibleIn(w.status, state)) continue;
    const ops = openingsOf(w, building.openings, state);
    for (const [a, b] of solidIntervals(w, ops)) out.push(wallPieceOutline(w, a, b));
    for (const o of ops) {
      if (o.sill > 300) out.push(wallPieceOutline(w, o.offset, o.offset + o.width));
    }
  }
  // nábytok a radiátory (koberec, závesy, svietidlo a schody sa dajú prejsť)
  for (const f of building.fixtures ?? []) {
    if (!f.states.includes(state) || f.kind === 'textile' || f.kind === 'light' || f.kind === 'step') continue;
    // stoličky sa pri chôdzi odsunú – neprekážajú (inak sa medzi stolom a linkou nedá prejsť)
    if (f.id.startsWith('n-stolicka-')) continue;
    for (const p of f.parts) {
      // nad 900 mm (horné skrinky) a nízke diely do 350 mm (pódium, koberec) neprekážajú
      if (p.z > 900 || p.z + p.h <= 350) continue;
      // okrúhly diel (stôl): mnohouholník vpísaný do kruhu, nie celý štvorec okolo neho
      const rs = p.r ? Object.values(p.r) : [];
      const round = rs.length === 4 && rs.every((v) => v === rs[0]) ? rs[0] : undefined;
      if (round && round >= Math.min(p.w, p.d) / 2 - 1) {
        const cx = p.x + p.w / 2;
        const cy = p.y + p.d / 2;
        for (let i = 0; i < 8; i++) {
          // kruh ako 8 trojuholníkových výsekov (každý je konvexný štvoruholník so zdvojeným stredom)
          const a0 = (i * Math.PI) / 4;
          const a1 = ((i + 1) * Math.PI) / 4;
          out.push([
            { x: cx, y: cy },
            { x: cx + Math.cos(a0) * round, y: cy + Math.sin(a0) * round },
            { x: cx + Math.cos(a1) * round, y: cy + Math.sin(a1) * round },
            { x: cx, y: cy },
          ]);
        }
        continue;
      }
      out.push([
        { x: p.x, y: p.y },
        { x: p.x + p.w, y: p.y },
        { x: p.x + p.w, y: p.y + p.d },
        { x: p.x, y: p.y + p.d },
      ]);
    }
  }
  return out;
}

/** Vzdialenosť bodu od konvexného štvoruholníka (0 = vnútri). */
function distanceToQuad(p: Point, q: Obstacle): number {
  if (pointInPolygon(p, q)) return 0;
  let best = Infinity;
  for (let i = 0; i < q.length; i++) {
    best = Math.min(best, distanceToSegment(p, q[i], q[(i + 1) % q.length]));
  }
  return best;
}

export function distanceToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

export function pointInPolygon(p: Point, poly: Point[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

export function collides(p: Point, obs: Obstacle[], radius = BODY_RADIUS): boolean {
  return obs.some((q) => distanceToQuad(p, q) < radius);
}

/**
 * Posun s kolíziou: ak sa nedá ísť priamo, skúsi kĺzať pozdĺž steny
 * (zvlášť po osi X a Y), inak ostane stáť.
 */
export function moveWithCollision(from: Point, dx: number, dy: number, obs: Obstacle[]): Point {
  // dlhý krok rozdeliť, aby sa nedalo „preskočiť" tenkú priečku
  const n = Math.ceil(Math.hypot(dx, dy) / MAX_SUBSTEP);
  if (n > 1) {
    let p = from;
    for (let i = 0; i < n; i++) p = moveStep(p, dx / n, dy / n, obs);
    return p;
  }
  return moveStep(from, dx, dy, obs);
}

/** Najdlhší krok bez kontroly (mm) – menej ako najtenšia priečka. */
const MAX_SUBSTEP = 40;

function moveStep(from: Point, dx: number, dy: number, obs: Obstacle[]): Point {
  const full = { x: from.x + dx, y: from.y + dy };
  if (!collides(full, obs)) return full;
  const onlyX = { x: from.x + dx, y: from.y };
  if (dx !== 0 && !collides(onlyX, obs)) return onlyX;
  const onlyY = { x: from.x, y: from.y + dy };
  if (dy !== 0 && !collides(onlyY, obs)) return onlyY;
  return from;
}

export type Viewpoint = {
  position: Point;
  /** smer pohľadu v pôdoryse (rad, 0 = +X, proti smeru hodinových ručičiek) */
  heading: number;
};

/**
 * Kde sa postaviť v miestnosti: zadaný bod z dát, inak ťažisko (ak leží vnútri),
 * a pozerať sa k najvzdialenejšiemu rohu – ukáže sa čo najviac miestnosti.
 */
export function roomViewpoint(room: Room, obs: Obstacle[] = []): Viewpoint {
  if (room.viewpoints?.[0]) return lookAcross(room, room.viewpoints[0]);

  // kandidáti: kúsok od každého rohu smerom do miestnosti + ťažisko
  const c = polygonCentroid(room.outline);
  const candidates: Point[] = [c];
  for (const v of room.outline) {
    const d = Math.hypot(c.x - v.x, c.y - v.y);
    const k = Math.min(CORNER_INSET, d * 0.45) / d;
    candidates.push({ x: v.x + (c.x - v.x) * k, y: v.y + (c.y - v.y) * k });
  }
  let best: Viewpoint | null = null;
  let bestScore = -1;
  for (const p of candidates) {
    if (!pointInPolygon(p, room.outline) || collides(p, obs)) continue;
    const vp = lookAcross(room, p);
    const score = farthestDistance(room, p);
    if (score > bestScore) {
      bestScore = score;
      best = vp;
    }
  }
  return best ?? lookAcross(room, c);
}

/** Vzdialenosť stoja od rohu miestnosti (mm). */
const CORNER_INSET = 650;

function farthestDistance(room: Room, p: Point): number {
  return Math.max(...room.outline.map((v) => Math.hypot(v.x - p.x, v.y - p.y)));
}

/** Pohľad z bodu k najvzdialenejšiemu rohu – ukáže sa čo najviac miestnosti. */
function lookAcross(room: Room, position: Point): Viewpoint {
  let far = room.outline[0];
  let farD = 0;
  for (const v of room.outline) {
    const d = Math.hypot(v.x - position.x, v.y - position.y);
    if (d > farD) {
      farD = d;
      far = v;
    }
  }
  return { position, heading: Math.atan2(far.y - position.y, far.x - position.x) };
}

/** V ktorej miestnosti stojí bod (alebo undefined). */
export function roomAt(p: Point, rooms: Room[]): Room | undefined {
  return rooms.find((r) => pointInPolygon(p, r.outline));
}
