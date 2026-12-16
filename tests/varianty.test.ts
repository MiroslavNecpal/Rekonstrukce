import { CURTAINS_DEFAULT, curtainFixtures } from '../data/building/zaclony';
import { jungById } from '../data/catalog/jung';
import { DINING_DEFAULT, SOFA_DEFAULT, type ChairModel } from '../data/building/zariadenie-nove';
import { withDining } from '../src/geometry/dining';
import { withSofa } from '../src/geometry/sofa';
import { describe, expect, it } from 'vitest';
import { decorById, decors, tileById, tiles } from '../data/catalog/povrchy';
import { fixtureBaseMat, fixtureDecor, INHERIT, isAllowed, presetVariants, surfaces, variantA, isPieceOf } from '../data/variants/varianty';
import { byt3kk } from '../data/building/byt-3kk';
import { cladding, SHOWER } from '../src/geometry/cladding';
import { openingsOf, pointOnWall } from '../src/geometry/walls';
import { pointInPolygon } from '../src/geometry/walk';
import { useApp } from '../src/store/useApp';

describe('varianty povrchov', () => {
  it.each(presetVariants)('variant $id: všetky položky existujú a sú povolené', (v) => {
    for (const s of surfaces) {
      const id = v.surfaces[s.id];
      // INHERIT bez spoločného povrchu = materiál podľa výkresu (napr. sivý lesk horných skriniek)
      // dedenie môže ísť cez viac krokov (zárubňa → krídlo → nábytok)
      let real: string | null = id;
      let cur = s;
      while (real === INHERIT) {
        const next = cur.inherit ? surfaces.find((x) => x.id === cur.inherit) : undefined;
        real = next ? v.surfaces[next.id] : null;
        if (next) cur = next;
      }
      if (real !== null) expect(s.kind === 'tile' ? tileById(real) : s.kind === 'jung' ? jungById(real) : decorById(real), `${s.id}=${id}`).toBeDefined();
      else expect(s.drawing, s.id).toBeTruthy();
      expect(isAllowed(s.id, id), `${s.id}=${id}`).toBe(true);
    }
  });

  it('podlaha sprchy ponúka iba protišmykové dlažby', () => {
    const shower = surfaces.find((s) => s.id === 'showerFloor')!;
    const allowed = shower.allowed();
    expect(allowed.length).toBeGreaterThan(0);
    for (const id of allowed) expect(tileById(id)!.protismyk).toBe(true);
    for (const t of tiles.filter((x) => !x.protismyk)) expect(allowed).not.toContain(t.id);
  });

  it('store odmietne do sprchy dlažbu bez protišmyku', () => {
    const slippery = tiles.find((t) => !t.protismyk)!.id;
    const before = useApp.getState().variants.find((v) => v.id === 'A')!.surfaces.showerFloor;
    useApp.getState().setSurface('A', 'showerFloor', slippery);
    expect(useApp.getState().variants.find((v) => v.id === 'A')!.surfaces.showerFloor).toBe(before);
  });

  it('nový variant je kópia aktuálneho a dá sa zmazať', () => {
    const n = useApp.getState().variants.length;
    useApp.getState().addVariant();
    const { variants, variantId } = useApp.getState();
    expect(variants.length).toBe(n + 1);
    useApp.getState().resetVariant(variantId);
    expect(useApp.getState().variants.length).toBe(n);
  });
});

