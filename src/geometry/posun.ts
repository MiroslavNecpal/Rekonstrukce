import { SHELF_ID } from '../../data/building/regal';
import { isDiningId } from '../../data/building/zariadenie-nove';
import { decorHeight, decorType } from '../../data/catalog/doplnky';
import { useApp } from '../store/useApp';
import { useDecor } from '../store/decor';
import type { Building, Point } from '../types/model';
import { decorUid, isDecorId } from './decor';
import { tableFits } from './dining';
import { rugInRoom, sofaClashes } from './sofa';
import { pointInPolygon, roomAt } from './walk';

/** krok presunu (mm) */
const STEP = 10;

/** Ktoré kusy sa dajú v pôdoryse presúvať ťahaním: stôl so stoličkami, gauč, koberec, stolík, podsedák a doplnky. */
export function movable(id: string): 'dining' | 'sofa' | 'rug' | 'coffee' | 'ottoman' | 'decor' | null {
  if (isDiningId(id)) return 'dining';
  if (isDecorId(id)) return 'decor';
  if (id === 'n-sedacka') return 'sofa';
  if (id === 'n-koberec') return 'rug';
  if (id === 'n-konferencny-stolik') return 'coffee';
  if (id === 'n-podsedak') return 'ottoman';
  return null;
}

/** Kusy, ktoré na fotkách prázdneho bytu nie sú: dajú sa presunúť alebo vymeniť za iné (predel kuchyne). */
export const samostatny = (id: string) => !!movable(id) || id === SHELF_ID;

/** doplnky, ktoré ležia na presúvanom kuse (nie svietidlo nad ním) */
function naKuse(kind: string, building: Building) {
  const diely = (building.fixtures ?? []).filter((f) => f.states.includes('new') && !isDecorId(f.id) && movable(f.id) === kind).flatMap((f) => f.parts);
  return useDecor.getState().items.filter((d) => d.z > 100 && diely.some((p) => d.x >= p.x && d.x <= p.x + p.w && d.y >= p.y && d.y <= p.y + p.d && Math.abs(p.z + p.h - d.z) < 60));
}

/**
 * Začne presun kusu; vrátená funkcia ho posunie o daný vektor od začiatku (mm). Poloha, ktorá by vyšla
 * do steny, sa preskočí. null = kus sa presúvať nedá.
 */
export function posunKusu(id: string, building: Building): ((dx: number, dy: number) => void) | null {
  const kind = movable(id);
  if (!kind) return null;
  const krok = (v: number) => Math.round(v / STEP) * STEP;
  const nesene = kind === 'decor' ? [] : naKuse(kind, building);
  if (kind === 'decor') {
    const d = useDecor.getState().items.find((x) => x.uid === decorUid(id));
    return d ? (dx, dy) => useDecor.getState().update(d.uid, { x: d.x + krok(dx), y: d.y + krok(dy) }) : null;
  }
  const { dining, sofa } = useApp.getState();
  // miestnosť, v ktorej stôl stojí na začiatku – z nej nesmie vyjsť
  const jedalen = building.rooms.find((r) => r.states.includes('new') && pointInPolygon({ x: dining.cx, y: dining.cy }, r.outline))?.id;
  const poloha = () => {
    const { dining: d, sofa: s } = useApp.getState();
    return { dining: [d.cx, d.cy], rug: [s.rugDX, s.rugDY], sofa: [s.sofaDX, s.sofaDY], coffee: [s.coffeeDX, s.coffeeDY], ottoman: [s.ottomanDX, s.ottomanDY] }[kind];
  };
  const od = poloha();
  return (dx, dy) => {
    const s = useApp.getState();
    const [x, y] = [krok(dx), krok(dy)];
    if (kind === 'dining') {
      const na = { cx: dining.cx + x, cy: dining.cy + y };
      if (!jedalen || tableFits(building, { ...s.dining, ...na }, jedalen)) s.setDining(na);
    } else if (kind === 'rug') {
      const na = { rugDX: sofa.rugDX + x, rugDY: sofa.rugDY + y };
      if (rugInRoom(building, { ...s.sofa, ...na })) s.setSofa(na);
    } else {
      const na =
        kind === 'sofa'
          ? { sofaDX: sofa.sofaDX + x, sofaDY: sofa.sofaDY + y }
          : kind === 'coffee'
            ? { coffeeDX: sofa.coffeeDX + x, coffeeDY: sofa.coffeeDY + y }
            : { ottomanDX: sofa.ottomanDX + x, ottomanDY: sofa.ottomanDY + y };
      if (!sofaClashes(building, { ...s.sofa, ...na }).includes('stena')) s.setSofa(na);
    }
    // vankúše, váza či miska idú s kusom, na ktorom ležia – o toľko, o koľko sa naozaj pohol
    const [px, py] = poloha();
    for (const d of nesene) useDecor.getState().update(d.uid, { x: d.x + px - od[0], y: d.y + py - od[1] });
  };
}

/** výška stredu obrazu nad podlahou */
const STRED_OBRAZU = 1550;
/** vyššie plochy (horné skrinky) sa klikom do pôdorysu nemyslia */
const NAJVYSSIA_PLOCHA = 1300;

/**
 * Miesto doplnku podľa kliku do pôdorysu: vec na najvyššiu plochu pod bodom (stôl, linka, inak podlaha),
 * obraz na najbližšiu stenu miestnosti, lícom dovnútra.
 */
export function miestoVPodoryse(type: string, p: Point, building: Building): { x: number; y: number; z: number; rot?: number } | null {
  const t = decorType(type);
  if (!t) return null;
  const izba = roomAt(p, building.rooms.filter((r) => r.states.includes('new')));
  if (!izba) return null;
  if (t.mount !== 'wall') {
    const plochy = (building.fixtures ?? [])
      .filter((f) => f.states.includes('new') && f.kind !== 'light' && f.kind !== 'textile' && !isDecorId(f.id) && !f.yaw)
      .flatMap((f) => f.parts)
      .filter((q) => p.x >= q.x && p.x <= q.x + q.w && p.y >= q.y && p.y <= q.y + q.d && q.z + q.h <= NAJVYSSIA_PLOCHA)
      .map((q) => q.z + q.h);
    return { x: p.x, y: p.y, z: Math.max(izba.floorLevel ?? 0, ...plochy) };
  }
  let naj: { x: number; y: number; d: number } | null = null;
  izba.outline.forEach((a, i) => {
    const b = izba.outline[(i + 1) % izba.outline.length];
    const l2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
    if (!l2) return;
    const k = Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / l2));
    const [x, y] = [a.x + k * (b.x - a.x), a.y + k * (b.y - a.y)];
    const d = Math.hypot(p.x - x, p.y - y);
    if (d > 1 && (!naj || d < naj.d)) naj = { x, y, d };
  });
  if (!naj) return null;
  const { x, y, d } = naj as { x: number; y: number; d: number };
  const [nx, ny] = [(p.x - x) / d, (p.y - y) / d];
  // 20 mm = polovica hrúbky rámu; líce dielov je na −y, otočí sa od steny do miestnosti
  return { x: x + nx * 20, y: y + ny * 20, z: STRED_OBRAZU - decorHeight(t) / 2, rot: Math.round(((Math.atan2(ny, nx) * 180) / Math.PI + 90 + 360) % 360) };
}
