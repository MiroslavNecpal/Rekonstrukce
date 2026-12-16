/**
 * Povrchy a detaily súčasného stavu zistené z fotiek (12/2026).
 * Rozmery v mm; čo nie je odmerané, je označené ako odhad.
 */
export const currentFinishes = {
  /** dubové trojlamelové parkety, lak – iba obytný priestor s kuchyňou a izba (spálňa) */
  floor: { color: '#B9853F', note: 'dub, trojlamelová parketa, lakovaná' },
  /**
   * Podlaha podľa miestnosti (súčasný aj nový stav). Projekt interiéru 06/2026:
   * chodba – stávajúca dlažba, obývačka a spálňa – brúsenie stávajúcich parkiet,
   * kúpeľňa a WC – nová dlažba 1200 × 600.
   */
  floorOf: {
    'r-obytny-povodny': 'parquet',
    'r-izba': 'parquet',
    'r-obyvacka': 'parquet',
    'r-spalna': 'parquet',
    'r-predsien': 'hall-tile',
    'r-predsien-nova': 'hall-tile-new',
    'r-kupelna': 'bath-tile',
    'r-wc': 'bath-tile',
  } as Record<string, 'parquet' | 'hall-tile' | 'hall-tile-new' | 'bath-tile'>,
  bathTile: { color: '#B9B5AE', size: 600, note: 'dlažba 1200 × 600, odtieň podľa variantu' },
  /** dlažba v predsieni pri vstupe (farba a formát odhad – overiť fotkou) */
  hallTile: { color: '#CFC6B8', size: 300, note: 'keramická dlažba, formát a odtieň odhad' },
  /** nová dlažba na chodbe (nový stav): sivá */
  hallTileNew: { color: '#A3A39F', size: 600, note: 'sivá dlažba 600 × 600, odtieň orientačný' },
  /** drevené okná a balkónové dvere, tmavohnedá moridlo */
  windowFrame: { color: '#4A2A1C', note: 'drevené euro-okná, tmavohnedé' },
  /** vnútorné parapety – drevo, tmavohnedé, rovnaký odtieň ako rámy */
  windowSill: { color: '#5A3322', note: 'drevený parapet' },
  /** pri balkónových dverách je drevený schod (DPS: 1× 125/250) */
  balconyStep: { height: 125, depth: 250, color: '#5A3322' },
  /** stropná lišta (fabión) po obvode obývačky, v nej koľajnica na záclony */
  ceilingCornice: true,
  /** biela kuchynská linka vysoký lesk, dubová pracovná doska, sivé sklo za linkou */
  kitchen: { fronts: '#F4F4F2', worktop: '#C9A779', backsplash: '#7F8A88' },
} as const;

/** Vykurovacie telesá – doskové radiátory, termostatické hlavice. */
export const radiators = [
  {
    room: 'r-obytny-povodny',
    where: 'nízky radiátor pod rohovým oknom',
    depth: 150,
    fromCorner: 900,
    note: 'hĺbka od steny ~150 mm (meraná), od rohu ~900 mm (meraná); hlavica vyčnieva ~90 mm',
  },
  { room: 'r-obytny-povodny', where: 'stena vedľa balkónových dverí kuchyne', note: 'doskový radiátor, rozmer neodmeraný' },
  { room: 'r-obytny-povodny', where: 'pod oknom pri pracovnom stole', note: 'doskový radiátor, rozmer neodmeraný' },
  { room: 'r-izba', where: 'pod oknom', note: 'doskový radiátor, rozmer neodmeraný' },
] as const;
