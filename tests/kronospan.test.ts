import { describe, expect, it } from 'vitest';
import { kronospan } from '../data/catalog/kronospan';
import { decorById, decors } from '../data/catalog/povrchy';
import { surfaces } from '../data/variants/varianty';

/* Dekory Kronospan z tabuľky „Kronospan dekory (CZ)“ v číselníku dekorov nábytku (typ → dekor). */
describe('Kronospan dekory', () => {
  it('celá tabuľka: 235 dekorov, jedinečné kódy, typy z tabuľky', () => {
    expect(kronospan).toHaveLength(235);
    expect(new Set(kronospan.map((k) => k.kod)).size).toBe(235);
    const typy = new Set(kronospan.map((k) => k.typ));
    expect([...typy].sort()).toEqual(['Drevo', 'Jednofarebné', 'Kameň / betón / fantázia', 'Kov', 'Masívne drevo']);
    for (const k of kronospan) expect(k.farba, k.kod).toMatch(/^#[0-9A-F]{6}$/);
  });

  it('v číselníku dekorov bez duplicít s dekormi projektu (K098 Ceramic Red, K5981 Cashmere)', () => {
    const kro = decors.filter((d) => d.id.startsWith('kro-'));
    expect(kro).toHaveLength(233);
    expect(new Set(decors.map((d) => d.id)).size).toBe(decors.length);
    expect(decorById('kro-k098')).toBeUndefined();
    expect(decorById('ceramic-red')!.typ).toBe('Projekt interiéru');
    for (const d of decors) expect(d.typ, d.id).toBeTruthy();
  });

  it('dá sa vybrať pre nábytok (aj po kusoch), nie pre čalúnenie', () => {
    const wood = surfaces.find((s) => s.id === 'wood')!.allowed();
    expect(wood).toContain('kro-k524');
    const sofa = surfaces.find((s) => s.id === 'sofa')!.allowed();
    expect(sofa.some((id) => id.startsWith('kro-'))).toBe(false);
  });
});
