import type { Building, Fixture } from '../types/model';
import { decorType } from '../../data/catalog/doplnky';
import type { PlacedDecor } from '../store/decor';

/** id kusu zariadenia pre doplnok používateľa */
export const DECOR_PREFIX = 'd-';
export const isDecorId = (id: string) => id.startsWith(DECOR_PREFIX);
export const decorUid = (id: string) => id.slice(DECOR_PREFIX.length);

/** Doplnky ako zariadenie nového stavu – 2D aj 3D z rovnakých dát. */
export function decorFixtures(items: PlacedDecor[]): Fixture[] {
  return items.flatMap((d): Fixture[] => {
    const t = decorType(d.type);
    if (!t) return [];
    return [
      {
        id: `${DECOR_PREFIX}${d.uid}`,
        label: t.label,
        kind: 'furniture',
        states: ['new'],
        note: `doplnok pridaný v aplikácii – ${t.size} (orientačne)`,
        ...(d.rot ? { yaw: { x: d.x, y: d.y, deg: d.rot } } : {}),
        ...(t.model ? { model: t.model } : {}),
        ...(t.art ? { art: t.art(d.x, d.y, d.z) } : {}),
        parts: t.parts(d.x, d.y, d.z),
      },
    ];
  });
}

export function withDecor(b: Building, items: PlacedDecor[]): Building {
  if (!items.length) return b;
  return { ...b, fixtures: [...(b.fixtures ?? []).filter((f) => !isDecorId(f.id)), ...decorFixtures(items)] };
}