describe('obklady kúpeľne a WC', () => {
  const pieces = cladding(byt3kk);
  const rooms = byt3kk.rooms.filter((r) => ['r-kupelna', 'r-wc'].includes(r.id));

  it('podlaha sprchy je samostatný kus s povrchom showerFloor', () => {
    const floor = pieces.filter((p) => p.plane === 'floor' && p.z === 0);
    expect(floor).toHaveLength(1);
    expect(floor[0].surface).toBe('showerFloor');
    expect(pointInPolygon({ x: (SHOWER.x0 + SHOWER.x1) / 2, y: (SHOWER.y0 + SHOWER.y1) / 2 }, rooms.find((r) => r.id === 'r-kupelna')!.outline)).toBe(true);
  });

  it('každý kus obkladu leží v kúpeľni alebo vo WC', () => {
    for (const p of pieces) {
      const c = { x: p.x + p.w / 2, y: p.y + p.d / 2 };
      expect(rooms.some((r) => pointInPolygon(c, r.outline)), p.id).toBe(true);
    }
  });

  it('obklad nezakrýva dvere', () => {
    for (const w of byt3kk.walls) {
      for (const o of openingsOf(w, byt3kk.openings, 'new').filter((x) => x.kind === 'door')) {
        const a = pointOnWall(w, o.offset + 5);
        const b = pointOnWall(w, o.offset + o.width - 5);
        const h = w.thickness / 2 + 15;
        const zone = w.start.y === w.end.y
          ? { x0: Math.min(a.x, b.x), x1: Math.max(a.x, b.x), y0: a.y - h, y1: a.y + h }
          : { x0: a.x - h, x1: a.x + h, y0: Math.min(a.y, b.y), y1: Math.max(a.y, b.y) };
        for (const p of pieces.filter((x) => x.plane !== 'floor' && x.z < o.height)) {
          const ov = Math.min(zone.x1, p.x + p.w) - Math.max(zone.x0, p.x) > 0 && Math.min(zone.y1, p.y + p.d) - Math.max(zone.y0, p.y) > 0;
          expect(ov, `${p.id} cez ${o.id}`).toBe(false);
        }
      }
    }
  });

  it('kúpeľňa: do 1 m spodný obklad, nad ním horný; sprcha po strop spodným', () => {
    const bath = pieces.filter((p) => p.id.includes('kupelna') && p.plane !== 'floor');
    expect(bath.some((p) => p.surface === 'bathWallUpper' && p.z === 1000)).toBe(true);
    expect(bath.some((p) => p.surface === 'bathWallLower' && p.z === 0 && p.h === byt3kk.ceilingHeight)).toBe(true);
    const wc = pieces.filter((p) => p.id.includes('r-wc'));
    expect(wc.every((p) => p.surface === 'wcWallLower' && p.z + p.h <= 1200)).toBe(true);
  });
});

