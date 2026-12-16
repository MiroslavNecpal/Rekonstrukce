import { describe, expect, it } from 'vitest';
import { byt3kk } from '../data/building/byt-3kk';
import { AC_ASSIGN, AC_MODELS, AC_Z } from '../data/building/zariadenie-nove';
import { wallLength, wallPieceOutline } from '../src/geometry/walls';
import { pointInPolygon } from '../src/geometry/walk';
import { isVisibleIn } from '../src/types/model';

/*
 * Klimatizácia: 3 vnútorné jednotky na miestach z pôdorysu Nový stav.
 * Odstupy: nad jednotkou ≥ 50 mm (nasávanie), po stranách ≥ 45 mm od prekážky,
 * pod jednotkou voľno nad dverami.
 */
const units = (byt3kk.fixtures ?? []).filter((f) => f.kind === 'hvac');
const walls = byt3kk.walls
  .filter((w) => isVisibleIn(w.status, 'new'))
  .map((w) => {
    const o = wallPieceOutline(w, 0, wallLength(w));
    return { id: w.id, x0: Math.min(...o.map((q) => q.x)), x1: Math.max(...o.map((q) => q.x)), y0: Math.min(...o.map((q) => q.y)), y1: Math.max(...o.map((q) => q.y)) };
  });
const others = (byt3kk.fixtures ?? []).filter((f) => f.states.includes('new') && f.kind !== 'hvac' && f.kind !== 'light' && f.kind !== 'textile').flatMap((f) => f.parts.map((p) => ({ id: f.id, p })));

describe('klimatizácia', () => {
  it('sú presne 3 jednotky: izba, spálňa, obývačka', () => {
    expect(units.map((u) => u.id).sort()).toEqual(['n-klima-izba', 'n-klima-obyvacka', 'n-klima-spalna']);
  });

  it('modely podľa objednávky: 2× Daikin Comfora 2,0 kW (286 × 770 × 225), 1× Perfera W 2,5 kW (298 × 804 × 252)', () => {
    const models = Object.values(AC_ASSIGN).sort();
    expect(models).toEqual(['comfora', 'comfora', 'perfera']);
    expect(AC_MODELS.comfora).toMatchObject({ h: 286, w: 770, d: 225 });
    expect(AC_MODELS.perfera).toMatchObject({ h: 298, w: 804, d: 252 });
    for (const u of units) expect(u.label).toContain(AC_MODELS[AC_ASSIGN[u.id]].name);
  });

  it.each(units.map((u) => [u.id, u] as const))('%s: rozmery, osadenie na stene a v miestnosti', (_id, u) => {
    const p = u.parts[0];
    const m = AC_MODELS[AC_ASSIGN[u.id]];
    expect([Math.max(p.w, p.d), p.h, Math.min(p.w, p.d), p.z]).toEqual([m.w, m.h, m.d, AC_Z]);
    // chrbát jednotky na líci steny po celej dĺžke (vzorky každých 50 mm)
    const alongY = p.d > p.w;
    for (let t = 0; t <= m.w; t += 50) {
      const q = alongY ? { y: p.y + t, xs: [p.x, p.x + p.w] } : { x: p.x + t, ys: [p.y, p.y + p.d] };
      const onFace = walls.some((w) =>
        'y' in q
          ? q.y >= w.y0 - 1 && q.y <= w.y1 + 1 && q.xs.some((x) => Math.abs(x - w.x0) < 1 || Math.abs(x - w.x1) < 1)
          : q.x >= w.x0 - 1 && q.x <= w.x1 + 1 && q.ys.some((y) => Math.abs(y - w.y0) < 1 || Math.abs(y - w.y1) < 1),
      );
      expect(onFace, `${u.id} @${t}`).toBe(true);
    }
    const c = { x: p.x + p.w / 2, y: p.y + p.d / 2 };
    expect(byt3kk.rooms.some((r) => r.states.includes('new') && pointInPolygon(c, r.outline))).toBe(true);
    expect(byt3kk.ceilingHeight - (p.z + p.h)).toBeGreaterThanOrEqual(50);
  });

  it.each(units.map((u) => [u.id, u] as const))('%s: odstup po stranách ≥ 45 mm a nad dverami', (_id, u) => {
    const p = u.parts[0];
    const alongY = p.d > p.w;
    const [a0, a1] = alongY ? [p.y, p.y + p.d] : [p.x, p.x + p.w];
    const [c0, c1] = alongY ? [p.x, p.x + p.w] : [p.y, p.y + p.d];
    const near: string[] = [];
    const obstacles = [
      ...walls.map((w) => ({ id: w.id, a0: alongY ? w.y0 : w.x0, a1: alongY ? w.y1 : w.x1, c0: alongY ? w.x0 : w.y0, c1: alongY ? w.x1 : w.y1, z1: Infinity })),
      ...others.map(({ id, p: q }) => ({ id, a0: alongY ? q.y : q.x, a1: alongY ? q.y + q.d : q.x + q.w, c0: alongY ? q.x : q.y, c1: alongY ? q.x + q.w : q.y + q.d, z1: q.z + q.h })),
    ];
    for (const o of obstacles) {
      if (o.z1 <= p.z) continue;
      if (Math.min(o.c1, c1) - Math.max(o.c0, c0) <= 1) continue; // nie je v páse pred stenou
      const gap = Math.max(o.a0 - a1, a0 - o.a1);
      if (gap > -1 && gap < 45) near.push(`${o.id} ${gap.toFixed(0)} mm`);
    }
    expect(near).toEqual([]);
    // otvory pod jednotkou (na stene za ňou, v jej rozsahu): hlava aj s obložkou pod jednotkou
    for (const o of byt3kk.openings.filter((x) => isVisibleIn(x.status, 'new'))) {
      const w = byt3kk.walls.find((x) => x.id === o.wallId)!;
      const wb = walls.find((x) => x.id === w.id);
      if (!wb) continue;
      const behind = alongY ? Math.abs(c0 - wb.x1) < 1 || Math.abs(c1 - wb.x0) < 1 : Math.abs(c0 - wb.y1) < 1 || Math.abs(c1 - wb.y0) < 1;
      const start = alongY ? w.start.y : w.start.x;
      const overlap = Math.min(a1, start + o.offset + o.width) - Math.max(a0, start + o.offset) > 0;
      if (behind && overlap) expect(o.sill + o.height + (o.frame === 'classic' ? 60 : 0), o.id).toBeLessThan(p.z);
    }
  });
});
