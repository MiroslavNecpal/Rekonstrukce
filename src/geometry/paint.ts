import type { Building, Point } from '../types/model';
import { isVisibleIn } from '../types/model';
import { openingsOf, pointOnWall, wallLength, wallPieceOutline } from './walls';
import { pointInPolygon } from './walk';

/** Vrstva maľby na líci steny: tenký kváder v mm patriaci jednej miestnosti. */
export type PaintPiece = { id: string; roomId: string; x: number; y: number; w: number; d: number; z: number; h: number };

/** Hrúbka maľby v modeli (mm) – len aby nezlievala so stenou. */
export const PAINT_T = 2;

const bbox = (pts: Point[]) => ({
  x0: Math.min(...pts.map((p) => p.x)),
  x1: Math.max(...pts.map((p) => p.x)),
  y0: Math.min(...pts.map((p) => p.y)),
  y1: Math.max(...pts.map((p) => p.y)),
});

type Span = [number, number];
const merge = (spans: Span[]): Span[] =>
  spans
    .sort((a, b) => a[0] - b[0])
    .reduce<Span[]>((out, s) => {
      const last = out[out.length - 1];
      if (last && s[0] <= last[1] + 1) last[1] = Math.max(last[1], s[1]);
      else out.push([...s]);
      return out;
    }, []);
const clip = (spans: Span[], a: number, b: number): Span[] =>
  spans.map(([s0, s1]) => [Math.max(s0, a), Math.min(s1, b)] as Span).filter(([s0, s1]) => s1 - s0 > 1);

/**
 * Maľba stien po miestnostiach nového stavu: po obvode miestnosti iba tam, kde líce tvorí stena
 * (nie v otvorenom prechode), s vynechanými dverami a oknami (nad nimi a pod parapetom ostáva).
 */
export function paintPieces(building: Building, roomIds: readonly string[]): PaintPiece[] {
  const state = 'new';
  const ceiling = building.ceilingHeight;
  const walls = building.walls.filter((w) => isVisibleIn(w.status, state));
  const faces = walls.map((w) => ({ w, b: bbox(wallPieceOutline(w, 0, wallLength(w))) }));
  const out: PaintPiece[] = [];

  for (const room of building.rooms.filter((r) => roomIds.includes(r.id) && r.states.includes(state))) {
    const n = room.outline.length;
    for (let i = 0; i < n; i++) {
      const p = room.outline[i];
      const q = room.outline[(i + 1) % n];
      const horizontal = Math.abs(p.y - q.y) < 1;
      const coord = horizontal ? p.y : p.x;
      const a = horizontal ? Math.min(p.x, q.x) : Math.min(p.y, q.y);
      const b = horizontal ? Math.max(p.x, q.x) : Math.max(p.y, q.y);
      const mid = horizontal ? { x: (a + b) / 2, y: coord + 50 } : { x: coord + 50, y: (a + b) / 2 };
      const inward = pointInPolygon(mid, room.outline) ? 1 : -1;

      // steny, ktorých líce leží na tejto hrane (tolerancia 3 mm)
      const onFace = faces.filter(({ b: f }) =>
        horizontal ? Math.abs(f.y0 - coord) < 3 || Math.abs(f.y1 - coord) < 3 : Math.abs(f.x0 - coord) < 3 || Math.abs(f.x1 - coord) < 3,
      );
      const backed = clip(merge(onFace.map(({ b: f }) => (horizontal ? [f.x0, f.x1] : [f.y0, f.y1]) as Span)), a, b);
      // otvory na týchto stenách: rozsah pozdĺž hrany + parapet a nadpražie
      const holes = onFace.flatMap(({ w }) =>
        openingsOf(w, building.openings, state).map((o) => {
          const p0 = pointOnWall(w, o.offset);
          const p1 = pointOnWall(w, o.offset + o.width);
          const s: Span = horizontal ? [Math.min(p0.x, p1.x), Math.max(p0.x, p1.x)] : [Math.min(p0.y, p1.y), Math.max(p0.y, p1.y)];
          return { s, sill: o.sill, head: Math.min(o.sill + o.height, ceiling) };
        }),
      );
      // rez hrany v bodoch otvorov → úseky s rovnakým výškovým profilom
      const cuts = [...new Set(backed.flat().concat(holes.flatMap((h) => h.s)))].sort((m, k) => m - k);
      for (let k = 1; k < cuts.length; k++) {
        const s0 = cuts[k - 1];
        const s1 = cuts[k];
        if (s1 - s0 < 1) continue;
        const m = (s0 + s1) / 2;
        if (!backed.some(([b0, b1]) => m > b0 && m < b1)) continue;
        const hole = holes.find((h) => m > h.s[0] && m < h.s[1]);
        const bands: Span[] = hole ? [[0, hole.sill], [hole.head, ceiling]] : [[0, ceiling]];
        for (const [z0, z1] of bands) {
          if (z1 - z0 < 1) continue;
          const c0 = inward === 1 ? coord : coord - PAINT_T;
          out.push(
            horizontal
              ? { id: `paint-${room.id}-${i}-${s0}-${z0}`, roomId: room.id, x: s0, y: c0, w: s1 - s0, d: PAINT_T, z: z0, h: z1 - z0 }
              : { id: `paint-${room.id}-${i}-${s0}-${z0}`, roomId: room.id, x: c0, y: s0, w: PAINT_T, d: s1 - s0, z: z0, h: z1 - z0 },
          );
        }
      }
    }
  }
  return out;
}
