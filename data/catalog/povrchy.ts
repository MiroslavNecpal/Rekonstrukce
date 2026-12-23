/*
 * Katalóg povrchov pre konfigurátor (etapa 5).
 * Kolekcie obkladov podľa zadania; odtiene a formáty sú ORIENTAČNÉ – presný
 * dekor a protišmykovú triedu treba overiť vo vzorkovníku / katalógu výrobcu.
 * Rozmery v mm.
 */

export type Tile = {
  id: string;
  kolekcia: string;
  nazov: string;
  farba: string;
  /** formát dlaždice [šírka, výška] v mm */
  format: [number, number];
  povrch: 'mat' | 'lesk' | 'štruktúra';
  /** protišmyková úprava – iba takéto dlaždice smú ísť na podlahu sprchy */
  protismyk: boolean;
  poznamka?: string;
};

export type Decor = {
  /** kód a odkazy na výrobcu, ak ich nedá odvodiť značka */
  links?: import('./odkazy').DecorLinks;
  id: string;
  /** typ pre výber v dvoch krokoch (typ → dekor) */
  typ?: string;
  nazov: string;
  farba: string;
  drsnost: number;
  poznamka?: string;
  /** výrobca (Egger, Kronospan); bez značky = orientačný dekor */
  znacka?: string;
  /** typ dekoru: Drevo, Jednofarebné, Kameň / betón / fantázia… */
  kategoria?: string;
  /** farebný odtieň podľa výrobcu (Biela, Šedá…) */
  odtien?: string;
  /** v akých produktoch je dekor (Dosky DTD, Pracovné dosky, Zásteny…) */
  pouzitie?: string[];
};

import { kronospan } from './kronospan';
import { egger } from './egger';
import { ARLO_DECORS, IRONICA_DECORS, KRYLBO_DECORS, NORMA_DECORS } from './jedalen';
import { CURTAIN_DECORS } from './zaclony';
import { sofaColourDecors } from './gauce';
import { PRIMUS_BIS, PRIMUS_BUMPY, PRIMUS_COLORS, PRIMUS_FLOOR, PRIMUS_PLAIN } from './primus';

const OVERIT = 'odtieň orientačný – overiť vzorkou';

/** Kronospan „dostupné v“ → spoločné názvy použitia (rovnaké ako pri Egger) */
const KRONOSPAN_USE: [RegExp, string][] = [
  [/^Laminované DTD$/, 'Dosky (DTD)'],
  [/^HPL Standard$/, 'Lamináty (HPL)'],
  [/^Interiérové kompaktní desky$/, 'Kompaktné dosky'],
  [/^Pracovní desky/, 'Pracovné dosky'],
  [/^Zástěny$/, 'Zásteny'],
  [/Acrylic|Lacquered MDF|PET MDF|Invisible Touch|Mirror Gloss/, 'Lakované MDF (mat/lesk)'],
  [/^Dveřní lamináty$/, 'Dverové lamináty'],
  [/^Lakované HDF desky$/, 'Lakované HDF'],
  [/^Black Line$/, 'Black Line'],
  [/^Masivní dřevěné panely$/, 'Masívne panely'],
];
const kronospanUse = (dostupne: string) => [
  ...new Set(dostupne.split(', ').flatMap((x) => KRONOSPAN_USE.filter(([re]) => re.test(x)).map(([, u]) => u))),
];

/*
 * Katalógy CE.SI. 2027 (I Classici, Metro, 6x25 – glazovaná gres; I Tecnici, 10x10 Ottagono,
 * Butterfly – full body R10 A+B). Odtiene odčítané zo vzorkovníka v PDF (biele doplnené),
 * dostupnosť formátov I Tecnici podľa tabuľky Full Body 2023.
 */
