import { describe, expect, it } from 'vitest';
import { byt3kk } from '../data/building/byt-3kk';
import { surfaces } from '../data/variants/varianty';
import { DOOR_SURFACES, isSofaGroup, surfacesFor } from '../src/geometry/selection';

/* Klik na prvok v 3D: vľavo sa otvorí panel s voľbami, ktoré ho menia (bez hľadania v Povrchoch). */
const f = (id: string) => byt3kk.fixtures!.find((x) => x.id === id)!;

describe('výber prvku – voľby pre kliknutý kus', () => {
  it('kuchynská linka: vlastný dekor čiel (nie spoločné drevo), pracovná doska a úchytky', () => {
    const ids = surfacesFor(f('n-kuchyna-linka'));
    expect(ids).toEqual(expect.arrayContaining(['kitRun', 'kitTop', 'kitHandles']));
    expect(ids).not.toContain('wood');
  });
  it('sedací parapet: vlastný dekor korpusu aj sedáku, nie spoločné drevo', () => {
    const ids = surfacesFor(f('n-sedaci-parapet'));
    expect(ids).not.toContain('wood');
    expect(ids.length).toBeGreaterThanOrEqual(2);
  });
  it('gauč: látka; koberec: vlastná farba; patria do skupiny gauča', () => {
    expect(surfacesFor(f('n-sedacka'))).toContain('sofa');
    expect(surfacesFor(f('n-koberec'))).toContain('rug');
    expect(isSofaGroup('n-koberec')).toBe(true);
  });
  it('dvere: krídlo a zárubňa', () => {
    expect(DOOR_SURFACES.every((id) => surfaces.some((s) => s.id === id))).toBe(true);
  });
  it('každý kus nového stavu s dekorom má aspoň jednu voľbu', () => {
    const missing = byt3kk.fixtures!.filter((x) => x.states.includes('new') && x.parts.some((p) => p.mat === 'hickory') && !surfacesFor(x).length).map((x) => x.id);
    expect(missing).toEqual([]);
  });
});

describe('dekor po častiach', () => {
  it('štítky častí nesú indexy dielov; zásuvka = čelo aj telo', async () => {
    const { fixtureDims } = await import('../src/geometry/dims');
    const l = fixtureDims(byt3kk, 'new').find((x) => x.name === 'Kuchyňa – modul 550 pri regáli, zásuvka spodná (410)')!;
    expect(l.idx!.length).toBeGreaterThan(1);
    const f = byt3kk.fixtures!.find((x) => x.id === l.fixtureId)!;
    expect(l.idx!.some((i) => f.parts[i].mat === 'hickory')).toBe(true);
  });
  it('setPartDecor uloží a vráti dekor vybraných dielov, neplatný dekor ignoruje', async () => {
    const { useApp } = await import('../src/store/useApp');
    const { decors } = await import('../data/catalog/povrchy');
    const v = useApp.getState().variantId;
    const d = decors[0].id;
    useApp.getState().setPartDecor(v, ['n-kuchyna-linka#3', 'n-kuchyna-linka#4'], d);
    expect(useApp.getState().variants.find((x) => x.id === v)!.parts).toMatchObject({ 'n-kuchyna-linka#3': d, 'n-kuchyna-linka#4': d });
    useApp.getState().setPartDecor(v, ['n-kuchyna-linka#3'], 'neexistuje');
    expect(useApp.getState().variants.find((x) => x.id === v)!.parts!['n-kuchyna-linka#3']).toBe(d);
    useApp.getState().setPartDecor(v, ['n-kuchyna-linka#3', 'n-kuchyna-linka#4'], null);
    expect(useApp.getState().variants.find((x) => x.id === v)!.parts).toEqual({});
  });
  it('v režime výberu častí klik dvierka neotvára', async () => {
    const { useApp } = await import('../src/store/useApp');
    useApp.getState().setPicking(true);
    useApp.getState().toggleFront('x');
    expect(useApp.getState().frontsOpen.x).toBeFalsy();
    useApp.getState().setPicking(false);
  });
});
