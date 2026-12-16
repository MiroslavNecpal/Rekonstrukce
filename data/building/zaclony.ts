import type { Fixture, FixturePart } from '../../src/types/model';

/**
 * Záclony v obývačke (nový stav): koľajnica 80 mm pod stropom pri severnej stene (okná 4190–6000
 * a 6950–7919) a pri západnej stene (balkónové dvere 8358–9307, rohové okno 9980–10773). Dĺžka = výška záclony od koľajnice;
 * zatiahnuté prekryjú okno celé, odtiahnuté sú zhrnuté po stranách. Farba = povrch `curtain`.
 */
export type CurtainOptions = { on: boolean; drop: number; closed: boolean };
export const CURTAINS_DEFAULT: CurtainOptions = { on: false, drop: 2565, closed: false };
export const CURTAIN_LIMITS = { drop: { min: 600 } };
export const CURTAIN_ID = 'n-zaclony';

const RAIL_GAP = 80;
/** vzdialenosť záclony od steny */
const OFF = 100;
const T = 40;
/** severná stena (vnútorné líce) a západná stena pri lodžii */
const WALL_N = 10773;
const WALL_W = 4190;
/** okná: [od, do] pozdĺž steny, s presahom 150 na každú stranu */
const NORTH: [number, number][] = [
  [WALL_W, 6000],
  [6950, 7919],
];
/** balkónové dvere do lodžie (8358–9307) a rohové okno (9980–10773) */
const WEST: [number, number][] = [
  [8358, 9307],
  [9980, WALL_N],
];
const OVER = 150;

/** najdlhšia záclona: od koľajnice po podlahu (10 mm nad podlahou) */
export const maxDrop = (ceiling: number) => ceiling - RAIL_GAP - 10;

export function clampCurtains(o: Partial<CurtainOptions>, ceiling: number): CurtainOptions {
  const D = CURTAINS_DEFAULT;
  const drop = typeof o.drop === 'number' && Number.isFinite(o.drop) ? Math.round(o.drop) : D.drop;
  return {
    on: typeof o.on === 'boolean' ? o.on : D.on,
    closed: typeof o.closed === 'boolean' ? o.closed : D.closed,
    drop: Math.min(maxDrop(ceiling), Math.max(CURTAIN_LIMITS.drop.min, drop)),
  };
}

/** panely pozdĺž jednej steny: zatiahnuté = celý rozsah, odtiahnuté = dva zhrnuté panely po stranách */
function panels(a: number, b: number, closed: boolean): [number, number][] {
  const lo = a - OVER;
  const hi = b + OVER;
  if (closed) return [[lo, hi]];
  const w = Math.max(250, Math.min(450, (hi - lo) / 5));
  return [
    [lo, lo + w],
    [hi - w, hi],
  ];
}

export function curtainFixtures(o: CurtainOptions, ceiling: number): Fixture[] {
  if (!o.on) return [];
  const top = ceiling - RAIL_GAP;
  const drop = Math.min(o.drop, maxDrop(ceiling));
  const z = top - drop;
  const parts: FixturePart[] = [];
  const box = (x: number, y: number, w: number, d: number, zz: number, h: number, mat: FixturePart['mat']): FixturePart => ({ x, y, w, d, z: zz, h, mat });
  // koľajnice (biele) – severná po celej dĺžke okien, západná nad rohovým oknom
  parts.push(box(WALL_W + 20, WALL_N - OFF - 30, NORTH[1][1] + OVER - WALL_W - 20, 25, top, 30, 'white-matte'));
  parts.push(box(WALL_W + OFF, WEST[0][0] - OVER, 25, WALL_N - OFF - 30 - (WEST[0][0] - OVER), top, 30, 'white-matte'));
  for (const [a, b] of NORTH)
    for (const [x0, x1] of panels(a, b, o.closed)) {
      const s = Math.max(WALL_W + OFF + 30, x0);
      parts.push(box(s, WALL_N - OFF - T, x1 - s, T, z, drop, 'curtain'));
    }
  for (const [a, b] of WEST)
    for (const [y0, y1] of panels(a, b, o.closed)) {
      const e = Math.min(WALL_N - OFF - T - 5, y1);
      parts.push(box(WALL_W + OFF - 10, y0, T, e - y0, z, drop, 'curtain'));
    }
  return [
    {
      id: CURTAIN_ID,
      label: `Záclony ${o.closed ? 'zatiahnuté' : 'odtiahnuté'}, dĺžka ${drop} mm`,
      kind: 'textile',
      states: ['new'],
      note: 'koľajnica 80 mm pod stropom; dĺžka od koľajnice; farba v paneli Záclony',
      parts,
    },
  ];
}
