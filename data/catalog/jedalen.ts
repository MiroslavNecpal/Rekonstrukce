/**
 * Jedálenský kút: dubový rozkladací stôl Arlo (TeakPeak) a stoličky Ironica (TON).
 * Farby stoličiek podľa konfigurátora výrobcu (buk / dub, štandardné morenie a pigmentové farby);
 * odtiene sú priemer farby vzorky z konfigurátora – orientačné, overiť vzorkou.
 */
import type { Decor } from './povrchy';

/** stránky produktov (odkaz z karty dekoru) */
export const ARLO_URL = 'https://www.teakpeak.cz/collections/jidelni-a-pracovni-stoly/products/dubovy-jidelni-stul-rozkladaci';
export const IRONICA_URL = 'https://www.ton.eu/zidle-ironica-ironicka-ikona';

const TON = 'TON Ironica';
const TEAKPEAK = 'TeakPeak Arlo';

/** Arlo: masívny dub, lak; tri odtiene z ponuky */
export const ARLO_DECORS: Decor[] = [
  { id: 'arlo-dub', nazov: 'Dub (lak)', farba: '#C9A06B', drsnost: 0.5, typ: TEAKPEAK, znacka: TEAKPEAK, kategoria: 'Drevo', poznamka: 'masívny dub, lak – odtieň orientačný' },
  { id: 'arlo-dub-beleny', nazov: 'Bielený dub', farba: '#DCCDB4', drsnost: 0.5, typ: TEAKPEAK, znacka: TEAKPEAK, kategoria: 'Drevo', poznamka: 'masívny dub, lak – odtieň orientačný' },
  { id: 'arlo-dub-moreny', nazov: 'Morený dub', farba: '#8A5A35', drsnost: 0.5, typ: TEAKPEAK, znacka: TEAKPEAK, kategoria: 'Drevo', poznamka: 'masívny dub, lak – odtieň orientačný' },
];

/** priemer stola Arlo pri zložení (mm) a o koľko sa rozkladá; ponuka výrobcu */
export const ARLO_SIZES: { d: number; ext: number }[] = [
  { d: 1000, ext: 400 },
  { d: 1200, ext: 500 },
  { d: 1300, ext: 500 },
  { d: 1400, ext: 600 },
  { d: 1500, ext: 600 },
];

/** [kód, názov, buk, dub] – null = v tej drevine sa nevyrába */
const IRONICA: [string, string, string | null, string | null][] = [
  ['B0', 'Natural lakovaný', '#CFA478', '#AD895C'],
  ['W0', 'Natural olejovaný', '#D2A37A', '#9C794F'],
  ['B4', 'Coffee', '#1C1005', '#1C1005'],
  ['B105', 'Dark Wenge', '#110D0B', '#110D0B'],
  ['B112', 'Dark Chocolate', '#381F13', '#381F13'],
  ['B114', 'Nougat', '#715437', '#715437'],
  ['B116', 'Honey', '#937244', null],
  ['B123', 'Black Grain', '#060908', '#060908'],
  ['B580', 'Forest Green', '#3B3618', '#3B3618'],
  ['S110', 'Light White', '#E5DED0', '#DFD7CB'],
  ['C120', 'White', '#F1E9D3', '#F1E9D3'],
  ['C139', 'Cloud Grey', '#A9A59F', '#A9A59F'],
  ['C150', 'Moon Grey', '#9B9A9F', '#9B9A9F'],
  ['C180', 'Grey Shadow', '#4B4E4D', '#4B4E4D'],
  ['C250', 'Steam Blue', '#636D77', '#636D77'],
  ['C270', 'Graphite Blue', '#444C53', '#444C53'],
  ['C350', 'Factory Red', '#C13421', '#C13421'],
  ['C450', 'Resin Yellow', '#F0D661', '#F0D661'],
  ['C540', 'Pebble Green', '#959782', '#959782'],
  ['C570', 'Deep Green', '#45574A', '#45574A'],
  ['C610', 'Mocca Beige', '#DECEAF', '#DECEAF'],
];