const CESI_HEX: Record<string, string> = {
  BIANCO: '#F6F6F3', QUARZO: '#D6D3CC', PERLA: '#B9B5B3', ANTRACITE: '#AA9D8E', TORBA: '#6B6465', NERO: '#141414',
  COTONE: '#F3EAD7', BURRO: '#E5CC96', CANAPA: '#D7C3AA', BANANA: '#F0E19C', CEDRO: '#E8C226', SENAPE: '#DA9318',
  VANADIO: '#F7A200', CROMO: '#EC5800', PAPRIKA: '#DD7657', VERMIGLIO: '#DA010E', RUBINO: '#9E154F', MALVA: '#E9BCB3',
  POMPELMO: '#C89278', COGNAC: '#A23F00', 'CAFFÈ': '#673819', COBALTO: '#202A67', AVIO: '#2B5E97', GALASSIA: '#518CB6',
  PIOGGIA: '#3E6671', POLVERE: '#9AACB6', NOTTE: '#29506E', AZZURRO: '#C2DDD9', MARINA: '#9AC3CF', BAIA: '#CCE4DE',
  SALVIA: '#5D9DA0', EDERA: '#B0C1AF', ALOE: '#9BB3A1', ANICE: '#7B8679', FELCE: '#004F2C', PISTACCHIO: '#B7C67D',
  KIWI: '#7EAA38', AVOCADO: '#637020',
  TALCO: '#F2F1EC', SALGEMMA: '#CCC8C0', PIOMBO: '#A79C94', LAVA: '#141414', NAVONA: '#F6ECCE', ALABASTRO: '#CAB9A2',
  CURRY: '#DA9318', GRANATO: '#9E0A3B', TEA: '#D27D60', CANNELLA: '#A0300A', PRUSSIA: '#003D6E', NAVY: '#426676',
  PETROLIO: '#004B6A', STAGNO: '#A1A798', RAME: '#005921', CACTUS: '#4E6100',
  // full body
  FLUORO: '#F3F2EE', ALLUMINIO: '#C0BBAC', SODIO: '#F3EAD7', NICKEL: '#73706C', CARBONIO: '#464238', AGATA: '#E7B497',
  GIADA: '#6B7664', ACQUA: '#94B5AF', OSSIDO: '#9CB79B', ZAFFIRO: '#657A8F', SABBIA: '#CEBF9D', XENO: '#968A77',
  TERRA: '#5C4130', GRES: '#944833', RUGGINE: '#9C5D4A', OTTONE: '#DCB120',
};
const CLASSICI_MATT = 'BIANCO QUARZO PERLA ANTRACITE TORBA NERO COTONE BURRO CANAPA BANANA CEDRO SENAPE VANADIO CROMO PAPRIKA VERMIGLIO RUBINO MALVA POMPELMO COGNAC CAFFÈ COBALTO AVIO GALASSIA PIOGGIA POLVERE NOTTE AZZURRO MARINA BAIA SALVIA EDERA ALOE ANICE FELCE PISTACCHIO KIWI AVOCADO';
const CLASSICI_LUCIDI = 'TALCO SALGEMMA PIOMBO LAVA NAVONA ALABASTRO CURRY GRANATO TEA CANNELLA PRUSSIA NAVY PETROLIO STAGNO RAME CACTUS';
const TECNICI_20 = 'FLUORO XENO ALLUMINIO CARBONIO NICKEL SODIO GRES RUGGINE AGATA GIADA ZAFFIRO';
const TECNICI_10 = 'SABBIA TERRA ACQUA OTTONE OSSIDO';
const words = (s: string) => s.split(' ');
const cap = (n: string) => n[0] + n.slice(1).toLowerCase();
const R10 = 'full body R10 A+B (protišmyk) – odtieň zo vzorkovníka, overiť vzorkou';
const GLAZ = 'glazovaná gres – odtieň zo vzorkovníka, overiť vzorkou';

