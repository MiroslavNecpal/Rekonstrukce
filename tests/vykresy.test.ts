import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { byt3kk } from '../data/building/byt-3kk';
import { DRAWING_DOCS, ELECTRO_DRAWING, FIXTURE_DRAWINGS, GRID, ROOM_DRAWINGS, docById, type DrawingRef } from '../data/building/vykresy';

/* Projektová dokumentácia: každý nábytok na mieru má odkaz na výkres a výrezy sedia na strane. */
const all: [string, DrawingRef][] = [
  ...Object.entries(FIXTURE_DRAWINGS).flatMap(([k, rs]) => rs.map((r) => [k, r] as [string, DrawingRef])),
  ...Object.entries(ROOM_DRAWINGS).flatMap(([k, rs]) => rs.map((r) => [k, r] as [string, DrawingRef])),
  ['electro', ELECTRO_DRAWING],
];

describe('výkresy', () => {
  it('odkazy smerujú na existujúce prvky a miestnosti', () => {
    const fx = new Set(byt3kk.fixtures!.map((f) => f.id));
    const rooms = new Set(byt3kk.rooms.map((r) => r.id));
    expect(Object.keys(FIXTURE_DRAWINGS).filter((id) => !fx.has(id))).toEqual([]);
    expect(Object.keys(ROOM_DRAWINGS).filter((id) => !rooms.has(id))).toEqual([]);
  });

  it('nábytok na mieru, kuchyňa a sanita v novom stave majú výkres', () => {
    const missing = byt3kk.fixtures!
      .filter((f) => f.states.includes('new') && f.id.startsWith('n-') && ['kitchen', 'sanitary'].includes(f.kind))
      .concat(byt3kk.fixtures!.filter((f) => /^n-(skrina|spalna-(satnik|skrina)|tv|sedaci|podium|regal)/.test(f.id)))
      .filter((f) => !FIXTURE_DRAWINGS[f.id]?.length)
      .map((f) => f.id);
    expect(missing).toEqual([]);
  });

  it('strany existujú a výrezy sú vnútri strany', () => {
    for (const [k, r] of all) {
      expect(docById(r.doc).pages[r.page], `${k}: strana ${r.page}`).toBeTruthy();
      if (!r.area) continue;
      const [x0, y0, x1, y1] = r.area;
      expect(x0 >= 0 && y0 >= 0 && x1 <= GRID.w && y1 <= GRID.h, `${k}: ${r.label}`).toBe(true);
      expect(x1 - x0 > 50 && y1 - y0 > 50, `${k}: ${r.label}`).toBe(true);
    }
  });

  it('meno a kontakt autorky sú zakryté na titulnej strane a na všetkých výkresoch s pečiatkou', () => {
    const masks = docById('interier').masks ?? {};
    for (const n of [1, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]) expect(masks[n]?.length, `strana ${n}`).toBeGreaterThan(0);
    for (const m of Object.values(masks).flat()) expect(m.every((v) => v >= 0 && v <= 1) && m[2] > m[0] && m[3] > m[1]).toBe(true);
  });

  it('názvy súborov ani strán neobsahujú mená ani adresu', () => {
    const text = JSON.stringify(DRAWING_DOCS) + JSON.stringify(all);
    expect(text).not.toMatch(/@|\+420/);
    // konkrétne mená a adresa sú len v lokálnom súbore mimo gitu
    const file = 'podklady/sukromne-vyrazy.txt';
    const words = existsSync(file) ? readFileSync(file, 'utf8').split('\n').map((w) => w.trim()).filter(Boolean) : [];
    // bez vypísania výrazu do výstupu testu
    expect(words.some((w) => text.toLowerCase().includes(w.toLowerCase()))).toBe(false);
  });
});
