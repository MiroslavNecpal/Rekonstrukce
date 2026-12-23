import { create } from 'zustand';
import { decorType, DEFAULT_DECOR } from '../../data/catalog/doplnky';

/** Doplnok umiestnený používateľom: typ z katalógu, stred v pôdoryse a výška spodku (mm), otočenie (°). */
export type PlacedDecor = { uid: string; type: string; x: number; y: number; z: number; rot: number };

const STORAGE = 'rekonstrukcia.doplnky.v1';

function load(): PlacedDecor[] {
  try {
    const ulozene = localStorage.getItem(STORAGE);
    if (ulozene === null) return DEFAULT_DECOR;
    const raw = JSON.parse(ulozene) as unknown;
    if (!Array.isArray(raw)) return [];
    const num = (v: unknown) => typeof v === 'number' && Number.isFinite(v);
    return raw.filter((d): d is PlacedDecor => !!d && typeof d.uid === 'string' && !!decorType(d.type) && num(d.x) && num(d.y) && num(d.z) && num(d.rot));
  } catch {
    return [];
  }
}
const save = (items: PlacedDecor[]) => {
  try {
    localStorage.setItem(STORAGE, JSON.stringify(items));
  } catch {
    /* plné úložisko – doplnky ostanú len v tejto relácii */
  }
};

type DecorState = {
  items: PlacedDecor[];
  /** režim pridávania: typ, ktorý položí ďalší klik v 3D (null = vypnuté) */
  placing: string | null;
  setPlacing: (type: string | null) => void;
  add: (d: Omit<PlacedDecor, 'uid' | 'rot'> & { rot?: number }) => void;
  update: (uid: string, patch: Partial<Omit<PlacedDecor, 'uid' | 'type'>>) => void;
  remove: (uid: string) => void;
  clear: () => void;
};

const uid = () => Math.random().toString(36).slice(2, 9);

export const useDecor = create<DecorState>((set) => ({
  items: load(),
  placing: null,
  setPlacing: (placing) => set({ placing }),
  add: (d) =>
    set((s) => {
      const items = [...s.items, { ...d, x: Math.round(d.x), y: Math.round(d.y), z: Math.round(d.z), rot: d.rot ?? 0, uid: uid() }];
      save(items);
      return { items };
    }),
  update: (id, patch) =>
    set((s) => {
      const r = (v: number) => Math.round(v);
      const items = s.items.map((d) =>
        d.uid === id
          ? { ...d, ...patch, x: r(patch.x ?? d.x), y: r(patch.y ?? d.y), z: r(patch.z ?? d.z), rot: (((r(patch.rot ?? d.rot)) % 360) + 360) % 360 }
          : d,
      );
      save(items);
      return { items };
    }),
  remove: (id) =>
    set((s) => {
      const items = s.items.filter((d) => d.uid !== id);
      save(items);
      return { items };
    }),
  clear: () => {
    save([]);
    set({ items: [] });
  },
}));
