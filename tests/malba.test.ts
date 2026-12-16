import { describe, expect, it } from 'vitest';
import { byt3kk } from '../data/building/byt-3kk';
import { paintById, paints } from '../data/catalog/povrchy';
import { PAINT_ROOMS, presetVariants, roomPaint } from '../data/variants/varianty';
import { paintPieces, PAINT_T } from '../src/geometry/paint';
import { openingsOf, pointOnWall, wallLength, wallPieceOutline } from '../src/geometry/walls';
import { pointInPolygon } from '../src/geometry/walk';
import { isVisibleIn } from '../src/types/model';
import { useApp } from '../src/store/useApp';

/* Farby stien a stropov po miestnostiach nového stavu. */
const pieces = paintPieces(byt3kk, PAINT_ROOMS);
const walls = byt3kk.walls.filter((w) => isVisibleIn(w.status, 'new'));

describe('maľba stien a stropov po miestnostiach', () => {
  it('každá miestnosť nového stavu má vlastnú farbu stien a stropu vo všetkých variantoch', () => {
    const newRooms = byt3kk.rooms.filter((r) => r.states.includes('new') && !r.outdoor).map((r) => r.id);
    expect([...PAINT_ROOMS].sort()).toEqual([...newRooms].sort());
    for (const v of presetVariants)
      for (const r of PAINT_ROOMS) {
        const rp = roomPaint(v, r);
        expect(paintById(rp.wall), `${v.id} ${r}`).toBeDefined();
        expect(paintById(rp.ceiling), `${v.id} ${r}`).toBeDefined();
      }
  });

  it('maľba je v každej miestnosti a leží vnútri nej, tesne na líci steny', () => {
    for (const r of PAINT_ROOMS) expect(pieces.some((p) => p.roomId === r), r).toBe(true);
    for (const p of pieces) {
      const room = byt3kk.rooms.find((x) => x.id === p.roomId)!;
      const c = { x: p.x + p.w / 2, y: p.y + p.d / 2 };
      expect(pointInPolygon(c, room.outline), p.id).toBe(true);
      expect(Math.min(p.w, p.d)).toBe(PAINT_T);
      expect(p.z + p.h).toBeLessThanOrEqual(byt3kk.ceilingHeight);
    }
  });

  it('maľba je iba na stenách (nie v otvorenom prechode) a nezakrýva dvere ani okná', () => {
    const boxes = walls.map((w) => {
      const o = wallPieceOutline(w, 0, wallLength(w));
      return { w, x0: Math.min(...o.map((q) => q.x)), x1: Math.max(...o.map((q) => q.x)), y0: Math.min(...o.map((q) => q.y)), y1: Math.max(...o.map((q) => q.y)) };
    });
    for (const p of pieces) {
      // za maľbou (smerom von z miestnosti) je stena
      const along = p.w > p.d;
      const mid = along ? { x: p.x + p.w / 2, y: p.y } : { x: p.x, y: p.y + p.d / 2 };
      const backed = boxes.some((b) => mid.x >= b.x0 - 4 && mid.x <= b.x1 + 4 && mid.y >= b.y0 - 4 && mid.y <= b.y1 + 4 && (along ? Math.abs(b.y0 - p.y) < 4 || Math.abs(b.y1 - p.y) < 4 || Math.abs(b.y0 - (p.y + p.d)) < 4 || Math.abs(b.y1 - (p.y + p.d)) < 4 : Math.abs(b.x0 - p.x) < 4 || Math.abs(b.x1 - p.x) < 4 || Math.abs(b.x0 - (p.x + p.w)) < 4 || Math.abs(b.x1 - (p.x + p.w)) < 4));
      expect(backed, p.id).toBe(true);
    }
    // žiadny kus maľby nezasahuje do otvoru (v pôdoryse aj výške)
    for (const { w } of boxes)
      for (const o of openingsOf(w, byt3kk.openings, 'new')) {
        const a = pointOnWall(w, o.offset);
        const b = pointOnWall(w, o.offset + o.width);
        const x0 = Math.min(a.x, b.x), x1 = Math.max(a.x, b.x), y0 = Math.min(a.y, b.y), y1 = Math.max(a.y, b.y);
        const half = w.thickness / 2 + PAINT_T + 2;
        const hit = pieces.filter((p) => {
          const ox = x1 - x0 > 1 ? Math.min(p.x + p.w, x1) - Math.max(p.x, x0) > 1 : p.x < x0 + half && p.x + p.w > x0 - half;
          const oy = y1 - y0 > 1 ? Math.min(p.y + p.d, y1) - Math.max(p.y, y0) > 1 : p.y < y0 + half && p.y + p.d > y0 - half;
          const oz = Math.min(p.z + p.h, o.sill + o.height) - Math.max(p.z, o.sill) > 1;
          return ox && oy && oz;
        });
        expect(hit.map((p) => p.id), o.id).toEqual([]);
      }
  });

  it('store: farba stien/stropu sa uloží len pre danú miestnosť, neplatná sa odmietne, nový variant ju skopíruje', () => {
    const st = useApp.getState();
    st.setRoomPaint('A', 'r-spalna', 'wall', 'salvia');
    st.setRoomPaint('A', 'r-spalna', 'ceiling', 'neexistuje');
    const a = useApp.getState().variants.find((v) => v.id === 'A')!;
    expect(roomPaint(a, 'r-spalna')).toEqual({ wall: 'salvia', ceiling: 'biela' });
    expect(roomPaint(a, 'r-obyvacka').wall).toBe('lomena-biela');
    useApp.getState().addVariant();
    const copy = useApp.getState().variants.at(-1)!;
    expect(roomPaint(copy, 'r-spalna').wall).toBe('salvia');
    useApp.getState().resetVariant(copy.id);
    useApp.getState().resetVariant('A');
    expect(roomPaint(useApp.getState().variants.find((v) => v.id === 'A')!, 'r-spalna').wall).toBe('lomena-biela');
  });

  it('katalóg farieb má jedinečné id a platné farby', () => {
    expect(new Set(paints.map((p) => p.id)).size).toBe(paints.length);
    for (const p of paints) expect(p.farba).toMatch(/^#[0-9A-F]{6}$/i);
  });
});
