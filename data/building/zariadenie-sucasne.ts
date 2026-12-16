import type { Fixture, FixturePart, MaterialId } from '../../src/types/model';

/*
 * Zariadenie súčasného stavu podľa fotiek (12/2026). Rozmery sú odhad z fotiek
 * a bežných rozmerov nábytku, pokiaľ v `note` nie je uvedené „merané".
 * Súradnice v mm v rovnakej sústave ako steny (byt-3kk.ts).
 */

const p = (x: number, y: number, w: number, d: number, z: number, h: number, mat: MaterialId): FixturePart => ({
  x, y, w, d, z, h, mat,
});

const CURRENT: Fixture['states'] = ['current', 'demolition'];

/** Spodná kuchynská skrinka: sokel, korpus vysoký lesk, dubová doska. */
function baseRun(x: number, y: number, w: number, d: number): FixturePart[] {
  return [
    p(x + 40, y + 40, w - 80, d - 80, 0, 120, 'black'),
    p(x, y, w, d, 120, 740, 'white-gloss'),
    p(x, y, w, d, 860, 40, 'oak'),
  ];
}

const kitchen: Fixture = {
  id: 'f-kuchyna',
  label: 'Kuchynská linka (tvar L)',
  kind: 'kitchen',
  states: CURRENT,
  note: 'biela vysoký lesk, dubová doska, sivé sklo za linkou – podľa fotiek; pôdorys linky podľa DPS',
  parts: [
    // beh pri stene k izbe po polopriečku (DPS: hĺbka 600, dĺžka 4340)
    ...baseRun(390, 5308, 4340, 600),
    p(1500, 5410, 600, 520, 901, 6, 'black'), // varná doska
    p(1500, 5908, 600, 10, 140, 580, 'black'), // čelo rúry
    // beh pod oknom (drez)
    ...baseRun(390, 5908, 600, 1382),
    p(510, 6400, 450, 500, 901, 6, 'black'), // granitový drez
    // sklo za linkou
    p(390, 5308, 4340, 8, 900, 600, 'glass-grey'),
    p(390, 5308, 8, 1982, 900, 340, 'glass-grey'),
  ],
};

const dining: Fixture[] = [
  {
    id: 'f-stol',
    label: 'Jedálenský stôl',
    kind: 'furniture',
    states: CURRENT,
    parts: [
      p(5300, 6600, 1200, 800, 720, 30, 'white-matte'),
      p(5340, 6640, 50, 50, 0, 720, 'white-matte'),
      p(6410, 6640, 50, 50, 0, 720, 'white-matte'),
      p(5340, 7310, 50, 50, 0, 720, 'white-matte'),
      p(6410, 7310, 50, 50, 0, 720, 'white-matte'),
    ],
  },
  ...[5450, 6050].map((x, i) => chair(`f-stolicka-${i + 1}`, x, 6150, 'south')),
  ...[5450, 6050].map((x, i) => chair(`f-stolicka-${i + 3}`, x, 7450, 'north')),
];

/** Stolička s koženým sedákom a chrómovou podnožou. */
function chair(id: string, x: number, y: number, facing: 'north' | 'south'): Fixture {
  const backY = facing === 'south' ? y : y + 440;
  return {
    id,
    label: 'Stolička (koža, chróm)',
    kind: 'furniture',
    states: CURRENT,
    parts: [
      p(x, y, 450, 480, 430, 40, 'leather-green'),
      p(x, backY, 450, 40, 470, 420, 'leather-green'),
      p(x + 20, y + 20, 20, 440, 0, 430, 'chrome'),
      p(x + 410, y + 20, 20, 440, 0, 430, 'chrome'),
    ],
  };
}

const living: Fixture[] = [
  {
    id: 'f-sedacka',
    label: 'Rohová sedačka',
    kind: 'furniture',
    states: CURRENT,
    note: 'sivá látková rohová sedačka s ležadlom pri oknách',
    parts: [
      p(4900, 7950, 880, 2300, 0, 430, 'sofa-grey'), // sedák
      p(5780, 9370, 640, 880, 0, 430, 'sofa-grey'), // ležadlo
      p(4900, 8130, 190, 2120, 430, 380, 'sofa-grey'), // operadlo pri balkóne
      p(5090, 10060, 690, 190, 430, 380, 'sofa-grey'), // operadlo pri oknách
      p(4900, 7950, 880, 180, 430, 200, 'sofa-grey'), // opierka
    ],
  },
  { id: 'f-koberec', label: 'Pruhovaný koberec', kind: 'textile', states: CURRENT, parts: [p(6430, 7950, 1170, 2150, 0, 8, 'rug-dark')] },
  {
    id: 'f-tv',
    label: 'TV skrinka a televízor',
    kind: 'furniture',
    states: CURRENT,
    parts: [
      p(7921, 7300, 420, 1800, 120, 520, 'white-matte'),
      p(8100, 7600, 50, 1230, 690, 720, 'black'), // TV 55"
      p(8000, 7740, 110, 950, 640, 60, 'black'), // soundbar
    ],
  },
  {
    id: 'f-pracovny-stol',
    label: 'Pracovný stôl',
    kind: 'furniture',
    states: CURRENT,
    parts: [
      p(6950, 10073, 1391, 700, 720, 25, 'white-matte'),
      p(7050, 10200, 60, 450, 0, 720, 'white-matte'),
      p(8180, 10200, 60, 450, 0, 720, 'white-matte'),
      p(7700, 10480, 560, 30, 900, 330, 'black'), // monitor
    ],
  },
];