/** Primus Vitória Technical: typ (povrch × formát) → farby; Technical Floor zvlášť (protišmyk). */
function primusTiles(): Tile[] {
  const out: Tile[] = [];
  const byKod = new Map([...PRIMUS_COLORS, { kod: '004', nazov: 'Branco Bis', sk: 'biela', farba: '#EFEFEC' }, { kod: '003', nazov: 'Branco Ondulado', sk: 'biela vlnitá', farba: '#EDEDEA' }].map((c) => [c.kod, c]));
  const NOTE = 'glazovaný obklad (stena) – odtieň z náhľadu výrobcu, overiť vzorkou';
  const mm = (f: string): [number, number] => {
    const [a, b] = f.split('x').map((v) => Math.round(parseFloat(v.replace(',', '.')) * 10));
    return [Math.max(a, b), Math.min(a, b)]; // dlhšia strana vodorovne
  };
  const series = (label: string, slug: string, data: Record<string, string[]>) => {
    for (const [code, formats] of Object.entries(data)) {
      const [kod, fin] = code.split('.');
      const c = byKod.get(kod)!;
      const povrch: Tile['povrch'] = fin === '1' ? 'mat' : 'lesk';
      for (const f of formats) {
        out.push({
          id: `pv-${slug}-${code.replace('.', '')}-${f.replace(/,/g, '')}`,
          kolekcia: `Primus Vitória Technical ${label} ${f.replace('x', ' × ')} ${povrch}`,
          nazov: `${code} ${c.nazov} – ${c.sk}`,
          farba: c.farba,
          format: mm(f),
          povrch,
          protismyk: false,
          poznamka: NOTE,
        });
      }
    }
  };
  series('hladký', 'plain', PRIMUS_PLAIN);
  series('fazeta (Bis)', 'bis', PRIMUS_BIS);
  series('vlnitý (Ondulado)', 'bumpy', PRIMUS_BUMPY);
  for (const c of PRIMUS_FLOOR) {
    const k = c.kod.toLowerCase();
    for (const povrch of ['mat', 'lesk'] as const)
      out.push({ id: `pv-floor-${k}-${povrch}`, kolekcia: `Primus Vitória Technical Floor 20 × 20 ${povrch}`, nazov: `${c.kod} ${c.nazov} – ${c.sk}`, farba: c.farba, format: [200, 200], povrch, protismyk: false, poznamka: 'dlažba pre ľahkú prevádzku – odtieň orientačný, overiť vzorkou' });
    out.push({ id: `pv-floor-${k}-as`, kolekcia: 'Primus Vitória Technical Floor 20 × 20 protišmyk (Antislip)', nazov: `${c.kod} AD ${c.nazov} Antislip – ${c.sk}`, farba: c.farba, format: [200, 200], povrch: 'štruktúra', protismyk: true, poznamka: 'protišmyková (Antislip) – triedu protišmyku overiť v technickom liste' });
  }
  return out;
}

