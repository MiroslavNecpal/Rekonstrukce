import { describe, expect, it } from 'vitest';
import { areaDeviation, polygonAreaM2, polygonCentroid } from '../src/geometry/area';
import { openingsOf, solidIntervals, wallLength, wallToBoxes } from '../src/geometry/walls';
import { isVisibleIn } from '../src/types/model';
import { byt3kk } from '../data/building/byt-3kk';

/** Tolerancia digitalizácie voči kótam výkresu (mm). */
const DIM_TOLERANCE = 20;

describe('plocha miestností', () => {
  it('počíta plochu obdĺžnika v m²', () => {
    const rect = [
      { x: 0, y: 0 },
      { x: 4000, y: 0 },
      { x: 4000, y: 2500 },
      { x: 0, y: 2500 },
    ];
    expect(polygonAreaM2(rect)).toBeCloseTo(10, 6);
    expect(polygonCentroid(rect)).toEqual({ x: 2000, y: 1250 });
  });

  // Plochy v m² výkres zatiaľ neuvádza; test sa uplatní, keď ich doplníme do dát.
  const withArea = byt3kk.rooms.filter((r) => r.drawingArea);
  it.skipIf(withArea.length === 0).each(withArea)('miestnosť $number $name sedí s výkresom (±1 %)', (room) => {
    expect(areaDeviation(room.outline, room.drawingArea!)).toBeLessThanOrEqual(0.01);
  });

  it.each(byt3kk.rooms)('miestnosť $number $name má zmysluplnú plochu', (room) => {
    const a = polygonAreaM2(room.outline);
    expect(a).toBeGreaterThan(1);
    expect(a).toBeLessThan(40);
  });

  it('nový stav: súčet plôch miestností je rozumný pre byt 3kk', () => {
    const total = byt3kk.rooms
      .filter((r) => r.states.includes('new'))
      .reduce((s, r) => s + polygonAreaM2(r.outline), 0);
    expect(total).toBeGreaterThan(55);
    expect(total).toBeLessThan(75);
  });
});

describe('rozmery voči kótam výkresu', () => {
  it.each(byt3kk.checks ?? [])('$label = $drawing mm (±20 mm)', (c) => {
    const measured = Math.hypot(c.to.x - c.from.x, c.to.y - c.from.y);
    expect(Math.abs(measured - c.drawing)).toBeLessThanOrEqual(DIM_TOLERANCE);
  });
});

describe('steny a otvory', () => {
  const wallIds = new Set(byt3kk.walls.map((w) => w.id));

  it('id stien a otvorov sú jedinečné', () => {
    expect(wallIds.size).toBe(byt3kk.walls.length);
    expect(new Set(byt3kk.openings.map((o) => o.id)).size).toBe(byt3kk.openings.length);
  });

  it.each(byt3kk.openings)('otvor $id leží celý v stene', (o) => {
    expect(wallIds.has(o.wallId)).toBe(true);
    const wall = byt3kk.walls.find((w) => w.id === o.wallId)!;
    expect(o.offset).toBeGreaterThanOrEqual(0);
    expect(o.offset + o.width).toBeLessThanOrEqual(wallLength(wall) + 0.5);
    expect(o.sill + o.height).toBeLessThanOrEqual(byt3kk.ceilingHeight);
  });

  it('otvory v jednej stene sa neprekrývajú', () => {
    for (const w of byt3kk.walls) {
      const ops = openingsOf(w, byt3kk.openings, 'new');
      for (let i = 1; i < ops.length; i++) {
        expect(ops[i].offset).toBeGreaterThanOrEqual(ops[i - 1].offset + ops[i - 1].width);
      }
    }
  });

  it('nový otvor nie je v stene, ktorá sa búra', () => {
    for (const o of byt3kk.openings) {
      const wall = byt3kk.walls.find((w) => w.id === o.wallId)!;
      if (o.status === 'new') expect(wall.status).not.toBe('demolished');
    }
  });

  it('nové priečky sa v súčasnom stave nezobrazujú', () => {
    const current = byt3kk.walls.filter((w) => isVisibleIn(w.status, 'current'));
    expect(current.some((w) => w.status === 'new')).toBe(false);
    const fresh = byt3kk.walls.filter((w) => isVisibleIn(w.status, 'new'));
    expect(fresh.some((w) => w.id === 'w-wc-kupelna')).toBe(true);
  });

  it('otvor rozdelí stenu na plné úseky, parapet a preklad', () => {
    const wall = byt3kk.walls.find((w) => w.id === 'w-izba-zapad')!;
    const ops = openingsOf(wall, byt3kk.openings, 'new');
    expect(solidIntervals(wall, ops)).toEqual([
      // stena 1959–5308, okno izby 2008–3508 (DPS)
      [0, 49],
      [1549, 3349],
    ]);
    const ids = wallToBoxes(wall, ops, byt3kk.ceilingHeight).map((b) => b.id);
    expect(ids).toContain('o-izba-okno#sill');
    expect(ids).toContain('o-izba-okno#head');
  });
});
