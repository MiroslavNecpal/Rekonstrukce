import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { byt3kk } from '../data/building/byt-3kk';
import { DECOR_TYPES } from '../data/catalog/doplnky';
import { pointInPolygon } from '../src/geometry/walk';
import { miestoVPodoryse, posunKusu } from '../src/geometry/posun';
import { scenes, type SceneId } from '../src/scene/sun';
import { UHLY } from '../src/scene/domcekKamera';
import { dalsieMiesto, FOTKY, snimka, STENY, type IndexFotiek } from '../src/scene/fotky/miesta';
import { povodnyByt, povodnyTvar } from '../src/store/fotka';
import { useComments } from '../src/store/comments';
import { openComment } from '../src/ui/openThread';
import { jePohlad3D, SCENY_FOTIEK, useApp, type LeftPanel, type ViewMode } from '../src/store/useApp';

const app = () => useApp.getState();

describe('Domček a prechádzka sú vždy realistické', () => {
  beforeEach(() => useApp.setState({ viewMode: 'dollhouse', viewState: 'new', scene: 'summer', leftPanel: null, picking: false, picked: [] }));

  /** všetko, čím sa dá zmeniť pohľad, stav bytu alebo svetlo */
  const kroky: [string, () => void][] = [
    ...(['dollhouse', 'walk', '2d', 'photos'] as ViewMode[]).map((m): [string, () => void] => [`pohľad ${m}`, () => app().setViewMode(m)]),
    ...(['current', 'demolition', 'new'] as const).map((s): [string, () => void] => [`stav ${s}`, () => app().setViewState(s)]),
    ...(Object.keys(scenes) as SceneId[]).map((s): [string, () => void] => [`scéna ${s}`, () => app().setScene(s)]),
    ...(['sofa', 'dining', 'kitTile', 'curtains', 'shelf', 'paint', 'decor', 'surfaces'] as LeftPanel[]).map((p): [string, () => void] => [`panel ${p}`, () => app().setLeftPanel(p)]),
    ['vojsť do spálne', () => app().walkTo('r-spalna')],
    ['starý komentár', () => openComment({ id: 'k', pos: { x: 0, y: 0, z: 0 }, viewState: 'current', text: 'x', at: '2026-01-01T00:00:00Z', resolved: false } as unknown as Parameters<typeof openComment>[0])],
  ];
  it('žiadna trojica krokov nevedie k 3D pohľadu bez fotiek', () => {
    for (const [a, fa] of kroky)
      for (const [b, fb] of kroky)
        for (const [c, fc] of kroky) {
          fa(); fb(); fc();
          const s = app();
          if (jePohlad3D(s.viewMode) && (s.viewState !== 'new' || !SCENY_FOTIEK.includes(s.scene))) throw new Error(`${a} → ${b} → ${c}: ${s.viewMode} ${s.viewState} ${s.scene}`);
        }
    useComments.getState().setOpen(null);
  });
  it('súčasný stav a búranie sa z 3D otvoria v pôdoryse', () => {
    app().setViewState('demolition');
    expect([app().viewMode, app().viewState]).toEqual(['2d', 'demolition']);
    app().setViewMode('walk');
    expect([app().viewMode, app().viewState]).toEqual(['walk', 'new']);
  });
  it('3D scéna pod fotkou je štýlom natrvalo neviditeľná', () => {
    const css = readFileSync(join(import.meta.dirname, '../src/index.css'), 'utf8');
    expect(css).toMatch(/\.scena3d canvas:not\(\.realisticky\) \{ opacity: 0; \}/);
    expect(readFileSync(join(import.meta.dirname, '../src/scene/Scene3D.tsx'), 'utf8')).toContain('className="scena3d"');
  });
});

