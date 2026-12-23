import { describe, expect, it } from 'vitest';
import { presetVariants } from '../data/variants/varianty';
import { klucTvaru } from '../src/scene/fotky/miesta';
import { POVODNE, povodnyByt, povodnyTvar, variantFotky } from '../src/store/fotka';

const kluc = (byt = povodnyByt(), v = presetVariants[0]) => klucTvaru(byt, { viewState: 'new', scene: 'summer', variant: v, ...POVODNE });

describe('fotky pri každom nastavení', () => {
  it('kľúč nezávisí od posledných číslic (Safari a Chrome počítajú sínusy inak)', () => {
    const posun = (o: unknown): unknown =>
      typeof o === 'number' && !Number.isInteger(o) ? o + 1e-11 : Array.isArray(o) ? o.map(posun) : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, posun(v)])) : o;
    expect(kluc(posun(povodnyByt()) as ReturnType<typeof povodnyByt>)).toBe(povodnyTvar('summer'));
  });
  it('skutočná zmena rozmeru kľúč zmení', () => {
    const b = povodnyByt();
    expect(kluc({ ...b, ceilingHeight: b.ceilingHeight + 1 })).not.toBe(povodnyTvar('summer'));
  });
  it('každý variant má na fotke pôvodný tvar a svoje dekory', () => {
    for (const v of presetVariants) {
      expect(kluc(povodnyByt(), variantFotky(v)), v.id).toBe(povodnyTvar('summer'));
      expect(variantFotky(v).rooms).toBe(v.rooms);
    }
  });
});
