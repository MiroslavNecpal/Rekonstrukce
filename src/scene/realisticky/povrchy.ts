/**
 * Ako sa dekor správa na svetle: druh kresby, lesk a hĺbka reliéfu podľa typu dekoru a koncovky kódu
 * (EGGER: ST10, ST37, PM, PG…; Kronospan koncovku v katalógu nemá → podľa typu). Hodnoty sú odhad
 * vzhľadu, nie údaj výrobcu; farba a kresba idú vždy zo vzorky dekoru.
 */
import { decorById } from '../../../data/catalog/povrchy';

export type DruhDekoru = 'drevo' | 'uni' | 'kamen' | 'kov' | 'textil';
export type PovrchDekoru = { druh: DruhDekoru; drsnost: number; relief: number };

/** struktúry s hlbokou, s kresbou zladenou pórovitosťou */
const HLBOKE = new Set(['28', '32', '33', '36', '37', '38', '40']);

export function povrchDekoru(id: string): PovrchDekoru {
  const d = decorById(id);
  const kat = d?.kategoria ?? '';
  const druh: DruhDekoru = /drevo/i.test(kat) || /^(dub|orech)/i.test(id) ? 'drevo' : /kameň/i.test(kat) ? 'kamen' : /kov/i.test(kat) ? 'kov' : /textil/i.test(kat) ? 'textil' : 'uni';
  const kod = /\b(STG|ST|TM|PM|PG|PT|PA|SM)(\d*)\b/.exec(d?.nazov ?? '');
  const [typ, cislo] = [kod?.[1] ?? '', kod?.[2] ?? ''];
  if (typ === 'PG') return { druh, drsnost: 0.06, relief: 0 };
  if (typ === 'SM') return { druh, drsnost: 0.3, relief: 0.1 };
  if (typ === 'PM' || typ === 'TM' || typ === 'PT') return { druh, drsnost: 0.55, relief: druh === 'drevo' ? 0.35 : 0.05 };
  if (druh === 'drevo') return { druh, drsnost: 0.5, relief: HLBOKE.has(cislo) ? 1 : 0.6 };
  if (druh === 'kov') return { druh, drsnost: 0.34, relief: 0.15 };
  if (druh === 'kamen') return { druh, drsnost: 0.46, relief: 0.35 };
  if (druh === 'textil') return { druh, drsnost: 0.7, relief: 0.6 };
  return { druh, drsnost: 0.5, relief: 0.25 };
}