const radiators: Fixture[] = [
  {
    id: 'f-radiator-rohove-okno',
    label: 'Nízky radiátor pod rohovým oknom',
    kind: 'radiator',
    states: ['current', 'demolition', 'new'],
    note: 'hĺbka ~150 mm a odstup od rohu ~900 mm merané; výška ~300 mm (pod parapetom 300)',
    parts: [p(4350, 10625, 900, 130, 60, 230, 'radiator')],
  },
  {
    id: 'f-radiator-kuchyna',
    label: 'Radiátor pri balkónových dverách kuchyne',
    kind: 'radiator',
    states: ['current', 'demolition', 'new'],
    parts: [p(2950, 7652, 1000, 105, 130, 600, 'radiator')],
  },
  {
    id: 'f-radiator-okno-stol',
    label: 'Radiátor pod oknom pri stole',
    kind: 'radiator',
    states: ['current', 'demolition', 'new'],
    parts: [p(6965, 10668, 900, 105, 130, 560, 'radiator')],
  },
  {
    id: 'f-radiator-izba',
    label: 'Radiátor pod oknom v izbe',
    kind: 'radiator',
    states: ['current', 'demolition', 'new'],
    parts: [p(390, 2258, 105, 1000, 130, 600, 'radiator')],
  },
];

const steps: Fixture[] = [
  {
    id: 'f-schod-kuchyna',
    label: 'Schod k balkónovým dverám (kuchyňa)',
    kind: 'step',
    states: CURRENT,
    note: 'DPS: 1 × 125/250, drevený nášľap podľa fotky; v novom stave ho nahrádza pódium spálne',
    parts: [p(1485, 7507, 1000, 250, 0, 125, 'brown-wood')],
  },
  {
    id: 'f-schod-obyvacka',
    label: 'Schod k balkónovým dverám (obývačka)',
    kind: 'step',
    // ostáva aj v novom stave – nebúra sa, je zabudovaný v sedacom parapete (detail M 1:30 ho kreslí prerušovane pod parapetom)
    states: ['current', 'demolition', 'new'],
    note: 'DPS: 1 × 125/250; nebúra sa – v novom stave je vnútri sedacieho parapetu',
    parts: [p(4190, 8393, 250, 880, 0, 125, 'brown-wood')],
  },
];

/**
 * Balkón J02-C06.05 (DPS 2NP M 1:50): svetlá plocha 3390 × 1590, podlaha +3,170 = +170 nad podlahou bytu,
 * spád 2 % od domu; zábradlie po dlhej strane a na konci, doska presahuje zábradlie ~370 (čelo dosky K.152).
 * Pred oboma balkónovými dverami vonku schod 1 × 125/250 (k prahu +300).
 */
export const BALCONY = { x0: 385, x1: 3775, y0: 8174, y1: 8174 + 1590, level: 170, rail: 1000, edge: 370 } as const;

function balconyParts(): FixturePart[] {
  const { x0, x1, y0, y1, level, edge } = BALCONY;
  const out: FixturePart[] = [
    // nosná doska s dlažbou (vrch +170), čelo dosky presahuje za zábradlie
    p(x0 - edge, y0, x1 - x0 + edge, y1 - y0 + edge, 0, level, 'worktop-grey'),
  ];
  return out;
}

/** Oceľové zábradlie balkóna: madlo, spodný pás, tyčová výplň á 120, stĺpiky. */
function railingParts(): FixturePart[] {
  const { x0, x1, y0, y1, level, rail } = BALCONY;
  const R = 30; // profil zábradlia
  const top = level + rail;
  const out: FixturePart[] = [
    // madlo a spodné vodorovné prvky zábradlia (dlhá strana + koniec)
    p(x0, y1 - R, x1 - x0, R, top - 40, 40, 'black'),
    p(x0, y0, R, y1 - y0, top - 40, 40, 'black'),
    p(x0, y1 - R, x1 - x0, R, level + 100, 20, 'black'),
    p(x0, y0, R, y1 - y0, level + 100, 20, 'black'),
  ];
  // stĺpiky a priečle (výplň svislými tyčami á ~120)
  for (let x = x0; x < x1 - 20; x += 120) out.push({ ...p(x, y1 - R + 10, 15, 15, level + 120, rail - 160, 'black'), noDims: true });
  for (let y = y0 + 60; y < y1 - R; y += 120) out.push({ ...p(x0 + 8, y, 15, 15, level + 120, rail - 160, 'black'), noDims: true });
  for (const x of [x0, x0 + 1130, x0 + 2260, x1 - 50]) out.push(p(x, y1 - 50, 50, 50, level, rail, 'black'));
  out.push(p(x0, y0 + 600, 50, 50, level, rail, 'black'));
  return out;
}

