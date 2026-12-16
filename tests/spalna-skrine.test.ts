import { describe, expect, it } from 'vitest';
import { byt3kk } from '../data/building/byt-3kk';
import type { FixturePart } from '../src/types/model';

/* Skrine v spálni podľa detailu OBYV, LOŽNICE M 1:30 a pôdorysu zariadenia M 1:50. */
const fx = (id: string) => byt3kk.fixtures!.find((f) => f.id === id)!;
const bbox = (parts: FixturePart[]) => ({
  x0: Math.min(...parts.map((p) => p.x)),
  x1: Math.max(...parts.map((p) => p.x + p.w)),
  y0: Math.min(...parts.map((p) => p.y)),
  y1: Math.max(...parts.map((p) => p.y + p.d)),
  z1: Math.max(...parts.map((p) => p.z + p.h)),
});
const wardrobe = fx('n-spalna-satnik');
const desk = fx('n-spalna-skrina-stol');
const podium = fx('n-podium');
const W = bbox(wardrobe.parts);
const D = bbox(desk.parts);
const DESK_X0 = D.x0;

describe('skrine v spálni', () => {
  it('šatník 1545 × 600 pri južnej stene od východnej steny, 20 mm pod strop', () => {
    expect([W.x1 - W.x0, W.y1 - W.y0]).toEqual([1545, 600]);
    expect(W.y0).toBe(5308); // líce južnej steny
    expect(W.x1).toBe(4115); // líce východnej steny
    expect(byt3kk.ceilingHeight - W.z1).toBe(20);
  });

  it('skrinka so stolom 950 × 545 pri východnej stene, hneď za šatníkom', () => {
    expect([D.x1 - D.x0, D.y1 - D.y0]).toEqual([545, 950]);
    expect(D.x1).toBe(4115);
    expect(D.y0).toBe(W.y1);
    expect(byt3kk.ceilingHeight - D.z1).toBe(20);
  });

  it('výšky: doska 720–750, nika 1000 (750–1750), horné dvierka 895, 20 pod strop', () => {
    const top = desk.parts.find((p) => p.mat === 'cashmere' && p.h === 30)!;
    expect([top.z, top.z + top.h]).toEqual([720, 750]);
    const upper = desk.parts.filter((p) => p.z === 1750 && p.swing);
    expect(upper.map((p) => p.h)).toEqual([895, 895]);
    // nika nad doskou do spodku hornej skrinky
    const upperBody = desk.parts.find((p) => p.z === 1750 && !p.swing)!;
    expect(upperBody.z - (top.z + top.h)).toBe(1000);
  });

  it('boky 47,5 → svetlá šírka 855; spodok otvorený bez dvierok, hore lišta 50 pri šatníku + 2 dvierka 447', () => {
    const top = desk.parts.find((p) => p.mat === 'cashmere' && p.h === 30)!;
    expect(top.d).toBe(855);
    expect(top.y - D.y0).toBe(47.5);
    expect(desk.parts.filter((p) => p.swing && p.z < 1750)).toEqual([]);
    const up = desk.parts.filter((p) => p.swing);
    expect(up.length).toBe(2);
    expect(up.map((p) => p.d)).toEqual([447, 447]);
    const filler = desk.parts.find((p) => p.z === 1750 && p.d === 50)!;
    expect(filler.y).toBe(D.y0);
    expect(up[0].y - (filler.y + filler.d)).toBe(3);
    expect(up[1].y + up[1].d).toBe(D.y1);
  });

  it('šatník: viditeľné čelo 1000 = vitrína 500 (sklo v čiernom ráme) + modul 500, za stolom slepý roh 545', () => {
    const frame = wardrobe.parts.filter((p) => p.mat === 'black');
    expect(Math.max(...frame.map((p) => p.x + p.w)) - Math.min(...frame.map((p) => p.x))).toBe(500);
    expect(Math.min(...frame.map((p) => p.x))).toBe(W.x0); // vitrína pri pódiu
    const glass = wardrobe.parts.filter((p) => p.mat === 'glass-grey');
    // dvierka vitríny aj modulu sú jeden kus na celú výšku 5–2645 (nie delené na 1750)
    expect(glass.map((p) => [p.z - 20, p.z + p.h + 20])).toEqual([[5, 2645]]);
    expect(new Set(glass.map((p) => p.swing!.door)).size).toBe(1);
    // modul 500 = dvierka 444 + lišta 50 v rohu + škáry
    const module = wardrobe.parts.filter((p) => p.mat === 'hickory' && p.swing);
    expect(module.map((p) => [p.w, p.z, p.z + p.h])).toEqual([[444, 5, 2645]]);
    const filler = wardrobe.parts.find((p) => p.w === 50 && p.d === 20)!;
    expect(filler.x + filler.w).toBe(DESK_X0);
    expect(module.map((p) => filler.x - (p.x + p.w))).toEqual([3]);
    expect(DESK_X0 - W.x0).toBe(1000);
    expect(W.x1 - DESK_X0).toBe(545);
  });

  it('pódium končí pri šatníku, posteľ je od neho 90 mm (výkres 280 – spálňa je o 200 mm užšia, obklad za posteľou 30)', () => {
    const base = bbox([podium.parts[0]]);
    expect(base.x1).toBe(W.x0);
    const bed = podium.parts.find((p) => p.mat === 'bedding')!;
    expect(W.x0 - (bed.x + bed.w)).toBe(90);
    expect(bed.w).toBe(2000);
  });
});