/** CE.SI. kolekcie: typ (kolekcia + formát) → farby. */
function cesiTiles(): Tile[] {
  const out: Tile[] = [];
  const add = (kolekcia: string, slug: string, names: string[], format: [number, number], povrch: Tile['povrch'], protismyk: boolean, poznamka: string) => {
    for (const n of names) {
      out.push({
        id: `cesi-${slug}-${n.toLowerCase().replace('è', 'e')}`,
        kolekcia,
        nazov: `${cap(n)}${povrch === 'lesk' ? ' lesk' : ''}`,
        farba: CESI_HEX[n],
        format,
        povrch,
        protismyk,
        poznamka,
      });
    }
  };
  const CL_ALL: [string, string][] = [...words(CLASSICI_MATT).map((n): [string, string] => [n, 'mat']), ...words(CLASSICI_LUCIDI).map((n): [string, string] => [n, 'lesk'])];
  const both = (kolekcia: string, slug: string, format: [number, number], note = GLAZ) => {
    add(kolekcia, slug, CL_ALL.filter(([, t]) => t === 'mat').map(([n]) => n), format, 'mat', false, note);
    add(kolekcia, slug, CL_ALL.filter(([, t]) => t === 'lesk').map(([n]) => n), format, 'lesk', false, note);
  };
  const FMT = `${GLAZ}; dostupnosť farby v tomto formáte overiť (katalóg „formati e colori“)`;
  // I Classici – všetky formáty z katalógu (20 × 20 a 10 × 30 s pôvodnými id)
  both('CE.SI. I Classici 20 × 20', 'classici', [200, 200]);
  both('CE.SI. I Classici 10 × 30', 'classici-1030', [100, 300]);
  both('CE.SI. I Classici 5 × 5', 'classici-55', [50, 50], FMT);
  both('CE.SI. I Classici 10 × 10', 'classici-1010', [100, 100], FMT);
  both('CE.SI. I Classici 15 × 15', 'classici-1515', [150, 150], FMT);
  both('CE.SI. I Classici 5 × 20', 'classici-520', [200, 50], FMT);
  both('CE.SI. I Classici 10 × 20', 'classici-1020', [200, 100], FMT);
  both('CE.SI. I Classici 20 × 60', 'classici-2060', [600, 200], FMT);
  both('CE.SI. I Classici mozaika 5 × 5 (sieťka)', 'classici-m55', [50, 50], FMT);
  both('CE.SI. I Classici mozaika 2,5 × 2,5 (sieťka)', 'classici-m25', [25, 25], FMT);
  both('CE.SI. I Classici mozaika 3 × 10 (sieťka)', 'classici-m310', [100, 30], FMT);
  // 6x25 a Metro
  add('CE.SI. 6x25', '6x25', words('BIANCO QUARZO PERLA TORBA NERO COTONE PAPRIKA RUBINO MALVA POMPELMO COBALTO PIOGGIA POLVERE EDERA ALOE ANICE FELCE'), [60, 250], 'mat', false, GLAZ);
  add('CE.SI. 6x25', '6x25', words('TALCO LAVA NAVONA CURRY GRANATO TEA PETROLIO CACTUS'), [60, 250], 'lesk', false, GLAZ);
  const METRO_M = words('BIANCO NERO MALVA EDERA POLVERE');
  const METRO_L = words('TALCO PIOMBO LAVA NAVONA PETROLIO RAME GRANATO');
  add('CE.SI. Metro 7,5 × 15', 'metro', METRO_M, [150, 75], 'mat', false, GLAZ);
  add('CE.SI. Metro 7,5 × 15', 'metro', METRO_L, [150, 75], 'lesk', false, GLAZ);
  add('CE.SI. Metro 7,5 × 15 diamantato (fazeta)', 'metro-diam', METRO_M, [150, 75], 'mat', false, GLAZ);
  add('CE.SI. Metro 7,5 × 15 diamantato (fazeta)', 'metro-diam', METRO_L, [150, 75], 'lesk', false, GLAZ);
  add('CE.SI. Metro 7,5 × 7,5 diamantato (fazeta)', 'metro-diam75', METRO_M, [75, 75], 'mat', false, GLAZ);
  add('CE.SI. Metro 7,5 × 7,5 diamantato (fazeta)', 'metro-diam75', METRO_L, [75, 75], 'lesk', false, GLAZ);
  // I Tecnici (full body R10 A+B) – dostupnosť farieb podľa tabuľky Full Body 2023
  const T16 = [...words(TECNICI_20), ...words(TECNICI_10)];
  const T_FMT = `${R10}; dostupnosť farby v tomto formáte overiť`;
  add('CE.SI. I Tecnici 20 × 20', 'tecnici-20', words(TECNICI_20), [200, 200], 'mat', true, R10);
  add('CE.SI. I Tecnici 10 × 10', 'tecnici-10', T16, [100, 100], 'mat', true, R10);
  add('CE.SI. I Tecnici 15 × 15', 'tecnici-15', T16, [150, 150], 'mat', true, T_FMT);
  add('CE.SI. I Tecnici 6x25', 'tecnici-6x25', words('XENO CARBONIO NICKEL SODIO GRES RUGGINE'), [60, 250], 'mat', true, R10);
  add('CE.SI. I Tecnici mozaika 5 × 5 (sieťka)', 'tecnici-m55', T16, [50, 50], 'mat', true, R10);
  add('CE.SI. I Tecnici mozaika 2,5 × 2,5 (sieťka)', 'tecnici-m25', words('FLUORO XENO ALLUMINIO CARBONIO NICKEL SODIO GRES RUGGINE'), [25, 25], 'mat', true, R10);
  add('CE.SI. I Tecnici mozaika 3 × 10 (sieťka)', 'tecnici-m310', T16, [100, 30], 'mat', true, T_FMT);
  add('CE.SI. I Tecnici šesťuholník 5 × 5 (sieťka)', 'tecnici-esagono', T16, [50, 50], 'mat', true, `${T_FMT}; šesťuholníkový tvar (v 3D ako štvorcová mriežka)`);
  add('CE.SI. 10x10 Ottagono', 'ottagono', words('ALLUMINIO FLUORO SODIO NICKEL CARBONIO AGATA GIADA ZAFFIRO XENO GRES'), [100, 100], 'mat', true, `${R10}; s tozzetom 3,5 × 3,5`);
  add('CE.SI. Butterfly 2,5 × 5 (sieťka)', 'butterfly', words('ALLUMINIO FLUORO SODIO NICKEL CARBONIO AGATA GIADA ZAFFIRO GRES OTTONE'), [50, 25], 'mat', true, `${R10}; dekóry A–H z 2–3 farieb`);
  return out;
}
/** Typy obkladov (kolekcie) v poradí katalógu. */
export const tileTypes = (): string[] => [...new Set(tiles.map((t) => t.kolekcia))];
const TRIEDA = 'protišmyková verzia – triedu (R10/R11) overiť v katalógu';