describe('dekor nábytku v spálni – každý kus zvlášť', () => {
  const bedroom = ['n-podium', 'n-spalna-satnik', 'n-spalna-skrina-stol', 'n-spalna-stolicka'];

  it('každý kus nábytku v spálni má vlastný výber a kus existuje v dátach', () => {
    for (const id of bedroom) {
      expect(surfaces.filter((s) => s.fixture === id), id).toHaveLength(1);
      expect(byt3kk.fixtures!.some((f) => f.id === id), id).toBe(true);
    }
  });

  it('vybraný materiál sa v kuse naozaj používa (inak by výber nič nezmenil)', () => {
    // podsedák nie je vo výkrese – overiť na byte s podsedákom
    const base = withSofa(byt3kk, { ...SOFA_DEFAULT, ottoman: 'stvorcovy' });
    // záclony sú voliteľné – overiť so zapnutými
    const b = { ...base, fixtures: [...base.fixtures!, ...curtainFixtures({ ...CURTAINS_DEFAULT, on: true }, base.ceilingHeight)] };
    // farby stoličiek Norma a Krylbo platia pre ich model – overiť so zvoleným modelom
    const chairModel: Partial<Record<string, ChairModel>> = { livChairsNorma: 'norma', livChairsKrylbo: 'krylbo' };
    for (const s of surfaces.filter((x) => x.fixture)) {
      const m = chairModel[s.id];
      const bb = m ? withDining(b, { ...DINING_DEFAULT, chair: m }) : b;
      const fs = bb.fixtures!.filter((x) => isPieceOf(x.id, s.fixture!));
      expect(fs.length, s.id).toBeGreaterThan(0);
      for (const f of fs) expect(f.parts.some((p) => p.mat === s.replaces), `${s.id} ${f.id}`).toBe(true);
    }
  });

  it('predvolene rovnaký dekor ako Nábytok – drevo; vlastný dekor zmení iba svoj kus', () => {
    const v = { ...variantA, surfaces: { ...variantA.surfaces, bedWardrobe: 'orech' } };
    expect(fixtureDecor(variantA, 'n-spalna-satnik', 'hickory')).toBe(variantA.surfaces.wood);
    expect(fixtureDecor(v, 'n-spalna-satnik', 'hickory')).toBe('orech');
    expect(fixtureDecor(v, 'n-spalna-skrina-stol', 'hickory')).toBe(variantA.surfaces.wood);
    expect(fixtureDecor(v, 'n-kuchyna-linka', 'hickory')).toBe(variantA.surfaces.wood); // kuchyňa ostáva na spoločnom dekore
    // vnútro šatníka (Cashmere) sa nemení
    expect(fixtureDecor(v, 'n-spalna-satnik', 'cashmere')).toBeNull();
  });

  it('kuchyňa a obývačka: každý kus vlastný výber; stoličky naraz; horné skrinky podľa výkresu = sivý lesk', () => {
    const pieces = ['n-kuchyna-linka', 'n-kuchyna-horne', 'n-kuchyna-vysoka', 'n-kuchyna-police', 'n-tv-skrinka', 'n-regal-stlpiky', 'n-sedaci-parapet', 'n-stol', 'n-konferencny-stolik'];
    // jeden výber dekoru nábytku na kus (kameň – pracovná doska, polica – je samostatný výber)
    for (const id of pieces) expect(surfaces.filter((s) => s.fixture === id && !['travertine', 'cashmere'].includes(s.replaces ?? '')), id).toHaveLength(1);
    // pracovná doska a kamenná polica: podľa výkresu K750, inak Kronospan dekor pracovnej dosky
    expect(fixtureDecor(variantA, 'n-kuchyna-linka', 'travertine')).toBeNull();
    const top = { ...variantA, surfaces: { ...variantA.surfaces, kitTop: 'kro-k003' } };
    expect(surfaces.find((s) => s.id === 'kitTop')!.allowed()).toContain(top.surfaces.kitTop);
    expect(fixtureDecor(top, 'n-kuchyna-linka', 'travertine')).toBe('kro-k003');
    const v = { ...variantA, surfaces: { ...variantA.surfaces, livChairs: 'ironica-buk-c350', kitUpper: 'biela-mat', livTv: 'olivova' } };
    for (const i of [1, 2, 3, 4]) expect(fixtureDecor(v, `n-stolicka-${i}`, 'hickory')).toBe('ironica-buk-c350');
    // stôl Arlo: predvolene masívny dub, nie spoločný dekor nábytku
    expect(fixtureDecor(v, 'n-stol', 'hickory')).toBe('arlo-dub');
    expect(fixtureDecor(variantA, 'n-kuchyna-horne', 'grey-gloss')).toBeNull();
    expect(fixtureDecor(v, 'n-kuchyna-horne', 'grey-gloss')).toBe('biela-mat');
    expect(fixtureDecor(variantA, 'n-tv-skrinka', 'ceramic-red')).toBe(variantA.surfaces.accent);
    expect(fixtureDecor(v, 'n-tv-skrinka', 'ceramic-red')).toBe('olivova');
    // biele vnútro skriniek sa s dekorom nemení
    expect(fixtureDecor(v, 'n-kuchyna-horne', 'white-matte')).toBeNull();
  });

  it('store prijme vlastný dekor kusu a odmietne neplatný', () => {
    useApp.getState().setSurface('A', 'bedDesk', 'antracit');
    expect(useApp.getState().variants.find((x) => x.id === 'A')!.surfaces.bedDesk).toBe('antracit');
    useApp.getState().setSurface('A', 'bedDesk', 'a-salvia-200');
    expect(useApp.getState().variants.find((x) => x.id === 'A')!.surfaces.bedDesk).toBe('antracit');
    useApp.getState().resetVariant('A');
  });
});