/** všetky farby stoličky Ironica: buk aj dub, štandard aj pigment (41 kombinácií) */
export const IRONICA_DECORS: Decor[] = (['buk', 'dub'] as const).flatMap((wood) =>
  IRONICA.flatMap(([kod, nazov, buk, dub]): Decor[] => {
    const farba = wood === 'buk' ? buk : dub;
    if (!farba) return [];
    const pigment = kod.startsWith('C');
    return [
      {
        id: `ironica-${wood}-${kod.toLowerCase()}`,
        typ: `${TON} – ${wood}`,
        nazov: `${wood === 'buk' ? 'Buk' : 'Dub'} ${kod} – ${nazov}`,
        farba,
        drsnost: pigment ? 0.7 : 0.55,
        znacka: TON,
        kategoria: pigment ? 'Pigmentová farba' : 'Drevo',
        poznamka: 'odtieň z konfigurátora TON – orientačný, overiť vzorkou',
      },
    ];
  }),
);

/** Stolička Norma (TeakPeak): dubový masív, sedák v poťahu Lux – 7 farieb (teakpeak.cz, 12/2026). */
export const NORMA_URL = 'https://www.teakpeak.cz/collections/zidle/products/polstrovana-dubova-zidle-norma';
const NORMA = 'TeakPeak Norma';
const NORMA_FABRICS: [string, string, string][] = [
  // [kód, názov, farba odčítaná zo vzorky poťahu na webe]
  ['Lux 2', 'camel', '#75644A'],
  ['Lux 5', 'šedá', '#7D7872'],
  ['Lux 10', 'terracotta', '#B65735'],
  ['Lux 18', 'zelená', '#766D43'],
  ['Lux 24', 'cappuccino', '#BDA07E'],
  ['Lux 25', 'béžová', '#D3CBB3'],
  ['Lux 33', 'jeans', '#61656C'],
];
export const NORMA_DECORS: Decor[] = NORMA_FABRICS.map(([kod, nazov, farba]) => ({
  id: `norma-${kod.toLowerCase().replace(/\s+/g, '')}`,
  typ: `${NORMA} – poťah`,
  nazov: `${kod} ${nazov}`,
  farba,
  drsnost: 0.95,
  znacka: NORMA,
  kategoria: 'Látka',
  poznamka: 'poťah sedáku (polyester); rám masívny dub – odtieň zo vzorky na webe, orientačný',
  links: { kod, vyrobca: 'TeakPeak', vyrobcaUrl: 'https://www.teakpeak.cz/', detailUrl: NORMA_URL },
}));

/** Stolička KRYLBO (IKEA): čalúnená, kovové nohy vo farbe poťahu – 3 farby (ikea.com/cz, 12/2026). */
const KRYLBO = 'IKEA Krylbo';
const KRYLBO_COLORS: [string, string, string, string][] = [
  // [číslo výrobku, látka a farba, farba odčítaná z fotky výrobku, adresa]
  ['605.667.45', 'Tonerud tmavě béžová', '#A28B74', 'https://www.ikea.com/cz/cs/p/krylbo-zidle-tonerud-tmave-bezova-60566745/'],
  ['506.282.06', 'Axvall modrá', '#486676', 'https://www.ikea.com/cz/cs/p/krylbo-zidle-axvall-modra-50628206/'],
  ['306.205.79', 'Tibbleby tmavě červená', '#6E4644', 'https://www.ikea.com/cz/cs/p/krylbo-zidle-tibbleby-tmave-cervena-30620579/'],
];
export const KRYLBO_DECORS: Decor[] = KRYLBO_COLORS.map(([kod, nazov, farba, url]) => ({
  id: `krylbo-${kod.replace(/\./g, '')}`,
  typ: KRYLBO,
  nazov,
  farba,
  drsnost: 0.95,
  znacka: KRYLBO,
  kategoria: 'Látka',
  poznamka: 'recyklovaný polyester, nohy oceľ s práškovou farbou – odtieň z fotky výrobku, orientačný',
  links: { kod, vyrobca: 'IKEA', vyrobcaUrl: 'https://www.ikea.com/cz/cs/', detailUrl: url },
}));
