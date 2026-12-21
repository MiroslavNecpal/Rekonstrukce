/**
 * Projektová dokumentácia v appke: zoznam výkresov a odkazy z prvkov a miestností na stranu a výrez.
 *
 * Samotné PDF ležia v `podklady/vykresy/` (mimo gitu, rohová pečiatka obsahuje osobné údaje) a do
 * verejného buildu sa nedostanú – tu sú len názvy súborov, čísla strán a výrezy.
 *
 * Výrez = obdĺžnik na strane v mriežke 1800 × 1272 (strana A3 na šírku, ľavý horný roh = 0, 0).
 */

export type DocId = 'interier' | 'dps';

export type DrawingDoc = {
  id: DocId;
  label: string;
  /** súbor v podklady/vykresy/ */
  file: string;
  /** názvy strán (číslované od 1); strany bez názvu sa v zozname neukážu */
  pages: Record<number, string>;
  /** zakryté miesta (napr. meno a kontakt autorky) – zlomky strany [x0, y0, x1, y1], ľavý horný roh = 0, 0 */
  masks?: Record<number, Mask[]>;
};

export type Mask = [number, number, number, number];

/** autorka v rohovej pečiatke výkresov A3 na šírku (meno, e-maily, telefón; popis „autor“ ostáva) */
const AUTHOR_STAMP: Mask = [1561 / 1800, 1185 / 1272, 1691 / 1800, 1235 / 1272];

export const DRAWING_DOCS: DrawingDoc[] = [
  {
    id: 'interier',
    label: 'Projekt interiéru 06/2026',
    file: 'projekt-interieru.pdf',
    pages: {
      1: 'Titulná strana',
      2: 'Všeobecné poznámky',
      3: 'Súčasný stav M 1:50',
      4: 'Búracie práce M 1:50',
      5: 'Rozvrhnutie nábytku M 1:50',
      6: 'Nový stav M 1:50',
      7: 'Elektroinštalácia M 1:50',
      8: 'Kúpeľňa M 1:30',
      9: 'WC M 1:30',
      10: 'Skriňa v predsieni M 1:30',
      11: 'WC a kúpeľňa – nábytok M 1:30',
      12: 'Obytná miestnosť – kuchyňa a TV M 1:30',
      13: 'Obývačka a spálňa – skrine M 1:30',
      14: 'Vizualizácia 1',
      15: 'Vizualizácia 2',
      16: 'Vizualizácia 3',
      17: 'Vizualizácia 4',
      18: 'Vizualizácia 5',
      19: 'Vizualizácia 6',
      20: 'Vizualizácia 7',
    },
    masks: {
      // titulná strana A4 na výšku: meno autorky, e-maily a telefón pod názvom
      1: [[890 / 1800, 1282 / 2545, 1345 / 1800, 1383 / 2545]],
      ...Object.fromEntries([3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13].map((n) => [n, [AUTHOR_STAMP]])),
    },
  },
  {
    id: 'dps',
    label: 'DPS – pôdorys 2NP (pôvodný stav domu)',
    file: 'dps-2np.pdf',
    pages: { 1: 'Pôdorys 2NP' },
  },
];

/** výrez [x0, y0, x1, y1] v mriežke 1800 × 1272 */
export type Area = [number, number, number, number];
export const GRID = { w: 1800, h: 1272 } as const;

export type DrawingRef = {
  doc: DocId;
  page: number;
  /** čo na výreze je (tlačidlo v paneli) */
  label: string;
  area?: Area;
};

const ref = (page: number, label: string, area?: Area): DrawingRef => ({ doc: 'interier', page, label, area });

// pôdorys nábytku M 1:50 (str. 5) – výrezy miestností
const PLAN = {
  obyvacka: ref(5, 'Pôdorys nábytku M 1:50', [620, 130, 1040, 660]),
  spalna: ref(5, 'Pôdorys nábytku M 1:50', [295, 390, 745, 660]),
  kupelna: ref(5, 'Pôdorys nábytku M 1:50', [795, 640, 1040, 875]),
  wc: ref(5, 'Pôdorys nábytku M 1:50', [840, 850, 1040, 965]),
  predsien: ref(5, 'Pôdorys nábytku M 1:50', [695, 630, 1055, 1115]),
  izba: ref(5, 'Pôdorys M 1:50', [295, 640, 745, 975]),
};