describe('úpravy tvaru v pôdoryse', () => {
  const stred = { x: 0, y: 0 };
  it('obraz sa zavesí na najbližšiu stenu, lícom do miestnosti', () => {
    const obraz = DECOR_TYPES.find((t) => t.mount === 'wall')!;
    for (const r of byt3kk.rooms.filter((q) => q.states.includes('new'))) {
      const [a, b] = r.outline;
      Object.assign(stred, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
      const l = Math.hypot(b.x - a.x, b.y - a.y);
      const kolmo = [1, -1].map((k) => ({ x: stred.x - (k * 100 * (b.y - a.y)) / l, y: stred.y + (k * 100 * (b.x - a.x)) / l })).find((p) => pointInPolygon(p, r.outline))!;
      const m = miestoVPodoryse(obraz.id, kolmo, povodnyByt())!;
      expect(Math.hypot(m.x - stred.x, m.y - stred.y), r.id).toBeCloseTo(20, 0);
      expect(m.z, r.id).toBeGreaterThan(500);
      // líce (−y dielu) po otočení mieri do miestnosti
      const u = (m.rot! * Math.PI) / 180;
      expect(Math.sin(u) * (kolmo.x - stred.x) - Math.cos(u) * (kolmo.y - stred.y), r.id).toBeGreaterThan(90);
    }
  });
  it('vec sa položí na stôl, inde na podlahu; mimo bytu nikam', () => {
    const vec = DECOR_TYPES.find((t) => t.mount !== 'wall')!;
    const { cx, cy } = app().dining;
    expect(miestoVPodoryse(vec.id, { x: cx, y: cy }, povodnyByt())!.z).toBeGreaterThan(700);
    expect(miestoVPodoryse(vec.id, { x: -9e5, y: 0 }, povodnyByt())).toBeNull();
  });
  it('nábytok sa ťahaním posunie, ale nie do steny', () => {
    const { cx, cy } = app().dining;
    const posun = posunKusu('n-jedalensky-stol', povodnyByt()) ?? posunKusu(povodnyByt().fixtures!.find((f) => /stol/.test(f.id) && posunKusu(f.id, povodnyByt()))!.id, povodnyByt())!;
    posun(54, 0);
    expect(app().dining.cx).toBe(cx + 50);
    posun(90000, 0);
    expect(app().dining.cx).toBe(cx + 50);
    app().setDining({ cx, cy });
    expect(posunKusu('neexistuje', povodnyByt())).toBeNull();
  });
});

// zverejniť sa dá iba úplná sada: chýbajúci obrázok by nechal prázdny pohľad
const PRIECINOK = join(import.meta.dirname, '../public', FOTKY.replace(/^.*?(?=fotky360)/, ''));
describe.skipIf(!existsSync(join(PRIECINOK, 'index.json')))('hotové fotky sú úplné', () => {
  const index = existsSync(join(PRIECINOK, 'index.json')) ? (JSON.parse(readFileSync(join(PRIECINOK, 'index.json'), 'utf8')) as IndexFotiek) : {};
  const [kluc, sada] = Object.entries(index).find(([, s]) => s.tvar === povodnyTvar('summer')) ?? [];
  it('sada patrí k dnešnému bytu a dajú sa v nej meniť dekory', () => expect(sada).toBeDefined());
  it('fotka je z každej miestnosti a domček zo všetkých strán', () => {
    for (const r of byt3kk.rooms.filter((q) => q.states.includes('new') && !q.outdoor)) expect(sada!.miesta.some((m) => pointInPolygon(m, r.outline)), r.id).toBe(true);
    expect(sada!.uhly).toBe(UHLY);
  });
  it('nechýba ani jeden súbor', () => {
    const subory = [
      ...sada!.miesta.flatMap((m) => [`${m.id}-nahlad`, ...STENY.flatMap((_, i) => [`${m.id}-${i}`, `${m.id}-n-${i}`, `${m.id}-d-${i}`])]),
      ...Array.from({ length: sada!.uhly ?? 0 }, (_, i) => [snimka(i), `${snimka(i)}-n-0`, `${snimka(i)}-d-0`]).flat(),
    ].map((x) => `${x}.${sada!.pripona}`);
    expect([...subory, 'plochy.json', 'plochy-domcek.json'].filter((x) => !existsSync(join(PRIECINOK, kluc!, x)))).toEqual([]);
  });
  it('každé miesto má svetlo pre presúvaný nábytok a fotky prázdneho bytu', () => {
    const svetla = JSON.parse(readFileSync(join(PRIECINOK, kluc!, 'nabytok.json'), 'utf8')) as Record<string, { L: number[]; prazdne: number[]; odraz?: number[] }>;
    expect(Object.keys(svetla).sort()).toEqual([...sada!.miesta.map((m) => m.id), 'domcek'].sort());
    for (const [m, s] of Object.entries(svetla)) {
      expect(s.L, m).toHaveLength(64 * 3);
      const mena = m === 'domcek' ? Array.from({ length: UHLY }, (_, i) => `${snimka(i)}-p-0`) : s.prazdne.map((i) => `${m}-p-${i}`);
      expect(mena.filter((x) => !existsSync(join(PRIECINOK, kluc!, `${x}.${sada!.pripona}`))), m).toEqual([]);
      if (m.startsWith('obyvacka')) expect(s.prazdne, m).toHaveLength(6);
    }
  });
  it('po fotkách sa dá krokmi prejsť z obývačky do každej miestnosti a späť', () => {
    const { miesta } = sada!;
    for (const start of miesta) {
      const boli = new Set([start.id]);
      const rad = [start];
      for (let z = rad.pop(); z; z = rad.pop())
        for (let u = 0; u < 24; u++) {
          const d = dalsieMiesto(miesta, z, (u * Math.PI) / 12);
          if (d && !boli.has(d.id)) { boli.add(d.id); rad.push(d); }
        }
      expect(boli.size, `z ${start.id}`).toBe(miesta.length);
    }
  });
});
