import { create } from 'zustand';
import { stiahniNavrh } from '../scene/fotky/stahovanie';
import { FOTKY, type IndexFotiek, type Miesto } from '../scene/fotky/miesta';

/** Hotové realistické fotky: ktoré sú k dispozícii pre práve zobrazené nastavenie. */
type State = {
  index: IndexFotiek | null;
  /** kľúč aktuálneho nastavenia bytu */
  kluc: string | null;
  /** miesta s fotkou v prechádzke; null = ešte sa nenačítali */
  miesta: Miesto[] | null;
  /** požiadavka presunúť sa na miesto (klik na značku) */
  chod: string | null;
  /** práve zobrazená fotka ako súbor; null = ešte sa načítava */
  uloz: (() => Promise<Blob | null>) | null;
  /** priebeh prípravy fotiek (iba pri vývoji) */
  priprava: string | null;
  set: (s: Partial<Omit<State, 'set'>>) => void;
};

export const useRealisticky = create<State>((set) => ({ index: null, kluc: null, miesta: null, chod: null, uloz: null, priprava: null, set: (s) => set(s) }));

let nacitava: Promise<void> | null = null;
/** zoznam fotiek; pri výpadku siete sa skúša znova, kým sa nepodarí */
export function nacitajIndex(znova = false): Promise<void> {
  if (znova) nacitava = null;
  return (nacitava ??= fetch(`${FOTKY}index.json`, { cache: 'no-cache' })
    .then((r) => {
      if (r.ok && r.headers.get('content-type')?.includes('json')) return r.json() as Promise<IndexFotiek>;
      // pri príprave prvých fotiek zoznam ešte neexistuje
      if (import.meta.env.DEV) return {};
      throw new Error(`index fotiek: ${r.status}`);
    })
    .then((index: IndexFotiek) => {
      useRealisticky.setState({ index });
      if (!import.meta.env.VITE_FOTKY) void stiahniNavrh(index);
    })
    .catch(() => {
      nacitava = null;
      setTimeout(() => void nacitajIndex(), 3000);
    }));
}
