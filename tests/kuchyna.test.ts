import { describe, expect, it } from 'vitest';
import { byt3kk } from '../data/building/byt-3kk';
import type { FixturePart } from '../src/types/model';

/* Kuchyňa podľa detailu OBYTNÁ MÍSTNOST M 1:30. */
const fx = (id: string) => byt3kk.fixtures!.find((f) => f.id === id)!;
const bb = (ps: FixturePart[]) => ({
  x0: Math.min(...ps.map((p) => p.x)),
  x1: Math.max(...ps.map((p) => p.x + p.w)),
  y0: Math.min(...ps.map((p) => p.y)),
  y1: Math.max(...ps.map((p) => p.y + p.d)),
  z0: Math.min(...ps.map((p) => p.z)),
  z1: Math.max(...ps.map((p) => p.z + p.h)),
});
const run = fx('n-kuchyna-linka');
const tops = run.parts.filter((p) => p.mat === 'travertine' && p.h === 12);

describe('kuchyňa', () => {
  it('linka do L hĺbky 650: východná 2550 od rohu, južná 2460 od steny', () => {
    const [east, south] = tops;
    expect(east.w).toBe(650);
    expect([east.y, east.y + east.d]).toEqual([5308, 5308 + 650 + 550 + 800 + 550]);
    expect(south.d).toBe(650);
    expect(8341 - south.x).toBe(650 + 910 + 450 + 450);
  });

  it('výška 912: sokel 100, doska 12 mm K750 Travertine', () => {
    expect(tops.every((t) => t.z + t.h === 912)).toBe(true);
    expect(run.parts.filter((p) => p.mat === 'black' && p.z === 0).every((p) => p.h === 100)).toBe(true);
  });

  it('zásuvky 410 | 200 | 150 s drážkami 20 v Ceramic Red', () => {
    const fronts = run.parts.filter((p) => p.mat === 'hickory' && p.w === 20);
    expect([...new Set(fronts.map((p) => p.h))].sort((a, b) => a - b)).toEqual([150, 200, 410]);
    const grooves = run.parts.filter((p) => p.mat === 'ceramic-red');
    expect(grooves.every((g) => g.h === 20)).toBe(true);
    expect(grooves.length).toBe(3);
  });

  it('horné skrinky len nad južnou linkou: 2460 × 300, 1612–2665, moduly 650 | 455 | 455 | 450 | 450', () => {
    const up = fx('n-kuchyna-horne');
    const b = bb(up.parts);
    expect([b.x1 - b.x0, b.y1 - b.y0, b.z0, b.z1]).toEqual([2460, 300, 1612, 2665]);
    const doors = up.parts.filter((p) => p.swing).map((p) => p.w + 3);
    // modul 650 pri stene: pevná lišta 30 + škára 3 + dvierka 617 (pánty pri stene)
    const filler = up.parts.find((p) => p.front && p.mat === 'grey-gloss')!;
    expect(filler.w).toBe(30);
    expect(doors).toEqual([650 - 30 - 3, 455, 455, 450, 450]);
  });

  it('police: travertín 1500 × 180 vo výške 1612, hickory 1000 od rohu vo výške 1345', () => {
    const [trav, hick] = fx('n-kuchyna-police').parts;
    expect([trav.d, trav.w, trav.z]).toEqual([1500, 180, 1612]);
    expect([hick.y + hick.d - 5308, hick.z]).toEqual([1000, 1345]);
  });

  it('závesná skrinka pod TV 2000 × 425, 240–640 nad podlahou, bez nôh', () => {
    const tv = fx('n-tv-skrinka');
    const cab = bb(tv.parts.filter((p) => p.mat === 'ceramic-red'));
    expect([cab.y1 - cab.y0, cab.x1 - cab.x0, cab.z0, cab.z1]).toEqual([2000, 425, 240, 640]);
  });

  it('regál 600 × 230 medzi linkou a TV skrinkou', () => {
    const r = bb(fx('n-regal-stlpiky').parts);
    const run_end = tops[0].y + tops[0].d;
    const tvStart = bb(fx('n-tv-skrinka').parts.filter((p) => p.mat === 'ceramic-red')).y0;
    expect([r.x1 - r.x0, r.y1 - r.y0]).toEqual([600, 230]);
    expect(r.y0).toBeGreaterThan(run_end);
    expect(r.y1).toBeLessThan(tvStart);
  });
});
