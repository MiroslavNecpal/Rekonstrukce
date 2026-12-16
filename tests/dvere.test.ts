import { describe, expect, it } from 'vitest';
import { byt3kk } from '../data/building/byt-3kk';
import { doorLeaf, LEAF_T, wallLength, wallPieceOutline } from '../src/geometry/walls';
import { isVisibleIn, type ViewState } from '../src/types/model';

/*
 * Dvere podľa výkresov: smer otvárania (oblúky v pôdoryse zariadenia M 1:50,
 * detaily Kúpeľňa a Skříň předsíň M 1:30) a voľná dráha krídla.
 */
const EXPECTED: Record<string, { hinge: [number, number]; opensInto: string }> = {
  // pánty [x, y] v mm (±60), miestnosť, do ktorej sa krídlo otvára
  'o-vstup': { hinge: [8341, 378], opensInto: 'r-predsien-nova' },
  'o-izba-dvere': { hinge: [4730, 2128], opensInto: 'r-izba' },
  'o-kupelna-dvere': { hinge: [5941, 3662], opensInto: 'r-kupelna' }, // líce skrine 5901 + krídlo 40
  'o-wc-dvere': { hinge: [7346, 1714], opensInto: 'r-predsien-nova' },
  'o-kuchyna-dvere': { hinge: [5056, 5208], opensInto: 'r-predsien-nova' },
  'o-spalna-dvere': { hinge: [4115, 7604], opensInto: 'r-spalna' },
};

const leaves = byt3kk.openings.flatMap((o) => {
  const w = byt3kk.walls.find((x) => x.id === o.wallId)!;
  const l = doorLeaf(w, o);
  return l ? [{ o, w, l }] : [];
});

const inPoly = (p: { x: number; y: number }, poly: { x: number; y: number }[]) => {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) c = !c;
  }
  return c;
};

/** body krídla (os aj hrúbka) pri danom uhle, vynechá prvých 60 mm pri pántoch */
function leafPoints(l: ReturnType<typeof doorLeaf> & object, angle: number) {
  const d = { x: Math.cos(angle), y: Math.sin(angle) };
  const n = { x: d.y * l.thicknessSide, y: -d.x * l.thicknessSide };
  const pts = [];
  for (let s = 60; s <= l.width; s += 20) for (const t of [2, LEAF_T / 2, LEAF_T - 2]) pts.push({ x: l.hinge.x + d.x * s + n.x * t, y: l.hinge.y + d.y * s + n.y * t });
  return pts;
}

describe('dvere podľa výkresov', () => {
  it('všetky dvere bytu majú krídlo so smerom otvárania', () => {
    expect(leaves.map((x) => x.o.id).sort()).toEqual(Object.keys(EXPECTED).sort());
  });

  it.each(Object.entries(EXPECTED))('%s: pánty a smer otvárania', (id, exp) => {
    const { l } = leaves.find((x) => x.o.id === id)!;
    expect(Math.hypot(l.hinge.x - exp.hinge[0], l.hinge.y - exp.hinge[1])).toBeLessThan(60);
    const room = byt3kk.rooms.find((r) => r.id === exp.opensInto)!;
    const mid = { x: l.hinge.x + Math.cos(l.open) * l.width * 0.9, y: l.hinge.y + Math.sin(l.open) * l.width * 0.9 };
    expect(inPoly(mid, room.outline)).toBe(true);
  });

  it('otvorené aj zatvorené krídlo je 90° od seba a zatvorené leží v otvore', () => {
    for (const { o, l } of leaves) {
      const d = Math.abs(Math.atan2(Math.sin(l.open - l.closed), Math.cos(l.open - l.closed)));
      expect(d, o.id).toBeCloseTo(Math.PI / 2, 5);
      expect(l.width, o.id).toBe(o.width - (o.frame === 'classic' ? 80 : 6));
    }
  });

  it('dvere v skrini na chodbe sú v rovine čiel skrine a v dekore skrine', () => {
    const bath = leaves.find((x) => x.o.id === 'o-kupelna-dvere')!;
    const wardrobe = byt3kk.fixtures!.find((f) => f.id === 'n-skrina-predsien')!;
    // líce krídla = líce skrine (čelá, lišty a panel nad dverami), korpus je za lícom
    expect(Math.min(...wardrobe.parts.map((p) => p.x))).toBe(bath.l.hinge.x - 40);
    expect(wardrobe.parts.filter((p) => p.swing || p.front).every((p) => p.x === bath.l.hinge.x - 40)).toBe(true);
    expect(bath.l.color).toBe('hickory');
    // krídlo končí pod horným modulom skrine (pevný panel nad dverami)
    const panel = wardrobe.parts.find((p) => p.front && p.d === 800)!;
    const top = panel.z;
    expect(bath.l.bottom + bath.l.height).toBeLessThan(top);
  });

  describe.each(['current', 'new'] as const)('voľná dráha krídla – %s', (state: ViewState) => {
    const parts = (byt3kk.fixtures ?? [])
      .filter((f) => f.states.includes(state) && f.kind !== 'textile' && f.kind !== 'light')
      .flatMap((f) => f.parts.map((p) => ({ id: f.id, p })));
    const walls = byt3kk.walls.filter((w) => isVisibleIn(w.status, state));
    const here = leaves.filter(({ o }) => isVisibleIn(o.status, state));

    it.each(here.map((x) => [x.o.id, x] as const))('%s: krídlo nenarazí do nábytku ani steny', (_id, { w, l }) => {
      const hits = new Set<string>();
      const steps = 12;
      const delta = Math.atan2(Math.sin(l.open - l.closed), Math.cos(l.open - l.closed));
      for (let k = 0; k <= steps; k++) {
        const a = l.closed + (delta * k) / steps;
        for (const q of leafPoints(l, a)) {
          for (const { id, p } of parts) {
            const zHit = p.z < l.bottom + l.height && p.z + p.h > l.bottom;
            if (zHit && q.x > p.x + 1 && q.x < p.x + p.w - 1 && q.y > p.y + 1 && q.y < p.y + p.d - 1) hits.add(id);
          }
          for (const x of walls) {
            if (x.id === w.id) continue;
            const ol = wallPieceOutline(x, 0, wallLength(x));
            if (inPoly(q, ol)) hits.add(x.id);
          }
        }
      }
      expect([...hits]).toEqual([]);
    });
  });
});

describe('skriňa na chodbe podľa výkresu Skříň předsíň', () => {
  it('nika na vysávač v module 720 je otvorená a rozvádzač zasahuje aj do modulu 450', async () => {
    const { HALL_VACUUM } = await import('../data/building/zariadenie-nove');
    const w = byt3kk.fixtures!.find((f) => f.id === 'n-skrina-predsien')!;
    const doors720 = w.parts.filter((p) => p.swing && p.y >= 4462 && p.y < 5208);
    expect(Math.min(...doors720.map((p) => p.z))).toBeGreaterThan(HALL_VACUUM);
    // v module 450 (1652–2102) nie je chrbát ani polica v zóne rozvádzača 900–1610
    const in450 = w.parts.filter((p) => p.y >= 1652 && p.y + p.d <= 2102 && !p.arc);
    expect(in450.filter((p) => p.z < 1610 && p.z + p.h > 900 && p.h < 100).length).toBe(0);
    expect(in450.filter((p) => p.d === 450 && p.w === 8 && p.z < 1610 && p.z + p.h > 900).length).toBe(0);
  });
});
