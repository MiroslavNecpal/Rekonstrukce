import type { Point } from '../../src/types/model';
import { KITCHEN } from './zariadenie-nove';

/**
 * Dlažba v kuchyni (nový stav) – plocha na podlahe obývačky s kuchyňou namiesto parkety.
 * - `pas`: pás do L pred linkou (od stien popod linku až `w` mm pred čelá)
 * - `obdlznik`: voľný obdĺžnik x0–x1 × y0–y1
 * Rozmery v mm; menia sa ťahaním úchytov v 3D aj v pôdoryse, dlaždica je povrch `kitFloor`.
 */
export type KitchenTileMode = 'ziadna' | 'pas' | 'obdlznik';
export type KitchenTile = { mode: KitchenTileMode; w: number; x0: number; y0: number; x1: number; y1: number };

export const KITCHEN_TILE_MODES: { value: KitchenTileMode; label: string }[] = [
  { value: 'ziadna', label: 'Žiadna' },
  { value: 'pas', label: 'Pás pred linkou' },
  { value: 'obdlznik', label: 'Obdĺžnik' },
];

/** líca liniek (čelá): východná linka x, južná linka y */
const FACE_E = KITCHEN.wallE - KITCHEN.depth;
const FACE_S = KITCHEN.wallS + KITCHEN.depth;

/** obývačka s kuchyňou (r-obyvacka) – dlažba z nej nesmie vyjsť */
export const KITCHEN_TILE_BOUNDS = { x0: 4190, x1: KITCHEN.wallE, y0: KITCHEN.wallS, y1: 10773 };
export const KITCHEN_TILE_LIMITS = { w: { min: 300, max: 2500 }, minSide: 300 };

export const KITCHEN_TILE_DEFAULT: KitchenTile = {
  mode: 'ziadna',
  w: 1000,
  x0: KITCHEN.endW,
  y0: KITCHEN.wallS,
  x1: KITCHEN.wallE,
  y1: KITCHEN.endN,
};

const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : d);
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** Oreže voľby (aj staré uložené v prehliadači) do rozsahu a miestnosti. */
export function clampKitchenTile(o: Partial<KitchenTile>): KitchenTile {
  const D = KITCHEN_TILE_DEFAULT;
  const B = KITCHEN_TILE_BOUNDS;
  const m = KITCHEN_TILE_LIMITS.minSide;
  const mode = KITCHEN_TILE_MODES.some((x) => x.value === o.mode) ? o.mode! : D.mode;
  const w = clamp(num(o.w, D.w), KITCHEN_TILE_LIMITS.w.min, KITCHEN_TILE_LIMITS.w.max);
  const x0 = clamp(num(o.x0, D.x0), B.x0, B.x1 - m);
  const y0 = clamp(num(o.y0, D.y0), B.y0, B.y1 - m);
  const x1 = clamp(num(o.x1, D.x1), x0 + m, B.x1);
  const y1 = clamp(num(o.y1, D.y1), y0 + m, B.y1);
  return { mode, w, x0, y0, x1, y1 };
}

/** Obrys dlažby (proti smeru hodín), alebo null bez dlažby. */
export function kitchenTileOutline(o: KitchenTile): Point[] | null {
  if (o.mode === 'ziadna') return null;
  if (o.mode === 'obdlznik')
    return [
      { x: o.x0, y: o.y0 },
      { x: o.x1, y: o.y0 },
      { x: o.x1, y: o.y1 },
      { x: o.x0, y: o.y1 },
    ];
  return [
    { x: KITCHEN.endW, y: KITCHEN.wallS },
    { x: KITCHEN.wallE, y: KITCHEN.wallS },
    { x: KITCHEN.wallE, y: KITCHEN.endN },
    { x: FACE_E - o.w, y: KITCHEN.endN },
    { x: FACE_E - o.w, y: FACE_S + o.w },
    { x: KITCHEN.endW, y: FACE_S + o.w },
  ];
}

/** Plocha dlažby v m² (shoelace). */
export function kitchenTileArea(o: KitchenTile): number {
  const p = kitchenTileOutline(o);
  if (!p) return 0;
  let a = 0;
  for (let i = 0; i < p.length; i++) {
    const q = p[(i + 1) % p.length];
    a += p[i].x * q.y - q.x * p[i].y;
  }
  return Math.abs(a) / 2 / 1e6;
}

/** Úchyty na zmenu rozmerov: kde sú a ako bod pod myšou zmení voľby. */
export type KitchenTileHandle = { id: string; at: Point; axis: 'x' | 'y' | 'xy'; label: string; apply: (o: KitchenTile, p: Point) => Partial<KitchenTile> };

export function kitchenTileHandles(o: KitchenTile): KitchenTileHandle[] {
  if (o.mode === 'pas')
    return [
      {
        id: 'w',
        at: { x: FACE_E - o.w, y: FACE_S + o.w },
        axis: 'xy',
        label: 'Šírka pásu pred linkou',
        // šírka = priemer vzdialeností bodu od oboch liniek
        apply: (_o, p) => ({ w: Math.round((FACE_E - p.x + (p.y - FACE_S)) / 2 / 10) * 10 }),
      },
    ];
  if (o.mode === 'obdlznik') {
    const mx = (o.x0 + o.x1) / 2;
    const my = (o.y0 + o.y1) / 2;
    const r = (v: number) => Math.round(v / 10) * 10;
    return [
      { id: 'x0', at: { x: o.x0, y: my }, axis: 'x', label: 'Západná hrana', apply: (_o, p) => ({ x0: Math.min(r(p.x), _o.x1 - KITCHEN_TILE_LIMITS.minSide) }) },
      { id: 'x1', at: { x: o.x1, y: my }, axis: 'x', label: 'Východná hrana', apply: (_o, p) => ({ x1: Math.max(r(p.x), _o.x0 + KITCHEN_TILE_LIMITS.minSide) }) },
      { id: 'y0', at: { x: mx, y: o.y0 }, axis: 'y', label: 'Južná hrana', apply: (_o, p) => ({ y0: Math.min(r(p.y), _o.y1 - KITCHEN_TILE_LIMITS.minSide) }) },
      { id: 'y1', at: { x: mx, y: o.y1 }, axis: 'y', label: 'Severná hrana', apply: (_o, p) => ({ y1: Math.max(r(p.y), _o.y0 + KITCHEN_TILE_LIMITS.minSide) }) },
    ];
  }
  return [];
}
