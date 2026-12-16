/**
 * Kód dekoru a odkazy na výrobcu – pre kartu pri každom výbere povrchu.
 * Detail dekoru iba tam, kde je adresa overená na webe výrobcu (12/2026):
 * - EGGER: /cs/vyroba-nabytku-a-interierovy-design/dekory/<kód>_<štruktúra bez „ST“>
 *   (H1385 ST40 → H1385_40, H011 STG8 → H011_G8, W1000 TM → W1000_TM)
 * - Kronospan: /cs_CZ/decors/view/kronodesign/standard/<kód>/
 * Ostatné (TON, TeakPeak, JUNG, Pantone, obklady) majú stránku produktu alebo výrobcu.
 */
export type DecorLinks = {
  /** kód dekoru / farby u výrobcu */
  kod?: string;
  vyrobca?: string;
  /** stránka výrobcu alebo kolekcie */
  vyrobcaUrl?: string;
  /** detail konkrétneho dekoru */
  detailUrl?: string;
  /** keď výrobca nie je (orientačný odtieň) */
  poznamka?: string;
};

export const EGGER_URL = 'https://www.egger.com/cs/vyroba-nabytku-a-interierovy-design/kolekce-dekorativnich-materialu/';
export const KRONOSPAN_URL = 'https://kronospan.com/cs_CZ/decors/by_collection/kronodesign/';

/** „H1385 ST40“ → detail na egger.com */
export function eggerDetail(kod: string): string {
  const [decor, structure = ''] = kod.trim().split(/\s+/);
  return `https://www.egger.com/cs/vyroba-nabytku-a-interierovy-design/dekory/${decor}_${structure.replace(/^ST/, '')}`;
}

/** „K098“ → detail na kronospan.com */
export function kronospanDetail(kod: string): string {
  return `https://kronospan.com/cs_CZ/decors/view/kronodesign/standard/${kod.trim()}/`;
}

/** kód z názvu „H1385 ST40 Dub …“ (Egger: dekor + štruktúra) alebo „K098 Ceramic Red“ (Kronospan) */
export function codeFromName(nazov: string, brand: 'Egger' | 'Kronospan'): string {
  const t = nazov.trim().split(/\s+/);
  return brand === 'Egger' ? `${t[0]} ${t[1]}` : t[0];
}
