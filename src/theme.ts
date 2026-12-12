// Paleta odvodená z projektu (Pantone Cloud Dancer, Hickory, Ceramic Red).
// Hodnoty sú zatiaľ približné; v etape 4 sa zladia s oficiálnymi vzorkami.
export const palette = {
  cloudDancer: '#f0eee9',
  paper: '#faf8f4',
  ink: '#2b2724',
  inkSoft: '#6f6862',
  line: '#ddd7ce',
  hickory: '#c9a77c',
  ceramicRed: '#a8442a',
  sage: '#9fae95',
} as const;

export const wallColors = {
  neutral: '#e9e5de',
  demolished: palette.ceramicRed,
  new: '#7f9a76',
} as const;
