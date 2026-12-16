import { describe, expect, it } from 'vitest';
import { tiles, tileTypes } from '../data/catalog/povrchy';
import { PRIMUS_COLORS, PRIMUS_PLAIN } from '../data/catalog/primus';
import { surfaces } from '../data/variants/varianty';

const pv = tiles.filter((t) => t.id.startsWith('pv-'));

describe('Primus Vitória Technical – celý katalóg', () => {
  it('42 farieb, každá v lesku aj v macie, 12 formátov hladkého obkladu', () => {
    expect(PRIMUS_COLORS).toHaveLength(42);
    for (const c of PRIMUS_COLORS) {
      expect(PRIMUS_PLAIN[`${c.kod}.0`], c.nazov).toBeDefined();
      expect(PRIMUS_PLAIN[`${c.kod}.1`], c.nazov).toBeDefined();
    }
    expect(new Set(Object.values(PRIMUS_PLAIN).flat()).size).toBe(12);
  });

  it('položky sú jedinečné a s platnou farbou; typy podľa povrchu a formátu', () => {
    expect(new Set(pv.map((t) => t.id)).size).toBe(pv.length);
    for (const t of pv) expect(t.farba).toMatch(/^#[0-9A-F]{6}$/i);
    const types = tileTypes().filter((k) => k.startsWith('Primus Vitória'));
    expect(types).toContain('Primus Vitória Technical hladký 30 × 60 mat');
    expect(types).toContain('Primus Vitória Technical fazeta (Bis) 7,5 × 15 lesk');
    expect(types).toContain('Primus Vitória Technical vlnitý (Ondulado) 20 × 30 lesk');
    expect(types).toContain('Primus Vitória Technical Floor 20 × 20 protišmyk (Antislip)');
  });

  it('do sprchy iba Antislip z Primus (6 farieb)', () => {
    const shower = surfaces.find((s) => s.id === 'showerFloor')!.allowed();
    const inShower = pv.filter((t) => shower.includes(t.id));
    expect(inShower).toHaveLength(6);
    for (const t of inShower) expect(t.protismyk).toBe(true);
  });
});
