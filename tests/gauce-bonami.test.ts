import { describe, expect, it } from 'vitest';
import { sofaModels } from '../data/catalog/gauce';
import { clampSofa, sofaFixtures, SOFA_DEFAULT } from '../data/building/zariadenie-nove';
import { decorById } from '../data/catalog/povrchy';
import { surfaces } from '../data/variants/varianty';

const bbox = (model: string, shape = SOFA_DEFAULT.shape) => {
  const parts = sofaFixtures({ ...SOFA_DEFAULT, model, shape }).find((f) => f.id === 'n-sedacka')!.parts;
  const x0 = Math.min(...parts.map((q) => q.x));
  const x1 = Math.max(...parts.map((q) => q.x + q.w));
  const y0 = Math.min(...parts.map((q) => q.y));
  const y1 = Math.max(...parts.map((q) => q.y + q.d));
  const h = Math.max(...parts.map((q) => q.z + q.h));
  return { w: y1 - y0, d: x1 - x0, h, parts };
};

describe('gauče z Bonami v skutočných rozmeroch', () => {
  it('katalóg: 4 rady, každý model má rozmery a aspoň 3 farby; farby sú látky pre povrch Sedačka', () => {
    expect(new Set(sofaModels.map((m) => m.rad))).toEqual(new Set(['Lucien', 'Nanea', 'Luki', 'Loretto', 'KIVIK']));
    const sofa = surfaces.find((s) => s.id === 'sofa')!;
    for (const m of sofaModels) {
      expect(m.rozmery.w).toBeGreaterThan(1500);
      // IKEA: jeden konkrétny poťah, ktorý si používateľ vybral
      expect(m.farby.length).toBeGreaterThanOrEqual(m.obchod ? 1 : 3);
      for (const f of m.farby) {
        expect(decorById(f.id)?.farba).toMatch(/^#[0-9A-F]{6}$/);
        expect(sofa.allowed()).toContain(f.id);
      }
    }
  });

  it('pôdorys a výška gauča = šírka × hĺbka × výška modelu (1:1)', () => {
    for (const m of sofaModels) {
      const b = bbox(m.id);
      expect([m.id, b.w, b.d, b.h]).toEqual([m.id, m.rozmery.w, m.rozmery.d, m.rozmery.h]);
    }
  });

  it('levý roh je pri sedení vpravo (na juhu), pravý roh vľavo; variabilný podľa voľby', () => {
    const southY = (id: string, shape = SOFA_DEFAULT.shape) => {
      const b = bbox(id, shape);
      const deep = b.parts.filter((q) => q.name === 'Ležadlo' || q.name === 'Roh');
      return Math.min(...deep.map((q) => q.y)) === Math.min(...b.parts.map((q) => q.y));
    };
    expect(southY('loretto-lezadlo-lavy-samet')).toBe(true);
    expect(southY('loretto-lezadlo-pravy-samet')).toBe(false);
    expect(southY('luki-lezadlo-obe-latka', 'lezadlo-vpravo')).toBe(true);
    expect(southY('luki-lezadlo-obe-latka', 'lezadlo-vlavo')).toBe(false);
  });

  it('IKEA KIVIK: 280 × 163 × 83, ležadlo vľavo (pri sedení vpravo = na juhu) široké 90 cm', () => {
    const b = bbox('kivik-lezadlo-lavy-latka');
    expect([b.w, b.d, b.h]).toEqual([2800, 1630, 830]);
    const ch = b.parts.filter((q) => q.name === 'Ležadlo');
    expect(Math.max(...ch.map((q) => q.y + q.d)) - Math.min(...ch.map((q) => q.y))).toBe(900);
  });

  it('neznámy model (staré uloženie) = vlastný gauč podľa výkresu', () => {
    expect(clampSofa({ model: 'neexistuje' }).model).toBe('');
  });
});
