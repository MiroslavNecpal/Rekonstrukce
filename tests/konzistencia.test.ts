import { describe, expect, it } from 'vitest';
import { byt3kk } from '../data/building/byt-3kk';
import { pointInPolygon } from '../src/geometry/walk';
import { openingsOf, pointOnWall, wallLength, wallPieceOutline } from '../src/geometry/walls';
import { polygonAreaM2 } from '../src/geometry/area';
import type { Point, ViewState, Wall } from '../src/types/model';
import { isVisibleIn } from '../src/types/model';

/*
 * Kontrola 1:1: nový návrh stojí na tých istých stenách ako súčasný stav (DPS).
 * Rastrom 25 mm sa porovnáva obrys bytu, prekrytia miestností, nábytok a dvere.
 */

type Box = { x0: number; y0: number; x1: number; y1: number };
const STATES: ViewState[] = ['current', 'new'];
const EPS = 1;

const boxOf = (pts: Point[]): Box => ({
  x0: Math.min(...pts.map((p) => p.x)),
  y0: Math.min(...pts.map((p) => p.y)),
  x1: Math.max(...pts.map((p) => p.x)),
  y1: Math.max(...pts.map((p) => p.y)),
});
const wallBox = (w: Wall) => boxOf(wallPieceOutline(w, 0, wallLength(w)));
const inBox = (p: Point, b: Box, e = 0) => p.x >= b.x0 - e && p.x <= b.x1 + e && p.y >= b.y0 - e && p.y <= b.y1 + e;
const overlap = (a: Box, b: Box) => Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 2 && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 2;
const touch = (a: Box, b: Box) =>
  Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) >= -EPS && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) >= -EPS;

const wallsIn = (s: ViewState) => byt3kk.walls.filter((w) => isVisibleIn(w.status, s));
const roomsIn = (s: ViewState) => byt3kk.rooms.filter((r) => r.states.includes(s));
const fixturesIn = (s: ViewState) => (byt3kk.fixtures ?? []).filter((f) => f.states.includes(s));

/** body rastra 25 mm (stredy buniek) v rozsahu bytu */
const GRID = 25;
const env = boxOf(byt3kk.walls.flatMap((w) => wallPieceOutline(w, 0, wallLength(w))));
const samples: Point[] = [];
for (let x = env.x0 + GRID / 2; x < env.x1; x += GRID) for (let y = env.y0 + GRID / 2; y < env.y1; y += GRID) samples.push({ x, y });
const cell = (GRID * GRID) / 1e6;

describe('1:1 – obrys bytu je v súčasnom aj novom stave totožný', () => {
  const footprint = (s: ViewState) => {
    const rooms = roomsIn(s);
    const walls = wallsIn(s).map(wallBox);
    return samples.map((p) => rooms.some((r) => pointInPolygon(p, r.outline)) || walls.some((b) => inBox(p, b)));
  };
  const cur = footprint('current');
  const neu = footprint('new');

  it('miestnosti + steny pokrývajú v oboch stavoch tú istú plochu (rozdiel < 0,05 m²)', () => {
    const diff = cur.reduce((n, v, i) => n + (v !== neu[i] ? 1 : 0), 0) * cell;
    expect(diff).toBeLessThan(0.05);
  });

  it.each(STATES)('v stave %s sa miestnosti neprekrývajú', (s) => {
    const rooms = roomsIn(s);
    const both = samples.filter((p) => rooms.filter((r) => pointInPolygon(p, r.outline)).length > 1).length * cell;
    expect(both).toBe(0);
  });

  it.each(STATES)('v stave %s miestnosti nezasahujú do stien (okrem pilierov a predstien < 0,4 m²)', (s) => {
    const walls = wallsIn(s).map(wallBox);
    for (const r of roomsIn(s)) {
      const inWall = samples.filter((p) => pointInPolygon(p, r.outline) && walls.some((b) => inBox(p, b))).length * cell;
      expect(inWall, r.id).toBeLessThan(0.4);
    }
  });
});

describe('1:1 – rohy miestností ležia na lícach stien', () => {
  for (const s of STATES) {
    const walls = wallsIn(s).map(wallBox);
    const onFace = (p: Point) =>
      walls.some(
        (b) =>
          inBox(p, b, EPS) &&
          (Math.abs(p.x - b.x0) <= EPS || Math.abs(p.x - b.x1) <= EPS || Math.abs(p.y - b.y0) <= EPS || Math.abs(p.y - b.y1) <= EPS),
      );
    it.each(roomsIn(s).map((r) => [r.id, r] as const))(`${s}: %s`, (_, r) => {
      // balkón: rohy na strane zábradlia nie sú na stene – musí ležať aspoň jeden roh pri dome
      if (r.outdoor) expect(r.outline.some(onFace), r.id).toBe(true);
      else for (const v of r.outline) expect(onFace(v), `${r.id} [${v.x}, ${v.y}]`).toBe(true);
    });
  }
});

