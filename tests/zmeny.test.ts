import { afterEach, describe, expect, it } from 'vitest';
import { CURTAINS_DEFAULT } from '../data/building/zaclony';
import { SHELF_DEFAULT } from '../data/building/regal';
import { DINING_DEFAULT, SOFA_DEFAULT } from '../data/building/zariadenie-nove';
import { DEFAULT_DECOR } from '../data/catalog/doplnky';
import { cabinetFronts } from '../src/geometry/fronts';
import { posunKusu } from '../src/geometry/posun';
import { zlozByt } from '../src/geometry/zlozenie';
import { DVERE, rovnakyKus, tvarKusu, ustalKusy, zmenyBytu } from '../src/geometry/zmeny';
import { useDecor } from '../src/store/decor';
import { povodnyByt } from '../src/store/fotka';
import { useApp } from '../src/store/useApp';

const byt = (z: Partial<Parameters<typeof zlozByt>[0]> = {}) => zlozByt({ sofa: SOFA_DEFAULT, dining: DINING_DEFAULT, shelf: SHELF_DEFAULT, curtains: CURTAINS_DEFAULT, decor: DEFAULT_DECOR, ...z });
const NIC = new Set<string>();

describe('čím sa byt líši od bytu na fotkách', () => {
  afterEach(() => {
    useApp.getState().setDining(DINING_DEFAULT);
    useApp.getState().setSofa(SOFA_DEFAULT);
    useDecor.setState({ items: DEFAULT_DECOR });
  });
  it('rovnaký byt nemá žiadnu zmenu', () => {
    const z = zmenyBytu(povodnyByt(), byt(), NIC, false);
    expect([z.stare.size, z.nove.length]).toEqual([0, 0]);
  });
  it('zatvorené dvere sú zmena bez nového kusu', () => {
    const z = zmenyBytu(povodnyByt(), byt(), NIC, false, ['o-izba-dvere']);
    expect([...z.stare]).toEqual([`${DVERE}o-izba-dvere`]);
    expect(z.nove).toHaveLength(0);
  });
  it('posunutý gauč je jediná zmena a tvar má rovnaký', () => {
    const b = byt({ sofa: { ...SOFA_DEFAULT, sofaDX: SOFA_DEFAULT.sofaDX + 200 } });
    const z = zmenyBytu(povodnyByt(), b, NIC, false);
    expect([...z.stare]).toEqual(['n-sedacka']);
    const a = povodnyByt().fixtures!.find((f) => f.id === 'n-sedacka')!;
    expect(tvarKusu(z.nove[0]).tvar).toBe(tvarKusu(a).tvar);
    expect(tvarKusu(z.nove[0]).x - tvarKusu(a).x).toBeCloseTo(200);
    expect(rovnakyKus(a, z.nove[0])).toBe(false);
  });
  it('odstránený doplnok na fotke nemá čo robiť, pridaný je nový', () => {
    const [prvy, ...zvysok] = DEFAULT_DECOR;
    const z = zmenyBytu(povodnyByt(), byt({ decor: [...zvysok, { ...prvy, uid: 'novy' }] }), NIC, false);
    expect(z.stare.size).toBe(1);
    expect(z.nove).toHaveLength(1);
    expect(z.nove[0].id).toContain('novy');
  });
  it('otvorená skrinka sa kreslí nanovo', () => {
    const kluc = cabinetFronts(byt(), 'new')[0].key;
    expect(zmenyBytu(povodnyByt(), byt(), new Set([kluc]), false).nove).toHaveLength(1);
  });
  it('nepohnuté kusy ostanú tým istým objektom', () => {
    const [a, b] = [byt(), byt({ sofa: { ...SOFA_DEFAULT, sofaDX: SOFA_DEFAULT.sofaDX + 100 } })];
    const u = ustalKusy(a, b);
    expect(u.fixtures!.filter((f, i) => f !== a.fixtures![i]).map((f) => f.id)).toEqual(['n-sedacka']);
  });
  it('miska a váza idú so stolom, lampa nad ním ostane visieť', () => {
    const pred = useDecor.getState().items;
    posunKusu('n-stol', povodnyByt())!(50, 0);
    const o = useApp.getState().dining.cx - DINING_DEFAULT.cx;
    expect(o).not.toBe(0);
    const pohnute = useDecor.getState().items.filter((d, i) => d.x !== pred[i].x);
    expect(pohnute.length).toBeGreaterThanOrEqual(2);
    for (const d of pohnute) expect(d.x - pred.find((p) => p.uid === d.uid)!.x).toBe(o);
    expect(pohnute.some((d) => /lamp/.test(d.type + d.uid))).toBe(false);
  });
});
