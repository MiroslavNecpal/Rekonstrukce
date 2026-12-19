import { describe, expect, it } from 'vitest';
import { DECOR_GROUPS, DECOR_TYPES } from '../data/catalog/doplnky';
import { byt3kk } from '../data/building/byt-3kk';
import { decorFixtures, isDecorId, withDecor } from '../src/geometry/decor';
import { materials } from '../src/scene/materials';
import { ART_MOTIFS } from '../src/scene/artTextures';

describe('doplnky – rastliny, vianoce, veci na linku', () => {
  it('každá skupina má ponuku a každý doplnok má diely so známym materiálom', () => {
    // zvieratá: pes sediaci a ležiaci; ostatné skupiny majú ponuku aspoň 3 kusov
    for (const g of DECOR_GROUPS) expect(DECOR_TYPES.filter((t) => t.group === g.value).length, g.value).toBeGreaterThanOrEqual(g.value === 'zvierata' ? 2 : 3);
    expect(new Set(DECOR_TYPES.map((t) => t.id)).size).toBe(DECOR_TYPES.length);
    for (const t of DECOR_TYPES) {
      const parts = t.parts(5000, 5000, 0);
      expect(parts.length, t.id).toBeGreaterThan(0);
      for (const p of parts) {
        expect(materials[p.mat], `${t.id} ${p.mat}`).toBeDefined();
        expect(p.w > 0 && p.d > 0 && p.h > 0, t.id).toBe(true);
        expect(p.z, t.id).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('obrazy visia na stene: ponuka má aspoň 5 kusov a všetky sú tenké (do 50 mm)', () => {
    const walls = DECOR_TYPES.filter((t) => t.mount === 'wall');
    expect(walls.length).toBeGreaterThanOrEqual(5);
    expect(walls.every((t) => t.group === 'obrazy')).toBe(true);
    for (const t of walls) {
      const ps = t.parts(0, 0, 0);
      expect(Math.max(...ps.map((p) => p.y + p.d)) - Math.min(...ps.map((p) => p.y)), t.id).toBeLessThanOrEqual(50);
    }
  });

  it('doplnok stojí spodkom vo výške, kam ho používateľ položil, a je okolo zvoleného stredu', () => {
    for (const t of DECOR_TYPES) {
      const parts = t.parts(4000, 6000, 912);
      expect(Math.min(...parts.map((p) => p.z)), t.id).toBe(912);
      const cx = (Math.min(...parts.map((p) => p.x)) + Math.max(...parts.map((p) => p.x + p.w))) / 2;
      const cy = (Math.min(...parts.map((p) => p.y)) + Math.max(...parts.map((p) => p.y + p.d))) / 2;
      expect(Math.hypot(cx - 4000, cy - 6000), t.id).toBeLessThan(200);
    }
  });

  it('položené doplnky sú zariadením nového stavu (2D aj 3D) s natočením; withDecor ich nahradí', () => {
    const items = [
      { uid: 'a', type: 'stromcek', x: 5000, y: 9000, z: 0, rot: 0 },
      { uid: 'b', type: 'kavovar', x: 8000, y: 6000, z: 912, rot: 90 },
      { uid: 'c', type: 'neexistuje', x: 0, y: 0, z: 0, rot: 0 },
    ];
    const f = decorFixtures(items);
    expect(f.map((x) => x.id)).toEqual(['d-a', 'd-b']);
    expect(f[1].yaw).toEqual({ x: 8000, y: 6000, deg: 90 });
    expect(f.every((x) => x.states.includes('new') && isDecorId(x.id))).toBe(true);
    const b = withDecor(withDecor(byt3kk, items), items.slice(0, 1));
    expect(b.fixtures!.filter((x) => isDecorId(x.id)).map((x) => x.id)).toEqual(['d-a']);
    expect(withDecor(byt3kk, [])).toBe(byt3kk);
  });

  it('obrazy majú v 3D rám a nakreslený motív; obrys v pôdoryse sedí s kusmi a zadná strana je na stene', () => {
    const motifs = new Set(ART_MOTIFS());
    for (const t of DECOR_TYPES.filter((x) => x.mount === 'wall')) {
      expect(t.art, t.id).toBeDefined();
      const pieces = t.art!(3000, 5000, 1200);
      const f = decorFixtures([{ uid: 'x', type: t.id, x: 3000, y: 5000, z: 1200, rot: 0 }])[0];
      expect(f.art, t.id).toEqual(pieces);
      expect(f.parts.length, t.id).toBe(pieces.length);
      for (const p of pieces) {
        if (!p.mirror) expect(motifs.has(p.motif), `${t.id} ${p.motif}`).toBe(true);
        expect(p.y + p.depth / 2, t.id).toBe(5020);
        if (p.shape === 'circle') expect(p.w, t.id).toBe(p.h);
      }
    }
  });
});
