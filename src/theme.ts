// Značková paleta (5 farieb) a z nej odvodené úlohy v UI.
export const brand = {
  olive: '#7F8828',
  purple: '#5E2787',
  oliveDeep: '#444727',
  lavender: '#B889DC',
  cream: '#FAFFC9',
} as const;

/** Odvodené tóny pre plochy a text (kontrast textu ≥ 4,5 : 1 na papieri). */
export const palette = {
  /** pozadie aplikácie a pôdorysu – krémová zriedená bielou */
  paper: '#FBFCEF',
  /** podlaha miestností v 2D aj 3D */
  floor: '#F1F3DD',
  /** hlavný text a existujúce steny v pôdoryse */
  ink: brand.oliveDeep,
  /** sekundárny text, predsteny */
  inkSoft: '#6A6C4C',
  /** jemné deliace čiary */
  line: '#E2E5C4',
  /** jemné zvýraznenie (hover) */
  lavenderTint: '#EFE4F8',
} as const;

export const wallColors = {
  neutral: '#ECEDE2',
  /** búra sa: levanduľová výplň, fialový obrys */
  demolished: brand.lavender,
  demolishedEdge: brand.purple,
  /** nové: olivová */
  new: brand.olive,
} as const;
