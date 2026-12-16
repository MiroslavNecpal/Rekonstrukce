import type { MaterialId, Building, Fixture, FixturePart, ViewState } from '../types/model';
import { moverKey } from './fronts';
import { pointInPolygon } from './walk';

/** Rozmerový štítok kusu nábytku (mm): pôdorys x × y, výška a výška spodku nad podlahou. */
export type DimLabel = {
  id: string;
  name: string;
  roomId: string | null;
  /** rozmer v smere x a y pôdorysu, výška */
  w: number;
  d: number;
  h: number;
  /** spodok nad podlahou (závesné skrinky, police) */
  z0: number;
  /** materiály viditeľných dielov (od najväčšej plochy) – tooltip ukáže dekor podľa variantu */
  mats?: MaterialId[];
  /** výrobca a model spotrebiča */
  model?: string;
  /** indexy dielov kusu, z ktorých je štítok (na zmenu dekoru po častiach) */
  idx?: number[];
  /** stred hornej plochy – kde stojí štítok */
  at: { x: number; y: number; z: number };
  /** kus, ku ktorému štítok patrí, a obal v mm (na vyhľadanie pod kurzorom) */
  fixtureId: string;
  box: { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number };
  /** pomenovaná časť kusu (spotrebič, modul) */
  part?: boolean;
  /** jedna pohyblivá časť (zásuvka, dvierka, polica karuselu) – iba pre tooltip pod kurzorom */
  mover?: boolean;
};

/** Id štítka pohyblivej časti podľa kľúča (zhodný s kľúčom otvárania v scéne). */
export const moverDimId = (key: string) => `mover:${key}`;

/** drobnosti bez rozmerov: textil, svetlá, schod */
const SKIP: Fixture['kind'][] = ['textile', 'light', 'step'];

const box = (parts: FixturePart[]) => {
  const x0 = Math.min(...parts.map((p) => p.x));
  const x1 = Math.max(...parts.map((p) => p.x + p.w));
  const y0 = Math.min(...parts.map((p) => p.y));
  const y1 = Math.max(...parts.map((p) => p.y + p.d));
  const z0 = Math.min(...parts.map((p) => p.z));
  const z1 = Math.max(...parts.map((p) => p.z + p.h));
  return { x0, x1, y0, y1, z0, z1 };
};

const r = (v: number) => Math.round(v * 10) / 10;

/** Rozmery všetkých skriniek, políc a ďalších kusov v danom stave (celý kus, alebo po dieloch). */
export function fixtureDims(building: Building, state: ViewState): DimLabel[] {
  const rooms = building.rooms.filter((x) => x.states.includes(state));
  const out: DimLabel[] = [];
  for (const f of building.fixtures ?? []) {
    if (!f.states.includes(state) || SKIP.includes(f.kind)) continue;
    const parts = f.parts.filter((p) => !p.noDims);
    const groups: { id: string; name: string; parts: FixturePart[]; part?: boolean; mover?: boolean; model?: string }[] = f.dimsPerPart
      ? parts.map((p, i) => ({ id: `${f.id}#${i}`, name: f.label, parts: [p], model: p.model }))
      : [{ id: f.id, name: f.label, parts, model: names0(f) ? undefined : f.parts.find((p) => p.model)?.model }];
    // pomenované časti (chladnička, rúra, umývačka…) – vlastný štítok; drobnosti (noDims) sa rátajú,
    // ak je celá časť z nich (varná doska, drez)
    const names = [...new Set(f.parts.flatMap((p) => (p.name ? [p.name] : [])))];
    for (const name of names) {
      const all = f.parts.filter((p) => p.name === name);
      const solid = all.filter((p) => !p.noDims);
      groups.push({ id: `${f.id}:${name}`, name, parts: solid.length ? solid : all, part: true, model: all.find((p) => p.model)?.model });
    }
    // každá zásuvka, dvierka či otočná polica zvlášť (čelo aj telo zásuvky = jedna časť)
    const movers = new Map<string, { name: string; parts: FixturePart[] }>();
    for (const p of f.parts) {
      const key = moverKey(f.id, p);
      if (!key) continue;
      const m = movers.get(key) ?? { name: (p.swing ?? p.slide ?? p.lift ?? p.tilt ?? p.arc ?? p.pivot)!.label ?? `${f.label} – dvierka`, parts: [] };
      m.parts.push(p);
      movers.set(key, m);
    }
    for (const [key, m] of movers) {
      const solid = m.parts.filter((p) => !p.noDims);
      groups.push({ id: moverDimId(key), name: m.name, parts: solid.length ? solid : m.parts, part: true, mover: true });
    }
    for (const g of groups) {
      if (!g.parts.length) continue;
      const b = box(g.parts);
      const c = { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 };
      out.push({
        id: g.id,
        name: g.name,
        fixtureId: f.id,
        box: b,
        ...(g.part ? { part: true } : {}),
        ...(g.mover ? { mover: true } : {}),
        mats: matsOf(g.parts),
        idx: g.parts.map((p) => f.parts.indexOf(p)),
        ...(g.model ? { model: g.model } : {}),
        roomId: rooms.find((x) => pointInPolygon(c, x.outline))?.id ?? null,
        w: r(b.x1 - b.x0),
        d: r(b.y1 - b.y0),
        h: r(b.z1 - b.z0),
        z0: r(b.z0),
        at: { ...c, z: b.z1 },
      });
    }
  }
  return out;
}

/** materiály dielov zoradené podľa veľkosti viditeľnej plochy (bez skla, žiaroviek a drobností) */
function matsOf(parts: FixturePart[]): MaterialId[] {
  const area = new Map<MaterialId, number>();
  for (const p of parts) {
    if (p.mat === 'bulb') continue;
    area.set(p.mat, (area.get(p.mat) ?? 0) + p.w * p.d + p.w * p.h + p.d * p.h);
  }
  return [...area].sort((a, b) => b[1] - a[1]).map(([m]) => m);
}
/** kus má pomenované časti – model patrí časti (spotrebiču), nie celému kusu */
const names0 = (f: { parts: FixturePart[] }) => f.parts.some((p) => p.name);

/** Text štítka: „1545 × 600 mm · výška 2665“ (+ „od 240“ pri závesných kusoch). */
export const dimText = (l: DimLabel) =>
  `${l.w} × ${l.d} mm · výška ${l.h}${l.z0 > 0 ? ` (${l.z0}–${r(l.z0 + l.h)} nad podlahou)` : ''}`;

/**
 * Štítok pod kurzorom: najmenšia pomenovaná časť kusu, ktorej obal obsahuje bod (mm, tolerancia 25),
 * inak celý kus.
 */
export function dimAt(labels: DimLabel[], fixtureId: string, q: { x: number; y: number; z: number }): DimLabel | null {
  const mine = labels.filter((l) => l.fixtureId === fixtureId);
  const t = 25;
  const hit = mine
    .filter((l) => q.x >= l.box.x0 - t && q.x <= l.box.x1 + t && q.y >= l.box.y0 - t && q.y <= l.box.y1 + t && q.z >= l.box.z0 - t && q.z <= l.box.z1 + t)
    .sort((a, b) => Number(!!b.part) - Number(!!a.part) || a.w * a.d * a.h - b.w * b.d * b.h);
  return hit[0] ?? mine.find((l) => !l.part) ?? null;
}
