import type { Building, Point, ViewState } from '../types/model';
import { isVisibleIn } from '../types/model';
import { openingsOf, wallLength, wallPieceOutline } from './walls';
import { pointInPolygon } from './walk';

export type Threshold<F extends string> = { id: string; outline: Point[]; floor: F };

/**
 * Podlaha v otvore dverí (prah): obdĺžnik cez hrúbku steny pod dverami. Podlaha miestností končí
 * na líci steny, takže bez prahu by v dverách presvital terén. Prah má podlahu susednej miestnosti;
 * ak je na jednej strane dlažba, prah je v dlažbe (dlažba je pod dverami, parketa končí lištou).
 * `floorOf` = podlaha miestnosti (miestnosti bez podlahy sa nerátajú); vráti iba prahy so známou podlahou.
 */
export function doorThresholds<F extends string>(b: Building, state: ViewState, floorOf: Record<string, F>, soft: F): Threshold<F>[] {
  const rooms = b.rooms.filter((r) => r.states.includes(state) && floorOf[r.id]);
  return b.walls
    .filter((w) => isVisibleIn(w.status, state))
    .flatMap((w) =>
      openingsOf(w, b.openings, state)
        .filter((o) => o.kind === 'door')
        .flatMap((o): Threshold<F>[] => {
          const len = wallLength(w);
          const ux = (w.end.x - w.start.x) / len;
          const uy = (w.end.y - w.start.y) / len;
          const mid = o.offset + o.width / 2;
          const c = { x: w.start.x + ux * mid, y: w.start.y + uy * mid };
          const off = w.thickness / 2 + 60;
          const floors = [1, -1]
            .map((s) => ({ x: c.x - uy * off * s, y: c.y + ux * off * s }))
            .map((p) => rooms.find((r) => pointInPolygon(p, r.outline)))
            .flatMap((r) => (r ? [floorOf[r.id]] : []));
          if (!floors.length) return [];
          const floor = floors.find((f) => f !== soft) ?? floors[0];
          return [{ id: o.id, outline: wallPieceOutline(w, o.offset, o.offset + o.width), floor }];
        }),
    );
}