// detaily M 1:30
const D = {
  tvPohlad: ref(12, 'Pohľad – skrinka pod TV', [140, 120, 575, 575]),
  linkaPohlad: ref(12, 'Pohľad – linka, police, horné skrinky', [560, 120, 1010, 585]),
  kuchynaPodorys: ref(12, 'Pôdorys kuchyne a regálu', [140, 560, 1060, 1120]),
  linkaCelo: ref(12, 'Pohľad na linku zo strany izby', [1060, 570, 1765, 990]),
  regalPodorys: ref(12, 'Pôdorys – regál so stĺpikmi', [140, 560, 720, 840]),
  vysoka: ref(13, 'Vysoká skriňa – pohľad a pôdorys', [30, 55, 470, 845]),
  skrinaStol: ref(13, 'Skriňa s pracovným stolom', [470, 55, 1100, 845]),
  satnik: ref(13, 'Šatník so sklenenou vitrínou', [1090, 55, 1580, 515]),
  spalnaPodorys: ref(13, 'Pôdorys spálne – pódium a šatník', [1040, 400, 1765, 1030]),
  parapet: ref(13, 'Sedací parapet', [15, 850, 600, 1125]),
  predsienSkrina: ref(10, 'Skriňa v predsieni', [590, 270, 1400, 1010]),
  kupelnaNabytok: ref(11, 'Skriňa s práčkou a umývadlo', [690, 410, 1160, 930]),
  kupelnaPolica: ref(11, 'Výklenok s policami (bok)', [1160, 405, 1440, 785]),
  wcSkrinka: ref(11, 'Skrinka pod umývadielko WC', [380, 600, 670, 895]),
  kupelnaPodorys: ref(8, 'Kúpeľňa – pôdorys', [185, 455, 790, 870]),
  kupelnaA: ref(8, 'Kúpeľňa – pohľad A', [720, 155, 1090, 575]),
  kupelnaB: ref(8, 'Kúpeľňa – pohľad B (sprcha)', [1145, 155, 1660, 575]),
  kupelnaCD: ref(8, 'Kúpeľňa – pohľady C a D', [720, 625, 1660, 1045]),
  wcCela: ref(9, 'WC – pôdorys a pohľady', [330, 135, 1490, 990]),
};

/** prvky (fixture.id) → výkresy; prvý je hlavný detail */
export const FIXTURE_DRAWINGS: Record<string, DrawingRef[]> = {
  'n-kuchyna-linka': [D.linkaPohlad, D.kuchynaPodorys, D.linkaCelo, PLAN.obyvacka],
  'n-kuchyna-horne': [D.linkaCelo, D.linkaPohlad, PLAN.obyvacka],
  'n-kuchyna-zastena': [D.linkaPohlad, D.linkaCelo],
  'n-kuchyna-police': [D.linkaPohlad, PLAN.obyvacka],
  'n-kuchyna-obsah': [D.linkaCelo],
  'n-kuchyna-vysoka': [D.vysoka, PLAN.obyvacka],
  'n-regal-stlpiky': [D.regalPodorys, PLAN.obyvacka],
  'n-tv-skrinka': [D.tvPohlad, PLAN.obyvacka],
  'n-sedaci-parapet': [D.parapet, PLAN.obyvacka],
  'n-sedacka': [PLAN.obyvacka],
  'n-koberec': [PLAN.obyvacka],
  'n-konferencny-stolik': [PLAN.obyvacka],
  'n-stol': [PLAN.obyvacka],
  'n-spalna-skrina-stol': [D.skrinaStol, PLAN.spalna],
  'n-spalna-satnik': [D.satnik, D.spalnaPodorys, PLAN.spalna],
  'n-spalna-satnik-obsah': [D.satnik],
  'n-podium': [D.spalnaPodorys, PLAN.spalna],
  'n-spalna-obklad': [D.spalnaPodorys],
  'n-skrina-predsien': [D.predsienSkrina, PLAN.predsien],
  'n-predsien-obsah': [D.predsienSkrina],
  'n-vysavac': [D.predsienSkrina],
  'f-skrina-vstup': [PLAN.predsien],
  'n-kupelna-skrina': [D.kupelnaNabytok, D.kupelnaA, PLAN.kupelna],
  'n-kupelna-umyvadlo': [D.kupelnaNabytok, D.kupelnaA],
  'n-sprcha': [D.kupelnaB, D.kupelnaPolica, D.kupelnaPodorys],
  'n-radiator-kupelna': [D.kupelnaB],
  'n-wc': [D.wcCela, PLAN.wc],
  'n-wc-skrinka': [D.wcSkrinka, D.wcCela],
};
// stoličky pri stole
for (let i = 1; i <= 4; i++) FIXTURE_DRAWINGS[`n-stolicka-${i}`] = [PLAN.obyvacka];

/** miestnosti (room.id) → výkresy */
export const ROOM_DRAWINGS: Record<string, DrawingRef[]> = {
  'r-obyvacka': [PLAN.obyvacka, D.kuchynaPodorys, D.linkaPohlad, D.tvPohlad],
  'r-spalna': [PLAN.spalna, D.spalnaPodorys, D.skrinaStol],
  'r-kupelna': [D.kupelnaPodorys, D.kupelnaA, D.kupelnaB, D.kupelnaCD, PLAN.kupelna],
  'r-wc': [D.wcCela, PLAN.wc],
  'r-predsien-nova': [D.predsienSkrina, PLAN.predsien],
  'r-izba': [PLAN.izba],
};

/** vypínače, zásuvky a svetlá → výkres elektroinštalácie */
export const ELECTRO_DRAWING: DrawingRef = ref(7, 'Elektroinštalácia M 1:50');

/** výkresy pre výber v 3D / 2D (rovnaký tvar ako Selection) */
export function drawingsFor(sel: { kind: string; id: string }): DrawingRef[] {
  if (sel.kind === 'fixture') return FIXTURE_DRAWINGS[sel.id] ?? [];
  if (sel.kind === 'room') return ROOM_DRAWINGS[sel.id] ?? [];
  if (sel.kind === 'electro') return [ELECTRO_DRAWING];
  return [];
}

export const docById = (id: DocId) => DRAWING_DOCS.find((d) => d.id === id)!;
export const pageTitle = (r: { doc: DocId; page: number }) => docById(r.doc).pages[r.page] ?? `Strana ${r.page}`;
