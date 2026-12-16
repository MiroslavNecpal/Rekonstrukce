import type { Building, Point, Room } from '../types/model';
import { isVisibleIn } from '../types/model';
import type { SurfaceId } from '../../data/variants/varianty';
import { openingsOf, pointOnWall, wallLength, wallPieceOutline } from './walls';
import { pointInPolygon } from './walk';

/** Kus obkladu / dlažby: kváder v mm + povrch, z ktorého sa berie dlaždica. */
export type CladPiece = {
  id: string;
  x: number;
  y: number;
  w: number;
  d: number;
  z: number;
  h: number;
  surface: SurfaceId;
  /** rovina dlaždíc: 'x' = stena v smere X, 'y' = stena v smere Y, 'floor' = podlaha */
  plane: 'x' | 'y' | 'floor';
};

/** Hrúbka obkladu s lepidlom (mm). */
export const CLAD = 10;
/** Sprchový kút (nový stav): od sklenenej steny po predstenu, od steny WC. */
export const SHOWER = { x0: 7400, x1: 8241, y0: 2814, y1: 3600 };

/** výklenok v sprche: nad nízkou predstenou (1000) pri stene WC, hĺbka predsteny 100 (pôdorys a pohľad B) */
export const NICHE = { x0: 8241, x1: 8341, y0: 2814, y1: 3110 };
/** výšky políc (spodok) v mm – pohľad B, rozostup ~400 */
export const NICHE_SHELVES = [1290, 1690, 2090];

type Zone = { from: number; to: number; surface: SurfaceId };

/**
 * Obklad podľa stien (výkres KOUPELNA M 1:30, pohľady A–D, a vizualizácie kúpeľne):
 * - južná stena (A – umývadlo, pračka): 200 × 200 po strop,
 * - predstena s batériou v sprche (B): 200 × 200 po strop,
 * - západná stena s dverami (D): 1200 × 600 od podlahy po strop,
 * - ostatné (B mimo sprchy, C – stena WC aj v sprche): 200 × 200 do 1000, nad tým 1200 × 600.
 * WC: 200 × 200 do 1200 okrem steny s dverami (pohľad C – iba maľba).
 */
export const BATH_FACES = { south: 5162, west: 6520, showerColumn: 'w-kupelna-nika' } as const;
const WC_DOOR_FACE = 1814;
function bands(roomId: string, face: { axis: 'x' | 'y'; coord: number; wall?: string }, ceiling: number): Zone[] {
  if (roomId === 'r-wc') return face.axis === 'y' && Math.abs(face.coord - WC_DOOR_FACE) < 1 ? [] : [{ from: 0, to: 1200, surface: 'wcWallLower' }];
  if (face.wall === BATH_FACES.showerColumn) return [{ from: 0, to: ceiling, surface: 'bathWallLower' }];
  if (face.axis === 'y' && Math.abs(face.coord - BATH_FACES.south) < 1) return [{ from: 0, to: ceiling, surface: 'bathWallLower' }];
  if (face.axis === 'x' && Math.abs(face.coord - BATH_FACES.west) < 1) return [{ from: 0, to: ceiling, surface: 'bathWallUpper' }];
  return [
    { from: 0, to: 1000, surface: 'bathWallLower' },
    { from: 1000, to: ceiling, surface: 'bathWallUpper' },
  ];
}

const box = (pts: Point[]) => ({
  x0: Math.min(...pts.map((p) => p.x)),
  x1: Math.max(...pts.map((p) => p.x)),
  y0: Math.min(...pts.map((p) => p.y)),
  y1: Math.max(...pts.map((p) => p.y)),
});

/** Odčíta intervaly `cut` od [a, b]. */
function subtract(a: number, b: number, cuts: [number, number][]): [number, number][] {
  let parts: [number, number][] = [[a, b]];
  for (const [c0, c1] of cuts) {
    parts = parts.flatMap(([p0, p1]) => {
      if (c1 <= p0 || c0 >= p1) return [[p0, p1] as [number, number]];
      const out: [number, number][] = [];
      if (c0 > p0) out.push([p0, c0]);
      if (c1 < p1) out.push([c1, p1]);
      return out;
    });
  }
  return parts.filter(([p0, p1]) => p1 - p0 > 1);
}

