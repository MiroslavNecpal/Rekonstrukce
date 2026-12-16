import type { Building, FixturePart } from '../types/model';
import { SOFA_IDS, sofaFixtures, type SofaOptions } from '../../data/building/zariadenie-nove';
import { pointInPolygon } from './walk';
import { placedParts } from './yaw';

/** Byt so zvoleným gaučom: nahradí gauč, koberec a konferenčný stolík (2D aj 3D z rovnakých dát). */
export function withSofa(b: Building, o: SofaOptions): Building {
  const next = sofaFixtures(o);
  const ids = new Set<string>(SOFA_IDS);
  const all = b.fixtures ?? [];
  // gauč, koberec, stolík a podsedák na mieste pôvodných (koberec a podsedák môžu chýbať)
  const at = all.findIndex((f) => ids.has(f.id));
  const rest = all.filter((f) => !ids.has(f.id));
  return { ...b, fixtures: at < 0 ? [...rest, ...next] : [...rest.slice(0, at), ...next, ...rest.slice(at)] };
}

const overlap = (a: FixturePart, b: FixturePart) =>
  a.x < b.x + b.w - 1 && b.x < a.x + a.w - 1 && a.y < b.y + b.d - 1 && b.y < a.y + a.d - 1 && a.z < b.z + b.h - 1 && b.z < a.z + a.h - 1;

/**
 * Do čoho by gauč alebo konferenčný stolík zasahovali: názvy nábytku nového stavu
 * a „stena“, ak by vyšli mimo obývačky.
 */
export function sofaClashes(b: Building, o: SofaOptions): string[] {
  const mine = sofaFixtures(o).filter((f) => f.kind !== 'textile');
  const room = b.rooms.find((r) => r.id === 'r-obyvacka');
  const ids = new Set<string>(SOFA_IDS);
  const out = new Set<string>();
  for (const f of mine)
    for (const p of f.parts) {
      if (room && ![[p.x + 1, p.y + 1], [p.x + p.w - 1, p.y + 1], [p.x + 1, p.y + p.d - 1], [p.x + p.w - 1, p.y + p.d - 1]].every(([x, y]) => pointInPolygon({ x, y }, room.outline)))
        out.add('stena');
      for (const g of b.fixtures ?? []) {
        if (ids.has(g.id) || g.kind === 'textile' || !g.states.includes('new')) continue;
        if (placedParts(g).some((q) => !q.noDims && overlap(p, q))) out.add(g.label);
      }
    }
  return [...out];
}

/** Či je koberec celý v obývačke (pri ťahaní koberca). */
export function rugInRoom(b: Building, o: SofaOptions): boolean {
  const rug = sofaFixtures(o).find((f) => f.id === 'n-koberec');
  const room = b.rooms.find((r) => r.id === 'r-obyvacka');
  if (!rug || !room) return true;
  return rug.parts.every((p) => [[p.x + 1, p.y + 1], [p.x + p.w - 1, p.y + 1], [p.x + 1, p.y + p.d - 1], [p.x + p.w - 1, p.y + p.d - 1]].every(([x, y]) => pointInPolygon({ x, y }, room.outline)));
}
