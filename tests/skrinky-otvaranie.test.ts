import { describe, expect, it } from 'vitest';
import { byt3kk } from '../data/building/byt-3kk';
import { frontAngle, frontKey, frontLeaf, frontPoints } from '../src/geometry/fronts';
import { wallLength, wallPieceOutline } from '../src/geometry/walls';
import { pointInPolygon } from '../src/geometry/walk';
import { isVisibleIn, type FixturePart, type Point } from '../src/types/model';

/* Otváranie dvierok skríň v spálni: všetky čelá sa otvárajú a pri otvorení nikam nenarazia. */
const ROOM = ['n-spalna-satnik', 'n-spalna-skrina-stol'];
const fixtures = byt3kk.fixtures!.filter((f) => f.states.includes('new'));
const fronts = fixtures
  .filter((f) => ROOM.includes(f.id))
  .flatMap((f) => f.parts.flatMap((p) => (p.swing ? [{ f, p, l: frontLeaf(p)! }] : [])));
const walls = byt3kk.walls.filter((w) => isVisibleIn(w.status, 'new')).map((w) => ({ id: w.id, o: wallPieceOutline(w, 0, wallLength(w)) }));
// textil a svetlá sú drobnosti; kreslo je pohyblivé – na mieste z výkresu dovolí spodným
// dvierkam modulu len ~35° (pri oboch stranách pántov), pred otvorením ho treba odsunúť
const obstacles = fixtures
  .filter((f) => f.kind !== 'textile' && f.kind !== 'light' && f.id !== 'n-spalna-stolicka')
  .flatMap((f) => f.parts.map((p, i) => ({ id: `${f.id}#${i}`, fid: f.id, p })));
const keys = (id: string) => new Set(fronts.filter((x) => x.f.id === id).map((x) => frontKey(id, x.l)));

describe('otváranie skríň v spálni', () => {
  it('šatník: vitrína aj modul majú po jedných dvierkach na celú výšku; stôl: iba 2 horné dvierka (spodok otvorený)', () => {
    expect(keys('n-spalna-satnik').size).toBe(2);
    expect(keys('n-spalna-skrina-stol').size).toBe(2);
    const desk = fronts.filter((x) => x.f.id === 'n-spalna-skrina-stol');
    expect(desk.every((x) => x.p.z >= 1750)).toBe(true);
  });

  it('vitrína aj modul vedľa nej majú pánty na východnej strane (otvárajú sa rovnakým smerom)', () => {
    const w = fronts.filter((x) => x.f.id === 'n-spalna-satnik');
    for (const { p, l } of w) expect(l.hinge.x, `${p.mat} z ${p.z}`).toBeGreaterThan(p.x + (p.w > 100 ? p.w / 2 : 0) - 600);
    // os pántov každých dvierok je na ich východnom okraji
    const doorsByKey = new Map<string, FixturePart[]>();
    for (const { f, p, l } of w) doorsByKey.set(frontKey(f.id, l), [...(doorsByKey.get(frontKey(f.id, l)) ?? []), p]);
    for (const [k, ps] of doorsByKey) {
      const l = frontLeaf(ps[0])!;
      expect(l.hinge.x, k).toBe(Math.max(...ps.map((p) => p.x + p.w)));
    }
  });

  it('dvierka sa otvárajú do izby', () => {
    const room = byt3kk.rooms.find((r) => r.id === 'r-spalna')!;
    for (const { f, l } of fronts) {
      const tip = { x: l.hinge.x + Math.cos(l.open) * l.width * 0.9, y: l.hinge.y + Math.sin(l.open) * l.width * 0.9 };
      expect(pointInPolygon(tip, room.outline), f.id).toBe(true);
    }
  });

  it.each(fronts.map((x, i) => [`${x.f.id}#${i}`, x] as const))('%s: pri otváraní nenarazí', (_id, { f, p, l }) => {
    const hits = new Set<string>();
    for (let k = 1; k <= 24; k++) {
      for (const q of frontPoints(l, frontAngle(l, k / 24))) {
        for (const o of obstacles) {
          if (o.p.swing && o.fid === f.id) continue; // ostatné dvierka tej istej skrine (vlastný korpus kontrolujeme)
          if (o.p.z >= p.z + p.h || o.p.z + o.p.h <= p.z) continue;
          if (inside(q, o.p)) hits.add(o.id);
        }
        for (const w of walls) if (pointInPolygon(q, w.o)) hits.add(w.id);
      }
    }
    expect([...hits]).toEqual([]);
  });

  it('všetky dvierka naraz otvorené sa nedotýkajú – okrem dvierok šatníka a južných horných nad stolom (pánty oboch pri rohu)', () => {
    const open = fronts.map(({ f, p, l }) => ({ key: frontKey(f.id, l), p, box: openBox(l, p) }));
    const hits: string[] = [];
    for (const a of open)
      for (const b of open) {
        if (a.key === b.key) continue;
        if (overlap(a.box, b.box)) hits.push([a.key, b.key].sort().join(' × '));
      }
    // horné dvierka šatníka (pánty pri stole) a južné horné dvierka nad stolom (pánty pri šatníku)
    // sa otvárajú do toho istého rohu – naraz otvorené sa zrazia, jedny treba najprv zavrieť
    expect([...new Set(hits)]).toEqual(['n-spalna-satnik@3517,5908,5 × n-spalna-skrina-stol@3570,5961,1750']);
  });

  it('kreslo stojí podľa výkresu: stred sedáka 59 mm pred čelom stola, sedák a opierky pod doskou', () => {
    const chair = fixtures.find((f) => f.id === 'n-spalna-stolicka')!;
    const desk = fixtures.find((f) => f.id === 'n-spalna-skrina-stol')!;
    const seat = chair.parts.find((p) => p.r)!;
    const front = Math.min(...desk.parts.map((p) => p.x));
    expect(Math.round(front - (seat.x + seat.w / 2))).toBe(59);
    expect(seat.w).toBe(450);
    const clash = chair.parts.flatMap((m, i) => desk.parts.filter((o) => overlap(m, o)).map(() => `#${i}`));
    expect(clash).toEqual([]);
    const top = desk.parts.find((p) => p.h === 30)!;
    expect(Math.max(...chair.parts.filter((p) => p.x + p.w > front).map((p) => p.z + p.h))).toBeLessThanOrEqual(top.z);
  });
});

function inside(q: Point, b: FixturePart) {
  return q.x > b.x + 1 && q.x < b.x + b.w - 1 && q.y > b.y + 1 && q.y < b.y + b.d - 1;
}
function overlap(a: FixturePart, b: FixturePart) {
  const o = (a0: number, a1: number, b0: number, b1: number) => Math.min(a1, b1) - Math.max(a0, b0) > 0.5;
  return o(a.x, a.x + a.w, b.x, b.x + b.w) && o(a.y, a.y + a.d, b.y, b.y + b.d) && o(a.z, a.z + a.h, b.z, b.z + b.h);
}
/** Obdĺžnik krídla otvoreného o 90°. */
function openBox(l: NonNullable<ReturnType<typeof frontLeaf>>, p: FixturePart): FixturePart {
  const angle = frontAngle(l, 1);
  const d = { x: Math.round(Math.cos(angle)), y: Math.round(Math.sin(angle)) };
  const nrm = { x: d.y * l.side, y: -d.x * l.side };
  const a = l.hinge;
  const b = { x: a.x + d.x * l.width + nrm.x * l.thickness, y: a.y + d.y * l.width + nrm.y * l.thickness };
  return { ...p, x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(b.x - a.x), d: Math.abs(b.y - a.y) };
}
