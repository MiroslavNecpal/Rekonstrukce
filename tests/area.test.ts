import { describe, expect, it } from 'vitest';
import { areaDeviation, polygonAreaM2 } from '../src/geometry/area';
import { demoBuilding } from '../data/building/demo';

describe('plocha miestností', () => {
  it('počíta plochu obdĺžnika v m²', () => {
    const rect = [
      { x: 0, y: 0 },
      { x: 4000, y: 0 },
      { x: 4000, y: 2500 },
      { x: 0, y: 2500 },
    ];
    expect(polygonAreaM2(rect)).toBeCloseTo(10, 6);
  });

  // V etape 1 sa tento test spustí aj nad skutočným bytom: tolerancia ±1 % voči výkresu.
  it.each(demoBuilding.rooms.filter((r) => r.drawingArea))(
    'miestnosť $number $name sedí s výkresom (±1 %)',
    (room) => {
      expect(areaDeviation(room.outline, room.drawingArea!)).toBeLessThanOrEqual(0.01);
    },
  );
});
