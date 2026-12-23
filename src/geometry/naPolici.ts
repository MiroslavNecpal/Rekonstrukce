import { SHELF_DEFAULT, shelfFixture, type ShelfOptions } from '../../data/building/regal';
import { decorType } from '../../data/catalog/doplnky';
import type { PlacedDecor } from '../store/decor';
import type { FixturePart } from '../types/model';

/** pôdorys regálu na kvety, na ktorom doplnky stoja (600 × 230 podľa výkresu) */
const MIESTO = { x0: 7741, x1: 8341, y0: 7971, y1: 8201 };
/** o koľko smie vec presahovať dosku */
const PRESAH = 25;

type Obal = { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number };
const obal = (ps: FixturePart[]): Obal => ({
  x0: Math.min(...ps.map((p) => p.x)), x1: Math.max(...ps.map((p) => p.x + p.w)),
  y0: Math.min(...ps.map((p) => p.y)), y1: Math.max(...ps.map((p) => p.y + p.d)),
  z0: Math.min(...ps.map((p) => p.z)), z1: Math.max(...ps.map((p) => p.z + p.h)),
});
const pretina = (a: Obal, b: Obal) => a.x0 < b.x1 - 2 && a.x1 > b.x0 + 2 && a.y0 < b.y1 - 2 && a.y1 > b.y0 + 2 && a.z0 < b.z1 - 2 && a.z1 > b.z0 + 2;

/**
 * Doplnky, ktoré stoja na regáli medzi kuchyňou a obývačkou. Pri inom predele prejdú na jeho najbližšiu
 * dosku, kde majú miesto; ak takej niet, v byte sa neukážu (v zozname doplnkov ostávajú a s pôvodným
 * regálom sa vrátia). Uložené polohy sa nemenia.
 */
export function naPolici(items: PlacedDecor[], shelf: ShelfOptions): PlacedDecor[] {
  const naRegali = (d: PlacedDecor) => d.z > 20 && d.x > MIESTO.x0 && d.x < MIESTO.x1 && d.y > MIESTO.y0 && d.y < MIESTO.y1 && decorType(d.type)?.mount !== 'wall';
  if (!items.some(naRegali)) return items;
  const parts = shelfFixture(shelf).parts;
  const pevne = parts.map((p) => obal([p]));
  // na pôvodnom regáli stoja veci tak, ako sú na fotkách; prekážať im môžu iba rastliny
  const prekazky = shelf.variant === SHELF_DEFAULT.variant ? parts.filter((p) => p.organic).map((p) => obal([p])) : pevne;
  const dosky = parts.filter((p) => !p.organic && p.mat !== 'leaf' && p.z + p.h >= 100 && p.w >= 100 && p.d >= 80);
  const obsadene: Obal[] = [];
  const kde = (d: PlacedDecor, x: number, y: number, z: number) => obal(decorType(d.type)!.parts(x, y, z));
  return items.flatMap((d): PlacedDecor[] => {
    if (!naRegali(d)) return [d];
    const tu = kde(d, d.x, d.y, d.z);
    if (dosky.some((p) => Math.abs(p.z + p.h - d.z) < 2 && d.x > p.x && d.x < p.x + p.w && d.y > p.y && d.y < p.y + p.d) && ![...prekazky, ...obsadene].some((q) => pretina(tu, q))) {
      obsadene.push(tu);
      return [d];
    }
    let naj: PlacedDecor | null = null, vzdialenost = Infinity;
    for (const p of dosky) {
      const z = p.z + p.h, o = kde(d, 0, 0, z);
      // kde na doske: čo najbližšie k pôvodnému miestu, potom postupne pozdĺž dosky
      const [xa, xb] = [p.x - o.x0 - PRESAH, p.x + p.w - o.x1 + PRESAH], [ya, yb] = [p.y - o.y0 - PRESAH, p.y + p.d - o.y1 + PRESAH];
      if (xa > xb || ya > yb) continue;
      const y = Math.min(yb, Math.max(ya, p.y + p.d / 2));
      const od = Math.min(xb, Math.max(xa, d.x));
      for (let k = 0; k <= 12; k++) for (const x of k ? [od - k * 50, od + k * 50] : [od]) {
        if (x < xa || x > xb) continue;
        const cena = Math.abs(z - d.z) + Math.abs(x - d.x) / 4;
        const tam = kde(d, x, y, z);
        if (cena < vzdialenost && ![...pevne, ...obsadene].some((q) => pretina(tam, q))) [naj, vzdialenost] = [{ ...d, x: Math.round(x), y: Math.round(y), z }, cena];
      }
    }
    if (!naj) return [];
    obsadene.push(kde(d, naj.x, naj.y, naj.z));
    return [naj];
  });
}
