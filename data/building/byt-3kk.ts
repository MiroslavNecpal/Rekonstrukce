import { electro } from './elektro';
import type { Building, ElementStatus, Opening, OpeningKind, Wall } from '../../src/types/model';
import { fixturesBalcony, fixturesCurrent } from './zariadenie-sucasne';
import { fixturesNew } from './zariadenie-nove';

/*
 * Byt C06 (3kk) – súčasné steny digitalizované z vektorov výkresu DPS
 * „Pôdorys 2NP" (M 1:50), nový stav podľa projektu interiéru 06/2026.
 * Nový návrh stojí na rovnakých (existujúcich) stenách ako súčasný stav;
 * nové priečky sú napojené na líca existujúcich stien.
 *
 * Počiatok [0, 0]: os X doprava (na východ), os Y hore v pôdoryse (k obývačke).
 * Súradnice = CAD vektory DPS po transformácii X = x − 5405, Y = y + 15565
 * (x, y v mm mierky 1:50), zaokrúhlené na 1 mm.
 *
 * Stavy:
 * - existing: steny rezané vo výkrese DPS,
 * - demolished: búra sa podľa projektu interiéru (polopriečka, dvojkrídlové dvere,
 *   stena kúpeľňa/komora, pôvodná inštalačná predstena),
 * - new: nové priečky a predsteny (Ytong 100, SDK).
 */

const OVERIT = 'výška predpokladaná – overiť na mieste';
const DPS = 'poloha z DPS 2NP; výška a parapet podľa DPS, potvrdené fotkou';

/** Stena ako obdĺžnik [x0, y0] – [x1, y1]; os ide po dlhšej strane. */
function rect(
  id: string,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  status: ElementStatus,
  extra: Partial<Wall> = {},
): Wall {
  const w = x1 - x0;
  const h = y1 - y0;
  if (w >= h) {
    const cy = (y0 + y1) / 2;
    return { id, start: { x: x0, y: cy }, end: { x: x1, y: cy }, thickness: h, status, ...extra };
  }
  const cx = (x0 + x1) / 2;
  return { id, start: { x: cx, y: y0 }, end: { x: cx, y: y1 }, thickness: w, status, ...extra };
}

/** Otvor zadaný absolútnymi súradnicami pozdĺž osi steny (x pri vodorovnej, y pri zvislej). */
function hole(
  id: string,
  wall: Wall,
  from: number,
  to: number,
  kind: OpeningKind,
  status: ElementStatus,
  dims: Omit<Opening, 'id' | 'wallId' | 'kind' | 'offset' | 'width' | 'status'>,
): Opening {
  const horizontal = wall.start.y === wall.end.y;
  const start = horizontal ? wall.start.x : wall.start.y;
  return { id, wallId: wall.id, kind, offset: from - start, width: to - from, status, ...dims };
}

// Výšky podľa DPS (šírka/výška(parapet)) a fotiek: hlavy okien sú na +2400.
const WINDOW = { sill: 900, height: 1500, note: DPS };
/** nízke francúzske okno / balkónové dvere: rám od +300, pred nimi schod 125/250 */
const LOW_GLAZING = { sill: 300, height: 2100, note: DPS };
const KITCHEN_WINDOW = { sill: 1250, height: 750, note: DPS };
const BALCONY_DOOR = LOW_GLAZING;
const DOOR = { sill: 0, height: 1970 };
const ENTRY_DOOR = { sill: 0, height: 1970, note: OVERIT };

// ── Obvodové steny (DPS) ────────────────────────────────────────────────────
const wBottom = rect('w-vstup', 4586, -18, 8590, 272, 'existing', { material: 'obvodová stena' });
const wEast = rect('w-vychod', 8341, 272, 8590, 10773, 'existing', { material: 'obvodová stena' });
const wTop = rect('w-obyvacka-okna', 3775, 10773, 8590, 11188, 'existing', { material: 'obvodová stena' });
const wLoggia = rect('w-lodzia', 3775, 7757, 4190, 10773, 'existing', { material: 'obvodová stena' });
const wBedTop = rect('w-spalna-lodzia', -24, 7757, 3775, 8174, 'existing', { material: 'obvodová stena' });
const wWestBed = rect('w-spalna-zapad', -24, 5308, 390, 7757, 'existing', { material: 'obvodová stena' });
const wWestRoom = rect('w-izba-zapad', -24, 1959, 390, 5308, 'existing', { material: 'obvodová stena' });
const wRoomSouth = rect('w-izba-juh', -24, 1669, 4586, 1959, 'existing', { material: 'stena k susednému bytu' });
const wHallWest = rect('w-predsien-zapad', 4586, 272, 4876, 1959, 'existing', { material: 'stena k susednému bytu' });

