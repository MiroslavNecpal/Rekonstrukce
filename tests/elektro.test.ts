import { describe, expect, it } from 'vitest';
import { byt3kk } from '../data/building/byt-3kk';
import { JUNG_LE_CORBUSIER } from '../data/catalog/jung';
import { electroNormal } from '../src/geometry/electro';
import { wallLength, wallPieceOutline } from '../src/geometry/walls';
import { pointInPolygon } from '../src/geometry/walk';
import { isVisibleIn } from '../src/types/model';

/* Elektroinštalácia podľa výkresu Elektroinstalace (str. 7): zásuvky, vypínače, vývody a svietidlá. */
const pts = byt3kk.electro ?? [];
const walls = byt3kk.walls
  .filter((w) => isVisibleIn(w.status, 'new'))
  .map((w) => {
    const o = wallPieceOutline(w, 0, wallLength(w));
    return { id: w.id, x0: Math.min(...o.map((q) => q.x)), x1: Math.max(...o.map((q) => q.x)), y0: Math.min(...o.map((q) => q.y)), y1: Math.max(...o.map((q) => q.y)) };
  });

describe('elektro', () => {
  it('počty značiek z výkresu: 22 zásuviek, 11 vypínačov, 8 vývodov, 9 svietidiel', () => {
    const n = (k: string) => pts.filter((p) => p.kind === k).length;
    expect([n('socket'), n('switch'), n('outlet'), n('light')]).toEqual([22, 11, 8, 9]);
    expect(new Set(pts.map((p) => p.id)).size).toBe(pts.length);
  });

  it.each(pts.filter((p) => p.kind !== 'light').map((p) => [p.id, p] as const))('%s je na líci steny a čelom do miestnosti', (_id, p) => {
    const [nx, ny] = electroNormal(p.face);
    const onFace = walls.some((w) =>
      nx !== 0
        ? p.y >= w.y0 - 1 && p.y <= w.y1 + 1 && Math.abs(p.x - (nx > 0 ? w.x1 : w.x0)) < 1
        : p.x >= w.x0 - 1 && p.x <= w.x1 + 1 && Math.abs(p.y - (ny > 0 ? w.y1 : w.y0)) < 1,
    );
    expect(onFace).toBe(true);
    const inRoom = byt3kk.rooms.some((r) => r.states.includes('new') && pointInPolygon({ x: p.x + nx * 50, y: p.y + ny * 50 }, r.outline));
    expect(inRoom).toBe(true);
    expect(p.z).toBeGreaterThan(0);
    expect(p.z!).toBeLessThan(byt3kk.ceilingHeight);
  });

  it('výšky z výkresu: kuchynská linka 1100, za TV 500, pri balkóne 250', () => {
    const at = (x: number, y: number) => pts.find((p) => p.kind === 'socket' && p.x === x && p.y === y)!;
    expect(at(8341, 5813).z).toBe(1100);
    expect(at(8341, 9468).z).toBe(500);
    expect(at(4190, 10173).z).toBe(250);
  });

  it('JUNG Les Couleurs Le Corbusier: 63 farieb (43 z palety 1931, 20 z palety 1959), jedinečné kódy', () => {
    expect(JUNG_LE_CORBUSIER.length).toBe(63);
    expect(JUNG_LE_CORBUSIER.filter((c) => c.paleta === '1931').length).toBe(43);
    expect(new Set(JUNG_LE_CORBUSIER.map((c) => c.kod)).size).toBe(63);
    for (const c of JUNG_LE_CORBUSIER) expect(c.farba).toMatch(/^#[0-9A-F]{6}$/);
  });
});

describe('farba vypínačov a zásuviek po kusoch', () => {
  it('zmena jedného prvku nemení ostatné ani spoločnú farbu', async () => {
    const { useApp } = await import('../src/store/useApp');
    const v = useApp.getState().variantId;
    const before = useApp.getState().variants.find((x) => x.id === v)!.surfaces.switchFrame;
    useApp.getState().setElectroColor(v, ['e-zas-1'], 'jung-4320W');
    const after = useApp.getState().variants.find((x) => x.id === v)!;
    expect(after.electro).toEqual({ 'e-zas-1': 'jung-4320W' });
    expect(after.surfaces.switchFrame).toBe(before);
    useApp.getState().setElectroColor(v, ['e-zas-1'], 'neexistuje');
    expect(useApp.getState().variants.find((x) => x.id === v)!.electro!['e-zas-1']).toBe('jung-4320W');
    useApp.getState().setElectroColor(v, ['e-zas-1'], null);
    expect(useApp.getState().variants.find((x) => x.id === v)!.electro).toEqual({});
  });

  it('každý vypínač a zásuvka má miestnosť (na „rovnako v miestnosti“)', async () => {
    const { electroRoom } = await import('../src/geometry/selection');
    const miss = pts.filter((p) => p.kind === 'socket' || p.kind === 'switch').filter((p) => !electroRoom(byt3kk, p)).map((p) => p.id);
    expect(miss).toEqual([]);
  });
});
