import { describe, expect, it } from 'vitest';
import { tiles, tileTypes } from '../data/catalog/povrchy';
import { surfaces } from '../data/variants/varianty';

/* Katalógy CE.SI. 2027: výber typu (kolekcia + formát), potom farby. */
const cesi = tiles.filter((t) => t.id.startsWith('cesi-') && t.kolekcia.startsWith('CE.SI. ') && !['CE.SI. I Colori', 'CE.SI. Full Body'].includes(t.kolekcia));

describe('CE.SI. katalóg obkladov a dlažieb', () => {
  it('všetky typy z katalógov a ich počty farieb', () => {
    const count = (k: string) => cesi.filter((t) => t.kolekcia === k).length;
    expect(count('CE.SI. I Classici 20 × 20')).toBe(54); // 38 matt + 16 lucidi
    expect(count('CE.SI. 6x25')).toBe(25);
    expect(count('CE.SI. Metro 7,5 × 15')).toBe(12);
    expect(count('CE.SI. I Tecnici 10 × 10')).toBe(16);
    expect(count('CE.SI. I Tecnici 20 × 20')).toBe(11);
    expect(count('CE.SI. 10x10 Ottagono')).toBe(10);
    expect(count('CE.SI. Butterfly 2,5 × 5 (sieťka)')).toBe(10);
    expect(tileTypes()).toContain('CE.SI. I Classici 10 × 30');
    // všetky formáty z katalógov: I Classici 11, 6x25 1, Metro 3, I Tecnici 8, Ottagono 1, Butterfly 1
    const types = tileTypes().filter((k) => k.startsWith('CE.SI. ') && !['CE.SI. I Colori', 'CE.SI. Full Body'].includes(k));
    expect(types).toHaveLength(25);
    for (const f of ['5 × 5', '10 × 10', '15 × 15', '5 × 20', '10 × 20', '20 × 60', 'mozaika 2,5 × 2,5 (sieťka)', 'mozaika 3 × 10 (sieťka)']) expect(types).toContain(`CE.SI. I Classici ${f}`);
    for (const f of ['15 × 15', 'mozaika 5 × 5 (sieťka)', 'šesťuholník 5 × 5 (sieťka)']) expect(types).toContain(`CE.SI. I Tecnici ${f}`);
    expect(types).toContain('CE.SI. Metro 7,5 × 7,5 diamantato (fazeta)');
  });

  it('jedinečné id a platné odtiene', () => {
    expect(new Set(tiles.map((t) => t.id)).size).toBe(tiles.length);
    for (const t of cesi) expect(t.farba, t.id).toMatch(/^#[0-9A-F]{6}$/);
  });

  it('full body R10 A+B (I Tecnici, Ottagono, Butterfly) je protišmyk, glazovaná gres nie', () => {
    for (const t of cesi) {
      const fullBody = /Tecnici|Ottagono|Butterfly/.test(t.kolekcia);
      expect(t.protismyk, t.id).toBe(fullBody);
    }
  });

  it('podlaha sprchy ponúka z CE.SI. iba full body typy', () => {
    const shower = surfaces.find((s) => s.id === 'showerFloor')!;
    const types = new Set(shower.allowed().filter((id) => id.startsWith('cesi-')).map((id) => tiles.find((t) => t.id === id)!.kolekcia));
    expect([...types].filter((k) => /Classici|Metro|^CE\.SI\. 6x25/.test(k))).toEqual([]);
    expect(types.has('CE.SI. I Tecnici 20 × 20')).toBe(true);
  });
});
