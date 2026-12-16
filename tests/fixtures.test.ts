import { describe, expect, it } from 'vitest';
import { byt3kk } from '../data/building/byt-3kk';
import { pointInPolygon } from '../src/geometry/walk';

describe('zariadenie súčasného stavu', () => {
  const fixtures = byt3kk.fixtures ?? [];

  it('má kuchyňu, sedačku, radiátory a schody', () => {
    const kinds = new Set(fixtures.map((f) => f.kind));
    for (const k of ['kitchen', 'furniture', 'radiator', 'step']) expect(kinds.has(k as never)).toBe(true);
  });

  it('nový stav má nábytok na mieru, sanitu a klimatizáciu', () => {
    const kinds = new Set(fixtures.filter((f) => f.states.includes('new')).map((f) => f.kind));
    for (const k of ['kitchen', 'furniture', 'sanitary', 'hvac']) expect(kinds.has(k as never)).toBe(true);
  });

  it.each(['current', 'new'] as const)('každý diel leží v miestnosti a pod stropom (%s)', (state) => {
    const rooms = byt3kk.rooms.filter((r) => r.states.includes(state));
    for (const f of fixtures.filter((x) => x.states.includes(state))) {
      for (const p of f.parts) {
        const c = { x: p.x + p.w / 2, y: p.y + p.d / 2 };
        expect(rooms.some((r) => pointInPolygon(c, r.outline)), `${f.id} mimo miestností`).toBe(true);
        expect(p.z + p.h).toBeLessThanOrEqual(byt3kk.ceilingHeight);
      }
    }
  });

  it('ids sú jedinečné', () => {
    expect(new Set(fixtures.map((f) => f.id)).size).toBe(fixtures.length);
  });
});
