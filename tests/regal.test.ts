import { describe, expect, it } from 'vitest';
import { byt3kk } from '../data/building/byt-3kk';
import { clampShelf, DIVIDER_ZONE, SHELF_DEFAULT, SHELF_ID, SHELF_VARIANTS, shelfFixture } from '../data/building/regal';
import { withShelf } from '../src/geometry/shelf';
import { materials } from '../src/scene/materials';

const bb = (ps: { x: number; y: number; w: number; d: number; z: number; h: number }[]) => ({
  x0: Math.min(...ps.map((p) => p.x)),
  x1: Math.max(...ps.map((p) => p.x + p.w)),
  y0: Math.min(...ps.map((p) => p.y)),
  y1: Math.max(...ps.map((p) => p.y + p.d)),
  z0: Math.min(...ps.map((p) => p.z)),
  z1: Math.max(...ps.map((p) => p.z + p.h)),
});

describe('regál na kvety – varianty', () => {
  it('predvolený variant je podľa výkresu (600 × 230, 4 police, 4 stĺpiky)', () => {
    const f = byt3kk.fixtures!.find((x) => x.id === SHELF_ID)!;
    expect(f.parts).toEqual(shelfFixture(SHELF_DEFAULT).parts);
    expect(f.parts.filter((p) => p.name === 'Polica')).toHaveLength(4);
    expect(f.parts.filter((p) => p.name === 'Stĺpik')).toHaveLength(4);
  });

  it('každý variant (s rastlinami aj bez) stojí vo svojej zóne, od podlahy po najviac strop', () => {
    expect(SHELF_VARIANTS.filter((v) => v.family === 'regal').length).toBeGreaterThanOrEqual(12);
    expect(SHELF_VARIANTS.filter((v) => v.family === 'predel').length).toBeGreaterThanOrEqual(6);
    for (const v of SHELF_VARIANTS)
      for (const plants of [false, true]) {
        const f = shelfFixture({ variant: v.value, plants });
        const b = bb(f.parts);
        // regál: v obryse z výkresu 7741–8341 × 7971–8201; predel: medzi koncom linky a TV skrinkou
        const z = v.family === 'regal' ? { x0: 7741, x1: 8341, y0: 7971, y1: 8201 } : DIVIDER_ZONE;
        expect(b.x0, v.value).toBeGreaterThanOrEqual(z.x0);
        expect(b.x1, v.value).toBeLessThanOrEqual(z.x1);
        expect(b.y0, v.value).toBeGreaterThanOrEqual(z.y0);
        expect(b.y1, v.value).toBeLessThanOrEqual(z.y1);
        expect(b.z0, v.value).toBe(0);
        expect(b.z1, v.value).toBeLessThan(byt3kk.ceilingHeight);
        for (const p of f.parts) {
          expect(materials[p.mat], `${v.value} ${p.mat}`).toBeDefined();
          expect(p.w > 0 && p.d > 0 && p.h > 0, `${v.value} ${p.name}`).toBe(true);
        }
        // rastliny pribudnú iba so zapnutou voľbou
        expect(f.parts.some((p) => p.name === 'Rastlina' || p.name === 'Popínavá rastlina'), v.value).toBe(plants);
      }
  });

  it('predel nezasahuje do kuchynskej linky, políc pri stene ani do TV skrinky', () => {
    const others = byt3kk.fixtures!.filter((x) => ['n-kuchyna-linka', 'n-kuchyna-police', 'n-tv-skrinka', 'n-stol'].includes(x.id));
    const hit = (a: ReturnType<typeof bb>, c: ReturnType<typeof bb>) => a.x0 < c.x1 && c.x0 < a.x1 && a.y0 < c.y1 && c.y0 < a.y1 && a.z0 < c.z1 && c.z0 < a.z1;
    for (const v of SHELF_VARIANTS.filter((x) => x.family === 'predel'))
      for (const p of shelfFixture({ variant: v.value, plants: true }).parts)
        for (const o of others) for (const q of o.parts) expect(hit(bb([p]), bb([q])), `${v.value} ${p.name} × ${o.id}`).toBe(false);
  });

  it('withShelf vymení regál na tom istom mieste v zozname; neznámy variant = podľa výkresu', () => {
    const before = byt3kk.fixtures!.findIndex((x) => x.id === SHELF_ID);
    const b = withShelf(byt3kk, { variant: 'strop', plants: true });
    expect(b.fixtures!.findIndex((x) => x.id === SHELF_ID)).toBe(before);
    expect(b.fixtures!.filter((x) => x.id === SHELF_ID)).toHaveLength(1);
    expect(b.fixtures![before].label).toContain('od podlahy po strop');
    expect(clampShelf({ variant: 'nieco' as never, plants: 'ano' as never })).toEqual(SHELF_DEFAULT);
  });
});

describe('predel – kde kúpiť', () => {
  it('každý variant má hotový výrobok s odkazom alebo radu, ako ho dať vyrobiť', async () => {
    const { SHELF_SHOP } = await import('../data/catalog/predel-obchody');
    for (const v of SHELF_VARIANTS) {
      const e = SHELF_SHOP[v.value];
      expect(e, v.value).toBeDefined();
      expect(e!.items.length > 0 || !!e!.tip, v.value).toBe(true);
      for (const it of e!.items) expect(it.url, `${v.value} ${it.name}`).toMatch(/^https:\/\/[^\s]+$/);
    }
  });
});
