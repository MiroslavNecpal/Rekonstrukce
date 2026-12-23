import { describe, expect, it } from 'vitest';
import { CHAIR_MODELS, DINING_DEFAULT, diningFixtures, SOFA_DEFAULT, sofaFixtures } from '../data/building/zariadenie-nove';
import { sofaModels } from '../data/catalog/gauce';
import { partGeometry } from '../src/scene/partShapes';
import type { FixturePart } from '../src/types/model';

/** Tvar kreslený v 3D musí ostať v obálke dielu – podľa nej je pôdorys, rozmery aj kontrola kolízií. */
const outside = (p: FixturePart) => {
  const g = partGeometry(p);
  g.computeBoundingBox();
  const b = g.boundingBox!;
  const half = [p.w / 2000, p.h / 2000, p.d / 2000];
  return Math.max(...(['x', 'y', 'z'] as const).map((k, i) => Math.max(b.max[k] - half[i], -b.min[k] - half[i]))) * 1000;
};

/** geometria je uzavretá a normály smerujú von (kladný objem) */
const volume = (p: FixturePart) => {
  const g = partGeometry(p);
  const pos = g.getAttribute('position');
  const ix = g.getIndex()!;
  let v = 0;
  for (let i = 0; i < ix.count; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => ix.getX(i + k)).map((j) => [pos.getX(j), pos.getY(j), pos.getZ(j)]);
    v += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
  }
  return v;
};

const check = (parts: FixturePart[], id: string) => {
  const shaped = parts.filter((p) => p.shape);
  expect(shaped.length, id).toBeGreaterThan(0);
  for (const p of shaped) {
    const what = `${id} ${p.name} ${p.shape!.kind}`;
    expect(outside(p), what).toBeLessThan(6);
    expect(volume(p), what).toBeGreaterThan(0);
    expect([...partGeometry(p).getAttribute('normal').array].every(Number.isFinite), what).toBe(true);
  }
};

describe('skutočné tvary stoličiek, stola a gaučov', () => {
  it.each(CHAIR_MODELS.map((m) => m.value))('stolička %s a stôl ostávajú vo svojich rozmeroch', (chair) => {
    for (const f of diningFixtures({ ...DINING_DEFAULT, chair, chairs: 1 })) check(f.parts, f.id);
  });

  it.each(['', ...sofaModels.map((m) => m.id)])('gauč „%s“ ostáva vo svojich rozmeroch', (model) => {
    check(sofaFixtures({ ...SOFA_DEFAULT, model }).find((f) => f.id === 'n-sedacka')!.parts, model);
  });
});