// ── Vnútorné existujúce steny (DPS) ─────────────────────────────────────────
const wPier = rect('w-pilier-sachta', 390, 4512, 992, 5102, 'existing', {
  note: 'murovaný pilier so šachtou (komín / rozvody)',
});
const wRoomNorth = rect('w-izba-spalna', 390, 5102, 4730, 5308, 'existing');
const wHallRoom = rect('w-predsien-izba', 4730, 1959, 4876, 5308, 'existing');
const wHallRoomThick = rect('w-izba-zosilnenie', 4645, 3039, 4730, 5102, 'existing', {
  note: 'zosilnenie steny v DPS (inštalácie)',
});
const wBathWest = rect('w-kupelna-predsien', 6376, 2298, 6520, 5162, 'existing');
const wNicheWest = rect('w-komora-zapad', 6376, 1714, 6546, 2298, 'existing', { note: 'stena výklenku (komory) pri kúpeľni' });
const wBathKitchen = rect('w-kupelna-kuchyna', 6376, 5162, 8341, 5308, 'existing');
const wShaft = rect('w-sachta', 7911, 1675, 8341, 2789, 'existing', { note: 'inštalačná šachta' });

// ── Búra sa (projekt interiéru 06/2026) ─────────────────────────────────────
const wOldHall = rect('w-predsien-obyvacka', 4876, 4537, 6376, 4709, 'demolished', {
  note: 'zárubne dvojkrídlových dverí medzi predsieňou a obývačkou',
});
const wHalfWall = rect('w-polopriecka', 4730, 5308, 4876, 5957, 'demolished', {
  note: 'polopriečka pri kuchyni – „demolice polopříčky"; výška overiť',
});
const wOldBathWc = rect('w-kupelna-komora', 6520, 2298, 7911, 2444, 'demolished', {
  note: 'stena medzi kúpeľňou a výklenkom – nahrádza ju nová stena WC',
});
const wOldLining = rect('w-kupelna-predstena-povodna', 8228, 2789, 8341, 5162, 'demolished', {
  material: 'pôvodná inštalačná predstena',
});

// ── Nové priečky a predsteny (napojené na líca stien DPS) ───────────────────
const wWcFront = rect('w-wc-predsien', 6546, 1714, 7911, 1814, 'new', {
  material: 'Ytong 100 so skrytou zárubňou',
});
const wWcBath = rect('w-wc-kupelna', 6520, 2714, 7911, 2814, 'new', { material: 'Ytong 100' });
const wWcBathShaft = rect('w-wc-kupelna-sachta', 7911, 2789, 8341, 2814, 'new', {
  material: 'Ytong 100 – doplnenie nad šachtou',
  note: 'uzatvára kúpeľňu po líce šachty',
});
const wWcInstall = rect('w-wc-predstena', 7761, 1814, 7911, 2714, 'new', {
  height: 1200,
  material: 'SDK inštalačná predstena 150',
  note: 'výška predsteny 1200 mm podľa výkresu',
});
const wBathInstall = rect('w-kupelna-predstena', 8241, 2814, 8341, 3110, 'new', {
  height: 1000,
  material: 'SDK predstena',
  note: 'výška 1000 mm podľa výkresu',
});
const wBathNiche = rect('w-kupelna-nika', 8241, 3110, 8341, 3720, 'new', {
  material: 'SDK predstena s batériou v sprche',
  note: 'po strop, obklad 200 × 200 po strop (pohľad B); výklenok s policami je vedľa pri stene WC nad nízkou predstenou',
});
const wBathInstall2 = rect('w-kupelna-predstena-2', 8241, 3720, 8341, 4620, 'new', {
  height: 1000,
  material: 'SDK predstena',
  note: 'výška 1000 mm podľa výkresu',
});
const wKitchen = rect('w-kuchyna-predsien', 4876, 5208, 6376, 5308, 'new', {
  material: 'Ytong 100 so skrytou zárubňou 800',
});
const wBedDoor = rect('w-spalna-dvere', 4115, 6807, 4190, 7757, 'new', {
  material: 'zárubňa v nábytkovej stene',
  note: 'zvyšok deliacej steny spálne tvorí nábytok',
});

