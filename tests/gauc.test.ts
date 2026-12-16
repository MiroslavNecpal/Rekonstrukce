import { describe, expect, it } from 'vitest';
import { byt3kk } from '../data/building/byt-3kk';
import { clampSofa, SOFA_DEFAULT, SOFA_IDS, SOFA_LIMITS, SOFA_SHAPES, sofaFixtures, type SofaOptions } from '../data/building/zariadenie-nove';
import { sofaClashes, withSofa } from '../src/geometry/sofa';

const bbox = (o: SofaOptions) => {
  const ps = sofaFixtures(o).find((f) => f.id === 'n-sedacka')!.parts;
  return { x0: Math.min(...ps.map((p) => p.x)), x1: Math.max(...ps.map((p) => p.x + p.w)), y0: Math.min(...ps.map((p) => p.y)), y1: Math.max(...ps.map((p) => p.y + p.d)) };
};
const chaise = (o: SofaOptions) => sofaFixtures(o).find((f) => f.id === 'n-sedacka')!.parts.find((p) => p.name === 'Ležadlo');

describe('gauč – voliteľný tvar a veľkosť', () => {
  it('predvolený gauč je ten z výkresu (ležadlo vpravo, 2130 × 1299) a je v dátach bytu', () => {
    expect(SOFA_DEFAULT).toEqual({
      model: '',
      shape: 'lezadlo-vpravo', length: 2130, depth: 753, chaise: 1299, ottoman: 'ziadny', rug: 'obdlznik', rugW: 1180, rugD: 1873,
      coffee: 'okruhly', coffeeDX: 0, coffeeDY: 0, ottomanDX: 0, ottomanDY: 0, sofaDX: 0, sofaDY: 0, rugDX: 0, rugDY: 0,
    });
    for (const f of sofaFixtures(SOFA_DEFAULT)) expect(byt3kk.fixtures!.find((x) => x.id === f.id)).toEqual(f);
    expect(withSofa(byt3kk, SOFA_DEFAULT).fixtures).toEqual(byt3kk.fixtures);
  });

  it.each(SOFA_SHAPES.map((s) => s.value))('%s v predvolenej veľkosti sa zmestí a do ničoho nezasahuje', (shape) => {
    expect(sofaClashes(byt3kk, { ...SOFA_DEFAULT, shape })).toEqual([]);
  });

  it('ležadlo vpravo (pri pohľade na TV) je na juhu pri jedálni, vľavo na severe pri okne, rovný nemá ležadlo', () => {
    const b = bbox(SOFA_DEFAULT);
    expect(chaise({ ...SOFA_DEFAULT, shape: 'lezadlo-vpravo' })!.y).toBeLessThan((b.y0 + b.y1) / 2);
    expect(chaise({ ...SOFA_DEFAULT, shape: 'lezadlo-vlavo' })!.y).toBeGreaterThan((b.y0 + b.y1) / 2);
    expect(chaise({ ...SOFA_DEFAULT, shape: 'rovny' })).toBeUndefined();
  });

  it('dĺžka rastie k jedálni, severný koniec ostáva 400 mm od steny pod oknami; hĺbka a ležadlo sedia', () => {
    const o = { ...SOFA_DEFAULT, length: 2000, depth: 900, chaise: 1500 };
    const b = bbox(o);
    expect(b.y1).toBe(10373 - 40);
    expect(b.y1 - b.y0).toBe(2000);
    expect(b.x1 - b.x0).toBe(1500);
    expect(bbox({ ...o, shape: 'rovny' }).x1 - b.x0).toBe(900);
  });

  it('stolík a koberec idú s hĺbkou sedu dopredu', () => {
    const at = (depth: number) => sofaFixtures({ ...SOFA_DEFAULT, depth }).find((f) => f.id === 'n-konferencny-stolik')!.parts[0].x;
    expect(at(900) - at(753)).toBe(147);
  });

  it('prílišná dĺžka hlási zásah do stoličiek jedálne', () => {
    const c = sofaClashes(byt3kk, { ...SOFA_DEFAULT, length: SOFA_LIMITS.length.max });
    expect(c.some((x) => x.startsWith('Stolička'))).toBe(true);
  });

  it('voľby mimo rozsahu (napr. staré uložené v prehliadači) sa orežú', () => {
    expect(clampSofa({ shape: 'x' as never, length: 99999, depth: 1, chaise: Number.NaN })).toEqual({
      model: '',
      shape: SOFA_DEFAULT.shape,
      length: SOFA_LIMITS.length.max,
      depth: SOFA_LIMITS.depth.min,
      chaise: SOFA_DEFAULT.chaise,
      ottoman: SOFA_DEFAULT.ottoman,
      rug: SOFA_DEFAULT.rug,
      rugW: SOFA_DEFAULT.rugW,
      rugD: SOFA_DEFAULT.rugD,
      coffee: SOFA_DEFAULT.coffee,
      coffeeDX: 0,
      coffeeDY: 0,
      ottomanDX: 0,
      ottomanDY: 0,
      sofaDX: 0,
      sofaDY: 0,
      rugDX: 0,
      rugDY: 0,
    });
    expect(clampSofa({ shape: 'rovny', length: 1000 }).length).toBe(SOFA_LIMITS.length.min);
  });

  it('podsedák: tvary podľa voľby, čalúnenie, do ničoho nezasahuje; bez neho chýba', () => {
    expect(sofaFixtures(SOFA_DEFAULT).some((f) => f.id === 'n-podsedak')).toBe(false);
    for (const ottoman of ['stvorcovy', 'okruhly', 'obdlznikovy'] as const) {
      const o = { ...SOFA_DEFAULT, ottoman };
      const f = sofaFixtures(o).find((x) => x.id === 'n-podsedak')!;
      expect(f.parts[0].mat).toBe('upholstery');
      expect(f.parts[0].h).toBe(420);
      expect(!!f.parts[0].r, ottoman).toBe(ottoman === 'okruhly');
      expect(sofaClashes(byt3kk, o), ottoman).toEqual([]);
    }
  });

  it('koberec: bez koberca, obdĺžnik / ovál so zadanou veľkosťou, okrúhly s priemerom; nikdy k stene pod oknami', () => {
    expect(sofaFixtures({ ...SOFA_DEFAULT, rug: 'ziadny' }).some((f) => f.id === 'n-koberec')).toBe(false);
    const rug = (o: Partial<SofaOptions>) => sofaFixtures({ ...SOFA_DEFAULT, ...o }).find((f) => f.id === 'n-koberec')!.parts[0];
    expect(rug({ rug: 'obdlznik', rugW: 1600, rugD: 2300 })).toMatchObject({ w: 1600, d: 2300 });
    expect(rug({ rug: 'obdlznik', rugW: 1600, rugD: 3000 }).y + 3000).toBeLessThanOrEqual(10373);
    const round = rug({ rug: 'okruhly', rugW: 1500, rugD: 2500 });
    expect([round.w, round.d, round.r?.ne]).toEqual([1500, 1500, 750]);
    expect(rug({ rug: 'ovalny', rugW: 1200, rugD: 2000 }).r?.sw).toBe(600);
    expect(withSofa(byt3kk, { ...SOFA_DEFAULT, rug: 'ziadny' }).fixtures!.some((f) => f.id === 'n-koberec')).toBe(false);
  });

  it('withSofa mení iba gauč, koberec a stolík', () => {
    const b = withSofa(byt3kk, { ...SOFA_DEFAULT, shape: 'rovny', length: 2200, depth: 900, chaise: 1299 });
    const ids = new Set<string>(SOFA_IDS);
    b.fixtures!.forEach((f, i) => {
      if (!ids.has(f.id)) expect(f).toBe(byt3kk.fixtures![i]);
    });
  });

  it('posun gauča ťahaním: posunie sa len gauč – koberec, stolík a podsedák ostávajú', () => {
    const a = sofaFixtures(SOFA_DEFAULT);
    const b = sofaFixtures({ ...SOFA_DEFAULT, sofaDX: 200, sofaDY: -300 });
    expect(b.map((f) => f.id)).toEqual(a.map((f) => f.id));
    const sofa = (x: typeof a) => x.find((f) => f.id === 'n-sedacka')!;
    sofa(a).parts.forEach((p, j) => expect([sofa(b).parts[j].x - p.x, sofa(b).parts[j].y - p.y]).toEqual([200, -300]));
    expect(b.filter((f) => f.id !== 'n-sedacka')).toEqual(a.filter((f) => f.id !== 'n-sedacka'));
  });

  it('koberec sa dá posunúť samostatne – gauč a stolík ostávajú', () => {
    const a = sofaFixtures(SOFA_DEFAULT);
    const b = sofaFixtures({ ...SOFA_DEFAULT, rugDX: -100, rugDY: 250 });
    const rug = (x: typeof a) => x.find((f) => f.id === 'n-koberec')!.parts[0];
    expect([rug(b).x - rug(a).x, rug(b).y - rug(a).y]).toEqual([-100, 250]);
    expect(b.filter((f) => f.id !== 'n-koberec')).toEqual(a.filter((f) => f.id !== 'n-koberec'));
  });
});
