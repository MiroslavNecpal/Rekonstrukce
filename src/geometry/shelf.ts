import type { Building } from '../types/model';
import { SHELF_ID, shelfFixture, type ShelfOptions } from '../../data/building/regal';

/** Byt so zvoleným variantom regálu na kvety (na rovnakom mieste v poradí zariadenia; 2D aj 3D z rovnakých dát). */
export function withShelf(b: Building, o: ShelfOptions): Building {
  const all = b.fixtures ?? [];
  const at = all.findIndex((f) => f.id === SHELF_ID);
  if (at < 0) return b;
  const next = shelfFixture(o);
  return { ...b, fixtures: [...all.slice(0, at), next, ...all.slice(at + 1)] };
}