const walls: Wall[] = [
  wBottom,
  wEast,
  wTop,
  wLoggia,
  wBedTop,
  wWestBed,
  wWestRoom,
  wRoomSouth,
  wHallWest,
  wPier,
  wRoomNorth,
  wHallRoom,
  wHallRoomThick,
  wBathWest,
  wNicheWest,
  wBathKitchen,
  wShaft,
  wOldHall,
  wHalfWall,
  wOldBathWc,
  wOldLining,
  wWcFront,
  wWcBath,
  wWcBathShaft,
  wWcInstall,
  wBathInstall,
  wBathNiche,
  wBathInstall2,
  wKitchen,
  wBedDoor,
];

const openings: Opening[] = [
  // okná a balkónové dvere (DPS)
  hole('o-izba-okno', wWestRoom, 2008, 3508, 'window', 'existing', WINDOW),
  hole('o-spalna-okno', wWestBed, 5342, 7242, 'window', 'existing', KITCHEN_WINDOW),
  hole('o-spalna-lodzia', wBedTop, 1201, 2770, 'balcony-door', 'existing', BALCONY_DOOR),
  hole('o-obyvacka-lodzia', wLoggia, 8358, 9307, 'balcony-door', 'existing', BALCONY_DOOR),
  hole('o-rohove-okno-bok', wLoggia, 9980, 10773, 'window', 'existing', LOW_GLAZING),
  hole('o-rohove-okno-celo', wTop, 3775, 5025, 'window', 'existing', LOW_GLAZING),
  hole('o-obyvacka-okno-1', wTop, 5025, 6000, 'window', 'existing', LOW_GLAZING),
  hole('o-obyvacka-okno-2', wTop, 6950, 7919, 'window', 'existing', WINDOW),
  // dvere – existujúce (DPS)
  // smer otvárania: oblúky krídel v pôdoryse zariadenia M 1:50 a v detaile Kúpeľňa M 1:30
  hole('o-vstup', wEast, 338, 1324, 'door', 'existing', {
    ...ENTRY_DOOR,
    label: 'Vstupné dvere',
    swing: { hinge: 'start', toward: 'x-' },
    frame: 'classic',
    leaf: 'anthracite',
  }),
  hole('o-izba-dvere', wHallRoom, 2088, 2988, 'door', 'existing', { ...DOOR, label: 'Dvere do izby', swing: { hinge: 'start', toward: 'x-' }, frame: 'classic', leaf: 'white' }),
  hole('o-kupelna-dvere-povodne', wBathWest, 3274, 4074, 'door', 'demolished', {
    ...DOOR,
    note: 'pôvodné dvere do kúpeľne – otvor sa zamuruje, nové dvere sú posunuté',
  }),
  hole('o-predsien-obyvacka', wOldHall, 4979, 6281, 'door', 'demolished', { ...DOOR, note: 'dvojkrídlové dvere' }),
  // dvere – nové (projekt interiéru)
  hole('o-kupelna-dvere', wBathWest, 3662, 4462, 'door', 'new', {
    ...DOOR,
    note: 'dvere zabudované v skrini na chodbe (detail Skříň předsíň M 1:30): krídlo v rovine čiel skrine, dekor Hickory, pánty pri module 780, otvára sa smerom do kúpeľne; poloha otvoru podľa výkresu Kúpeľňa M 1:30: 700 + 800 + 860',
    label: 'Dvere do kúpeľne (v skrini)',
    swing: { hinge: 'start', toward: 'x+' },
    frame: 'hidden',
    leaf: 'hickory',
    leafPlane: 5901,
    leafHeight: 2100,
  }),
  hole('o-wc-dvere', wWcFront, 6646, 7346, 'door', 'new', {
    ...DOOR,
    note: 'skrytá zárubňa 700, 100 od steny WC, pánty pri predstene, otvára sa do chodby (pôdorys M 1:50)',
    label: 'Dvere do WC',
    swing: { hinge: 'end', toward: 'y-' },
    frame: 'hidden',
    leaf: 'wall',
  }),
  hole('o-kuchyna-dvere', wKitchen, 5056, 5856, 'door', 'new', {
    ...DOOR,
    note: 'skrytá zárubňa 800, 520 od steny kúpeľne, otvára sa do chodby',
    label: 'Dvere do obývačky',
    swing: { hinge: 'start', toward: 'y-' },
    frame: 'hidden',
    leaf: 'wall',
  }),
  hole('o-spalna-dvere', wBedDoor, 6857, 7607, 'door', 'new', {
    ...DOOR,
    note: 'skrytá zárubňa – oblúk krídla 750 v pôdoryse zariadenia; skrinka so stolom je hneď vedľa, obložka by sa nezmestila',
    label: 'Dvere do spálne',
    swing: { hinge: 'end', toward: 'x-' },
    frame: 'hidden',
    leaf: 'wall',
  }),
];

