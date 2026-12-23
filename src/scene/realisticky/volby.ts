import type { SceneId } from '../sun';

/** svetlo realistického pohľadu; deň a hodina slnka sú v `scenes` */
export type SvetloPohladu = {
  /** sila priameho slnka (0 = zamračené) */
  slnko: number;
  obloha: number;
  /** denné svetlo oknami */
  okna: number;
  /** farba denného svetla v oknách (lineárne RGB) */
  farba: [number, number, number];
  /** svietia lampy, aj keď je v miestnosti okno */
  lampy: boolean;
};

export const SVETLA: Record<SceneId, SvetloPohladu> = {
  morning: { slnko: 8, obloha: 0.95, okna: 6, farba: [0.92, 0.96, 1.04], lampy: false },
  summer: { slnko: 11, obloha: 1, okna: 6.5, farba: [0.92, 0.97, 1.04], lampy: false },
  winter: { slnko: 0, obloha: 0.8, okna: 5.5, farba: [0.94, 0.98, 1.03], lampy: false },
  evening: { slnko: 6, obloha: 0.6, okna: 2.6, farba: [0.96, 0.96, 1.02], lampy: true },
  // chladnejšie svetlo vyrovnáva teplý odraz od dubovej podlahy (ako vyváženie bielej na fotke)
  neutral: { slnko: 0, obloha: 1, okna: 9, farba: [0.88, 0.98, 1.2], lampy: false },
};

/** cieľový jas svetlých plôch (90. percentil, sRGB 0–1): biela stena ostane svetlá, ale s kresbou svetla */
export const JAS: Record<SceneId, number> = { morning: 0.91, summer: 0.93, winter: 0.88, evening: 0.8, neutral: 0.93 };

/** 360° fotky: silnejšie slnko, menej plochého svetla z okien – kontrast ako na fotografii interiéru */
export const SVETLA_FOTIEK: typeof SVETLA = { ...SVETLA, summer: { slnko: 38, obloha: 1.3, okna: 4.6, farba: [0.86, 0.96, 1.14], lampy: false } };
export const JAS_FOTIEK: typeof JAS = { ...JAS, summer: 0.85 };

/** domček sa pozerá zhora do otvoreného bytu: slnko a obloha, žiadne svetlá v oknách */
export const SVETLO_DOMCEKA: Partial<SvetloPohladu> = { slnko: 5, obloha: 1.5, okna: 0, lampy: false };
export const JAS_DOMCEKA = 0.93;

const lin = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
/**
 * Oprava expozície podľa hotového obrazu (RGBA bajty), ako automatika fotoaparátu; 1 = netreba meniť.
 * Pri prepálenom obraze sa skutočný jas nedá odčítať, preto sa stmavuje po krokoch.
 */
export function opravaExpozicie(rgba: Uint8ClampedArray, ciel: number): number {
  const L: number[] = [];
  for (let i = 0; i < rgba.length; i += 4) L.push((rgba[i] * 0.2126 + rgba[i + 1] * 0.7152 + rgba[i + 2] * 0.0722) / 255);
  if (!L.length) return 1;
  L.sort((a, b) => a - b);
  const p90 = L[Math.floor((L.length - 1) * 0.9)];
  const k = p90 > 0.965 ? 0.75 : lin(ciel) / Math.max(1e-3, lin(p90));
  return Math.abs(k - 1) < 0.03 ? 1 : Math.min(2, Math.max(0.5, k));
}