export const tiles: Tile[] = [
  // ── variant A (rendery architektky) ──
  { id: 'a-salvia-200', kolekcia: 'Variant A', nazov: 'Šalviová 200 × 200', farba: '#B7C4B0', format: [200, 200], povrch: 'lesk', protismyk: false, poznamka: 'podľa renderov' },
  { id: 'a-bez-1200', kolekcia: 'Variant A', nazov: 'Béžová 1200 × 600', farba: '#D8CCBA', format: [1200, 600], povrch: 'mat', protismyk: false, poznamka: 'podľa renderov' },
  { id: 'a-podlaha-1200', kolekcia: 'Variant A', nazov: 'Svetlá podlahová 1200 × 600', farba: '#D6CFC3', format: [1200, 600], povrch: 'mat', protismyk: false, poznamka: 'podľa renderov' },
  { id: 'a-podlaha-sprcha', kolekcia: 'Variant A', nazov: 'Svetlá podlahová 1200 × 600 – protišmyk', farba: '#D3CBBE', format: [1200, 600], povrch: 'štruktúra', protismyk: true, poznamka: TRIEDA },
  // ── CE.SI. I Colori ──
  { id: 'cesi-salvia', kolekcia: 'CE.SI. I Colori', nazov: 'zelenkastá', farba: '#AEBBA5', format: [200, 200], povrch: 'mat', protismyk: false, poznamka: OVERIT },
  { id: 'cesi-terakota', kolekcia: 'CE.SI. I Colori', nazov: 'terakotová', farba: '#B5654A', format: [200, 200], povrch: 'mat', protismyk: false, poznamka: OVERIT },
  { id: 'cesi-piesok', kolekcia: 'CE.SI. I Colori', nazov: 'piesková', farba: '#D9C7A8', format: [200, 200], povrch: 'mat', protismyk: false, poznamka: OVERIT },
  { id: 'cesi-modra', kolekcia: 'CE.SI. I Colori', nazov: 'sivomodrá', farba: '#8FA2AD', format: [200, 200], povrch: 'mat', protismyk: false, poznamka: OVERIT },
  { id: 'cesi-salvia-ps', kolekcia: 'CE.SI. I Colori', nazov: 'zelenkastá – protišmyk', farba: '#A9B6A0', format: [200, 200], povrch: 'štruktúra', protismyk: true, poznamka: TRIEDA },
  // ── CE.SI. Full Body ──
  { id: 'fb-greige', kolekcia: 'CE.SI. Full Body', nazov: 'greige', farba: '#BDB3A6', format: [600, 600], povrch: 'mat', protismyk: false, poznamka: OVERIT },
  { id: 'fb-antracit', kolekcia: 'CE.SI. Full Body', nazov: 'antracit', farba: '#4E4E4C', format: [600, 600], povrch: 'mat', protismyk: false, poznamka: OVERIT },
  { id: 'fb-greige-ps', kolekcia: 'CE.SI. Full Body', nazov: 'greige – protišmyk', farba: '#B8AEA1', format: [300, 300], povrch: 'štruktúra', protismyk: true, poznamka: TRIEDA },
  { id: 'fb-antracit-ps', kolekcia: 'CE.SI. Full Body', nazov: 'antracit – protišmyk', farba: '#4A4A48', format: [300, 300], povrch: 'štruktúra', protismyk: true, poznamka: TRIEDA },
  // ── Metro ──
  { id: 'metro-biela', kolekcia: 'Metro', nazov: 'biela lesk', farba: '#F2F1EC', format: [200, 100], povrch: 'lesk', protismyk: false, poznamka: OVERIT },
  { id: 'metro-olivova', kolekcia: 'Metro', nazov: 'olivová lesk', farba: '#8F9466', format: [200, 100], povrch: 'lesk', protismyk: false, poznamka: OVERIT },
  { id: 'metro-cervena', kolekcia: 'Metro', nazov: 'tehlová lesk', farba: '#A55442', format: [200, 100], povrch: 'lesk', protismyk: false, poznamka: OVERIT },
  ...cesiTiles(),
  ...primusTiles(),
];

