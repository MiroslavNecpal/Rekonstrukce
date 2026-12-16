import { describe, expect, it } from 'vitest';
import { byt3kk } from '../data/building/byt-3kk';
import { LID_MID, PODIUM, PODIUM_DRAWERS, PODIUM_LID } from '../data/building/zariadenie-nove';
import { cabinetFronts, liftPose, moverKey, slideOffset } from '../src/geometry/fronts';
import type { FixturePart } from '../src/types/model';

/* Pódium postele: 3 šuplíky do izby + skrinka s výklopným vekom za posteľou. */
const fx = (id: string) => byt3kk.fixtures!.find((f) => f.id === id)!;
const podium = fx('n-podium');
const fixed = podium.parts.filter((p) => !p.slide && !p.lift);
const ov = (a: FixturePart, b: FixturePart, eps = 0.5) => {
  const o = (a0: number, a1: number, b0: number, b1: number) => Math.min(a1, b1) - Math.max(a0, b0) > eps;
  return o(a.x, a.x + a.w, b.x, b.x + b.w) && o(a.y, a.y + a.d, b.y, b.y + b.d) && o(a.z, a.z + a.h, b.z, b.z + b.h);
};
const moved = (p: FixturePart): FixturePart => {
  const o = slideOffset(p, 1);
  return { ...p, x: p.x + o.x, y: p.y + o.y };
};
const groups = () => {
  const m = new Map<string, FixturePart[]>();
  for (const p of podium.parts) {
    const k = moverKey(podium.id, p);
    if (k) m.set(k, [...(m.get(k) ?? []), p]);
  }
  return m;
};

describe('pódium s úložným priestorom', () => {
  it('3 šuplíky + 2 samostatné skrinky s vekom, v zozname na otváranie s názvami', () => {
    const list = cabinetFronts(byt3kk, 'new').filter((f) => f.key.startsWith('n-podium@'));
    expect(list.map((f) => f.label)).toEqual([
      'Pódium – skrinka s vekom 1 (západná)',
      'Pódium – skrinka s vekom 2 (východná)',
      'Pódium – šuplík 1 (od šatníka)',
      'Pódium – šuplík 2 (od šatníka)',
      'Pódium – šuplík 3 (od šatníka)',
    ]);
  });

  it('pevné diely sa neprekrývajú a nechávajú dutiny pre šuplíky a skrinku', () => {
    for (let i = 0; i < fixed.length; i++)
      for (let j = i + 1; j < fixed.length; j++) expect(ov(fixed[i], fixed[j]), `${i}×${j}`).toBe(false);
    for (const p of podium.parts.filter((q) => q.slide || q.lift))
      expect(fixed.filter((f) => ov(f, p)).map((f) => `${f.x},${f.y},${f.z}`)).toEqual([]);
  });

  it('pódium je v pôdoryse vyplnené – bez dier okrem škár pri šuplíkoch a veku', () => {
    // vzorky na vrchu a na čele do izby
    for (let x = PODIUM.x0 + 5; x < PODIUM.x1; x += 50)
      for (let y = PODIUM.y0 + 5; y < PODIUM.y1; y += 50) {
        const hit = podium.parts.some((p) => p.mat !== 'bedding' && x >= p.x && x <= p.x + p.w && y >= p.y && y <= p.y + p.d && p.z + p.h === PODIUM.h);
        const inGap = x > PODIUM_LID.x0 && x < PODIUM_LID.x1 && y > PODIUM_LID.y0 && y < PODIUM_LID.y1;
        if (!inGap) expect(hit, `${x},${y}`).toBe(true);
      }
  });

  it('šuplíky: čelo lícuje s pódiom, výsuv 450 do izby bez kolízie s nábytkom, škáry 3', () => {
    const fronts = podium.parts.filter((p) => p.slide && p.w === 20).sort((a, b) => a.y - b.y);
    expect(fronts).toHaveLength(3);
    for (const f of fronts) expect(f.x + f.w).toBe(PODIUM.x1);
    for (let i = 1; i < 3; i++) expect(fronts[i].y - (fronts[i - 1].y + fronts[i - 1].d)).toBe(3);
    expect(fronts[0].y).toBe(PODIUM_DRAWERS.y0);
    // šuplík vysunutý: nič iné v izbe mu nestojí v ceste (šatník, stôl, kreslo, dvere)
    const others = byt3kk.fixtures!.filter((f) => f.states.includes('new') && f.id !== 'n-podium' && f.kind !== 'light').flatMap((f) => f.parts);
    for (const [k, parts] of groups())
      if (parts[0].slide) for (const p of parts) expect(others.filter((o) => ov(moved(p), o)).map((o) => `${o.x},${o.y},${o.z} ${o.w}×${o.d}×${o.h}`), k).toEqual([]);
    // vysunutý korpus zostáva v dutine (zadná stena šuplíka nevyjde von)
    const box = podium.parts.filter((p) => p.slide && p.w === 15);
    for (const b of box) expect(moved(b).x).toBeLessThan(PODIUM.x1 - 20);
  });

  it('2 veká rovnako veľké, medzi nimi priečka 18; každé sa otvára samostatne', () => {
    const lids = podium.parts.filter((p) => p.lift).sort((a, b) => a.x - b.x);
    expect(lids.map((l) => l.lift!.door)).toEqual(['veko-1', 'veko-2']);
    expect(lids[0].w).toBe(lids[1].w);
    expect(lids[1].x - (lids[0].x + lids[0].w)).toBe(18 + 4);
    expect(fixed.some((p) => p.w === 18 && p.x === LID_MID - 9 && p.z === PODIUM.h - PODIUM.board)).toBe(true);
  });

  it('veko: za posteľou (nie pod ňou), pánty pri severnej stene, otvorené nenarazí do steny', () => {
    const lid = podium.parts.find((p) => p.lift)!;
    const bed = podium.parts.find((p) => p.mat === 'bedding')!;
    expect(lid.y).toBeGreaterThan(bed.y + bed.d);
    const pose = liftPose(lid, 1);
    expect(pose.axis).toBe(PODIUM_LID.y1 - 2);
    // pri 85° voľná hrana stojí takmer zvisle, hrúbka veka presahuje os max o 20 mm – stena je na 7757
    expect(pose.axis + lid.h).toBeLessThan(PODIUM.y1);
    expect(pose.freeZ - PODIUM.h).toBeGreaterThan(600);
  });
});

describe('skrinka s vekom – dno', () => {
  it('dno pod oboma vekami je biele po celej ploche (okrem priečky), aj keď sa zmení dekor pódia', () => {
    const floors = podium.parts.filter((p) => p.mat === 'white-matte' && !p.slide).sort((a, b) => a.x - b.x);
    expect(floors.map((f) => [f.x, f.x + f.w])).toEqual([
      [PODIUM_LID.x0, LID_MID - 9],
      [LID_MID + 9, PODIUM_LID.x1],
    ]);
    for (const f of floors) expect([f.y, f.y + f.d, f.z]).toEqual([PODIUM_LID.y0, PODIUM_LID.y1, PODIUM.board]);
  });
});