describe('zástena za linkou', () => {
  it('predvolene ako doska a horné skrinky, dá sa meniť samostatne', async () => {
    const { variantA, fixtureDecor } = await import('../data/variants/varianty');
    expect(fixtureDecor(variantA, 'n-kuchyna-zastena', 'travertine')).toBeNull();
    const top = { ...variantA, surfaces: { ...variantA.surfaces, kitTop: 'kro-k003', kitUpper: 'biela-mat' } };
    expect(fixtureDecor(top, 'n-kuchyna-zastena', 'travertine')).toBe('kro-k003');
    // južná zástena ide s východnou (jedna zástena okolo linky), nie s hornými skrinkami
    expect(fixtureDecor(top, 'n-kuchyna-zastena', 'grey-gloss')).toBe('kro-k003');
    expect(fixtureDecor({ ...top, surfaces: { ...top.surfaces, kitSplashE: 'orech' } }, 'n-kuchyna-zastena', 'grey-gloss')).toBe('orech');
    expect(fixtureBaseMat('n-kuchyna-zastena', 'grey-gloss')).toBe('travertine');
    const own = { ...top, surfaces: { ...top.surfaces, kitSplashE: 'orech', kitSplashS: 'olivova' } };
    expect(fixtureDecor(own, 'n-kuchyna-zastena', 'travertine')).toBe('orech');
    expect(fixtureDecor(own, 'n-kuchyna-zastena', 'grey-gloss')).toBe('olivova');
    expect(fixtureDecor(own, 'n-kuchyna-linka', 'travertine')).toBe('kro-k003');
  });
});

describe('katalóg dekorov podľa značky', () => {
  it('Egger aj Kronospan majú dekory so značkou, typom a použitím; id sú jedinečné', () => {
    const ids = decors.map((d) => d.id);
    expect(new Set(ids).size).toBe(ids.length);
    const egg = decors.filter((d) => d.znacka === 'Egger');
    const kro = decors.filter((d) => d.znacka === 'Kronospan');
    expect(egg.length).toBeGreaterThan(300);
    expect(kro.length).toBeGreaterThan(100);
    for (const d of [...egg, ...kro]) {
      expect(d.kategoria, d.id).toBeTruthy();
      expect(d.farba, d.id).toMatch(/^#[0-9A-F]{6}$/i);
    }
    expect(egg.every((d) => d.pouzitie?.length)).toBe(true);
    // projektový Hickory je Egger H3730 ST10 a neopakuje sa
    expect(decorById('hickory')!.znacka).toBe('Egger');
    expect(ids).not.toContain('egg-h3730-st10');
  });
  it('pracovná doska ponúka aj Egger pracovné dosky, nie bežné DTD', () => {
    const top = surfaces.find((s) => s.id === 'kitTop')!.allowed();
    expect(top).toContain('egg-f206-st9');
    expect(top).not.toContain('egg-h1384-st40');
  });
});

describe('obklad kúpeľne a WC podľa výkresu (pohľady A–D) a vizualizácie', () => {
  const pieces = cladding(byt3kk);
  const at = (f: (p: (typeof pieces)[number]) => boolean) => pieces.filter(f);
  it('južná stena (umývadlo, pračka) má 200 × 200 po strop, západná (dvere) 1200 × 600 od podlahy', () => {
    const south = at((p) => p.plane === 'x' && p.y >= 5150 && p.id.startsWith('clad-r-kupelna'));
    expect(south.length).toBeGreaterThan(0);
    expect(south.every((p) => p.surface === 'bathWallLower')).toBe(true);
    expect(Math.max(...south.map((p) => p.z + p.h))).toBe(byt3kk.ceilingHeight);
    const west = at((p) => p.plane === 'y' && p.x === 6520);
    expect(west.length).toBeGreaterThan(0);
    expect(west.every((p) => p.surface === 'bathWallUpper' && p.z === 0)).toBe(true);
  });
  it('v sprche ide 200 × 200 po strop len na predstene s batériou; stena WC v sprche má nad 1000 veľký formát', () => {
    const column = at((p) => p.id.startsWith('clad-w-kupelna-nika'));
    expect(column.every((p) => p.surface === 'bathWallLower' && p.z + p.h === byt3kk.ceilingHeight)).toBe(true);
    const wcWall = at((p) => p.plane === 'x' && p.y < 2830 && p.x < SHOWER.x1 && p.x + p.w > SHOWER.x0);
    expect(wcWall.some((p) => p.surface === 'bathWallUpper' && p.z === 1000)).toBe(true);
  });
  it('výklenok pri stene WC má 3 police; WC nemá obklad na stene s dverami', () => {
    expect(at((p) => p.id.startsWith('clad-nika-polica'))).toHaveLength(3);
    expect(at((p) => p.id.startsWith('clad-r-wc') && p.plane === 'x' && Math.abs(p.y - 1814) < 20)).toHaveLength(0);
  });
});