/** Dekory nábytku a čalúnenie. */
export const decors: Decor[] = [
  { id: 'hickory', nazov: 'H3730 ST10 Hickory prírodný', farba: '#C9A273', drsnost: 0.6, poznamka: 'projekt interiéru', znacka: 'Egger', kategoria: 'Drevo', odtien: 'Prírodná', pouzitie: ['Dosky (DTD)', 'Lamináty (HPL)', 'Kompaktné dosky', 'Pracovné dosky'] },
  { id: 'cashmere', nazov: 'K5981 Cashmere', farba: '#D6CCBD', drsnost: 0.7, poznamka: 'projekt interiéru', znacka: 'Kronospan', kategoria: 'Jednofarebné' },
  { id: 'ceramic-red', nazov: 'K098 Ceramic Red', farba: '#A24E36', drsnost: 0.65, poznamka: 'projekt interiéru', znacka: 'Kronospan', kategoria: 'Jednofarebné' },
  { id: 'dub-svetly', nazov: 'Dub svetlý', farba: '#D5B88E', drsnost: 0.6, poznamka: OVERIT },
  { id: 'orech', nazov: 'Orech', farba: '#7A5638', drsnost: 0.6, poznamka: OVERIT },
  { id: 'biela-mat', nazov: 'Biela mat', farba: '#F1F0EB', drsnost: 0.8 },
  { id: 'olivova', nazov: 'Olivová mat', farba: '#7F8655', drsnost: 0.75, poznamka: OVERIT },
  { id: 'antracit', nazov: 'Antracit mat', farba: '#3F4042', drsnost: 0.7 },
  // čalúnenie
  { id: 'latka-olivova', nazov: 'Látka olivová', farba: '#6F7A41', drsnost: 0.95, poznamka: 'podľa renderov' },
  { id: 'latka-piesok', nazov: 'Látka piesková', farba: '#C9C0B0', drsnost: 0.95 },
  { id: 'latka-siva', nazov: 'Látka sivá', farba: '#6A6B6D', drsnost: 0.95 },
  { id: 'latka-terakota', nazov: 'Látka terakotová', farba: '#A85B42', drsnost: 0.95 },
  // látky gaučov z Bonami (farba z produktovej fotky) – iba pre zvolený model gauča
  ...sofaColourDecors.map(
    (d): Decor => ({
      id: d.id,
      nazov: d.nazov,
      farba: d.farba,
      drsnost: 0.95,
      poznamka: 'farba z fotky produktu – overiť vzorkou',
      znacka: d.znacka,
      kategoria: 'Látka',
      links: { vyrobca: `${d.znacka} (Bonami)`, vyrobcaUrl: 'https://www.bonami.cz/', detailUrl: d.url },
    }),
  ),
  // Kronospan (Express program CZ) – kódy, ktoré už sú v projekte (K098, K5981), sa neopakujú
  ...kronospan
    .filter((k) => !['K098', 'K5981'].includes(k.kod))
    .map(
      (k): Decor => ({
        id: `kro-${k.kod.toLowerCase()}`,
        typ: `Kronospan – ${k.typ}`,
        nazov: `${k.kod} ${k.nazov}`,
        farba: k.farba,
        drsnost: k.typ === 'Kov' ? 0.35 : 0.65,
        poznamka: `odtieň orientačný (podľa názvu) · ${k.dostupne}`,
        znacka: 'Kronospan',
        kategoria: k.typ,
        pouzitie: kronospanUse(k.dostupne),
      }),
    ),
  // Egger (Kolekcia 26+) – H3730 ST10 Hickory už je v projekte (`hickory`)
  ...egger
    .filter((e) => e.kod !== 'H3730 ST10')
    .map(
      (e): Decor => ({
        id: `egg-${e.kod.toLowerCase().replace(/\s+/g, '-')}`,
        typ: `Egger – ${e.typ}`,
        nazov: `${e.kod} ${e.nazov}`,
        farba: e.farba,
        drsnost: e.typ === 'Kov' ? 0.35 : / PG$/.test(e.kod) ? 0.15 : 0.65,
        poznamka: `odtieň orientačný${e.novinka ? ' · novinka 26+' : ''} · ${e.dostupne.join(', ')}`,
        znacka: 'Egger',
        kategoria: e.typ,
        odtien: e.odtien || undefined,
        pouzitie: e.dostupne,
      }),
    ),
  // jedálenský kút: stôl Arlo (TeakPeak) a stoličky Ironica (TON) – len pre stôl a stoličky
  ...ARLO_DECORS,
  ...IRONICA_DECORS,
  ...NORMA_DECORS,
  ...KRYLBO_DECORS,
  ...CURTAIN_DECORS,
].map((d) => ({
  ...d,
  typ: d.typ ?? (d.id.startsWith('latka') ? 'Látky' : d.poznamka === 'projekt interiéru' ? 'Projekt interiéru' : 'Ostatné'),
  znacka: d.znacka ?? (d.id.startsWith('latka') ? 'Látky (čalúnenie)' : 'Bez značky (orientačné)'),
}));