describe('1:1 – nové priečky sú napojené na existujúce steny', () => {
  const others = wallsIn('new');
  const fixtures = fixturesIn('new').flatMap((f) => f.parts.map((p) => ({ x0: p.x, y0: p.y, x1: p.x + p.w, y1: p.y + p.d })));
  it.each(byt3kk.walls.filter((w) => w.status === 'new').map((w) => [w.id, w] as const))('%s', (_, w) => {
    const len = wallLength(w);
    const caps = [0, len].map((t) => {
      const c = pointOnWall(w, t);
      const h = w.thickness / 2;
      const horizontal = w.start.y === w.end.y;
      return horizontal ? { x0: c.x, x1: c.x, y0: c.y - h, y1: c.y + h } : { x0: c.x - h, x1: c.x + h, y0: c.y, y1: c.y };
    });
    const neighbours = [...others.filter((o) => o.id !== w.id).map(wallBox), ...fixtures];
    const capOk = caps.map((c) => neighbours.some((b) => touch(c, b)));
    // predstena môže mať voľný koniec, ak celou dĺžkou prilieha k stene
    const lining = w.height !== undefined && others.some((o) => o.status === 'existing' && touch(wallBox(w), wallBox(o)));
    expect(capOk.every(Boolean) || (lining && capOk.some(Boolean))).toBe(true);
  });
});

describe('1:1 – nábytok a dvere', () => {
  for (const s of STATES) {
    const walls = wallsIn(s);
    const parts = fixturesIn(s)
      .filter((f) => f.kind !== 'textile' && f.kind !== 'light' && f.kind !== 'hvac')
      .flatMap((f) => f.parts.map((p) => ({ id: f.id, p, b: { x0: p.x, y0: p.y, x1: p.x + p.w, y1: p.y + p.d } })));

    it(`${s}: nábytok nezasahuje do stien`, () => {
      // police v nike ležia v otvore predsteny (nad parapetom a pod nadpražím niky)
      const inNiche = (w: (typeof walls)[number], p: { y: number; d: number; x: number; w: number; z: number; h: number }) =>
        openingsOf(w, byt3kk.openings, s).some((o) => {
          if (o.kind !== 'niche') return false;
          const a = pointOnWall(w, o.offset);
          const c = pointOnWall(w, o.offset + o.width);
          const [u0, u1] = w.start.y === w.end.y ? [p.x, p.x + p.w] : [p.y, p.y + p.d];
          const [o0, o1] = w.start.y === w.end.y ? [Math.min(a.x, c.x), Math.max(a.x, c.x)] : [Math.min(a.y, c.y), Math.max(a.y, c.y)];
          return u0 >= o0 - 0.5 && u1 <= o1 + 0.5 && p.z >= o.sill - 0.5 && p.z + p.h <= o.sill + o.height + 0.5;
        });
      for (const { id, p, b } of parts) for (const w of walls) if (!inNiche(w, p)) expect(overlap(b, wallBox(w)), `${id} × ${w.id}`).toBe(false);
    });

    it(`${s}: priechod dverami (± 200 mm) je voľný`, () => {
      for (const w of walls) {
        for (const o of openingsOf(w, byt3kk.openings, s).filter((x) => x.kind !== 'window' && x.kind !== 'niche')) {
          const a = pointOnWall(w, o.offset + 2);
          const b = pointOnWall(w, o.offset + o.width - 2);
          const h = w.thickness / 2 + 200;
          const horizontal = w.start.y === w.end.y;
          const zone = horizontal
            ? { x0: a.x, x1: b.x, y0: a.y - h, y1: a.y + h }
            : { x0: a.x - h, x1: a.x + h, y0: a.y, y1: b.y };
          for (const { id, p, b: pb } of parts) {
            if (p.z + p.h <= 350 || p.z >= 1800) continue; // pódium, schod, horné skrinky
            expect(overlap(zone, pb), `${o.id} blokuje ${id}`).toBe(false);
          }
        }
      }
    });

    it(`${s}: každé dvere vedú medzi miestnosťami (vstup a balkón von)`, () => {
      const rooms = roomsIn(s);
      const roomAt = (p: Point) => rooms.find((r) => pointInPolygon(p, r.outline))?.id;
      for (const w of walls) {
        for (const o of openingsOf(w, byt3kk.openings, s).filter((x) => x.kind !== 'window' && x.kind !== 'niche')) {
          const c = pointOnWall(w, o.offset + o.width / 2);
          const d = w.thickness / 2 + 60;
          const horizontal = w.start.y === w.end.y;
          const sides = horizontal ? [{ x: c.x, y: c.y - d }, { x: c.x, y: c.y + d }] : [{ x: c.x - d, y: c.y }, { x: c.x + d, y: c.y }];
          const [r1, r2] = sides.map(roomAt);
          const outward = o.id === 'o-vstup' || o.kind === 'balcony-door';
          if (o.kind === 'balcony-door') {
            // balkónové dvere: z miestnosti na balkón
            const outdoor = rooms.filter((r) => r.outdoor).map((r) => r.id);
            expect([r1, r2].filter((x) => x && outdoor.includes(x)), o.id).toHaveLength(1);
            expect([r1, r2].filter((x) => x && !outdoor.includes(x)), o.id).toHaveLength(1);
          } else if (outward) expect([r1, r2].filter(Boolean).length, o.id).toBe(1);
          else {
            expect(r1, o.id).toBeDefined();
            expect(r2, o.id).toBeDefined();
            expect(r1, o.id).not.toBe(r2);
          }
        }
      }
    });
  }
});

describe('1:1 – plochy', () => {
  it('celková plocha bytu (DPS) sa po prestavbe zmení len o steny', () => {
    const sum = (s: ViewState) => roomsIn(s).reduce((a, r) => a + polygonAreaM2(r.outline), 0);
    expect(Math.abs(sum('current') - sum('new'))).toBeLessThan(1);
  });
});
