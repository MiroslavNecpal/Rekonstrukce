import { describe, expect, it } from 'vitest';
import { clampKitchenTile, kitchenTileArea, kitchenTileOutline, KITCHEN_TILE_BOUNDS, KITCHEN_TILE_DEFAULT } from '../data/building/dlazba-kuchyna';

describe('dlažba v kuchyni – zaoblenie rohov', () => {
  const pas = clampKitchenTile({ ...KITCHEN_TILE_DEFAULT, mode: 'pas', w: 1000 });
  it('bez zaoblenia ostáva 6 rohov pásu do L; staré uložené voľby dostanú r = 0', () => {
    expect(kitchenTileOutline(pas)).toHaveLength(6);
    expect(clampKitchenTile({ mode: 'pas' }).r).toBe(0);
    expect(clampKitchenTile({ mode: 'pas', r: 5000 }).r).toBe(1000);
  });
  it('zaoblia sa iba voľné rohy, plocha sa zmenší o (1 − π/4)·r² na vypuklých a zväčší na vnútornom', () => {
    const r = 300;
    const p = kitchenTileOutline({ ...pas, r })!;
    // 3 voľné rohy (2 vypuklé + 1 vnútorný) × 13 bodov + 3 rohy pri stene
    expect(p).toHaveLength(3 * 13 + 3);
    const corner = (1 - Math.PI / 4) * r * r / 1e6;
    expect(kitchenTileArea({ ...pas, r })).toBeCloseTo(kitchenTileArea(pas) - corner, 3);
    // body pri stene sa nemenia
    expect(p.filter((q) => q.y === KITCHEN_TILE_BOUNDS.y0).length).toBeGreaterThanOrEqual(2);
  });
  it('obdĺžnik pri stene zaoblí len rohy mimo stien a polomer neprekročí polovicu hrany', () => {
    const rect = clampKitchenTile({ mode: 'obdlznik', x0: 5000, x1: 5400, y0: KITCHEN_TILE_BOUNDS.y0, y1: 7000, r: 1000 });
    const p = kitchenTileOutline(rect)!;
    expect(p).toHaveLength(2 + 2 * 13);
    for (const q of p) {
      expect(q.x).toBeGreaterThanOrEqual(5000 - 1e-6);
      expect(q.x).toBeLessThanOrEqual(5400 + 1e-6);
    }
  });
});