describe('otvorené skrine v spálni – vnútro', () => {
  const content = fx('n-spalna-satnik-obsah');
  const solid = wardrobe.parts.filter((p) => !p.swing);
  const ov = (a: FixturePart, b: FixturePart) => {
    const o = (a0: number, a1: number, b0: number, b1: number) => Math.min(a1, b1) - Math.max(a0, b0) > 0.5;
    return o(a.x, a.x + a.w, b.x, b.x + b.w) && o(a.y, a.y + a.d, b.y, b.y + b.d) && o(a.z, a.z + a.h, b.z, b.z + b.h);
  };

  it('šatník je dutý: v module je za dvierkami voľný priestor s policami 300 / 1750 / 2200 a tyčou 1650', () => {
    const probe: FixturePart = { ...wardrobe.parts[0], x: W.x0 + 600, y: W.y0 + 100, w: 300, d: 300, z: 900, h: 300 };
    expect(solid.filter((p) => ov(p, probe))).toEqual([]);
    const shelves = solid.filter((p) => p.mat === 'cashmere' && p.h === 18 && p.w > 900).map((p) => p.z);
    expect(shelves).toEqual(expect.arrayContaining([300, 1732, 2200]));
    expect(solid.some((p) => p.mat === 'chrome' && p.z === 1650)).toBe(true);
  });

  it('skrinka nad stolom je dutá s policou 2200', () => {
    const top = desk.parts.filter((p) => !p.swing && p.z >= 1750);
    const probe: FixturePart = { ...top[0], x: D.x0 + 100, y: D.y0 + 200, w: 300, d: 300, z: 1900, h: 200 };
    expect(top.filter((p) => ov(p, probe))).toEqual([]);
    expect(top.some((p) => p.z === 2200 && p.h === 18)).toBe(true);
  });

  it('obsah je vnútri šatníka/vitríny, za dvierkami a nepreráža police ani korpus', () => {
    const plane = W.y1 - 20;
    for (const c of content.parts) {
      expect(c.x >= W.x0 && c.x + c.w <= W.x1 && c.y >= W.y0 && c.y + c.d <= plane, `${c.x},${c.z}`).toBe(true);
      expect(solid.filter((s) => ov(c, s)).map((s) => `${s.x},${s.y},${s.z}`), `${c.x},${c.z}`).toEqual([]);
    }
  });
});

describe('horné dvierka nad stolom', () => {
  it('otvárajú sa od seba: pánty na vonkajších okrajoch, v strede sa stretnú voľné hrany', () => {
    const up = fx('n-spalna-skrina-stol').parts.filter((p) => p.swing).sort((a, b) => a.y - b.y);
    expect(up.map((p) => p.swing!.hinge)).toEqual(['start', 'end']);
  });
});