/** Rozdelí interval na časti v sprche a mimo nej. */
function splitShower(a: number, b: number, s0: number, s1: number): { from: number; to: number; shower: boolean }[] {
  const pts = [a, b, s0, s1].filter((v) => v >= a && v <= b).sort((p, q) => p - q);
  const out: { from: number; to: number; shower: boolean }[] = [];
  for (let i = 1; i < pts.length; i++) {
    if (pts[i] - pts[i - 1] < 1) continue;
    const mid = (pts[i] + pts[i - 1]) / 2;
    out.push({ from: pts[i - 1], to: pts[i], shower: mid > s0 && mid < s1 });
  }
  return out;
}

/** Obklad stien a dlažba sprchy pre mokré miestnosti nového stavu. */
export function cladding(building: Building, roomIds = ['r-kupelna', 'r-wc']): CladPiece[] {
  const state = 'new';
  const walls = building.walls.filter((w) => isVisibleIn(w.status, state));
  const rooms = building.rooms.filter((r) => roomIds.includes(r.id) && r.states.includes(state));
  const out: CladPiece[] = [];

  // stena (líce) ako zvislá/vodorovná čiara + rozsahy dverí na nej
  const doorsOn = (axis: 'x' | 'y', coord: number): [number, number][] =>
    walls.flatMap((w) => {
      const b = box(wallPieceOutline(w, 0, wallLength(w)));
      const onFace = axis === 'y' ? Math.abs(b.y0 - coord) < 1 || Math.abs(b.y1 - coord) < 1 : Math.abs(b.x0 - coord) < 1 || Math.abs(b.x1 - coord) < 1;
      if (!onFace) return [];
      return openingsOf(w, building.openings, state).map((o) => {
        const p0 = pointOnWall(w, o.offset);
        const p1 = pointOnWall(w, o.offset + o.width);
        const r: [number, number] = axis === 'y' ? [Math.min(p0.x, p1.x), Math.max(p0.x, p1.x)] : [Math.min(p0.y, p1.y), Math.max(p0.y, p1.y)];
        return r;
      });
    });

  /** rozsahy pozdĺž líca, ktoré zakrýva predstena v miestnosti (do jej výšky) */
  const hiddenBy = (room: Room, axis: 'x' | 'y', coord: number, upTo: number): [number, number][] =>
    walls
      .filter((w) => w.status === 'new')
      .flatMap((w) => {
        const b = box(wallPieceOutline(w, 0, wallLength(w)));
        const top = w.height ?? building.ceilingHeight;
        if (top < upTo) return [];
        if (!pointInPolygon({ x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 }, room.outline)) return [];
        const touches = axis === 'y' ? b.y0 - 1 <= coord && coord <= b.y1 + 1 : b.x0 - 1 <= coord && coord <= b.x1 + 1;
        if (!touches) return [];
        return [axis === 'y' ? [b.x0, b.x1] : [b.y0, b.y1]] as [number, number][];
      });

  const push = (room: Room, axis: 'x' | 'y', coord: number, inward: 1 | -1, a: number, b: number, top: number, tag: string, own = false, wall?: string) => {
    for (const seg of splitShower(a, b, axis === 'y' ? SHOWER.x0 : SHOWER.y0, axis === 'y' ? SHOWER.x1 : SHOWER.y1)) {
      for (const band of bands(room.id, { axis, coord, wall }, top)) {
        const z0 = band.from;
        const z1 = Math.min(band.to, top);
        if (z1 - z0 < 1) continue;
        const c0 = inward === 1 ? coord : coord - CLAD;
        const visible = own ? [[seg.from, seg.to] as [number, number]] : subtract(seg.from, seg.to, hiddenBy(room, axis, coord, z1));
        for (const [v0, v1] of visible) out.push(...piece(v0, v1, z0, z1, c0, band.surface));
      }
    }
    function piece(v0: number, v1: number, z0: number, z1: number, c0: number, surface: SurfaceId): CladPiece[] {
      const s = { from: v0, to: v1 };
      return [
        axis === 'y'
          ? { id: `${tag}-${s.from}-${z0}`, x: s.from, y: c0, w: s.to - s.from, d: CLAD, z: z0, h: z1 - z0, surface, plane: 'x' }
          : { id: `${tag}-${s.from}-${z0}`, x: c0, y: s.from, w: CLAD, d: s.to - s.from, z: z0, h: z1 - z0, surface, plane: 'y' },
      ];
    }
  };

  for (const room of rooms) {
    const n = room.outline.length;
    // 1) obvodové líca miestnosti
    for (let i = 0; i < n; i++) {
      const p = room.outline[i];
      const q = room.outline[(i + 1) % n];
      const horizontal = Math.abs(p.y - q.y) < 1;
      const axis = horizontal ? 'y' : 'x';
      const coord = horizontal ? p.y : p.x;
      const a = horizontal ? Math.min(p.x, q.x) : Math.min(p.y, q.y);
      const b = horizontal ? Math.max(p.x, q.x) : Math.max(p.y, q.y);
      const mid = horizontal ? { x: (a + b) / 2, y: coord + 50 } : { x: coord + 50, y: (a + b) / 2 };
      const inward: 1 | -1 = pointInPolygon(mid, room.outline) ? 1 : -1;
      for (const [s0, s1] of subtract(a, b, doorsOn(axis, coord))) {
        push(room, axis, coord, inward, s0, s1, building.ceilingHeight, `clad-${room.id}-${i}`);
      }
    }
    // 2) líca predstien, ktoré stoja v miestnosti
    for (const w of walls.filter((x) => x.status === 'new')) {
      const b = box(wallPieceOutline(w, 0, wallLength(w)));
      const centre = { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 };
      if (!pointInPolygon(centre, room.outline)) continue;
      const top = w.height ?? building.ceilingHeight;
      const vertical = b.y1 - b.y0 > b.x1 - b.x0;
      // vrch nízkej predsteny v kúpeľni (rímsa) je obložený spodným obkladom – vizualizácia kúpeľne
      if (room.id === 'r-kupelna' && top < building.ceilingHeight)
        out.push({ id: `clad-${w.id}-vrch`, x: b.x0 - (vertical ? CLAD : 0), y: b.y0, w: b.x1 - b.x0 + (vertical ? CLAD : 0), d: b.y1 - b.y0, z: top, h: CLAD, surface: 'bathWallLower', plane: 'floor' });
      if (vertical) {
        // líce bližšie k stredu miestnosti
        const roomMidX = room.outline.reduce((s, v) => s + v.x, 0) / n;
        const face = Math.abs(b.x0 - roomMidX) < Math.abs(b.x1 - roomMidX) ? b.x0 : b.x1;
        push(room, 'x', face, face === b.x0 ? -1 : 1, b.y0, b.y1, top, `clad-${w.id}`, true, w.id);
      } else {
        const roomMidY = room.outline.reduce((s, v) => s + v.y, 0) / n;
        const face = Math.abs(b.y0 - roomMidY) < Math.abs(b.y1 - roomMidY) ? b.y0 : b.y1;
        push(room, 'y', face, face === b.y0 ? -1 : 1, b.x0, b.x1, top, `clad-${w.id}`, true, w.id);
      }
    }
  }

  // rohy: stena v smere Y sa skráti o hrúbku obkladu tam, kde do nej zachádza obklad steny v smere X
  // (pri rôznych dlaždiciach na susedných stenách by sa kusy v rohu prekrývali a blikali)
  for (const q of out) {
    if (q.plane !== 'y') continue;
    for (const o of out) {
      if (o.plane !== 'x' || o.surface === q.surface) continue;
      const overlapX = o.x < q.x + q.w && q.x < o.x + o.w;
      const overlapZ = o.z < q.z + q.h && q.z < o.z + o.h;
      if (!overlapX || !overlapZ) continue;
      if (o.y < q.y + CLAD && o.y + o.d > q.y) {
        const cut = o.y + o.d - q.y;
        q.y += cut;
        q.d -= cut;
      } else if (o.y < q.y + q.d && o.y + o.d > q.y + q.d - CLAD) {
        q.d = o.y - q.y;
      }
    }
  }
  // 3) police vo výklenku v sprche pri stene WC (pohľad B: nad predstenou 1000, 3 police obložené ako spodný obklad)
  if (roomIds.includes('r-kupelna')) {
    for (const z of NICHE_SHELVES)
      out.push({ id: `clad-nika-polica-${z}`, x: NICHE.x0, y: NICHE.y0, w: NICHE.x1 - NICHE.x0, d: NICHE.y1 - NICHE.y0, z, h: 20, surface: 'bathWallLower', plane: 'floor' });
  }
  // 4) podlaha sprchy (protišmyk)
  out.push({ id: 'clad-sprcha-podlaha', x: SHOWER.x0, y: SHOWER.y0, w: SHOWER.x1 - SHOWER.x0, d: SHOWER.y1 - SHOWER.y0, z: 0, h: 6, surface: 'showerFloor', plane: 'floor' });
  return out;
}