/** Farby stien a stropov (interiérové maľby) – odtiene orientačné. */
export type Paint = {
  id: string;
  nazov: string;
  farba: string;
  /** kód farby (napr. PANTONE) */
  kod?: string;
  links?: import('./odkazy').DecorLinks;
};
export const paints: Paint[] = [
  { id: 'biela', nazov: 'Biela', farba: '#F7F7F3' },
  { id: 'lomena-biela', nazov: 'Lomená biela', farba: '#EFECE3' },
  // PANTONE farba roka 2026; farba odčítaná zo vzorky na pantone.com (RGB 240, 239, 235) – na stenu namiešať podľa vzorkovníka
  {
    id: 'cloud-dancer',
    nazov: 'Cloud Dancer (PANTONE 11-4201)',
    farba: '#F0EFEB',
    kod: 'PANTONE 11-4201 TCX',
    links: { kod: 'PANTONE 11-4201 TCX', vyrobca: 'Pantone', vyrobcaUrl: 'https://www.pantone.com/', detailUrl: 'https://www.pantone.com/color-finder/11-4201-TCX' },
  },
  { id: 'kasmir', nazov: 'Kašmírová (ako K5981 Cashmere)', farba: '#DDD3C4' },
  { id: 'piesok', nazov: 'Piesková', farba: '#D9CBB2' },
  { id: 'svetlosiva', nazov: 'Svetlosivá', farba: '#D6D6D2' },
  { id: 'salvia', nazov: 'Šalviová', farba: '#B9C3AE' },
  { id: 'olivova', nazov: 'Olivová', farba: '#9A9C74' },
  { id: 'sivomodra', nazov: 'Sivomodrá', farba: '#A9B5BC' },
  { id: 'terakota', nazov: 'Terakotová', farba: '#C08466' },
  { id: 'antracit', nazov: 'Antracit', farba: '#55585A' },
];

const podlaId = <T extends { id: string }>(co: () => readonly T[]) => {
  let m: Map<string, T> | undefined;
  return (id: string): T | undefined => (m ??= new Map(co().map((x) => [x.id, x] as const).reverse())).get(id);
};
export const tileById = podlaId(() => tiles);
export const paintById = (id: string) => paints.find((p) => p.id === id);
export const decorById = podlaId(() => decors);