const balcony: Fixture[] = [
  {
    id: 'f-balkon',
    label: 'Balkón (J02-C06.05)',
    kind: 'step',
    states: ['current', 'demolition', 'new'],
    note: 'DPS 2NP: 3390 × 1590, podlaha +170 nad bytom (+3,170), spád 2 %; zábradlie výšky 1000 – typ a výplň podľa skutočnosti overiť; dlažba orientačne sivá',
    parts: balconyParts(),
  },
  {
    id: 'f-balkon-zabradlie',
    label: 'Zábradlie balkóna (výška 1000)',
    kind: 'furniture',
    states: ['current', 'demolition', 'new'],
    note: 'DPS 2NP: zábradlie Z.09 po dlhej strane a na konci balkóna; typ a výplň overiť na mieste (model: oceľ, tyče á 120)',
    parts: railingParts(),
  },
  {
    id: 'f-balkon-schody',
    label: 'Vonkajšie schody pred balkónovými dverami',
    kind: 'step',
    states: ['current', 'demolition', 'new'],
    note: 'DPS: 1 × 125/250 pred dverami zo spálne aj z obývačky (k prahu +300)',
    parts: [p(1485, BALCONY.y0, 1000, 250, BALCONY.level, 125, 'worktop-grey'), p(BALCONY.x1 - 250, 8393, 250, 880, BALCONY.level, 125, 'worktop-grey')],
  },
];

const textiles: Fixture[] = [
  {
    id: 'f-zaclony',
    label: 'Stropná koľajnica a závesy',
    kind: 'textile',
    states: CURRENT,
    parts: [
      p(4250, 10640, 4031, 40, 2600, 30, 'white-matte'),
      p(6000, 10560, 750, 120, 0, 2590, 'curtain'),
      p(7920, 10560, 400, 120, 760, 1830, 'curtain'), // nad pracovným stolom
      p(4240, 9380, 120, 650, 0, 2590, 'curtain'),
    ],
  },
  {
    id: 'f-svietidlo',
    label: 'Závesné svietidlo so žiarovkou',
    kind: 'light',
    states: CURRENT,
    parts: [
      p(6180, 7990, 140, 140, 2600, 65, 'black'),
      p(6245, 8055, 10, 10, 2120, 480, 'black'),
      p(6190, 8000, 120, 120, 2000, 120, 'bulb'),
    ],
  },
  {
    id: 'f-fabion',
    label: 'Stropná lišta (fabión) v obývačke',
    kind: 'textile',
    states: CURRENT,
    parts: [
      p(4190, 10713, 4151, 60, 2605, 60, 'white-matte'),
      p(8281, 5308, 60, 5405, 2605, 60, 'white-matte'),
      p(4190, 7757, 60, 2956, 2605, 60, 'white-matte'),
    ],
  },
];

const hallExisting: Fixture = {
  id: 'f-skrina-vstup',
  label: 'Stávajúca vstavaná skriňa pri vstupe',
  kind: 'furniture',
  states: ['current', 'demolition', 'new'],
  note: 'projekt interiéru: „stávající skříň" ostáva; pôdorys zariadenia M 1:50: od steny chodby, dĺžka 2530, hĺbka 500 – vstupné dvere sa otvoria o 90° tesne pred jej koncom',
  parts: [p(4876, 272, 2530, 500, 0, 2400, 'white-matte')],
};

const bathroomCurrent: Fixture = {
  id: 'f-kupelna-povodna',
  label: 'Pôvodná vaňa, umývadlo a WC',
  kind: 'sanitary',
  states: CURRENT,
  note: 'poloha a rozmery z DPS 2NP; búra sa celé',
  parts: [
    p(6560, 4412, 1668, 720, 0, 560, 'white-gloss'), // vaňa (k predstene)
    p(7800, 3640, 428, 580, 800, 150, 'white-gloss'), // umývadlo
    p(7760, 2940, 468, 340, 0, 400, 'white-gloss'), // WC
  ],
};

export const fixturesCurrent: Fixture[] = [hallExisting, bathroomCurrent, kitchen, ...dining, ...living, ...radiators, ...steps, ...textiles];
/** Balkón je vo všetkých stavoch (existujúca konštrukcia). */
export const fixturesBalcony: Fixture[] = balcony;
