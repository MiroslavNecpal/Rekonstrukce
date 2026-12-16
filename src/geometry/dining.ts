import type { Building } from '../types/model';
import { diningFixtures, isDiningId, tableLength, type DiningOptions } from '../../data/building/zariadenie-nove';
import { pointInPolygon } from './walk';

/** Byt so zvoleným jedálenským kútom: nahradí stôl a stoličky (2D aj 3D z rovnakých dát). */
export function withDining(b: Building, o: DiningOptions): Building {
  const all = b.fixtures ?? [];
  const at = all.findIndex((f) => isDiningId(f.id));
  const rest = all.filter((f) => !isDiningId(f.id));
  const next = diningFixtures(o);
  return { ...b, fixtures: at < 0 ? [...rest, ...next] : [...rest.slice(0, at), ...next, ...rest.slice(at)] };
}

/** Či by stôl s týmto stredom ostal celý v miestnosti, v ktorej stojí predvolene (doska nezasahuje do steny). */
export function tableFits(b: Building, o: DiningOptions, roomId: string): boolean {
  const room = b.rooms.find((r) => r.id === roomId);
  if (!room) return true;
  const r = o.d / 2;
  // rozložený stôl je ovál: polkruhy posunuté o polovicu vložky
  const half = (tableLength(o) - o.d) / 2;
  return Array.from({ length: 16 }, (_, i) => (i * Math.PI) / 8).every((t) => {
    const sx = Math.cos(t) > 1e-6 ? half : Math.cos(t) < -1e-6 ? -half : 0;
    // bod obrysu v natočení stola (rot) okolo stredu
    const a = ((o.rot ?? 0) * Math.PI) / 180;
    const at = (lx: number, ly: number) => ({ x: o.cx + lx * Math.cos(a) - ly * Math.sin(a), y: o.cy + lx * Math.sin(a) + ly * Math.cos(a) });
    return [sx, ...(sx === 0 && half ? [half, -half] : [])].every((s) => pointInPolygon(at(s + r * Math.cos(t), r * Math.sin(t)), room.outline));
  });
}
