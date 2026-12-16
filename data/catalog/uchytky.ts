/**
 * Úchytky kuchynských dvierok a zásuviek. Podľa výkresu sú čelá bez úchytiek
 * (úchopové drážky 20 mm a tip-on) – to je predvolená voľba („podľa výkresu“).
 * Rozmery sú bežné katalógové (rozteč skrutiek 128 / 160 / 224 / 320 mm), farby orientačné.
 */
export type HandleShape = 'bar' | 'knob' | 'edge';
export type Handle = { id: string; typ: string; nazov: string; farba: string; tvar: HandleShape; dlzka: number; kov: boolean };

const FINISHES = [
  { slug: 'nerez', nazov: 'nerez kartáčovaný', farba: '#C4C7C9', kov: true },
  { slug: 'cierna', nazov: 'čierna mat', farba: '#222222', kov: false },
  { slug: 'mosadz', nazov: 'mosadz kartáčovaná', farba: '#B8954A', kov: true },
] as const;

export const handles: Handle[] = [
  ...[128, 160, 224, 320].flatMap((d) =>
    FINISHES.map((f) => ({ id: `uch-tyc-${d}-${f.slug}`, typ: `Tyčová úchytka ${d} mm`, nazov: f.nazov, farba: f.farba, tvar: 'bar' as const, dlzka: d + 30, kov: f.kov })),
  ),
  ...FINISHES.map((f) => ({ id: `uch-gombik-${f.slug}`, typ: 'Gombík Ø 30', nazov: f.nazov, farba: f.farba, tvar: 'knob' as const, dlzka: 30, kov: f.kov })),
  { id: 'uch-lista-hlinik', typ: 'Lištová úchytka na hranu čela', nazov: 'hliník elox', farba: '#B9BCBE', tvar: 'edge', dlzka: 0, kov: true },
  { id: 'uch-lista-cierna', typ: 'Lištová úchytka na hranu čela', nazov: 'čierna mat', farba: '#222222', tvar: 'edge', dlzka: 0, kov: false },
];

export const handleById = (id: string) => handles.find((h) => h.id === id);

/** kuchynské kusy, na ktorých sa úchytky menia */
export const HANDLE_FIXTURES = ['n-kuchyna-linka', 'n-kuchyna-horne', 'n-kuchyna-vysoka'] as const;