export const byt3kk: Building = {
  id: 'byt-3kk',
  name: 'Byt 3kk',
  // svetlá výška podľa projektu interiéru (rez skríň po strop 2665)
  ceilingHeight: 2665,
  // sever na výkrese nie je vyznačený – 0 = sever hore; overiť (ovplyvňuje slnko v scénach)
  northAngle: 0,
  walls,
  openings,
  rooms: [
    // ── súčasný stav (plochy z DPS) ──
    {
      id: 'r-predsien',
      number: '01',
      name: 'Predsieň',
      labelAt: { x: 5620, y: 3300 },
      drawingArea: 10.3,
      outline: [
        { x: 4876, y: 272 },
        { x: 8341, y: 272 },
        { x: 8341, y: 1675 },
        { x: 7911, y: 1675 },
        { x: 7911, y: 2298 },
        { x: 6546, y: 2298 },
        { x: 6546, y: 1714 },
        { x: 6376, y: 1714 },
        { x: 6376, y: 4709 },
        { x: 4876, y: 4709 },
      ],
      states: ['current', 'demolition'],
      note: 'vrátane výklenku (komory) pri kúpeľni',
    },
    {
      id: 'r-izba',
      number: '02',
      name: 'Izba',
      drawingArea: 13.36,
      outline: [
        { x: 390, y: 1959 },
        { x: 4730, y: 1959 },
        { x: 4730, y: 3039 },
        { x: 4645, y: 3039 },
        { x: 4645, y: 5102 },
        { x: 390, y: 5102 },
      ],
      states: ['current', 'demolition', 'new'],
      note: 'v projekte sa nerieši (iba klimatizácia)',
    },
    {
      id: 'r-obytny-povodny',
      number: '03',
      name: 'Obytný priestor s kuchyňou',
      drawingArea: 32.59,
      outline: [
        { x: 390, y: 5308 },
        { x: 4876, y: 5308 },
        { x: 4876, y: 4709 },
        { x: 6376, y: 4709 },
        { x: 6376, y: 5308 },
        { x: 8341, y: 5308 },
        { x: 8341, y: 10773 },
        { x: 4190, y: 10773 },
        { x: 4190, y: 7757 },
        { x: 390, y: 7757 },
      ],
      states: ['current', 'demolition'],
    },
    {
      id: 'r-kupelna-povodna',
      number: '04',
      name: 'Kúpeľňa a WC',
      outline: [
        { x: 6520, y: 2444 },
        { x: 7911, y: 2444 },
        { x: 7911, y: 2789 },
        { x: 8228, y: 2789 },
        { x: 8228, y: 5162 },
        { x: 6520, y: 5162 },
      ],
      states: ['current', 'demolition'],
      note: 'vaňa, umývadlo a WC v jednej miestnosti (DPS); výkres uvádza 4,66 m² – rozdiel 0,13 m² je výklenok so šachtou',
    },
    // ── nový stav (projekt interiéru 06/2026) ──
    {
      id: 'r-predsien-nova',
      number: '01',
      name: 'Chodba',
      labelAt: { x: 5620, y: 3000 },
      outline: [
        { x: 4876, y: 272 },
        { x: 8341, y: 272 },
        { x: 8341, y: 1675 },
        { x: 7911, y: 1675 },
        { x: 7911, y: 1714 },
        { x: 6376, y: 1714 },
        { x: 6376, y: 5208 },
        { x: 4876, y: 5208 },
      ],
      states: ['new'],
    },
    {
      id: 'r-wc',
      number: '02',
      name: 'WC',
      viewpoints: [{ x: 6880, y: 2150 }],
      outline: [
        { x: 6546, y: 1814 },
        { x: 7911, y: 1814 },
        { x: 7911, y: 2714 },
        { x: 6546, y: 2714 },
      ],
      states: ['new'],
    },
    {
      id: 'r-kupelna',
      number: '03',
      name: 'Kúpeľňa',
      outline: [
        { x: 6520, y: 2814 },
        { x: 8341, y: 2814 },
        { x: 8341, y: 5162 },
        { x: 6520, y: 5162 },
      ],
      states: ['new'],
    },
    {
      id: 'r-obyvacka',
      number: '04',
      name: 'Obývacia izba s kuchyňou',
      viewpoints: [{ x: 7460, y: 6300 }],
      outline: [
        { x: 4115, y: 5308 },
        { x: 8341, y: 5308 },
        { x: 8341, y: 10773 },
        { x: 4190, y: 10773 },
        { x: 4190, y: 6807 },
        { x: 4115, y: 6807 },
      ],
      states: ['new'],
      note: 'hranicu k spálni tvorí nábytková stena so zárubňou',
    },
    {
      id: 'r-spalna',
      number: '05',
      name: 'Spálňa',
      outline: [
        { x: 390, y: 5308 },
        { x: 4115, y: 5308 },
        { x: 4115, y: 7757 },
        { x: 390, y: 7757 },
      ],
      states: ['new'],
      // voľná plocha pri dverách: odtiaľ vidno posteľ, šatník aj skrinku so stolom
      viewpoints: [{ x: 3800, y: 7350 }],
    },
    {
      id: 'r-balkon',
      number: '06',
      name: 'Balkón',
      drawingArea: 5.39,
      // DPS 2NP: J02-C06.05, svetlá plocha 3390 × 1590 po zábradlie; podlaha +170 nad bytom
      outline: [
        { x: 385, y: 8174 },
        { x: 3775, y: 8174 },
        { x: 3775, y: 9764 },
        { x: 385, y: 9764 },
      ],
      states: ['current', 'demolition', 'new'],
      floorLevel: 170,
      outdoor: true,
      viewpoints: [{ x: 2000, y: 9000 }],
      note: 'existujúci balkón – v projekte sa nemení',
    },
  ],
  fixtures: [...fixturesCurrent, ...fixturesNew, ...fixturesBalcony],
  electro,
  // kóty z projektu interiéru 06/2026 (M 1:50) overované voči geometrii z DPS
  checks: [
    { label: 'svetlá šírka obývačky', from: { x: 4190, y: 0 }, to: { x: 8341, y: 0 }, drawing: 400 + 3315 + 425 },
    { label: 'hĺbka obývačky s kuchyňou', from: { x: 0, y: 5308 }, to: { x: 0, y: 10773 }, drawing: 600 + 1920 + 930 + 2010 },
    { label: 'stena kúpeľňa / kuchyňa', from: { x: 0, y: 5162 }, to: { x: 0, y: 5308 }, drawing: 145 },
    { label: 'svetlá šírka kúpeľne', from: { x: 6520, y: 0 }, to: { x: 8341, y: 0 }, drawing: 1835 },
    { label: 'hĺbka WC (Nový stav M 1:50)', from: { x: 0, y: 1814 }, to: { x: 0, y: 2714 }, drawing: 900 },
    { label: 'kúpeľňa pozdĺž chodby 700 + 800 + 860', from: { x: 0, y: 2814 }, to: { x: 0, y: 5162 }, drawing: 2360 },
    { label: 'dvere kúpeľne 700 od rohu', from: { x: 0, y: 4462 }, to: { x: 0, y: 5162 }, drawing: 700 },
    { label: 'kúpeľňa šírka 1840 (M 1:30)', from: { x: 6520, y: 0 }, to: { x: 8341, y: 0 }, drawing: 1840 },
    { label: 'dvere kuchyne 520 od steny kúpeľne', from: { x: 5856, y: 0 }, to: { x: 6376, y: 0 }, drawing: 520 },
  ],
};
