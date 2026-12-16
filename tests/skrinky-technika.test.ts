import { describe, expect, it } from 'vitest';
import { byt3kk } from '../data/building/byt-3kk';
import { frontKey, frontLeaf } from '../src/geometry/fronts';
import { wallLength, wallPieceOutline } from '../src/geometry/walls';
import { isVisibleIn, type FixturePart, type Point } from '../src/types/model';

/*
 * Technická kontrola skríň v spálni, ktorá uvažuje skutočné kovanie:
 *  - nasadené dvierka na skrytých závesoch (tip-on): pri otváraní sa hrana na strane pántov
 *    vysunie pred líce a do strany približne o hrúbku dvierok → tam musí byť voľno,
 *  - dvierka nesmú siahať na podlahu (nerovnosť podlahy, rektifikácia),
 *  - škáry medzi čelami 2–4 mm, pod stropom 20 mm.
 * Presné hodnoty závisia od konkrétneho kovania – tu sú bezpečné orientačné minimá.
 */
const T = 20; // hrúbka dvierok = vysunutie hrany pri pántoch
const FLOOR_GAP = 5;
const ROOM = ['n-spalna-satnik', 'n-spalna-skrina-stol'];
const fixtures = byt3kk.fixtures!.filter((f) => f.states.includes('new'));
const doors = fixtures
  .filter((f) => ROOM.includes(f.id))
  .flatMap((f) => f.parts.flatMap((p) => (p.swing ? [{ f, p, l: frontLeaf(p)!, key: frontKey(f.id, frontLeaf(p)!) }] : [])));
/** jedny dvierka = všetky diely s rovnakým kľúčom (sklo + rám) */
const byKey = [...new Map(doors.map((d) => [d.key, doors.filter((x) => x.key === d.key)])).values()].map((parts) => {
  const ps = parts.map((x) => x.p);
  const box: FixturePart = {
    ...ps[0],
    x: Math.min(...ps.map((p) => p.x)),
    y: Math.min(...ps.map((p) => p.y)),
    z: Math.min(...ps.map((p) => p.z)),
    w: Math.max(...ps.map((p) => p.x + p.w)) - Math.min(...ps.map((p) => p.x)),
    d: Math.max(...ps.map((p) => p.y + p.d)) - Math.min(...ps.map((p) => p.y)),
    h: Math.max(...ps.map((p) => p.z + p.h)) - Math.min(...ps.map((p) => p.z)),
  };
  return { key: parts[0].key, f: parts[0].f, p: box, l: parts[0].l };
});
const walls = byt3kk.walls.filter((w) => isVisibleIn(w.status, 'new')).map((w) => ({ id: w.id, o: wallPieceOutline(w, 0, wallLength(w)) }));
const others = fixtures.filter((f) => f.kind !== 'textile' && f.kind !== 'light');

const overlap = (a: FixturePart, b: FixturePart, tol = 0.5) => {
  const o = (a0: number, a1: number, b0: number, b1: number) => Math.min(a1, b1) - Math.max(a0, b0) > tol;
  return o(a.x, a.x + a.w, b.x, b.x + b.w) && o(a.y, a.y + a.d, b.y, b.y + b.d) && o(a.z, a.z + a.h, b.z, b.z + b.h);
};
const inPoly = (q: Point, poly: Point[]) => {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++)
    if (poly[i].y > q.y !== poly[j].y > q.y && q.x < ((poly[j].x - poly[i].x) * (q.y - poly[i].y)) / (poly[j].y - poly[i].y) + poly[i].x) c = !c;
  return c;
};

/** Zóna pri pántoch: T za hranou dvierok (na strane pántov) a T pred lícom. */
function hingeZone(d: (typeof byKey)[number]): FixturePart {
  const { l, p } = d;
  const dir = { x: Math.round(Math.cos(l.closed)), y: Math.round(Math.sin(l.closed)) };
  const out = { x: Math.round(Math.cos(l.open)), y: Math.round(Math.sin(l.open)) };
  const a = { x: l.hinge.x - dir.x * T, y: l.hinge.y - dir.y * T };
  const b = { x: l.hinge.x + out.x * T, y: l.hinge.y + out.y * T };
  return { ...p, x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(b.x - a.x) || T, d: Math.abs(b.y - a.y) || T };
}

describe('skrine v spálni – technická kontrola kovania', () => {
  it('nasadené dvierka: pri pántoch je voľno na vysunutie hrany (stena, susedná skriňa, pódium)', () => {
    const hits: string[] = [];
    for (const d of byKey) {
      const z = hingeZone(d);
      for (const f of others)
        f.parts.forEach((q, i) => {
          if (f.id === d.f.id && !q.swing) return; // vlastný korpus je za lícom
          if (f.id === d.f.id && q.swing && frontKey(f.id, frontLeaf(q)!) === d.key) return;
          if (overlap(z, q)) hits.push(`${d.key} × ${f.id}#${i}`);
        });
      const c = { x: z.x + z.w / 2, y: z.y + z.d / 2 };
      for (const w of walls) if (inPoly(c, w.o)) hits.push(`${d.key} × ${w.id}`);
    }
    expect([...new Set(hits)]).toEqual([]);
  });

  it(`spodné dvierka nesiahajú na podlahu (≥ ${FLOOR_GAP} mm)`, () => {
    const low = byKey.filter((d) => d.p.z < 100).map((d) => [d.key, d.p.z] as const);
    expect(low.filter(([, z]) => z < FLOOR_GAP)).toEqual([]);
  });

  it('škáry medzi dvierkami 2–4 mm a 20 mm pod stropom', () => {
    const bad: string[] = [];
    for (const a of byKey)
      for (const b of byKey) {
        if (a.key >= b.key || a.f.id !== b.f.id) continue;
        const sameRow = a.p.z === b.p.z;
        const gap = sameRow
          ? Math.max(b.p.x - (a.p.x + a.p.w), a.p.x - (b.p.x + b.p.w), b.p.y - (a.p.y + a.p.d), a.p.y - (b.p.y + b.p.d))
          : Math.max(b.p.z - (a.p.z + a.p.h), a.p.z - (b.p.z + b.p.h));
        const adjacent = sameRow ? gap < 10 : Math.abs(a.p.x - b.p.x) < 1 && Math.abs(a.p.y - b.p.y) < 1 && gap < 10;
        if (adjacent && (gap < 2 || gap > 4)) bad.push(`${a.key} | ${b.key}: ${gap}`);
      }
    expect(bad).toEqual([]);
    for (const d of byKey.filter((x) => x.p.z > 1000)) expect(byt3kk.ceilingHeight - (d.p.z + d.p.h), d.key).toBe(20);
  });
});
