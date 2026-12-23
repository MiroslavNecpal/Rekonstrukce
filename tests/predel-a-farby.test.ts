import { describe, expect, it } from 'vitest';
import { SHELF_DEFAULT, SHELF_VARIANTS, shelfFixture } from '../data/building/regal';
import { decorType, DEFAULT_DECOR } from '../data/catalog/doplnky';
import { naPolici } from '../src/geometry/naPolici';

const NA_REGALI = ['v-knihy', 'v-misky', 'v-potos', 'v-vaza-regal'];

describe('doplnky na regáli medzi kuchyňou a obývačkou', () => {
  it('s pôvodným regálom ostávajú presne tam, kde sú na fotkách', () => {
    expect(naPolici(DEFAULT_DECOR, SHELF_DEFAULT)).toEqual(DEFAULT_DECOR);
  });
  it.each(SHELF_VARIANTS.flatMap((v) => [false, true].map((plants) => [v.value, plants] as const)))('variant %s, rastliny %s: nič nevisí vo vzduchu ani neprechádza cez predel', (variant, plants) => {
    const o = { variant, plants }, diely = shelfFixture(o).parts;
    const po = naPolici(DEFAULT_DECOR, o);
    // ostatné doplnky v byte sa nehnú
    expect(po.filter((d) => !NA_REGALI.includes(d.uid))).toEqual(DEFAULT_DECOR.filter((d) => !NA_REGALI.includes(d.uid)));
    for (const d of po.filter((q) => NA_REGALI.includes(q.uid))) {
      const naDoske = diely.some((p) => Math.abs(p.z + p.h - d.z) < 2 && d.x >= p.x && d.x <= p.x + p.w && d.y >= p.y && d.y <= p.y + p.d);
      expect(naDoske, `${d.uid} vo výške ${d.z}`).toBe(true);
      if (variant === SHELF_DEFAULT.variant) continue;
      const v = decorType(d.type)!.parts(d.x, d.y, d.z);
      for (const p of diely)
        for (const q of v)
          expect(p.x < q.x + q.w - 3 && p.x + p.w > q.x + 3 && p.y < q.y + q.d - 3 && p.y + p.d > q.y + 3 && p.z < q.z + q.h - 3 && p.z + p.h > q.z + 3, `${d.uid} cez ${p.name ?? p.mat}`).toBe(false);
    }
  });
  it('uložené polohy sa nemenia', () => {
    const kopia = structuredClone(DEFAULT_DECOR);
    naPolici(DEFAULT_DECOR, { variant: 'nizka', plants: true });
    expect(DEFAULT_DECOR).toEqual(kopia);
  });
});
