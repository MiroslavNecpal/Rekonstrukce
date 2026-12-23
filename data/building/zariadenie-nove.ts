import type { Corner, Fixture, FixturePart, MaterialId, PartShape } from '../../src/types/model';
import { SHELF_DEFAULT, shelfFixture } from './regal';
import { sofaModel, type SofaModel } from '../catalog/gauce';

/*
 * Nový stav – nábytok na mieru, spotrebiče, sanita a klimatizácia podľa projektu
 * interiéru 06/2026 (Rozvrženie nábytku M 1:50, detaily skríň M 1:30, Nový stav M 1:50).
 * Rozmery skríň sú z kót detailov; polohu odčítanú z pôdorysu M 1:50 uvádza `note`.
 * Materiály = odporúčané v projekte (Hickory prírodný, Cashmere, Ceramic Red).
 */

const p = (x: number, y: number, w: number, d: number, z: number, h: number, mat: MaterialId): FixturePart => ({
  x, y, w, d, z, h, mat,
});

const NEW: Fixture['states'] = ['new'];
/** nika v sprche: spodná polica 1132–1150, svetlá výška 1040, horná polica 2190–2208 */
const CEILING = 2665;
const PLAN = 'poloha odčítaná z pôdorysu M 1:50 (±50 mm)';

/** Oblé zvislé hrany dielov (polomer v pôdoryse, mm) – podľa kót „R“ vo výkresoch M 1:30. */
/**
 * Oblé otváracie dvierka (štvrťkruh R so stredom c) v rohu `corner` kusu nábytku. Pánt je na konci
 * oblúka `hinge` ('from' = prvý, 'to' = druhý v smere proti hodinovým ručičkám), uhol otvorenia `angle`.
 */
function arcDoorPart(c: { x: number; y: number }, R: number, corner: Corner, hinge: 'from' | 'to', angle: number, z: number, h: number, door: string, label: string): FixturePart {
  const q = { ne: [0, 0.5], nw: [0.5, 1], sw: [1, 1.5], se: [1.5, 2] }[corner];
  const from = q[0] * Math.PI;
  const to = q[1] * Math.PI;
  const ha = hinge === 'from' ? from : to;
  const x = corner === 'ne' || corner === 'se' ? c.x : c.x - R;
  const y = corner === 'ne' || corner === 'nw' ? c.y : c.y - R;
  return {
    ...p(x, y, R, R, z, h, 'hickory'),
    r: { [corner]: R },
    arc: { cx: c.x, cy: c.y, r: R, t: FRONT, from, to, hx: Math.round(c.x + R * Math.cos(ha)), hy: Math.round(c.y + R * Math.sin(ha)), angle, door, label },
  };
}

const ALL = (r: number) => ({ sw: r, se: r, ne: r, nw: r });


// ── Predsieň: skriňa 720 | dvere 800 | 780 | 780 | 450 (R450), hĺbka 475 ───────

/** Pomenuje diely (tooltip a rozmery v prechádzke ich ukážu ako samostatný kus). */
const named = (name: string, parts: FixturePart[]): FixturePart[] => parts.map((q) => ({ ...q, name }));

/**
 * Vysoká kuchynská skriňa podľa detailu OBYV, LOŽNICE M 1:30 (pohľad od kuchyne, juh vľavo):
 * 750 vstavaná chladnička | 600 stĺpec: dvierka 750, rúra + mikrovlnka v nike 1040, dvierka 310 |
 * 200 pevný panel (R 200); nad tým nadstavec 565 s dvoma dvierkami. Hĺbka 600, čelá na východ (x+).
 * Strany pántov: šikmé čiary sa zbiehajú na strane kľučky (ako pri dverách do kúpeľne vo výkrese chodby):
 * chladnička a nadstavec nad ňou – pánty pri stene (lišta 50, aby hrana pri pántoch nenarazila do steny),
 * stĺpec 600 – pánty na severe (pri paneli 200); nadstavce sa otvárajú od seba.
 */
/**
 * Vybrané spotrebiče (zoznam vybavenia). Rozmery podľa technických listov výrobcu (V × Š × H):
 * chladnička 1935 × 708 × 548 (nika výkresu 750 × 2100 – overiť montážny nákres Bosch),
 * rúra 595 × 594 × 548 (nika 585–595), mikrovlnka 382 × 594 × 317 (nika 380 – upravené z 440 vo výkrese).
 */
/** mikrovlnka: spodok niky a výška niky (Bosch BFL524MB0 – nika 380) */
const MW_Z = 1348;
const MW_NICHE = 380;

export const APPLIANCES = {
  fridge: { name: 'BOSCH KBN96ADD0 Serie 6 – vstavaná kombinácia s mrazničkou dole', dims: '1935 × 708 × 548 mm' },
  oven: { name: 'BOSCH HSG7584B1 Serie 8 – rúra s parou', dims: '595 × 594 × 548 mm' },
  microwave: { name: 'BOSCH BFL524MB0 Serie 6 – vstavaná mikrovlnka', dims: '382 × 594 × 317 mm', h: 382 },
  hob: { name: 'AEG 6000 XT Bridge TT64CB00CB – indukcia s integrovaným odsávaním' },
} as const;

const TALL = { x0: 4190, y0: 5308, depth: 600, fridge: 750, column: 600, panel: 200, low: 2100, top: CEILING } as const;
export const KITCHEN_TALL = TALL;
const FRIDGE_GAP = 5;
const FRIDGE_FILLER = 50;
function kitchenTallParts(): FixturePart[] {
  const { x0, y0, depth, low, top } = TALL;
  const plane = x0 + depth - FRONT; // líce korpusu, čelá x 4770–4790
  const inner = 'white-matte' as const;
  const up0 = low + 3;
  const fy0 = y0;
  const fy1 = y0 + TALL.fridge;
  const cy0 = fy1;
  const cy1 = cy0 + TALL.column;
  const t = 40; // stena chladničky
  const out: FixturePart[] = [];
  // ── chladnička 750: korpus, biele vnútro so sklenenými policami, dvierka s dekorom ──
  out.push(
    ...named('Chladnička vstavaná (nika 750 × 2100)', [
      { ...p(x0, fy0, 20, fy1 - fy0, 0, low, 'hickory'), model: `${APPLIANCES.fridge.name} – spotrebič ${APPLIANCES.fridge.dims}` },
      p(x0 + 20, fy0, plane - x0 - 20, 18, 0, low, 'hickory'),
      p(x0 + 20, fy1 - 18, plane - x0 - 20, 18, 0, low, 'hickory'),
      p(x0 + 20, fy0 + 18, plane - x0 - 20, fy1 - fy0 - 36, 0, 100, 'hickory'),
      p(x0 + 20, fy0 + 18, plane - x0 - 20, fy1 - fy0 - 36, low - 18, 18, 'hickory'),
      p(x0 + 20, fy0 + 18, t, fy1 - fy0 - 36, 100, low - 118, inner),
      p(x0 + 20 + t, fy0 + 18, plane - x0 - 20 - t, t, 100, low - 118, inner),
      p(x0 + 20 + t, fy1 - 18 - t, plane - x0 - 20 - t, t, 100, low - 118, inner),
      p(x0 + 20 + t, fy0 + 18 + t, plane - x0 - 20 - t, fy1 - fy0 - 36 - 2 * t, 100, t, inner),
      p(x0 + 20 + t, fy0 + 18 + t, plane - x0 - 20 - t, fy1 - fy0 - 36 - 2 * t, low - 18 - t, t, inner),
      // mraziaci box dole (sivé čelo zásuvky), police zo skla, svetlo hore
      p(x0 + 60 + t, fy0 + 18 + t, plane - x0 - 90 - t, fy1 - fy0 - 36 - 2 * t, 100 + t, 420, 'grey-gloss'),
      ...[700, 1000, 1300, 1600].map((z) => p(x0 + 20 + t, fy0 + 18 + t, plane - x0 - 50 - t, fy1 - fy0 - 36 - 2 * t, z, 6, 'glass-grey')),
      { ...p(x0 + 300, fy0 + 300, 120, 120, low - 18 - t - 4, 4, 'bulb'), noDims: true },
      { ...p(plane, fy0 + FRIDGE_FILLER + 3, FRONT, fy1 - fy0 - FRIDGE_FILLER - 6, FRIDGE_GAP, low - FRIDGE_GAP, 'hickory'), swing: { hinge: 'start', toward: 'x+', label: 'Chladnička – dvierka' } },
    ]),
  );
  // pevná lišta 50 pri stene po celej výške (chladnička aj nadstavec)
  out.push({ ...p(plane, fy0, FRONT, FRIDGE_FILLER, 0, top, 'hickory'), front: true });
  // ── stĺpec 600: korpus (biele vnútro) ──
  out.push(
    p(x0, cy0, 8, cy1 - cy0, 0, top, inner),
    p(x0 + 8, cy0, plane - x0 - 8, KB, 0, top, inner),
    p(x0 + 8, cy1 - KB, plane - x0 - 8, KB, 0, top, inner),
    p(x0 + 8, cy0 + KB, plane - x0 - 8, cy1 - cy0 - 2 * KB, 0, 60, inner),
    p(x0 + 8, cy0 + KB, plane - x0 - 8, cy1 - cy0 - 2 * KB, 732, KB, inner), // pod rúrou
    p(x0 + 8, cy0 + KB, plane - x0 - 8, cy1 - cy0 - 2 * KB, MW_Z + MW_NICHE, KB, inner), // nad mikrovlnkou (nika 380 podľa Bosch)
    p(x0 + 8, cy0 + KB, plane - x0 - 8, cy1 - cy0 - 2 * KB, low - KB, KB, inner),
    p(x0 + 8, cy0 + KB, plane - x0 - 8, cy1 - cy0 - 2 * KB, top - KB, KB, inner),
    ...[380, 2380].map((z) => p(x0 + 28, cy0 + KB, plane - x0 - 28, cy1 - cy0 - 2 * KB, z, KB, inner)),
  );
  const colDoor = (z0: number, z1: number, label: string, name: string) =>
    named(name, [{ ...p(plane, cy0 + 1.5, FRONT, cy1 - cy0 - 3, z0, z1 - z0, 'hickory'), swing: { hinge: 'end' as const, toward: 'x+' as const, label } }]);
  out.push(...colDoor(FRIDGE_GAP, 747, 'Vysoká skriňa – dvierka pod rúrou', 'Skrinka pod rúrou'));
  out.push(...colDoor(MW_Z + APPLIANCES.microwave.h + 3, low - 1.5, 'Vysoká skriňa – dvierka nad mikrovlnkou', 'Skrinka nad mikrovlnkou'));
  // ── rúra 595 a mikrovlnka 440 (vstavané, čierne sklo, okienko, madlo, ovládanie) ──
  const appliance = (name: string, z0: number, h: number, win: [number, number], model: string): FixturePart[] =>
    named(name, [
      { ...p(x0 + 60, cy0 + KB + 2, plane - x0 - 60, cy1 - cy0 - 2 * KB - 4, z0 + 2, h - 4, 'black'), model }, // telo (za čelom, užšie)
      { ...p(plane, cy0 + 3, FRONT, cy1 - cy0 - 6, z0, h, 'black'), front: true }, // čelo zo skla
      { ...p(plane + FRONT, cy0 + 60, 1, cy1 - cy0 - 120, z0 + win[0], win[1], 'glass-grey'), noDims: true }, // okienko
      { ...p(plane + FRONT + 1, cy0 + 60, 18, cy1 - cy0 - 120, z0 + h - 70, 16, 'chrome'), noDims: true }, // madlo
      { ...p(plane + FRONT, cy0 + 60, 1, cy1 - cy0 - 120, z0 + h - 40, 26, 'grey-gloss'), noDims: true }, // ovládací pás
    ]);
  out.push(...appliance('Rúra vstavaná (595)', 750, 595, [70, 330], `${APPLIANCES.oven.name} – ${APPLIANCES.oven.dims}`));
  // mikrovlnka: nika 380 podľa montážneho nákresu Bosch (výkres mal 440 – skrinka nad ňou je o 60 vyššia)
  out.push(...appliance(`Mikrovlnná rúra vstavaná (${APPLIANCES.microwave.h})`, MW_Z, APPLIANCES.microwave.h, [55, 210], `${APPLIANCES.microwave.name} – ${APPLIANCES.microwave.dims}`));
  // ── oblá skrinka 200 (R 200) k jedálni: oblé dvierka dole aj hore, pánt na severnom konci oblúka
  //    (pri stĺpci 600 je pánt jeho dvierok), vnútri úzke police ──
  {
    const R = TALL.panel;
    const c = { x: x0 + depth - R, y: cy1 }; // stred oblúka
    const y1 = cy1 + TALL.panel;
    // polica s oblým rohom sústredným s dvierkami (R 175 < vnútro dvierok 180)
    const SR = R - 25;
    const shelf = (z: number, h = KB): FixturePart[] => [{ ...p(x0 + 8, cy1, c.x + SR - x0 - 8, SR, z, h, inner), r: { ne: SR } }];
    out.push(
      ...named('Oblá skrinka 200 (R 200)', [
        p(x0, cy1, 8, R - KB, 0, top, inner), // chrbát
        p(x0, y1 - KB, c.x - x0, KB, 0, top, 'hickory'), // rovný bok na severe (viditeľný)
        ...shelf(0, 60),
        ...shelf(700),
        ...shelf(1400),
        ...shelf(low - KB),
        ...shelf(top - KB),
        arcDoorPart(c, R, 'ne', 'to', 100, FRIDGE_GAP, low - FRIDGE_GAP, 'vysoka-oble-dole', 'Vysoká skriňa – oblé dvierka dole'),
        arcDoorPart(c, R, 'ne', 'to', 100, up0, top - up0, 'vysoka-oble-hore', 'Vysoká skriňa – oblé dvierka hore'),
      ]),
    );
  }
  // ── nadstavec 565: nad chladničkou pánty pri stene, nad stĺpcom pri paneli (od seba) ──
  out.push(
    p(x0 + 20, fy0 + 18, plane - x0 - 20, fy1 - fy0 - 36, up0, KB, inner),
    p(x0 + 20, fy0 + 18, plane - x0 - 20, fy1 - fy0 - 36, top - KB, KB, inner),
    p(x0, fy0, 20, fy1 - fy0, up0, top - up0, inner),
    p(x0 + 20, fy0, plane - x0 - 20, 18, up0, top - up0, inner),
    p(x0 + 20, fy1 - 18, plane - x0 - 20, 18, up0, top - up0, inner),
    p(x0 + 40, fy0 + 18, plane - x0 - 40, fy1 - fy0 - 36, 2380, KB, inner),
    ...named('Horná skrinka nad chladničkou', [
      { ...p(plane, fy0 + FRIDGE_FILLER + 3, FRONT, fy1 - fy0 - FRIDGE_FILLER - 4.5, up0, top - up0 - 3, 'hickory'), swing: { hinge: 'start', toward: 'x+', label: 'Vysoká skriňa – horné dvierka nad chladničkou' } },
    ]),
    ...colDoor(up0, top - 3, 'Vysoká skriňa – horné dvierka nad rúrou', 'Horná skrinka nad rúrou'),
  );
  return out;
}

/**
 * Skriňa v predsieni podľa detailu Skříň předsíň M 1:30 (pohľad z chodby, sever vľavo):
 * 720 | dvere do kúpeľne 800 | 780 | 780 | 450 (R 450), hĺbka 475, korpus 0–2100 + nadstavec 545
 * a 20 pod strop. Dvierka tip-on, pánty na severnej strane (šikmé čiary vo výkrese sa zbiehajú
 * na strane kľučky – rovnako ako pri dverách do kúpeľne, ktorých pánty sú pri module 780).
 * Pri priečke kuchyne je pevná lišta 26 (skutočné 746 – 720 z výkresu): hrana pri pántoch má kam.
 * Vnútro: 720 – 3 police, dole otvorená nika na robotický vysávač so stanicou (0–600, bez dvierok,
 * dno = podlaha – dolné dvierka začínajú nad nikou), hore 1 polica; 780 – 2 police a tyč na kolmé vešanie,
 * hore 1 polica.
 * Rozvádzač (900–1610, chrbát vynechaný) zasahuje cez druhý modul 780 aj oblý modul 450.
 */
/**
 * Robotický vysávač Xiaomi Robot Vacuum 6 Max so stanicou (alza.cz): v 438 × š 425 × h 675 (h = stanica
 * s rampou a zaparkovaným robotom). Do skrine (447 za čelami) sa zmestí iba zjednodušene: veža pri chrbte
 * s kapotou nad robotom, spodná časť (základňa s robotom) je výsuvná o 300 – predvolene zasunutá, nič netrčí.
 * Skutočnú zostavu treba overiť – stanica s rampou je hlbšia ako skriňa.
 */
export const HALL_ROBOT = { h: 438, w: 425, d: 675, body: 440, robotD: 350, robotH: 97 } as const;
/**
 * výška otvorenej niky na vysávač v module 720 (spodná hrana police nad ňou): stanica 438 + ~160 nad ňou,
 * aby sa dal odklopiť vrchný kryt a vybrať nádobky na vodu
 */
export const HALL_VACUUM = 600;
const HALL = { front: 5901, depth: 475, back: 6376, low: 2100, top: CEILING - 20, joint: 3 } as const;
export const HALL_WARDROBE = HALL;
function hallWardrobeParts(): FixturePart[] {
  const { front, back } = HALL;
  const c0 = front + FRONT; // za čelami
  const inner = 'white-matte' as const;
  const upper0 = HALL.low + HALL.joint;
  const out: FixturePart[] = [];
  const module = (y0: number, y1: number, name: string, shelves: number[], upShelf: number, rail: boolean, noBack?: [number, number], niche?: number) => {
    out.push(
      p(c0, y0, back - c0, KB, 0, HALL.top, inner),
      p(c0, y1 - KB, back - c0, KB, 0, HALL.top, inner),
      // sokel / dno (negatívna škára za dvierkami); pri nike na vysávač je dnom podlaha a strop niky siaha po čelo
      niche ? p(front, y0 + KB, back - front, y1 - y0 - 2 * KB, niche, KB, inner) : p(c0, y0 + KB, back - c0, y1 - y0 - 2 * KB, 0, 60, inner),
      p(c0, y0 + KB, back - c0, y1 - y0 - 2 * KB, HALL.low - KB, KB, inner), // medzi korpusom a nadstavcom
      p(c0, y0 + KB, back - c0, y1 - y0 - 2 * KB, HALL.top - KB, KB, inner),
    );
    const backs: [number, number][] = noBack ? [[0, noBack[0]], [noBack[1], HALL.top]] : [[0, HALL.top]];
    for (const [z0, z1] of backs) out.push(p(back - 8, y0 + KB, 8, y1 - y0 - 2 * KB, z0, z1 - z0, inner));
    for (const z of [...shelves, upShelf]) out.push(p(c0 + 20, y0 + KB, back - 8 - c0 - 20, y1 - y0 - 2 * KB, z, KB, inner));
    if (rail) out.push(p(c0 + 30, (y0 + y1) / 2 - 10, back - 8 - c0 - 60, 20, 1628, 20, 'chrome')); // kolmé vešanie
    const door = (z0: number, z1: number, part: string) => ({
      ...p(front, y0 + HALL.joint / 2, FRONT, y1 - y0 - HALL.joint, z0, z1 - z0, 'hickory'),
      swing: { hinge: 'end' as const, toward: 'x-' as const, label: `Skriňa na chodbe – ${name}, ${part} dvierka` },
    });
    out.push(door(niche ? niche + KB + HALL.joint : FLOOR_GAP, HALL.low, 'dolné'), door(upper0, HALL.top, 'horné'));
  };
  // modul 720 pri priečke kuchyne + lišta 26
  out.push({ ...p(front, 5208 - 26, FRONT, 26, 0, HALL.top, 'hickory'), front: true });
  module(4462, 5208 - 26, 'modul 720', [1015, 1417, 1767], 2390, false, undefined, HALL_VACUUM);
  // nad dverami do kúpeľne pevný panel
  out.push({ ...p(front, 3662, HALL.depth, 800, upper0, HALL.top - upper0, 'hickory'), front: true });
  module(2882, 3662, 'modul 780 pri kúpeľni', [315, 1767], 2390, true);
  module(2102, 2882, 'modul 780 pri rozvádzači', [315, 1767], 2390, true, [900, 1610]);
  // koncový modul 450 s oblým rohom R 450: ohýbané oblé dvierka dole aj hore, pánt na severe (ako ostatné
  // moduly), vnútri police – obdĺžnik pri module 780 a menší pri chrbte, oba vnútri oblúka (roh 424 < 430)
  {
    const R = 450;
    const c = { x: front + R, y: 1652 + R };
    // polica s oblým rohom sústredným s dvierkami (R 425 < vnútro dvierok 430)
    const SR = R - 25;
    const shelf = (z: number, h = KB): FixturePart[] => [{ ...p(c.x - SR, c.y - SR, back - 8 - (c.x - SR), SR, z, h, inner), r: { sw: SR } }];
    out.push(
      ...named('Oblý modul 450 (R 450)', [
        // chrbát s vynechaným miestom pre rozvádzač (900–1610, ako v susednom module 780)
        p(back - 8, 1652, 8, R, 0, 900, inner),
        p(back - 8, 1652, 8, R, 1610, HALL.top - 1610, inner),
        p(c.x, 1652, back - 8 - c.x, KB, 0, HALL.top, 'hickory'), // krátky bok na juhu za oblúkom
        ...shelf(0, 60),
        // 3 police podľa výkresu: pod rozvádzačom a nad ním; v nadstavci bez police
        ...[320, 660, 1840].map((z) => shelf(z)).flat(),
        ...shelf(HALL.low - KB),
        ...shelf(HALL.top - KB),
        arcDoorPart(c, R, 'sw', 'from', -100, FLOOR_GAP, HALL.low - FLOOR_GAP, 'chodba-oble-dole', 'Skriňa na chodbe – oblé dvierka dole'),
        arcDoorPart(c, R, 'sw', 'from', -100, upper0, HALL.top - upper0, 'chodba-oble-hore', 'Skriňa na chodbe – oblé dvierka hore'),
      ]),
    );
  }
  return out;
}

// ── Obývačka: vysoká skriňa so spotrebičmi pri spálni (750 | 600 | 200, R200) ───

// ── Kuchyňa podľa detailu OBYTNÁ MÍSTNOST M 1:30 ────────────────────────────
// Linka do L, hĺbka 650: pri východnej stene 550 | 800 (varná doska) | 550 + roh 650,
// pri južnej stene 910 (drez, koše) | 450 (umývačka) | 450 (oblý koniec R 450).
// Výšky: sokel 100, čelá, úchopové drážky 20 (Ceramic Red), doska 12 (K750 Agra Travertine) → 912.
// Horné skrinky v sivom lesku iba nad južnou linkou: 650 | 455 | 455 | 450 | 450, hĺbka 300, 1612–2665.
export const KITCHEN = {
  wallE: 8341,
  wallS: 5308,
  depth: 650,
  /** koniec východnej linky (sever) a južnej linky (západ) */
  endN: 5308 + 650 + 550 + 800 + 550,
  endW: 8341 - 650 - 910 - 450 - 450,
  top: 912,
  worktop: 12,
  plinth: 100,
  groove: 20,
  upperZ: 1612,
  upperDepth: 300,
};
const K = KITCHEN;
const KF = 20; // hrúbka čiel
const KJ = 3; // škára medzi čelami

/** hrúbka korpusu kuchyne, hĺbka a výsuv zásuviek (plnovýsuv) */
const KB = 18;
const KDRAWER = 500;
const KPULL = 450;

/**
 * Modul so zásuvkami 410 | 200 | 150 (drážky 20 medzi nimi) pri východnej stene, čelá smerom na západ.
 * Korpus je dutý (bočnice, chrbát, dno – vnútro biele), zásuvky sa vysúvajú o 450 aj s telom.
 */
function drawerModule(m0: number, m1: number, plane: number, name: string, underHob = false): FixturePart[] {
  const levels: [number, number, number][] = [
    [K.plinth, K.plinth + 410, 300],
    // pod varnou doskou: obsah zásuvky min. 20 mm pod telom odsávania (návod AEG) → nižšie telo zásuvky
    [K.plinth + 410 + K.groove, K.plinth + 410 + K.groove + 200, underHob ? HOB.bottom - 20 - (K.plinth + 410 + K.groove + 15) : 130],
    [K.plinth + 410 + K.groove + 200 + K.groove, K.top - K.worktop, 90],
  ];
  // pod varnou doskou je chrbát posunutý o 50 mm dopredu – za ním ide vzduch z recirkulácie do sokla (návod: min. 25)
  const back = K.wallE - 8 - (underHob ? HOB.rearGap : 0);
  const c0 = plane + KF; // za čelami
  const bodyH = K.top - K.worktop - K.plinth;
  const out: FixturePart[] = [
    p(c0, m0, back - c0, KB, K.plinth, bodyH, 'white-matte'),
    p(c0, m1 - KB, back - c0, KB, K.plinth, bodyH, 'white-matte'),
    p(back, m0, 8, m1 - m0, K.plinth, bodyH, 'white-matte'),
    p(c0, m0 + KB, back - c0, m1 - m0 - 2 * KB, K.plinth, KB, 'white-matte'),
  ];
  const names = ['spodná (410)', 'stredná (200)', 'horná (150)'];
  levels.forEach(([z0, z1, boxH], i) => {
    // horné čelo pod varnou doskou je pevné (slepé) – za ním je telo odsávania
    if (underHob && i === 2) {
      out.push({ ...p(plane, m0 + KJ, KF, m1 - m0 - KJ, z0, z1 - z0, 'hickory'), name: `Slepé čelo – ${name} (za ním odsávanie dosky)` });
      return;
    }
    const slide = { toward: 'x-' as const, dist: KPULL, door: `${name}-${i}`, label: `Kuchyňa – ${name}, zásuvka ${names[i]}` };
    const y0 = m0 + KB + 12;
    const y1 = m1 - KB - 12;
    const bz = z0 + (i === 0 ? 30 : 15);
    out.push(
      { ...p(plane, m0 + KJ, KF, m1 - m0 - KJ, z0, z1 - z0, 'hickory'), slide },
      { ...p(c0, y0, KDRAWER, 15, bz, boxH, 'white-matte'), slide },
      { ...p(c0, y1 - 15, KDRAWER, 15, bz, boxH, 'white-matte'), slide },
      { ...p(c0 + KDRAWER - 15, y0 + 15, 15, y1 - y0 - 30, bz, boxH, 'white-matte'), slide },
      { ...p(c0, y0 + 15, KDRAWER - 15, y1 - y0 - 30, bz, 12, 'white-matte'), slide },
    );
  });
  return out;
}

/**
 * Modul drezu 910 v južnej linke (čelo smerom na sever): dutý korpus, výsuv 780 vysoký
 * s 2 košmi na triedený odpad – telo výsuvu nízke (sifón drezu je nad ním).
 */
/**
 * Roh linky do L: slepý roh 650 × 650 a modul 550 pri ňom tvoria jeden priestor s rohovým výsuvom
 * (magic corner). Modul má otočné dvierka s pántmi na južnej strane – otvárajú sa do boku smerom
 * k drezu. Dvierka sú delené ako zásuvky 410 | 200 | 150 (jednotná línia drážok), všetky tri čelá
 * sú jedno krídlo. Za dvierkami je výsuvný karusel s dvomi oválnymi otočnými policami (ako IKEA UTRUSTA):
 * police sa vysunú von zo skrinky a oblúkom sa otočia o 90° popred linku; zadné koše zo slepého rohu sa
 * potom presunú do uvoľneného modulu.
 */
/** oválna polica karuselu (pôdorys, mm): dĺžka × šírka, polomer koncov = polovica šírky */
export const CORNER_SHELF = { w: 540, d: 440, out: 600 } as const;
const CORNER_REAR = 650;
const CORNER_REAR_OUT = 70;
function cornerUnit(m0: number, m1: number, plane: number): FixturePart[] {
  const back = K.wallE - 8;
  const c0 = plane + KF;
  const bodyH = K.top - K.worktop - K.plinth;
  // oválne police karuselu: vysunú sa o 600 von a otočia o 90° okolo osi 30 mm severne od stredu
  // (otočená polica tak ostane mimo otvorených dvierok pri dreze)
  const S = CORNER_SHELF;
  const sx0 = c0 + 20;
  const sy0 = (m0 + m1) / 2 - S.d / 2;
  const pivot = {
    x: sx0 + S.w / 2,
    y: (m0 + m1) / 2 + 30,
    angle: 90,
    out: { toward: 'x-' as const, dist: S.out },
    door: 'roh-karusel',
    label: 'Kuchyňa – rohová skrinka: výsuvný karusel, 2 otočné police',
  };
  // pánty pri rohu (juh) – krídlo sa otvára do boku k drezu
  const door = { hinge: 'start' as const, toward: 'x-' as const, door: 'roh-dvierka', label: 'Kuchyňa – rohová skrinka, dvierka (otvárajú sa k drezu)' };
  // zadné koše: zo slepého rohu nabok do modulu a potom von k používateľovi – mŕtvy roh je využitý
  const rear = { toward: 'y+' as const, dist: CORNER_REAR, then: { toward: 'x-' as const, dist: CORNER_REAR_OUT }, door: 'roh-zadne', label: 'Kuchyňa – rohová skrinka: zadné koše zo slepého rohu (nabok k otvoru)' };
  // oválna polica (sivá, ako UTRUSTA) – zaoblené konce R = polovica šírky
  const R = S.d / 2;
  const oval = (z: number): FixturePart => ({ ...p(sx0, sy0, S.w, S.d, z, 18, 'grey-gloss'), r: { sw: R, se: R, ne: R, nw: R }, pivot });
  const levels: [number, number][] = [
    [K.plinth, K.plinth + 410],
    [K.plinth + 410 + K.groove, K.plinth + 410 + K.groove + 200],
    [K.plinth + 410 + K.groove + 200 + K.groove, K.top - K.worktop],
  ];
  const basket = (x0: number, y0: number, w: number, d: number, z: number, mover: object): FixturePart[] => [
    { ...p(x0, y0, w, d, z, 4, 'chrome'), ...mover },
    { ...p(x0, y0, w, 4, z, 90, 'chrome'), noDims: true, ...mover },
    { ...p(x0, y0 + d - 4, w, 4, z, 90, 'chrome'), noDims: true, ...mover },
    { ...p(x0 + w - 4, y0 + 4, 4, d - 8, z, 90, 'chrome'), noDims: true, ...mover },
  ];
  return [
    ...named('Rohová skrinka – slepý roh 650 a modul 550 (výsuvný karusel)', [
      // korpus: chrbát pri východnej stene, bok pri južnej stene a na severe, dno; medzi rohom a modulom otvorené
      p(back, K.wallS, 8, m1 - K.wallS, K.plinth, bodyH, 'white-matte'),
      p(c0, K.wallS, back - c0, KB, K.plinth, bodyH, 'white-matte'),
      p(c0, m1 - KB, back - c0, KB, K.plinth, bodyH, 'white-matte'),
      p(c0, K.wallS + KB, back - c0, m1 - K.wallS - 2 * KB, K.plinth, KB, 'white-matte'),
      // slepý roh je za modulom drezu – z kuchyne je vidieť len čelá modulu 550
      p(c0, K.wallS + KB, KB, m0 - K.wallS - KB, K.plinth + KB, bodyH - KB, 'white-matte'),
      // dvierka: tri čelá (delenie ako zásuvky) tvoria jedno krídlo s pántmi pri rohu
      ...levels.map(([z0, z1]) => ({ ...p(plane, m0 + KJ, KF, m1 - m0 - KJ, z0, z1 - z0, 'hickory'), swing: door })),
      oval(K.plinth + 120),
      oval(K.plinth + 470),
      // zadné koše v slepom rohu (presúvajú sa na sever do uvoľneného modulu)
      ...basket(c0 + 80, K.wallS + KB + 20, back - c0 - 100, 420, K.plinth + 120, { slide: rear }),
      ...basket(c0 + 80, K.wallS + KB + 20, back - c0 - 100, 420, K.plinth + 470, { slide: rear }),
    ]),
  ];
}

/**
 * Oblý koncový modul 450 (R 450) na západnom konci južnej linky: dutý korpus s 2 policami,
 * oblé dvierka (štvrťkruh) s pántom na západnom boku – otvárajú sa od umývačky smerom k jedálni.
 */
function roundEndUnit(x0: number, plane: number): FixturePart[] {
  const R = 450;
  const T = KF;
  const bodyH = K.top - K.worktop - K.plinth;
  const cx = x0 + R;
  const cy = plane - R; // stred oblúka
  const red = 'white-matte' as const;
  // polica s oblým rohom sústredným s dvierkami (R 415 < vnútro dvierok 428): od chrbta po oblúk,
  // zapustená do drážky v boku pri umývačke (siaha po stred oblúka)
  const SR = R - 35;
  const shelf = (z: number): FixturePart[] => [{ ...p(cx - SR, K.wallS + KB, SR, cy + SR - K.wallS - KB, z, KB, red), r: { nw: SR } }];
  return [
    ...named('Oblá rohová skrinka 450 (R 450)', [
      p(x0, K.wallS, R, KB, K.plinth, bodyH, red), // chrbát (južná strana)
      p(x0 + R - KB, K.wallS + KB, KB, plane - T - 2 - K.wallS - KB, K.plinth, bodyH, red), // bok pri umývačke
      p(x0, K.wallS + KB, KB, cy - K.wallS - KB, K.plinth, bodyH, 'hickory'), // rovný bok na západe (viditeľný)
      ...shelf(K.plinth),
      ...shelf(K.plinth + 270),
      ...shelf(K.plinth + 540),
      {
        ...p(x0, cy, R, R, K.plinth, bodyH, 'hickory'),
        r: { nw: R },
        // pánt na západnom (rovnom) boku – dvierka sa otvárajú na stranu od umývačky, k jedálni
        arc: { cx, cy, r: R, t: T, from: Math.PI / 2, to: Math.PI, hx: x0, hy: cy, angle: 100, door: 'roh-oble', label: 'Kuchyňa – oblé dvierka rohovej skrinky (pánt na západnom boku)' },
      },
    ]),
  ];
}

function sinkModule(x0: number, x1: number, plane: number): FixturePart[] {
  const c1 = plane - KF; // za čelom
  const bodyH = K.top - K.worktop - K.plinth;
  const slide = { toward: 'y+' as const, dist: KPULL, door: 'drez-vysuv', label: 'Kuchyňa – drez, výsuv s košmi' };
  const bx0 = x0 + KB + 12;
  const bx1 = x1 - KB - 12;
  const by0 = c1 - KDRAWER;
  return [
    p(x0, K.wallS, KB, c1 - K.wallS, K.plinth, bodyH, 'white-matte'),
    p(x1 - KB, K.wallS, KB, c1 - K.wallS, K.plinth, bodyH, 'white-matte'),
    p(x0 + KB, K.wallS, x1 - x0 - 2 * KB, 8, K.plinth, bodyH, 'white-matte'),
    p(x0 + KB, K.wallS + 8, x1 - x0 - 2 * KB, c1 - K.wallS - 8, K.plinth, KB, 'white-matte'),
    { ...p(x0 + KJ, c1, x1 - x0 - KJ, KF, K.plinth, 780, 'hickory'), slide },
    { ...p(bx0, by0, 15, KDRAWER, 130, 320, 'white-matte'), slide },
    { ...p(bx1 - 15, by0, 15, KDRAWER, 130, 320, 'white-matte'), slide },
    { ...p(bx0 + 15, by0, bx1 - bx0 - 30, 15, 130, 320, 'white-matte'), slide },
    { ...p(bx0 + 15, by0 + 15, bx1 - bx0 - 30, KDRAWER - 15, 130, 12, 'white-matte'), slide },
    { ...p(bx0 + 40, by0 + 60, 300, 380, 142, 330, 'black'), slide }, // kôš
    { ...p(bx1 - 340, by0 + 60, 300, 380, 142, 330, 'grey-gloss'), slide }, // kôš
  ];
}

/**
 * Integrovaná umývačka 450 v južnej linke (čelo na sever): sklápacie dvierka s dekorom linky
 * (otáčajú sa okolo spodnej hrany), nerezová vaňa, spodný a horný kôš. Rozmery podľa typu.
 */
function dishwasher(x0: number, x1: number, plane: number): FixturePart[] {
  const tilt = { toward: 'y+' as const, door: 'umyvacka', label: 'Kuchyňa – umývačka (sklápacie dvierka)', at: plane, z: K.plinth };
  const c1 = plane - KF;
  const t = 20;
  const a0 = x0 + 3;
  const a1 = x1 - 3;
  const zb = K.plinth + 20;
  const zt = K.top - K.worktop - 20;
  return named('Umývačka integrovaná 450', [
    { ...p(a0, plane - KF, a1 - a0, KF, K.plinth, 780, 'hickory'), tilt, model: 'plne integrovaná umývačka 45 cm – model zatiaľ nevybraný – rozmer podľa výkresu' }, // čelo s dekorom
    { ...p(a0 + 10, plane - KF - 10, a1 - a0 - 20, 10, K.plinth + 10, 760, 'grey-gloss'), tilt }, // vnútro dvierok (nerez)
    // vaňa (nerez): chrbát, boky, dno, strop
    p(a0, K.wallS + 50, a1 - a0, t, zb, zt - zb, 'grey-gloss'),
    p(a0, K.wallS + 50 + t, t, c1 - 10 - K.wallS - 50 - t, zb, zt - zb, 'grey-gloss'),
    p(a1 - t, K.wallS + 50 + t, t, c1 - 10 - K.wallS - 50 - t, zb, zt - zb, 'grey-gloss'),
    p(a0 + t, K.wallS + 50 + t, a1 - a0 - 2 * t, c1 - 10 - K.wallS - 50 - t, zb, t, 'grey-gloss'),
    p(a0 + t, K.wallS + 50 + t, a1 - a0 - 2 * t, c1 - 10 - K.wallS - 50 - t, zt - t, t, 'grey-gloss'),
    // koše (drôtené – tenké chrómové rošty)
    { ...p(a0 + t + 10, K.wallS + 90, a1 - a0 - 2 * t - 20, 460, zb + 60, 8, 'chrome'), noDims: true },
    { ...p(a0 + t + 10, K.wallS + 90, a1 - a0 - 2 * t - 20, 460, zb + 400, 8, 'chrome'), noDims: true },
    // podpera medzi vaňou a doskou
    p(a0, K.wallS, a1 - a0, 50, K.plinth, K.top - K.worktop - K.plinth, 'white-matte'),
  ]);
}

/**
 * Indukčná doska s odsávaním AEG TT64CB00CB (6000 Induction ExtractorHob 60 cm), podľa technického listu a návodu:
 * sklo 580 × 510 bez rámu, výrez 560 × 490, telo pod doskou 230 (lichobežník 540 → 260, hĺbka 480: 30 od čela, 13 od zadnej hrany),
 * vľavo 2 obdĺžnikové zóny Bridge (Ø 210), vpravo vzadu Ø 180 a vpredu Ø 145, mriežka odsávania v strede,
 * dotykový ovládač Direct Touch Slider vpredu vpravo. Recirkulácia: vzduch ide za chrbát skrinky a von soklom.
 */
const HOB = {
  w: 580,
  d: 510,
  glass: 5,
  /** spodok tela odsávania (230 pod hornou hranou dosky) */
  bottom: 912 - 230,
  /** odstup chrbta skrinky od steny pre spätný vzduch (návod min. 25) */
  rearGap: 50,
};

function hob(x0: number, yc: number): FixturePart[] {
  const y0 = yc - HOB.w / 2;
  const xb = x0 + HOB.d; // zadná hrana skla
  const zt = K.top + HOB.glass; // povrch skla
  /** u = od ľavej hrany (pri pohľade od čela, t. j. od severu), v = od zadnej hrany */
  const q = (u0: number, u1: number, v0: number, v1: number, z: number, h: number, mat: MaterialId): FixturePart => ({
    ...p(xb - v1, y0 + HOB.w - u1, v1 - v0, u1 - u0, z, h, mat),
    noDims: true,
  });
  // nepárny priemer: stred o 0,5 mm posunutý, aby hrany ležali na celých mm (2D aj 3D obrys sedia)
  const ring = (u0: number, v0: number, dia: number): FixturePart[] => {
    const u = u0 + (dia % 2) / 2;
    const v = v0 + (dia % 2) / 2;
    return [
    { ...q(u - dia / 2, u + dia / 2, v - dia / 2, v + dia / 2, zt, 0.6, 'grey-gloss'), r: ALL(dia / 2) },
    { ...q(u - dia / 2 + 4, u + dia / 2 - 4, v - dia / 2 + 4, v + dia / 2 - 4, zt, 0.8, 'black'), r: ALL(dia / 2 - 4) },
    ];
  };
  const frame = (u0: number, u1: number, v0: number, v1: number, t: number, mat: MaterialId): FixturePart[] => [
    q(u0, u1, v0, v0 + t, zt, 0.6, mat),
    q(u0, u1, v1 - t, v1, zt, 0.6, mat),
    q(u0, u0 + t, v0 + t, v1 - t, zt, 0.6, mat),
    q(u1 - t, u1, v0 + t, v1 - t, zt, 0.6, mat),
  ];
  // mriežka odsávania 60 × 280 (rám, tmavé vnútro, priečky po 18 mm)
  const vent = { u0: 260, u1: 320, v0: 40, v1: 320 };
  const bars: FixturePart[] = [];
  for (let v = vent.v0 + 14; v < vent.v1 - 8; v += 18) bars.push(q(vent.u0 + 4, vent.u1 - 4, v, v + 5, zt, 1.4, 'chrome'));
  // telo odsávania pod doskou: lichobežník 540 → 260 v troch stupňoch, 30 od čela a 13 od zadnej hrany
  const body = (w: number, z: number, h: number) => q(HOB.w / 2 - w / 2, HOB.w / 2 + w / 2, 13, HOB.d - 30, z, h, 'black');
  const tier = (K.top - K.worktop - HOB.bottom) / 3;
  return [
    ...named('Indukčná doska s odsávaním AEG TT64CB00CB (580 × 510)', [
      { ...p(x0, y0, HOB.d, HOB.w, K.top, HOB.glass, 'black'), noDims: true, model: APPLIANCES.hob.name }, // sklo bez rámu (plošná montáž) – nad doskou, do výšky linky sa nepočíta
      // vľavo: 2 zóny Bridge 180 × 200 (spájajú sa do jednej plochy)
      ...frame(50, 230, 70, 270, 3, 'grey-gloss'),
      ...frame(50, 230, 280, 480, 3, 'grey-gloss'),
      // vpravo: vzadu Ø 180, vpredu Ø 145
      ...ring(468, 174, 180),
      ...ring(457, 336, 145),
      // mriežka odsávania (odnímateľná) – pod ňou tukové a uhlíkové filtre OdourClean
      ...frame(vent.u0, vent.u1, vent.v0, vent.v1, 4, 'chrome'),
      q(vent.u0 + 4, vent.u1 - 4, vent.v0 + 4, vent.v1 - 4, zt, 1, 'black'),
      ...bars,
      // ovládanie: symboly (zap./vyp., zóny, Bridge) a dotykový posuvník
      ...[382, 398, 414].map((u) => q(u, u + 7, 440, 447, zt, 0.8, 'white-matte')),
      q(428, 535, 437, 451, zt, 0.8, 'grey-gloss'),
      ...[440, 462, 484, 506, 528].map((u) => q(u, u + 2, 440, 448, zt, 1, 'white-matte')),
    ]),
    ...named('Telo odsávania a ventilátor (pod doskou, 230)', [
      body(540, K.top - K.worktop - tier, tier),
      body(400, K.top - K.worktop - 2 * tier, tier),
      body(260, HOB.bottom, tier),
      // adaptér recirkulácie: vyfukuje dozadu do medzery za chrbtom skrinky
      { ...p(xb - 13, yc - 110, 13 + (K.wallE - 8 - HOB.rearGap) - xb + 0, 220, HOB.bottom + 30, 140, 'black'), noDims: true },
    ]),
  ];
}

/** Vetracia mriežka v sokli pod varnou doskou – výstup vzduchu z recirkulácie (návod: vzduch ide soklom). */
function plinthVent(front: number, m0: number, m1: number): FixturePart[] {
  const y0 = m0 + 60;
  const y1 = m1 - 60;
  const out: FixturePart[] = [
    { ...p(front - 2, y0, 2, y1 - y0, 20, 60, 'black'), noDims: true },
    { ...p(front - 3, y0, 1, y1 - y0, 20, 4, 'chrome'), noDims: true },
    { ...p(front - 3, y0, 1, y1 - y0, 76, 4, 'chrome'), noDims: true },
  ];
  for (let z = 30; z < 76; z += 9) out.push({ ...p(front - 3, y0 + 4, 1, y1 - y0 - 8, z, 3, 'chrome'), noDims: true });
  return named('Vetracia mriežka v sokli (recirkulácia odsávania)', out);
}

/**
 * Drez Blanco Etagon 500-U – podstavný (pod dosku): vonkajší rozmer 530 × 460, misa 500 × 400 × 200,
 * výrez v doske 510 × 440 (podľa technického listu), min. šírka skrinky 600 (modul 910 vyhovuje).
 */
const SINK = { x0: 6956, y0: 5398, w: 530, d: 460, bowlW: 500, bowlD: 400, depth: 200 };

function sink(): FixturePart[] {
  const { x0, y0, w, d, bowlW, bowlD, depth } = SINK;
  const cxm = x0 + w / 2;
  const cym = y0 + d / 2;
  const ix0 = cxm - bowlW / 2;
  const ix1 = cxm + bowlW / 2;
  const iy0 = cym - bowlD / 2;
  const iy1 = cym + bowlD / 2;
  const under = K.top - K.worktop; // spodok dosky – drez je prilepený zospodu
  const zb = K.top - depth;
  const t = 6;
  const cx = cxm;
  const cy = cym + 60; // výpusť bližšie k čelu
  const mat: MaterialId = 'black'; // Silgranit čierna
  const disk = (dia: number, z: number, h: number, m: MaterialId): FixturePart => ({ ...p(cx - dia / 2, cy - dia / 2, dia, dia, z, h, m), r: ALL(dia / 2), noDims: true });
  return named('Drez Blanco Etagon 500-U čierny (podstavný)', [
    { ...p(x0, y0, w, d, under - 8, 8, mat), noDims: true, model: 'Blanco Etagon 500-U Silgranit, čierna – podstavný drez 530 × 460, misa 500 × 400 × 200, výrez 510 × 440' }, // príruba pod doskou
    // misa: steny a dno
    { ...p(ix0, iy0, ix1 - ix0, t, zb, under - 8 - zb, mat), noDims: true },
    { ...p(ix0, iy1 - t, ix1 - ix0, t, zb, under - 8 - zb, mat), noDims: true },
    { ...p(ix0, iy0 + t, t, iy1 - iy0 - 2 * t, zb, under - 8 - zb, mat), noDims: true },
    { ...p(ix1 - t, iy0 + t, t, iy1 - iy0 - 2 * t, zb, under - 8 - zb, mat), noDims: true },
    { ...p(ix0 + t, iy0 + t, ix1 - ix0 - 2 * t, iy1 - iy0 - 2 * t, zb, t, mat), noDims: true },
    // výpusť: sitko Ø 70, tmavé vnútro, zátka
    disk(70, zb + t, 1, 'black'),
    disk(54, zb + t, 1.5, 'grey-gloss'),
    disk(22, zb + t, 3, 'black'),
    // sifón pod misou
    { ...disk(40, zb - 120, 120, 'steel') },
  ]);
}

/** Páková drezová batéria s vysokým otočným výtokom (chróm) za misou. */
function sinkFaucet(): FixturePart[] {
  const cx = SINK.x0 + SINK.w / 2;
  const cy = SINK.y0 - 30; // za výrezom v doske
  const cyl = (dia: number, x: number, y: number, z: number, h: number, mat: MaterialId = 'steel'): FixturePart => ({
    ...p(x - dia / 2, y - dia / 2, dia, dia, z, h, mat),
    r: ALL(dia / 2),
    noDims: true, // nad doskou – do výšky linky sa nepočíta, štítok batérie ráta celú časť
  });
  const reach = 210;
  return named('Drezová batéria Grohe QuickFix Start', [
    { ...cyl(56, cx, cy, K.top, 5), model: 'Grohe QuickFix Start – drezová batéria (farba neurčená – zobrazená chrómová)' }, // rozeta
    cyl(42, cx, cy, K.top + 5, 225), // telo
    { ...p(cx + 21, cy - 8, 62, 16, K.top + 185, 12, 'steel'), noDims: true }, // páka
    { ...p(cx + 76, cy - 10, 14, 20, K.top + 180, 22, 'steel'), noDims: true }, // koniec páky
    cyl(28, cx, cy, K.top + 230, 160), // stĺpik výtoku
    { ...p(cx - 14, cy, 28, reach, K.top + 362, 28, 'steel'), noDims: true }, // rameno nad misu
    { ...cyl(32, cx, cy + reach, K.top + 300, 62), noDims: true }, // hlavica
    { ...cyl(22, cx, cy + reach, K.top + 296, 4, 'black'), noDims: true }, // perlátor
  ]);
}

const kitchenRun: Fixture = {
  id: 'n-kuchyna-linka',
  label: 'Kuchynská linka do L (Hickory, drážky Ceramic Red, doska K750 Travertine)',
  kind: 'kitchen',
  states: NEW,
  note: 'detail OBYTNÁ MÍSTNOST M 1:30: hĺbka 650, výška 912 (sokel 100, doska 12), moduly 550 | 800 | 550 | 650 a 910 | 450 | 450; varná doska s integrovaným odsávaním; rozmery koordinovať so spotrebičmi',
  parts: (() => {
    const planeE = K.wallE - K.depth; // líce východnej linky (čelá smerom na západ)
    const planeS = K.wallS + K.depth; // líce južnej linky (čelá smerom na sever)
    const eMods: [number, number][] = [
      [K.wallS + K.depth + 550 + 800, K.endN],
      [K.wallS + K.depth + 550, K.wallS + K.depth + 550 + 800],
      [K.wallS + K.depth, K.wallS + K.depth + 550],
    ];
    const sMods: [number, number][] = [
      [planeE - 910, planeE],
      [planeE - 910 - 450, planeE - 910],
    ];
    const roundEnd = { x0: K.endW, x1: K.endW + 450 };
    return [
      // sokel (vtiahnutý o 50 mm), korpusy
      p(planeE + 50, K.wallS, K.depth - 50, K.endN - K.wallS - 50, 0, K.plinth, 'black'),
      { ...p(roundEnd.x0 + 50, K.wallS, planeE - roundEnd.x0 - 50, K.depth - 50, 0, K.plinth, 'black'), r: { nw: 400 } },
      // slepý roh 650 + modul 550 pri rohu: rohový výsuv (magic corner) – predné koše na čelách, zadné zo slepého rohu
      ...cornerUnit(eMods[2][0], eMods[2][1], planeE),
      // umývačka 450 (integrovaná, výkres: „myčka“) – sklápacie dvierka s dekorom, nerezová vaňa a koše
      ...dishwasher(sMods[1][0], sMods[1][1], planeS),
      // modul drezu 910: dutý korpus, výsuv s košmi na triedený odpad
      ...named('Drez 910 – výsuv s košmi na odpad', sinkModule(sMods[0][0], sMods[0][1], planeS)),
      // oblý koncový modul 450: oblé dvierka R 450 (pánt na západnom boku), vnútri 2 police
      ...roundEndUnit(roundEnd.x0, planeS),
      // čelá východnej linky: zásuvky; roh 650 je slepý (prístup zo susedných modulov)
      ...eMods.slice(0, 2).flatMap(([a, b], i) => {
        const name = ['modul 550 pri regáli', 'modul 800 pod varnou doskou', 'modul 550 pri rohu'][i];
        return named(`Zásuvky – ${name}`, drawerModule(a, b, planeE, name, i === 1));
      }),
      // úchopové drážky Ceramic Red (zapustené 15 mm za lícom)
      p(planeE + 15, K.wallS + K.depth, 5, K.endN - K.wallS - K.depth, K.plinth + 410, K.groove, 'ceramic-red'),
      p(planeE + 15, K.wallS + K.depth, 5, K.endN - K.wallS - K.depth, K.plinth + 410 + K.groove + 200, K.groove, 'ceramic-red'),
      p(roundEnd.x1, planeS - 20, planeE - roundEnd.x1, 5, K.plinth + 780, K.groove, 'ceramic-red'),
      // pracovná doska 12 mm K750 Agra Travertine (roh pri dverách R 450)
      p(planeE, K.wallS, K.depth, K.endN - K.wallS, K.top - K.worktop, K.worktop, 'travertine'),
      // južná doska s výrezom pre drez (460 × 420, 10 mm pod lemom)
      { ...p(K.endW, K.wallS, SINK.x0 + 10 - K.endW, K.depth, K.top - K.worktop, K.worktop, 'travertine'), r: { nw: 450 } },
      p(SINK.x0 + SINK.w - 10, K.wallS, planeE - (SINK.x0 + SINK.w - 10), K.depth, K.top - K.worktop, K.worktop, 'travertine'),
      p(SINK.x0 + 10, K.wallS, SINK.w - 20, SINK.y0 + 10 - K.wallS, K.top - K.worktop, K.worktop, 'travertine'),
      p(SINK.x0 + 10, SINK.y0 + SINK.d - 10, SINK.w - 20, planeS - (SINK.y0 + SINK.d - 10), K.top - K.worktop, K.worktop, 'travertine'),
      // spotrebiče a drez
      // varná doska nad modulom 800 (stred modulu), 50 mm od čela linky
      ...hob(planeE + 50, (eMods[1][0] + eMods[1][1]) / 2),
      ...plinthVent(planeE + 50, eMods[1][0], eMods[1][1]),
      ...sink(),
      ...sinkFaucet(),
    ];
  })(),
};

/**
 * Zástena (obklad) za linkou od dosky po horné skrinky / police: východná stena K750 Travertine
 * (ako doska), južná stena sivý lesk (ako horné skrinky). Samostatný kus, aby sa dala meniť zvlášť.
 */
const kitchenSplash: Fixture = {
  id: 'n-kuchyna-zastena',
  label: 'Zástena za kuchynskou linkou (obklad)',
  kind: 'kitchen',
  states: NEW,
  note: 'detail OBYTNÁ MÍSTNOST M 1:30: obklad medzi doskou a hornými skrinkami; východná stena K750 Travertine, južná stena sivý lesk',
  parts: [
    { ...p(K.wallE - 10, K.wallS, 10, K.endN - K.wallS, K.top, K.upperZ - K.top, 'travertine'), name: 'Zástena – východná stena' },
    { ...p(K.endW, K.wallS, K.wallE - 10 - K.endW, 10, K.top, K.upperZ - K.top, 'grey-gloss'), name: 'Zástena – južná stena' },
  ],
};

/** pevná lišta pri východnej stene vedľa hornej skrinky 650 (pánty pri stene) */
const UPPER_WALL_FILLER = 30;
const kitchenUpper: Fixture = {
  id: 'n-kuchyna-horne',
  label: 'Horné skrinky nad južnou linkou (lakovaná MDF, vysoký lesk)',
  kind: 'kitchen',
  states: NEW,
  note: 'detail M 1:30: 650 | 455 | 455 | 450 | 450, hĺbka 300, výška 1053 (1612–2665); otváranie potiahnutím dvierok presahujúcich pod korpus',
  parts: (() => {
    const front = K.wallS + K.upperDepth;
    const widths = [650, 455, 455, 450, 450];
    // dvojice 455 a 450 sa otvárajú od seba; 650 pri stene má pánty pri východnej stene (otvára sa k stene) –
    // pri stene je pevná lišta 30, inak by hrana dvierok pri otváraní narazila do steny
    const hinges = ['end', 'end', 'start', 'end', 'start'] as const;
    const x0 = K.endW;
    const x1 = K.wallE;
    const y0 = K.wallS;
    const d = K.upperDepth - KF;
    const z0 = K.upperZ + 20;
    const z1 = CEILING;
    // dutý korpus: dno a západný bok v sivom lesku (vidno ich), vnútro biele, 2 police v každom module
    const out: FixturePart[] = [
      p(x0, y0, x1 - x0, 8, z0, z1 - z0, 'white-matte'),
      p(x0, y0 + 8, x1 - x0, d - 8, z0, KB, 'grey-gloss'),
      p(x0, y0 + 8, x1 - x0, d - 8, z1 - KB, KB, 'white-matte'),
      p(x0, y0 + 8, KB, d - 8, z0 + KB, z1 - z0 - 2 * KB, 'grey-gloss'),
      p(x1 - KB, y0 + 8, KB, d - 8, z0 + KB, z1 - z0 - 2 * KB, 'white-matte'),
    ];
    let x = x1;
    widths.forEach((w, i) => {
      const a = x - w;
      if (i < widths.length - 1) out.push(p(a - KB / 2, y0 + 8, KB, d - 8, z0 + KB, z1 - z0 - 2 * KB, 'white-matte'));
      const s0 = i === widths.length - 1 ? a + KB : a + KB / 2;
      const s1 = i === 0 ? x - KB : x - KB / 2;
      for (const z of [1980, 2320]) out.push(p(s0, y0 + 8, s1 - s0, d - 8 - 20, z, KB, 'white-matte'));
      const filler = i === 0 ? UPPER_WALL_FILLER : 0;
      if (filler) out.push({ ...p(x - filler, front - KF, filler, KF, K.upperZ, CEILING - K.upperZ, 'grey-gloss'), front: true });
      out.push({
        ...p(a + KJ, front - KF, w - KJ - (filler ? filler + KJ : 0), KF, K.upperZ, CEILING - K.upperZ, 'grey-gloss'),
        swing: { hinge: hinges[i], toward: 'y+', label: `Kuchyňa – horná skrinka ${w} (${i + 1}. od steny)` },
      });
      x = a;
    });
    return out;
  })(),
};

const kitchenShelves: Fixture = {
  id: 'n-kuchyna-police',
  label: 'Police pri východnej stene (K750 Travertine a Hickory)',
  kind: 'furniture',
  states: NEW,
  note: 'detail M 1:30: travertínová polica 1500 × 180 vo výške 1612 (roh R 90), hickory polica 1000 × 180 vo výške 1345, hrúbka 18',
  dimsPerPart: true,
  parts: [
    { ...p(K.wallE - 180, K.endN - 1500 + 142, 180, 1500, K.upperZ, 18, 'travertine'), r: { nw: 90 } },
    p(K.wallE - 180, K.wallS + K.upperDepth, 170, 1000 - K.upperDepth, 1345, 18, 'hickory'),
  ],
};

// Jedálenský kút: stred stola podľa pôdorysu zariadenia M 1:50 (premerané z výkresu: 1 px = 5,88 mm pri 3× vykreslení,
// kontrola mierky na zakótovanej TV skrinke 2000 a stolíku Ø 700). Stôl a stoličky podľa výberu:
// rozkladací stôl Arlo (TeakPeak, masívny dub) a stoličky Ironica (TON); poloha, priemer a počet stoličiek sa menia v aplikácii.

export type DiningOptions = {
  /** stred stola (mm) */
  cx: number;
  cy: number;
  /** priemer dosky pri zložení (mm) – ponuka Arlo */
  d: number;
  /** počet stoličiek okolo stola */
  chairs: number;
  /** model stoličiek */
  chair: ChairModel;
  /** vysunuté stoličky (poradie 1 … N); ostatné sú zasunuté pod stolom */
  out: number[];
  /** stôl rozložený: doska sa rozostúpi v osi x a vloží sa vložka (ARLO_EXT) – kruh → ovál */
  ext: boolean;
  /** otočenie stola so stoličkami okolo stredu stola (°, 0–179; stôl je súmerný) */
  rot: number;
};

export type ChairModel = 'ironica' | 'norma' | 'krylbo';
export const CHAIR_MODELS: { value: ChairModel; label: string; full: string }[] = [
  { value: 'ironica', label: 'Ironica', full: 'TON Ironica' },
  { value: 'norma', label: 'Norma', full: 'TeakPeak Norma' },
  { value: 'krylbo', label: 'Krylbo', full: 'IKEA Krylbo' },
];
// stred z pôdorysu (6260, 7390) posunutý o 60 mm na juh: stôl Ø 1200 so stoličkami by inak zasahoval do gauča
export const DINING_DEFAULT: DiningOptions = { cx: 6260, cy: 7330, d: 1200, chairs: 4, chair: 'ironica', out: [], ext: false, rot: 0 };
export const DINING_LIMITS = { chairs: { min: 0, max: 8 } } as const;
export const DINING_SIZES = [1000, 1200, 1300, 1400, 1500] as const;
/** id stola a stoličiek (stoličky: n-stolicka-1 … n-stolicka-N) */
export const isDiningId = (id: string) => id === 'n-stol' || /^n-stolicka-\d+$/.test(id);

/** o koľko sa vysunutá stolička odsunie od stola (mm) */
export const CHAIR_PULL = 350;

export function clampDining(o: Partial<DiningOptions>): DiningOptions {
  const c = clampDiningBase(o);
  const out = Array.isArray(o.out) ? [...new Set(o.out.filter((n) => Number.isInteger(n) && n >= 1 && n <= c.chairs))].sort((a, b) => a - b) : [];
  return { ...c, out };
}

function clampDiningBase(o: Partial<DiningOptions>): DiningOptions {
  const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : d);
  const L = DINING_LIMITS.chairs;
  return {
    cx: num(o.cx, DINING_DEFAULT.cx),
    cy: num(o.cy, DINING_DEFAULT.cy),
    d: (DINING_SIZES as readonly number[]).includes(o.d as number) ? (o.d as number) : DINING_DEFAULT.d,
    chairs: Math.min(L.max, Math.max(L.min, num(o.chairs, DINING_DEFAULT.chairs))),
    chair: CHAIR_MODELS.some((m) => m.value === o.chair) ? o.chair! : DINING_DEFAULT.chair,
    out: [] as number[],
    ext: o.ext === true,
    rot: (((num(o.rot, 0) % 180) + 180) % 180),
  };
}

/** vložka rozkladacieho stola Arlo podľa priemeru (teakpeak.cz: 100+40, 120+50, 130+50, 140+60, 150+60 cm) */
export const ARLO_EXT: Record<number, number> = { 1000: 400, 1200: 500, 1300: 500, 1400: 600, 1500: 600 };
/** dĺžka stola v osi x (pri rozložení priemer + vložka) */
export const tableLength = (o: Pick<DiningOptions, 'd' | 'ext'>) => o.d + (o.ext ? ARLO_EXT[o.d] : 0);

/**
 * Arlo (fotky teakpeak.cz): výška 760, doska 25 so skosenou spodnou hranou, pod ňou rovný štvorcový
 * rám (luby 70) a 4 šikmo roztiahnuté nohy v rohoch rámu (na uhlopriečkach), ktoré sa k zemi zužujú.
 * Pri rozložení sa polovice dosky rozídu na kladkách a do stredu sa vloží vložka; rám a nohy ostávajú.
 */
const ARLO = { h: 760, top: 25, apron: 70, legTop: 50, legFoot: 36, splay: 60, inset: 170, rail: 22 } as const;
/** Šikmá oblá tyč z bodu do bodu (stred osi, mm): r0 na začiatku, r1 na konci; diel je jej obálka. */
function rod(a: [number, number, number], b: [number, number, number], r0: number, r1: number, mat: MaterialId): FixturePart {
  const r = Math.max(r0, r1);
  const lo = [0, 1, 2].map((i) => Math.floor(Math.min(a[i], b[i]) - (i < 2 ? r : 0)));
  const hi = [0, 1, 2].map((i) => Math.ceil(Math.max(a[i], b[i]) + (i < 2 ? r : 0)));
  // vodorovná tyč: výška aspoň jej hrúbka
  if (hi[2] - lo[2] < 2 * r) {
    const m = (a[2] + b[2]) / 2;
    lo[2] = Math.floor(m - r);
    hi[2] = Math.ceil(m + r);
  }
  const rel = (q: [number, number, number]): [number, number, number] => [q[0] - lo[0], q[1] - lo[1], q[2] - lo[2]];
  return { ...p(lo[0], lo[1], hi[0] - lo[0], hi[1] - lo[1], lo[2], hi[2] - lo[2], mat), shape: { kind: 'rod', from: rel(a), to: rel(b), r0, r1 } };
}
const SIDES = [-1, 1] as const;

/** Ironica (TON 311035): š 440, hĺbka 470, výška 845, sedák vo výške 450, 410 × 400 */
const IRONICA = { w: 440, d: 470, h: 845, seat: 450, seatW: 410, seatD: 400 } as const;

/**
 * Stolička Ironica so stredom v (cx, cy), predkom k +y (nenatočená), podľa fotiek výrobcu: tenký oblý sedák
 * na dvoch hranoloch, 4 šikmé kónické nohy s priečkami do H, 7 tyčí operadla, ktoré sa nahor rozbiehajú,
 * a ohnutá horná opierka so zaoblenými koncami.
 */
function ironicaParts(cx: number, cy: number): FixturePart[] {
  const I = IRONICA;
  const y0 = cy - I.d / 2;
  const y1 = cy + I.d / 2;
  const seatZ = I.seat - 14;
  const seatY1 = y1 - 12;
  const seatY0 = seatY1 - I.seatD;
  const top = seatZ - 20;
  // os nohy vo výške z: predná / zadná, zľava / sprava
  const leg = (s: number, front: boolean, z: number): [number, number, number] => {
    const k = 1 - z / top;
    return front ? [cx + s * (150 + 57 * k), y1 - 92 + 78 * k, z] : [cx + s * (135 + 57 * k), y0 + 118 - 90 * k, z];
  };
  const legs = SIDES.flatMap((s) => [true, false].map((f) => rod(leg(s, f, 0), leg(s, f, top), 11, 17, 'hickory')));
  const blocks = SIDES.map((s) => p(cx + s * 142 - 22, y0 + 90, 44, 316, top, 20, 'hickory'));
  const zs = 235;
  const mid = (s: number): [number, number, number] => {
    const [a, b] = [leg(s, true, zs), leg(s, false, zs)];
    return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, zs];
  };
  const stretch = [...SIDES.map((s) => rod(leg(s, true, zs), leg(s, false, zs), 8, 8, 'hickory')), rod(mid(-1), mid(1), 8, 8, 'hickory')];
  const seat: FixturePart = {
    ...p(cx - I.seatW / 2, seatY0, I.seatW, I.seatD, seatZ, 14, 'hickory'),
    r: { sw: 120, se: 120, ne: 90, nw: 90 },
    shape: { kind: 'pad', n: 3, edge: 6, crown: -5, back: 0.9 },
  };
  const railH = 62;
  const railZ = I.h - railH;
  const rods = Array.from({ length: 7 }, (_, i) => {
    const t = (i / 6) * 2 - 1;
    return rod([cx + 128 * t, seatY0 + 26 + 34 * t * t, I.seat - 6], [cx + 172 * t, y0 + 11 + 26 * t * t, railZ + 14], 8.5, 6.5, 'hickory');
  });
  const rail: FixturePart = { ...p(cx - 205, y0, 410, 60, railZ, railH, 'hickory'), shape: { kind: 'bend', bow: 38, t: 20, round: 26, edge: 8, lean: 2, droop: 7 } };
  return [...named('Nohy', [...legs, ...stretch, ...blocks]), ...named('Sedák', [seat]), ...named('Operadlo', [...rods, rail])];
}

/** Norma (TeakPeak): š 530, hĺbka 430, výška 790, sedák 430 */
const NORMA = { w: 530, d: 430, h: 790, seat: 430 } as const;

/**
 * Stolička Norma so stredom v (cx, cy), predkom k +y, podľa fotiek výrobcu: oblé kónické nohy z dubu (zadné
 * pokračujú ako stojky operadla), luby pod sedákom, čalúnený sedák (poťah) a ohýbaný dubový panel operadla.
 */
function normaParts(cx: number, cy: number): FixturePart[] {
  const N = NORMA;
  const y0 = cy - N.d / 2;
  const y1 = cy + N.d / 2;
  const cushion = 45;
  const frame = N.seat - cushion;
  const fl = (s: number, z: number): [number, number, number] => [cx + s * (N.w / 2 - 15 - (28 * z) / frame), y1 - 15 - (22 * z) / frame, z];
  const bl = (s: number, z: number): [number, number, number] => [cx + s * (N.w / 2 - 15 - (28 * z) / frame), y0 + 18 + (32 * z) / frame, z];
  const legs = SIDES.flatMap((s) => [
    rod(fl(s, 0), fl(s, frame), 13, 20, 'oak'),
    rod(bl(s, 0), bl(s, frame), 13, 20, 'oak'),
    // stojka nad sedákom: zakloní sa dozadu a mierne dovnútra, končí za panelom
    rod(bl(s, frame), [cx + s * 182, y0 + 34, N.h - 55], 20, 11, 'oak'),
  ]);
  const zr = frame - 28;
  const lub = (a: [number, number, number], b: [number, number, number]) => rod(a, b, 14, 14, 'oak');
  const rails = [lub(fl(-1, zr), fl(1, zr)), lub(bl(-1, zr), bl(1, zr)), ...SIDES.map((s) => lub(fl(s, zr), bl(s, zr)))];
  const seat: FixturePart = {
    ...p(cx - N.w / 2 + 14, y0 + 30, N.w - 28, N.d - 30, frame, cushion, 'upholstery'),
    r: { sw: 60, se: 60, ne: 60, nw: 60 },
    shape: { kind: 'pad', n: 5, edge: 15, crown: 14, back: 0.94 },
  };
  const panelH = 190;
  const back: FixturePart = { ...p(cx - 235, y0, 470, 92, N.h - panelH, panelH, 'oak'), shape: { kind: 'bend', bow: 62, t: 13, round: 48, edge: 5, lean: 17 } };
  return [...named('Nohy', legs), ...named('Luby', rails), ...named('Sedák (poťah)', [seat]), ...named('Operadlo', [back])];
}

/** Krylbo (IKEA 605.667.45): š 550, hĺbka 510, výška 750, sedák vo výške 490 (š 490, h 410) */
const KRYLBO = { w: 550, d: 510, h: 750, seat: 490, seatW: 490, seatD: 410 } as const;

/**
 * Stolička Krylbo so stredom v (cx, cy), predkom k +y, podľa fotiek výrobcu: tenké šikmé kovové nohy
 * (vo farbe poťahu), hrubý oblý sedák a čalúnená škrupina operadla, ktorá obopína chrbát.
 */
function krylboParts(cx: number, cy: number): FixturePart[] {
  const K = KRYLBO;
  const y0 = cy - K.d / 2;
  const y1 = cy + K.d / 2;
  const seatT = 78;
  const seatZ = K.seat - seatT;
  const legs = SIDES.flatMap((s) => [
    rod([cx + s * (K.w / 2 - 10), y1 - 10, 0], [cx + s * 185, y1 - 85, seatZ + 14], 8, 9, 'fabric-beige'),
    rod([cx + s * (K.w / 2 - 25), y0 + 10, 0], [cx + s * 170, y0 + 150, seatZ + 14], 8, 9, 'fabric-beige'),
  ]);
  const seat: FixturePart = {
    ...p(cx - K.seatW / 2, y1 - 20 - K.seatD, K.seatW, K.seatD, seatZ, seatT, 'fabric-beige'),
    r: { sw: 120, se: 120, ne: 150, nw: 150 },
    shape: { kind: 'pad', n: 2.7, edge: 30, crown: 14, back: 0.94 },
  };
  const z = K.seat - 28;
  const shell: FixturePart = {
    ...p(cx - K.w / 2, y0, K.w, 262, z, K.h - z, 'fabric-beige'),
    r: { sw: 120, se: 120, ne: 0, nw: 0 },
    shape: { kind: 'bend', bow: 175, t: 46, round: 120, edge: 21, lean: 41 },
  };
  return [...named('Nohy (kov)', legs), ...named('Sedák', [seat]), ...named('Operadlo', [shell])];
}

const CHAIR_GEOMETRY: Record<ChairModel, { d: number; w: number; /** o koľko je predok sedáku zasunutý pod dosku */ tuck: number; parts: (cx: number, cy: number) => FixturePart[]; label: string; note: string }> = {
  ironica: { d: IRONICA.d, w: IRONICA.w, tuck: 180, parts: ironicaParts, label: 'Stolička TON Ironica (311035)', note: 'TON Ironica – hladké operadlo a sedák; š 440, h 470, v 845, sedák 450' },
  norma: { d: NORMA.d, w: NORMA.w, tuck: 180, parts: normaParts, label: 'Stolička TeakPeak Norma (látka)', note: 'TeakPeak Norma – masívny dub, sedák čalúnený (poťah Lux); š 530, h 430, v 790, sedák 430' },
  krylbo: { d: KRYLBO.d, w: KRYLBO.w, tuck: 220, parts: krylboParts, label: 'Stolička IKEA Krylbo', note: 'IKEA KRYLBO – čalúnená, kovové nohy; š 550, h 510, v 750, sedák 490' },
};

/** Stôl Arlo a stoličky zvoleného modelu okolo neho, natočené k stredu stola. */
export function diningFixtures(opts: DiningOptions = DINING_DEFAULT): Fixture[] {
  const o = clampDining(opts);
  const A = ARLO;
  const r = o.d / 2;
  const ext = ARLO_EXT[o.d];
  const half = o.ext ? ext / 2 : 0; // o koľko sa každá polovica dosky posunie v osi x
  const L = o.d + 2 * half;
  const under = A.h - A.top;
  // rám pod doskou: štvorec, nohy v jeho rohoch (na uhlopriečkach) na polomere legR
  const legR = r - A.inset;
  const a = Math.round(legR / Math.SQRT2); // polovica strany rámu po os nôh
  const top = (w: number, dd: number, z: number, h: number): FixturePart => ({
    ...p(o.cx - w / 2, o.cy - dd / 2, w, dd, z, h, 'hickory'),
    r: { sw: dd / 2, se: dd / 2, ne: dd / 2, nw: dd / 2 },
  });
  const rails = [
    p(o.cx - a + A.legTop / 2, o.cy - a - A.rail / 2, 2 * a - A.legTop, A.rail, under - A.apron, A.apron, 'hickory'),
    p(o.cx - a + A.legTop / 2, o.cy + a - A.rail / 2, 2 * a - A.legTop, A.rail, under - A.apron, A.apron, 'hickory'),
    p(o.cx - a - A.rail / 2, o.cy - a + A.legTop / 2, A.rail, 2 * a - A.legTop, under - A.apron, A.apron, 'hickory'),
    p(o.cx + a - A.rail / 2, o.cy - a + A.legTop / 2, A.rail, 2 * a - A.legTop, under - A.apron, A.apron, 'hickory'),
  ];
  const legs = [
    [1, 1],
    [-1, 1],
    [-1, -1],
    [1, -1],
  ].map(([sx, sy]): FixturePart => {
    const k = a + A.splay * Math.SQRT1_2;
    const q = rod([o.cx + sx * k, o.cy + sy * k, 0], [o.cx + sx * a, o.cy + sy * a, under], A.legFoot / 2, A.legTop / 2, 'hickory');
    return { ...q, shape: { ...(q.shape as Extract<PartShape, { kind: 'rod' }>), square: true } };
  });
  const table: Fixture = {
    id: 'n-stol',
    label: o.ext ? `Jedálenský stôl Arlo ${L} × ${o.d} (rozložený, vložka ${ext})` : `Jedálenský stôl Arlo Ø ${o.d} (rozkladací +${ext})`,
    kind: 'furniture',
    states: NEW,
    note: `TeakPeak Arlo – masívny dub, lak; výška ${A.h}, rozkladací o ${ext} mm (vnútorný kladkový systém)${o.ext ? ', rozložený' : ''}; poloha zvolená v aplikácii`,
    parts: [
      // doska 25: horných 17 v plnom tvare, spodných 8 užšie – skosená spodná hrana pôsobí tenko
      ...named(o.ext ? `Doska (rozložená, vložka ${ext})` : 'Doska', [top(L, o.d, A.h - 17, 17), top(L - 40, o.d - 40, under, 8)]),
      ...named('Rám', rails),
      ...named('Noha', legs),
    ],
  };
  // stoličky po obvode zasunuté: predok sedáku `tuck` pod doskou, no aspoň 40 mm pred nohou stola,
  // ktorá stojí pred stoličkou (noha bokom mimo šírky stoličky ju nebrzdí)
  const C = CHAIR_GEOMETRY[o.chair];
  const chairs = Array.from({ length: o.chairs }, (_, i): Fixture => {
    // stoličky medzi nohami (nohy sú na uhlopriečkach): prvá na západe, ďalšie proti smeru hodín
    const deg = 180 + (i * 360) / o.chairs;
    const t = (deg * Math.PI) / 180;
    // pri rozloženom stole sa stolička na konci posunie s polovicou dosky
    const shift = Math.abs(Math.cos(t)) < 1e-6 ? 0 : Math.sign(Math.cos(t)) * half;
    // noha stola pred stoličkou (v smere k stredu) ju zastaví 40 mm pred sebou; nohy sa nehýbu
    const legLimit = Math.max(
      ...[45, 135, 225, 315].map((l) => {
        const lx = legR * Math.cos((l * Math.PI) / 180) - shift;
        const ly = legR * Math.sin((l * Math.PI) / 180);
        const ahead = lx * Math.cos(t) + ly * Math.sin(t);
        const aside = Math.abs(-lx * Math.sin(t) + ly * Math.cos(t));
        return ahead > 0 && aside < C.w / 2 + A.legTop / 2 + 10 ? ahead + A.legTop / 2 + 40 : 0;
      }),
    );
    const R = Math.max(r - C.tuck, legLimit) + C.d / 2;
    // vysunutá stolička je ďalej od stola (ako keď si niekto ide sadnúť)
    const rr = R + (o.out.includes(i + 1) ? CHAIR_PULL : 0);
    const cx = Math.round(o.cx + shift + rr * Math.cos(t));
    const cy = Math.round(o.cy + rr * Math.sin(t));
    return {
      id: `n-stolicka-${i + 1}`,
      label: C.label,
      kind: 'furniture',
      states: NEW,
      note: C.note,
      // predok (+y) k stredu stola
      yaw: { x: cx, y: cy, deg: Math.round((deg + 90) * 10) / 10 },
      parts: C.parts(cx, cy),
    };
  });
  if (!o.rot) return [table, ...chairs];
  // otočenie celého kútu okolo stredu stola: stôl dostane natočenie, stoličky sa presunú po kružnici
  const t = (o.rot * Math.PI) / 180;
  const turn = (x: number, y: number) => ({
    x: Math.round(o.cx + (x - o.cx) * Math.cos(t) - (y - o.cy) * Math.sin(t)),
    y: Math.round(o.cy + (x - o.cx) * Math.sin(t) + (y - o.cy) * Math.cos(t)),
  });
  return [
    { ...table, yaw: { x: o.cx, y: o.cy, deg: o.rot } },
    ...chairs.map((c) => {
      const q = turn(c.yaw!.x, c.yaw!.y);
      const dx = q.x - c.yaw!.x;
      const dy = q.y - c.yaw!.y;
      return { ...c, yaw: { x: q.x, y: q.y, deg: Math.round((c.yaw!.deg + o.rot) * 10) / 10 }, parts: c.parts.map((pp) => ({ ...pp, x: pp.x + dx, y: pp.y + dy })) };
    }),
  ];
}

/** Korpus závesnej skrinky pod TV: bočnice, priečka, chrbát, dno, strop a police (vnútro biele). */
function tvCabinetBody(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): FixturePart[] {
  const mid = (y0 + y1) / 2;
  const inner = (a: number, b: number) => [
    p(x0, a, x1 - x0 - KB, b - a, z0 + KB, 0, 'white-matte'),
    p(x0, a, x1 - x0 - KB - 20, b - a, (z0 + z1) / 2, KB, 'white-matte'),
  ];
  return [
    p(x0, y0, x1 - x0, KB, z0, z1 - z0, 'ceramic-red'),
    p(x0, y1 - KB, x1 - x0, KB, z0, z1 - z0, 'ceramic-red'),
    p(x0, mid - KB / 2, x1 - x0 - KB, KB, z0 + KB, z1 - z0 - 2 * KB, 'white-matte'),
    p(x1 - KB, y0 + KB, KB, y1 - y0 - 2 * KB, z0, z1 - z0, 'white-matte'),
    p(x0, y0 + KB, x1 - x0 - KB, y1 - y0 - 2 * KB, z0, KB, 'ceramic-red'),
    p(x0, y0 + KB, x1 - x0 - KB, y1 - y0 - 2 * KB, z1 - KB, KB, 'white-matte'),
    ...inner(y0 + KB, mid - KB / 2).slice(1),
    ...inner(mid + KB / 2, y1 - KB).slice(1),
  ];
}

// ── Gauč (sedačka) s voliteľným tvarom a veľkosťou ─────────────────────────────
// Predvolený = pôdorys M 1:50: operadlo 200, hĺbka 753 (sedák 553), ležadlo 1299 × 853, opierky 147.
// Výkres ju kreslí 2305 dlhú až pod okno – zasahovala by do sedacieho parapetu (detail M 1:30),
// preto severný koniec ostáva 40 mm pred ním a dĺžka sa mení smerom k jedálni.
export type SofaShape = 'lezadlo-vpravo' | 'lezadlo-vlavo' | 'rovny';
export type OttomanShape = 'ziadny' | 'stvorcovy' | 'okruhly' | 'obdlznikovy';
export type RugShape = 'ziadny' | 'obdlznik' | 'okruhly' | 'ovalny';
export type SofaOptions = {
  /** model gauča z katalógu (Bonami) v skutočných rozmeroch; '' = vlastný tvar a rozmery nižšie */
  model: string;
  shape: SofaShape;
  /** celková dĺžka pozdĺž steny vrátane opierok (mm) */
  length: number;
  /** hĺbka sedacej časti vrátane operadla (mm) */
  depth: number;
  /** dĺžka ležadla od steny (mm) */
  chaise: number;
  /** podsedák pred gaučom (vo výkrese nie je) */
  ottoman: OttomanShape;
  /** koberec: tvar, šírka (od gauča k TV) a dĺžka (pozdĺž gauča); okrúhly má priemer = šírka */
  rug: RugShape;
  rugW: number;
  rugD: number;
  /** konferenčný stolík: tvar a posun od predvolenej polohy (mm, ťahaním v 3D) */
  coffee: CoffeeShape;
  coffeeDX: number;
  coffeeDY: number;
  /** posun podsedáku od predvolenej polohy (mm, ťahaním v 3D) */
  ottomanDX: number;
  ottomanDY: number;
  /** posun celého gauča (s kobercom, stolíkom a podsedákom) od polohy z výkresu (mm, ťahaním v 3D) */
  sofaDX: number;
  sofaDY: number;
  /** posun samotného koberca (mm, ťahaním v 3D) */
  rugDX: number;
  rugDY: number;
};
export type CoffeeShape = 'okruhly' | 'stvorcovy' | 'obdlznikovy' | 'ovalny';
export const SOFA_DEFAULT: SofaOptions = {
  model: '',
  shape: 'lezadlo-vpravo', length: 2130, depth: 753, chaise: 1299, ottoman: 'ziadny', rug: 'obdlznik', rugW: 1180, rugD: 1873,
  coffee: 'okruhly', coffeeDX: 0, coffeeDY: 0, ottomanDX: 0, ottomanDY: 0, sofaDX: 0, sofaDY: 0, rugDX: 0, rugDY: 0,
};
/** konferenčný stolík: [šírka x, dĺžka y] v mm; dlhšia strana pozdĺž gauča */
export const COFFEE_SHAPES: { value: CoffeeShape; label: string; size: [number, number] }[] = [
  { value: 'okruhly', label: 'Kruh', size: [700, 700] },
  { value: 'stvorcovy', label: 'Štvorec', size: [700, 700] },
  { value: 'obdlznikovy', label: 'Obdĺžnik', size: [600, 1100] },
  { value: 'ovalny', label: 'Ovál', size: [600, 1100] },
];
/** najväčší posun stolíka a podsedáku ťahaním (mm) – aby neodišli z obývačky */
const MOVE_MAX = 3000;
/** rozsahy ovládania (mm) */
export const SOFA_LIMITS = {
  length: { min: 1400, max: 3000, chaiseMin: 1800 },
  depth: { min: 700, max: 1100 },
  chaise: { min: 1100, max: 1900 },
  rugW: { min: 600, max: 2400 },
  rugD: { min: 600, max: 3000 },
} as const;
export const OTTOMAN_SHAPES: { value: OttomanShape; label: string; size: [number, number] }[] = [
  { value: 'ziadny', label: 'Žiadny', size: [0, 0] },
  { value: 'stvorcovy', label: 'Štvorec', size: [600, 600] },
  { value: 'okruhly', label: 'Kruh', size: [600, 600] },
  { value: 'obdlznikovy', label: 'Obdĺžnik', size: [500, 900] },
];
export const RUG_SHAPES: { value: RugShape; label: string }[] = [
  { value: 'ziadny', label: 'Žiadny' },
  { value: 'obdlznik', label: 'Obdĺžnik' },
  { value: 'okruhly', label: 'Kruh' },
  { value: 'ovalny', label: 'Ovál' },
];
export const SOFA_SHAPES: { value: SofaShape; label: string }[] = [
  { value: 'lezadlo-vpravo', label: 'Ležadlo vpravo' },
  { value: 'lezadlo-vlavo', label: 'Ležadlo vľavo' },
  { value: 'rovny', label: 'Rovný' },
];
/** vrch sedacieho parapetu = spodok rámu balkónových dverí a nízkych okien (DPS) */
const SEAT_SILL = 300;

/**
 * Sedací parapet (detail OBYV M 1:30): x 4190 (stena) – 4590, y 7793 (kuchyňa) – 10773, výška 300.
 * Pri kuchyni oblý predný roh R 400 cez celú hĺbku – tento koniec je plný; ďalej dutý úložný
 * priestor s 3 výklopnými vekami (pánty pri stene, sedák 40 sa dvíha spolu s vekom 18).
 */
/** pôvodný schod k balkónovým dverám (zariadenie-sucasne f-schod-obyvacka) – ostáva vnútri parapetu */
const STEP = { y0: 8393, y1: 8393 + 880, d: 250, h: 125 } as const;

function seatSillParts(): FixturePart[] {
  const x0 = 4190;
  const x1 = 4590;
  const y0 = 10773 - 2980;
  const y1 = 10773;
  const R = 400;
  const B = 18;
  const lidZ = SEAT_SILL - 40 - B;
  const cushion = SEAT_SILL - 40;
  const round = { se: R };
  const s0 = y0 + R; // začiatok úložného priestoru
  const n = 3;
  const J = 2; // škára medzi vekami
  const lw = (y1 - B - s0 - (n - 1) * J) / n;
  const lids = Array.from({ length: n }, (_, i) => {
    const a = Math.round(s0 + i * (lw + J));
    const b = Math.round(s0 + i * (lw + J) + lw);
    const lift = { hinge: 'x-' as const, door: `parapet-veko-${i + 1}`, label: `Sedací parapet – veko ${i + 1}`, angle: 80 };
    return { a, b, lift };
  });
  return [
    // oblý koniec pri kuchyni (plný) – korpus a sedák s rohom R 400
    ...named('Sedací parapet – oblý koniec R 400', [
      { ...p(x0, y0, x1 - x0, R, 0, lidZ + B, 'hickory'), r: round },
      { ...p(x0, y0, x1 - x0, R, cushion, 40, 'cashmere'), r: round },
    ]),
    ...named('Sedací parapet – korpus', [
      p(x1 - B, s0, B, y1 - s0, 0, lidZ, 'hickory'), // predná stena
      p(x0, y1 - B, x1 - x0 - B, B, 0, lidZ + B, 'hickory'), // čelo pri rohovom okne
      // dno: nad pôvodným schodom (nebúra sa, ostáva vnútri parapetu) leží na schode
      p(x0, s0, x1 - x0 - B, STEP.y0 - s0, 0, B, 'white-matte'),
      p(x0, STEP.y0, x1 - x0 - B, STEP.y1 - STEP.y0, STEP.h, B, 'white-matte'),
      p(x0 + STEP.d, STEP.y0, x1 - x0 - B - STEP.d, STEP.y1 - STEP.y0, 0, B, 'white-matte'),
      p(x0, STEP.y1, x1 - x0 - B, y1 - B - STEP.y1, 0, B, 'white-matte'),
      // priečky (nad schodom začínajú na dne nad schodom)
      ...lids.slice(1).map(({ a }) => {
        const y = a - J / 2 - B / 2;
        const z = y + B > STEP.y0 && y < STEP.y1 ? STEP.h + B : B;
        return p(x0, y, x1 - x0 - B, B, z, lidZ - z, 'white-matte');
      }),
    ]),
    ...lids.flatMap(({ a, b, lift }, i) =>
      named(`Sedací parapet – veko ${i + 1} so sedákom`, [
        { ...p(x0 + 2, a, x1 - x0 - 2, b - a, lidZ, B, 'hickory'), lift },
        { ...p(x0 + 2, a, x1 - x0 - 2, b - a, cushion, 40, 'cashmere'), lift },
      ]),
    ),
  ];
}
const SOFA_FIX = { x0: 5201, y1: 10373 - 40, arm: 147, back: 200, chaiseW: 853, seatH: 430, armH: 630, backH: 400 };
export const SOFA_IDS = ['n-sedacka', 'n-koberec', 'n-konferencny-stolik', 'n-podsedak'] as const;

/** Obmedzí voľby na povolený rozsah (aj uložené z prehliadača). */
export function clampSofa(o: Partial<SofaOptions>): SofaOptions {
  const L = SOFA_LIMITS;
  const shape = SOFA_SHAPES.some((x) => x.value === o.shape) ? o.shape! : SOFA_DEFAULT.shape;
  const num = (v: unknown, d: number, lo: number, hi: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(Math.min(hi, Math.max(lo, v)) / 10) * 10 || lo : d);
  const lenMin = shape === 'rovny' ? L.length.min : L.length.chaiseMin;
  const depth = num(o.depth, SOFA_DEFAULT.depth, L.depth.min, L.depth.max);
  const keep = (v: unknown, d: number, lo: number, hi: number) => (v === d ? d : num(v, d, lo, hi));
  const shift = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(Math.min(MOVE_MAX, Math.max(-MOVE_MAX, v))) : 0);
  return {
    model: sofaModel(o.model) ? o.model! : '',
    shape,
    ottoman: OTTOMAN_SHAPES.some((x) => x.value === o.ottoman) ? o.ottoman! : SOFA_DEFAULT.ottoman,
    rug: RUG_SHAPES.some((x) => x.value === o.rug) ? o.rug! : SOFA_DEFAULT.rug,
    rugW: keep(o.rugW, SOFA_DEFAULT.rugW, L.rugW.min, L.rugW.max),
    rugD: keep(o.rugD, SOFA_DEFAULT.rugD, L.rugD.min, L.rugD.max),
    // predvolené hodnoty z výkresu nie sú na desiatky – nechať ich presne
    length: o.length === SOFA_DEFAULT.length ? o.length : num(o.length, SOFA_DEFAULT.length, lenMin, L.length.max),
    depth: o.depth === SOFA_DEFAULT.depth ? SOFA_DEFAULT.depth : depth,
    chaise: o.chaise === SOFA_DEFAULT.chaise ? SOFA_DEFAULT.chaise : num(o.chaise, SOFA_DEFAULT.chaise, Math.max(L.chaise.min, depth + 200), L.chaise.max),
    coffee: COFFEE_SHAPES.some((x) => x.value === o.coffee) ? o.coffee! : SOFA_DEFAULT.coffee,
    coffeeDX: shift(o.coffeeDX),
    coffeeDY: shift(o.coffeeDY),
    ottomanDX: shift(o.ottomanDX),
    ottomanDY: shift(o.ottomanDY),
    sofaDX: shift(o.sofaDX),
    sofaDY: shift(o.sofaDY),
    rugDX: shift(o.rugDX),
    rugDY: shift(o.rugDY),
  };
}

/** Konferenčný stolík zvoleného tvaru so stredom (cx, cy): doska 20 na podnoži (o 70 mm menšej), výška 400. */
function coffeeTable(o: SofaOptions, cx: number, cy: number): Fixture {
  const c = COFFEE_SHAPES.find((x) => x.value === o.coffee)!;
  const [w, d] = c.size;
  const box = (inset: number, z: number, h: number): FixturePart => {
    const q = p(Math.round(cx - w / 2 + inset), Math.round(cy - d / 2 + inset), w - 2 * inset, d - 2 * inset, z, h, 'hickory');
    const rr = o.coffee === 'okruhly' || o.coffee === 'ovalny' ? (w - 2 * inset) / 2 : 0;
    return rr ? { ...q, r: ALL(rr) } : q;
  };
  const moved = o.coffeeDX !== 0 || o.coffeeDY !== 0;
  return {
    id: 'n-konferencny-stolik',
    label: o.coffee === 'okruhly' ? 'Konferenčný stolík Ø 700' : `Konferenčný stolík – ${c.label.toLowerCase()} ${d} × ${w}`,
    kind: 'furniture',
    states: NEW,
    note: o.coffee === 'okruhly' && !moved ? PLAN : 'tvar a poloha zvolené v aplikácii (výkres: Ø 700)',
    parts: [box(0, 380, 20), box(70, 0, 380)],
  };
}

/**
 * Strana rohu / ležadla modelu v pôdoryse: Bonami „levý roh“ (vľavo pri pohľade spredu) = vpravo pri
 * sedení = na juhu pri jedálni; variabilný roh podľa voľby tvaru (ležadlo vpravo / vľavo).
 */
export function sofaModelSide(m: SofaModel, shape: SofaShape): 'juh' | 'sever' {
  if (m.strana === 'lavy') return 'juh';
  if (m.strana === 'pravy') return 'sever';
  return shape === 'lezadlo-vlavo' ? 'sever' : 'juh';
}
/** šírka ležadla – Bonami ju neuvádza (odhad 950, ak model nemá `chaiseW`); roh do „L“ má šírku základnej časti */
const MODEL_CHAISE_W = 950;

type Cushion = Extract<PartShape, { kind: 'cushion' }>;
/**
 * Čalúnenie podľa fotiek výrobcu: tvar sedákov, opierok a chrbtových vankúšov. `cell` = šírka jedného
 * vankúša / poľa prešitia v mm (počet sa zaokrúhli podľa dĺžky), `split` = samostatné vankúše namiesto švov.
 */
type SofaStyle = {
  seat: Omit<Cushion, 'kind' | 'seams'> & { cell: number; cellD?: number; split?: boolean; /** výška sedacieho vankúša; pod ním je korpus (0 = jeden kus až po zem) */ t: number };
  arm: Omit<Cushion, 'kind'>;
  back: Omit<Cushion, 'kind' | 'seams'> & { cell: number; cellZ?: number; split?: boolean; /** hrúbka rámu za vankúšmi (0 = operadlo je jeden kus) */ frame: number };
  /** opierka pri ležadle: vedľa neho, alebo na ňom (ležadlo ide až po kraj gauča) */
  chaiseArm: 'vedla' | 'na';
};
const SOFA_STYLES: Record<string, SofaStyle> = {
  // rendery architektky: hranaté bloky so švami
  '': {
    seat: { t: 175, cell: 900, split: true, r: 26, crown: 9 },
    arm: { r: 22, crown: 3 },
    back: { frame: 0, cell: 900, r: 24, crown: 4, depth: 6, sharp: 2 },
    chaiseArm: 'vedla',
  },
  // široký manšestr, oblé bloky až po zem, valcovité opierky, dva zaklonené vankúše
  Lucien: {
    seat: { t: 0, cell: 1300, split: true, r: 75, crown: 14 },
    arm: { r: 135, crown: 10 },
    back: { frame: 110, cell: 1300, split: true, r: 60, crown: 16, lean: 110 },
    chaiseArm: 'na',
  },
  // tenké opierky, dva mäkké voľné vankúše
  Nanea: {
    seat: { t: 0, cell: 1000, r: 95, crown: 8, depth: 6, sharp: 2 },
    arm: { r: 32, crown: 3 },
    back: { frame: 130, cell: 1000, split: true, r: 70, crown: 34, lean: 100 },
    chaiseArm: 'na',
  },
  // prešívané polia na sedáku, oblé operadlové vankúše
  Luki: {
    seat: { t: 0, cell: 480, cellD: 620, r: 60, crown: 12, depth: 26 },
    arm: { r: 60, crown: 8, seams: { x: 2 }, depth: 18 },
    back: { frame: 120, cell: 1000, split: true, r: 75, crown: 16, lean: 90 },
    chaiseArm: 'na',
  },
  // nafúknuté pufy
  Loretto: {
    seat: { t: 0, cell: 620, cellD: 620, r: 110, crown: 22, depth: 62 },
    arm: { r: 120, crown: 20, seams: { x: 2, z: 2 }, depth: 55 },
    back: { frame: 0, cell: 480, r: 110, crown: 20, depth: 55 },
    chaiseArm: 'na',
  },
  // rovné hranaté opierky, korpus a samostatné vankúše
  KIVIK: {
    seat: { t: 170, cell: 710, split: true, r: 34, crown: 14 },
    arm: { r: 20, crown: 3 },
    back: { frame: 130, cell: 760, split: true, r: 48, crown: 18, lean: 90 },
    chaiseArm: 'vedla',
  },
};

type SeatRun = { name: string; ya: number; yb: number; x0: number; x1: number };
const nCells = (len: number, cell: number) => Math.max(1, Math.round(len / cell));

/** Sedák alebo ležadlo: korpus a na ňom vankúše, alebo jeden (prešitý) blok až po nohy. */
function seatParts(st: SofaStyle, runs: SeatRun[], z0: number, top: number): FixturePart[] {
  const { t, cell, cellD, split, ...soft } = st.seat;
  return runs.flatMap((s) => {
    const len = s.yb - s.ya;
    const n = nCells(len, cell);
    const z = t ? top - t : z0;
    const base: FixturePart[] = t ? [{ ...p(s.x0, s.ya, s.x1 - s.x0 - 8, len, z0, z - z0, 'upholstery'), shape: { kind: 'cushion', r: 14, crown: 2 } }] : [];
    const seams = { x: cellD ? nCells(s.x1 - s.x0, cellD) : 1, y: split ? 1 : n };
    const cushions = Array.from({ length: split ? n : 1 }, (_, i): FixturePart => {
      const k = split ? n : 1;
      const ya = Math.round(s.ya + (len * i) / k);
      const yb = Math.round(s.ya + (len * (i + 1)) / k);
      return { ...p(s.x0, ya, s.x1 - s.x0, yb - ya, z, top - z, 'upholstery'), shape: { kind: 'cushion', ...soft, seams } };
    });
    return named(s.name, [...base, ...cushions]);
  });
}

/** Operadlo pri stene (x0) od ya po yb: rám a zaklonené vankúše pred ním, alebo jeden prešitý blok. */
function backParts(st: SofaStyle, x0: number, t: number, ya: number, yb: number, z0: number, seatTop: number, h: number): FixturePart[] {
  const { frame, cell, cellZ, split, ...soft } = st.back;
  const n = nCells(yb - ya, cell);
  const seams = { y: split ? 1 : n, z: cellZ ? nCells(h - z0, cellZ) : 1 };
  if (!frame) return named('Operadlo', [{ ...p(x0, ya, t, yb - ya, z0, h - z0, 'upholstery'), shape: { kind: 'cushion', ...soft, seams } }]);
  const k = split ? n : 1;
  return named('Operadlo', [
    { ...p(x0, ya, frame, yb - ya, z0, h - 90 - z0, 'upholstery'), shape: { kind: 'cushion', r: 40, crown: 4 } },
    ...Array.from({ length: k }, (_, i): FixturePart => {
      const a = Math.round(ya + ((yb - ya) * i) / k);
      const b = Math.round(ya + ((yb - ya) * (i + 1)) / k);
      return { ...p(x0 + frame - 45, a, t - frame + 45, b - a, seatTop - 25, h - seatTop + 25, 'upholstery'), shape: { kind: 'cushion', ...soft, lean: Math.min(soft.lean ?? 0, (t - frame) * 0.5), seams } };
    }),
  ]);
}

const armPart = (st: SofaStyle, x0: number, x1: number, y: number, w: number, z0: number, top: number): FixturePart => ({
  ...p(x0, y, x1 - x0, w, z0, top - z0, 'upholstery'),
  name: 'Opierka',
  shape: { kind: 'cushion', ...st.arm },
});

/**
 * Gauč modelu v skutočných rozmeroch: operadlo pri stene (x0), severný koniec na y1, dĺžka = šírka
 * modelu. Telo na nohách (výška nôh), sedák po výšku sedáku, operadlo po celkovú výšku, opierky na
 * koncoch (aj pri ležadle – šírka sedáku v parametroch je bez dvoch opierok). Pri „U“ je na strane rohu
 * hlboký roh (celková hĺbka) a na druhej ležadlo.
 */
export function modelSofaParts(m: SofaModel, shape: SofaShape, x0: number, y1: number): FixturePart[] {
  const R = m.rozmery;
  const st = SOFA_STYLES[m.rad] ?? SOFA_STYLES[''];
  const legH = R.legH ?? 30;
  const baseD = m.tvar === 'rovny' ? R.d : (R.baseD ?? Math.round(R.d * 0.7));
  const backT = Math.min(400, Math.max(120, baseD - R.seatD));
  const armW = R.armW ?? 150;
  const armH = Math.min(R.h, R.armH ?? Math.min(R.h - 100, R.seatH + 220));
  const y0 = y1 - R.w;
  const side = sofaModelSide(m, shape);
  const chaiseW = R.chaiseW ?? MODEL_CHAISE_W;
  type End = { kind: 'arm' | 'chaise' | 'corner'; depth: number; width: number; arm: boolean };
  const arm: End = { kind: 'arm', depth: baseD, width: armW, arm: true };
  // druhý koniec „U“: ležadlo hĺbky ako model s ležadlom (sedák ležadla + operadlo)
  const uOther = Math.min(R.d, (R.chaiseSeatD ?? R.seatD) + backT + 50);
  const deep: End =
    m.tvar === 'lezadlo' ? { kind: 'chaise', depth: R.d, width: chaiseW + (st.chaiseArm === 'vedla' ? armW : 0), arm: true }
    : m.tvar === 'u' ? { kind: 'corner', depth: R.d, width: chaiseW, arm: false }
    : m.tvar === 'l' ? { kind: 'corner', depth: R.d, width: baseD, arm: false }
    : arm;
  const other: End = m.tvar === 'u' ? { kind: 'chaise', depth: uOther, width: chaiseW, arm: false } : arm;
  const south = side === 'juh' ? deep : other;
  const north = side === 'juh' ? other : deep;
  const seatX0 = x0 + (st.back.frame || backT) - (st.back.frame ? 0 : 20);
  const ma = y0 + south.width;
  const mb = y1 - north.width;
  const runs: SeatRun[] = [{ name: 'Sedák', ya: ma, yb: mb, x0: seatX0, x1: x0 + baseD }];
  const arms: FixturePart[] = [];
  const corner: FixturePart[] = [];
  const end = (e: End, ya: number, isSouth: boolean) => {
    const yb = ya + e.width;
    const armY = isSouth ? ya : yb - armW;
    if (e.kind === 'arm') {
      arms.push(armPart(st, x0, x0 + baseD, armY, armW, legH, armH));
      return;
    }
    if (e.kind === 'chaise') {
      const beside = e.arm && st.chaiseArm === 'vedla';
      runs.push({ name: 'Ležadlo', ya: beside && isSouth ? ya + armW : ya, yb: beside && !isSouth ? yb - armW : yb, x0: seatX0, x1: x0 + e.depth });
      if (beside) arms.push(armPart(st, x0, x0 + baseD, armY, armW, legH, armH));
      // opierka sedí na ležadle, ktoré ide až po kraj (bočné plochy o 6 mm dnu)
      else if (e.arm) arms.push(armPart(st, x0, x0 + baseD, armY + (isSouth ? 6 : 0), armW - 6, R.seatH - 130, armH));
      return;
    }
    // roh: operadlo aj po vonkajšej strane a opierka na jeho konci
    runs.push({ name: 'Roh', ya, yb, x0: seatX0, x1: x0 + e.depth });
    const yo = isSouth ? ya : yb - backT;
    const { frame: _f, cell, cellZ: _z, split: _s, lean: _l, ...soft } = st.back;
    const len = e.depth - backT - armW + 40;
    corner.push(...named('Operadlo', [{ ...p(x0 + backT, yo + 4, len, backT - 8, R.seatH - 130, R.h - R.seatH + 130, 'upholstery'), shape: { kind: 'cushion', ...soft, depth: soft.depth ?? 6, sharp: soft.sharp ?? (st.back.frame ? 2 : 1), seams: { x: nCells(len, cell) } } }]));
    arms.push(armPart(st, x0 + e.depth - armW, x0 + e.depth - 6, ya + 4, e.width - 8, R.seatH - 130, armH));
  };
  end(south, y0, true);
  end(north, mb, false);
  // operadlo iba medzi opierkami; pri rohu a ležadle „U“ až po kraj
  const ba = y0 + (south.arm ? armW : 0);
  const bb = y1 - (north.arm ? armW : 0);
  const parts: FixturePart[] = [
    ...seatParts(st, runs, legH, R.seatH),
    ...backParts(st, x0, backT, ba, bb, legH, R.seatH, R.h),
    ...corner,
    ...arms,
  ];
  // nôžky (čierne) v rohoch obrysu
  const L = 40;
  const chIn = st.chaiseArm === 'vedla' && deep.kind === 'chaise' ? armW : 0;
  const inS = side === 'juh' ? chIn : 0;
  const inN = side === 'juh' ? 0 : chIn;
  const feet: [number, number][] = [
    [x0 + 30, y0 + 30], [x0 + 30, y1 - 30 - L],
    [x0 + south.depth - 70 - L, y0 + inS + 50], [x0 + south.depth - 70 - L, y0 + Math.max(L + 100, south.width - 50) - L],
    [x0 + north.depth - 70 - L, y1 - inN - 50 - L], [x0 + north.depth - 70 - L, y1 - Math.max(L + 100, north.width - 50)],
  ];
  if (legH > 0) parts.push(...named('Nôžka', feet.map(([fx, fy]) => ({ ...p(fx, fy, L, L, 0, legH + 12, 'black'), noDims: true, shape: { kind: 'rod' as const, from: [L / 2, L / 2, 0] as [number, number, number], to: [L / 2, L / 2, legH + 12] as [number, number, number], r0: 18, r1: 20 } }))));
  return parts;
}

/** Gauč, koberec a konferenčný stolík pre zvolený tvar a veľkosť (stolík a koberec idú pred sedák). */
export function sofaFixtures(opts: SofaOptions = SOFA_DEFAULT): Fixture[] {
  const o = clampSofa(opts);
  const F = SOFA_FIX;
  const x0 = F.x0;
  const y1 = F.y1;
  // model z katalógu: skutočné rozmery; tvar (strana ležadla) iba pri variabilnom rohu
  const mdl = sofaModel(o.model);
  const mSouth = mdl ? sofaModelSide(mdl, o.shape) === 'juh' : false;
  const y0 = mdl ? y1 - mdl.rozmery.w : y1 - Math.max(o.length, o.shape === 'rovny' ? SOFA_LIMITS.length.min : SOFA_LIMITS.length.chaiseMin);
  const front = mdl ? x0 + (mdl.tvar === 'rovny' ? mdl.rozmery.d : (mdl.rozmery.baseD ?? Math.round(mdl.rozmery.d * 0.7))) : x0 + o.depth;
  const chaise = mdl ? mdl.tvar !== 'rovny' : o.shape !== 'rovny';
  const chaiseX1 = mdl ? x0 + mdl.rozmery.d : x0 + Math.max(o.chaise, o.depth);
  // ležadlo vpravo (pri pohľade na TV) = na juhu pri jedálni, vľavo = na severe pri okne
  const chSouth = mdl ? mSouth : o.shape === 'lezadlo-vpravo';
  const chW = mdl ? (mdl.tvar === 'l' ? front - x0 : (mdl.rozmery.chaiseW ?? MODEL_CHAISE_W)) : F.chaiseW;
  const ch = chSouth ? { a: y0 + F.arm, b: y0 + chW } : { a: y1 - chW, b: y1 - F.arm };
  const seat = !chaise ? { a: y0 + F.arm, b: y1 - F.arm } : chSouth ? { a: ch.b, b: y1 - F.arm } : { a: y0 + F.arm, b: ch.a };
  const armX1 = front - 30;
  // vlastný gauč podľa výkresu: operadlo po celej dĺžke, pred ním opierky a sedáky (na zemi, bez nôh)
  const st = SOFA_STYLES[''];
  const bx = x0 + F.back;
  const parts: FixturePart[] = mdl ? modelSofaParts(mdl, o.shape, x0, y1) : [
    ...seatParts(st, [
      { name: 'Sedák', ya: seat.a, yb: seat.b, x0: bx, x1: x0 + o.depth },
      ...(chaise ? [{ name: 'Ležadlo', ya: ch.a, yb: ch.b, x0: bx, x1: chaiseX1 }] : []),
    ], 0, F.seatH),
    ...backParts(st, x0, F.back, y0, y1, 0, F.seatH, F.seatH + F.backH),
    armPart(st, bx, armX1, y1 - F.arm, F.arm, 0, F.armH),
    armPart(st, bx, armX1, y0, F.arm, 0, F.armH),
  ];
  const isDefault = !mdl && o.shape === SOFA_DEFAULT.shape && o.length === SOFA_DEFAULT.length && o.depth === SOFA_DEFAULT.depth && o.chaise === SOFA_DEFAULT.chaise;
  const shapeLabel = SOFA_SHAPES.find((x) => x.value === o.shape)!.label.toLowerCase();
  // stolík Ø 700 261 mm pred sedákom, v strede sedacej časti (pri ležadle mimo neho)
  const table = { cx: front + 261 + 350, cy: chaise ? (seat.a + seat.b) / 2 + (chSouth ? 84 : -84) : (y0 + y1) / 2 };
  if (chaise && table.cx - 350 < chaiseX1 + 100) table.cx = Math.max(table.cx, front + 261 + 350);
  // koberec: od hrany sedáku k TV; predvolene 1180 × 1873 od 297 za južným koncom gauča po 400 mm od steny pod oknami.
  // Iná dĺžka ostáva v strede predvoleného a nesmie pod parapet; okrúhly a oválny majú zaoblené konce.
  const rugParts = ((): FixturePart[] => {
    if (o.rug === 'ziadny') return [];
    const w = o.rugW;
    const d = o.rug === 'okruhly' ? w : o.rugD;
    const defY0 = y0 + 297;
    const cy = (defY0 + 10373) / 2;
    const ry1 = Math.min(10373, Math.round(cy + d / 2));
    const part = p(front - 34 + o.rugDX, ry1 - d + o.rugDY, w, d, 0, 8, 'cashmere');
    const r = o.rug === 'obdlznik' ? 0 : Math.min(w, d) / 2;
    return [r ? { ...part, r: { sw: r, se: r, ne: r, nw: r } } : part];
  })();
  const rugLabel = RUG_SHAPES.find((x) => x.value === o.rug)!.label.toLowerCase();
  // podsedák: 150 mm za konferenčným stolíkom smerom k TV, v osi stolíka
  const ot = OTTOMAN_SHAPES.find((x) => x.value === o.ottoman)!;
  const ottoman: Fixture[] =
    o.ottoman === 'ziadny'
      ? []
      : [
          {
            id: 'n-podsedak',
            label: `Podsedák – ${ot.label.toLowerCase()} ${ot.size[0] === ot.size[1] ? (o.ottoman === 'okruhly' ? `Ø ${ot.size[0]}` : `${ot.size[0]} × ${ot.size[1]}`) : `${ot.size[1]} × ${ot.size[0]}`}`,
            kind: 'furniture',
            states: NEW,
            note: 'voliteľný v aplikácii (vo výkrese nie je)',
            parts: [
              ((): FixturePart => {
                const [w, d] = ot.size;
                const q = p(table.cx + 350 + 150 + o.ottomanDX, Math.round(table.cy - d / 2) + o.ottomanDY, w, d, 0, 420, 'upholstery');
                return o.ottoman === 'okruhly' ? { ...q, r: { sw: w / 2, se: w / 2, ne: w / 2, nw: w / 2 }, shape: { kind: 'pad', n: 2, edge: 40, crown: 14 } } : { ...q, shape: { kind: 'cushion', r: 35, crown: 12 } };
              })(),
            ],
          },
        ];
  // posun samotného gauča ťahaním v 3D – koberec, stolík a podsedák ostávajú na mieste (majú vlastný posun)
  const moved = (f: Fixture): Fixture =>
    f.id === 'n-sedacka' && (o.sofaDX || o.sofaDY) ? { ...f, parts: f.parts.map((q) => ({ ...q, x: q.x + o.sofaDX, y: q.y + o.sofaDY })) } : f;
  const all: Fixture[] = [
    {
      id: 'n-sedacka',
      label: mdl ? `Gauč ${mdl.rad} (${mdl.znacka}) – ${mdl.tvarNazov.toLowerCase()}, ${mdl.material.toLowerCase()} ${mdl.rozmery.w} × ${mdl.rozmery.d}` : `Sedačka – ${shapeLabel} (${o.length} × ${chaise ? chaiseX1 - x0 : o.depth})`,
      kind: 'furniture',
      states: NEW,
      note: mdl
        ? `Bonami: ${mdl.rozmery.w} × ${mdl.rozmery.d} × ${mdl.rozmery.h} mm, sedák ${mdl.rozmery.seatH}${mdl.tvar !== 'rovny' && mdl.tvar !== 'l' ? `, šírka ležadla odhad ${MODEL_CHAISE_W}` : ''}`
        : isDefault && !o.sofaDX && !o.sofaDY ? `${PLAN}; severný koniec 400 mm od steny pod oknami (výkres M 1:50)` : 'tvar a veľkosť zvolené v aplikácii (výkres: ležadlo vpravo, 2130 × 1299)',
      parts,
    },
    ...(rugParts.length
      ? [{ id: 'n-koberec', label: o.rug === 'okruhly' ? `Koberec okrúhly Ø ${o.rugW}` : `Koberec ${rugLabel === 'obdĺžnik' ? '' : `${rugLabel} `}${rugParts[0].w} × ${rugParts[0].d}`, kind: 'textile' as const, states: NEW, note: PLAN, parts: rugParts }]
      : []),
    coffeeTable(o, table.cx + o.coffeeDX, table.cy + o.coffeeDY),
    ...ottoman,
  ];
  return all.map(moved);
}

const living: Fixture[] = [
  ...sofaFixtures(SOFA_DEFAULT),
  // regál na kvety na konci linky – variant sa vyberá v aplikácii (predvolene podľa výkresu)
  shelfFixture(SHELF_DEFAULT),
  {
    id: 'n-tv-skrinka',
    label: 'Závesná skrinka pod TV (Ceramic Red) a TV',
    kind: 'furniture',
    states: NEW,
    note: 'detail M 1:30: 2000 (4 × 500) × 425, výška 400 vo výške 240 nad podlahou (korpus 360, úchopová drážka 22, doska 18), zavesená na stene; TV ~1120 × 625 vo výške 800',
    parts: [
      // dutý korpus (2 × 1000 s priečkou, polica v polovici výšky) a 4 dvierka po 500 (škára 3)
      ...tvCabinetBody(K.wallE - 425 + 20, K.wallE - 20, 8441, 10441, 240, 600),
      ...[0, 1, 2, 3].map((i) => ({
        ...p(K.wallE - 425, 8441 + i * 500 + (i ? 1.5 : 0), 20, 500 - (i === 0 || i === 3 ? 1.5 : 3), 240, 360, 'ceramic-red'),
        // dvojice sa otvárajú od seba (pánty na krajoch a pri strednej priečke)
        swing: { hinge: i % 2 ? ('end' as const) : ('start' as const), toward: 'x-' as const, label: `Skrinka pod TV – dvierka ${i + 1} (od kuchyne)` },
      })),
      p(K.wallE - 425 + 15, 8441, 5, 2000, 600, 22, 'ceramic-red'),
      p(K.wallE - 425, 8441, 425, 2000, 622, 18, 'ceramic-red'),
      p(K.wallE - 70, 8836, 40, 1123, 800, 625, 'black'), // TV na držiaku 30 mm od steny
    ],
  },
  {
    id: 'n-sedaci-parapet',
    label: 'Sedací parapet pri balkónových dverách',
    kind: 'furniture',
    states: NEW,
    // detail OBYV M 1:30 (kreslený otočene): pozdĺž západnej steny k lodžii od severného rohu 2980 × 400 –
    // pilier, balkónové dvere (pod nimi prerušovaný schod – parapet ho nahrádza), pilier, bočné rohové okno.
    // Výška „dle skutečného osazení okna“ = spodok rámu dverí a nízkych okien +300 (stúpa sa po ňom na balkón).
    note: 'detail M 1:30: dĺžka 2980, hĺbka 400, pri kuchyni oblý roh R 400 (cez celú hĺbku), celý v jednom dekore; pozdĺž steny s balkónovými dverami; výška = spodok rámu dverí/okna (+300); pôvodný schod k balkónovým dverám sa nebúra – je zabudovaný vnútri parapetu. Úložný priestor s 3 výklopnými vekami (pánty pri stene, sedák sa dvíha s vekom) – doplnené v aplikácii',
    parts: seatSillParts(),
  },
];

// ── Spálňa: skriňa na mieru do L (detail OBYV, LOŽNICE M 1:30 + pôdorys zariadenia M 1:50) ──
// Pri južnej stene šatník 1545 × 600 od východnej steny: za skrinkou so stolom slepý roh 545
// („skříň pokračuje za roh“), viditeľné čelo 1000 = modul 500 + sklenená vitrína 500 pri pódiu.
// Pred slepým rohom skrinka so stolom 545 × 950: spodná časť je otvorená, bez dvierok (upresnenie
// klienta – výkres kreslí kapsové dvierka); boky 47,5, doska 720–750, nika 1000; hore 2 dvierka (1750–2645).
// Výkres ráta so spálňou 3925 mm, skutočná je 3725 mm (DPS) – 280 mm medzi posteľou a koncom
// pódia sa preto zmenší na 120 mm (pôdorys M 1:50 skracuje namiesto toho hĺbku stola).
const BED_WARDROBE = { x0: 2570, x1: 4115, y0: 5308, y1: 5908 };
const DESK = { x0: 3570, x1: 4115, y0: 5908, y1: 6858 };
const FRONT = 20; // hrúbka dvierok
const J = 3; // škára medzi dvierkami
const TOP_GAP = 20; // tieňová škára pod stropom
const UPPER = 1750; // delenie horných a dolných dvierok (895 + 20 pod strop)
/** bok skrinky so stolom podľa detailu (950 − 855) / 2 */
const DESK_SIDE = 47.5;
/** škára dvierok nad podlahou (nerovnosť podlahy, rektifikačné nožičky) */
const FLOOR_GAP = 5;
/** pevná lišta vo vnútornom rohu šatník / skrinka so stolom (miesto pre závesy) */
const FILLER = 50;
/**
 * Pódium s úložným priestorom (300 vysoké, doska 20):
 * - 3 šuplíky na čele do izby (x = 2570) od šatníka po radiátor pri severnej stene, hĺbka 500, výsuv 450;
 * - 2 samostatné skrinky s výklopným vekom (2 × 587 × 646, priečka 18) na voľnom páse za posteľou, pánty pri severnej stene.
 * Pevné časti sú poskladané okolo dutín, aby bolo po otvorení vidieť vnútro.
 */
export const PODIUM = { x0: 390, x1: 2570, y0: 5308, y1: 7757, h: 300, board: 20 } as const;
// šuplíky končia 12 mm pred radiátorom na severnej stene (y 7652) – inak by severný šuplík pri výsuve narazil
export const PODIUM_DRAWERS = { x0: 2030, y0: 5940, y1: 7638, n: 3, depth: 500, pull: 450 } as const;
export const PODIUM_LID = { x0: 700, x1: 1900, y0: 7060, y1: 7710 } as const;
/** stred priečky medzi dvoma skrinkami s vekom */
export const LID_MID = (PODIUM_LID.x0 + PODIUM_LID.x1) / 2;
function podiumParts(): FixturePart[] {
  const { x0, x1, y0, y1, h, board } = PODIUM;
  const D = PODIUM_DRAWERS;
  const L = PODIUM_LID;
  const top = h - board;
  const out: FixturePart[] = [
    p(x0, y0, x1 - x0, y1 - y0, 0, board, 'hickory'), // dno (celý pôdorys pódia)
    // čelo a matrac pred obkladom steny za posteľou (podklad 10 + lamely 20)
    { ...p(450 + 30, 5408, 2000, 1600, h, 250, 'bedding'), shape: { kind: 'cushion', r: 45, crown: 4 } },
    p(390 + 30, 5408, 60, 1600, h, 700, 'cashmere'), // čelo postele
    // nosná výplň medzi dutinami (z 20–280)
    p(x0, y0, D.x0 - x0, L.y0 - y0, board, top - board, 'hickory'),
    p(x0, L.y0, L.x0 - x0, y1 - L.y0, board, top - board, 'hickory'),
    p(L.x1, L.y0, D.x0 - L.x1, y1 - L.y0, board, top - board, 'hickory'),
    p(L.x0, L.y1, L.x1 - L.x0, y1 - L.y1, board, top - board, 'hickory'),
    p(D.x0, y0, x1 - D.x0, D.y0 - y0, board, top - board, 'hickory'),
    p(D.x0, D.y1, x1 - D.x0, y1 - D.y1, board, top - board, 'hickory'),
    // vrchná doska s otvorom pre veko
    p(x0, y0, x1 - x0, L.y0 - y0, top, board, 'hickory'),
    p(x0, L.y0, L.x0 - x0, y1 - L.y0, top, board, 'hickory'),
    p(L.x1, L.y0, x1 - L.x1, y1 - L.y0, top, board, 'hickory'),
    p(L.x0, L.y1, L.x1 - L.x0, y1 - L.y1, top, board, 'hickory'),
    // 2 samostatné skrinky s vlastným vekom, medzi nimi priečka 18 (nesie aj vrchnú dosku)
    p(LID_MID - 9, L.y0, 18, L.y1 - L.y0, board, top - board, 'hickory'),
    p(LID_MID - 9, L.y0, 18, L.y1 - L.y0, top, board, 'hickory'),
    ...([
      [L.x0, LID_MID - 9, 'západná'],
      [LID_MID + 9, L.x1, 'východná'],
    ] as const).flatMap(([a, b, name], i): FixturePart[] => [
      // dno skrinky pod vekom je vždy biele (požiadavka – nemení sa s dekorom pódia)
      p(a, L.y0, b - a, L.y1 - L.y0, board, 3, 'white-matte'),
      // veko (škára 2 mm dookola), pánty pri severnej stene
      { ...p(a + 2, L.y0 + 2, b - a - 4, L.y1 - L.y0 - 4, top, board, 'hickory'), lift: { hinge: 'y+', door: `veko-${i + 1}`, label: `Pódium – skrinka s vekom ${i + 1} (${name})`, angle: 85 } },
    ]),
  ];
  // šuplíky: čelo 20 (lícuje s pódiom), telo biele (rovnako ako dno skrinky pod vekom), škára 15 po stranách
  const fw = (D.y1 - D.y0 - (D.n - 1) * J) / D.n;
  for (let i = 0; i < D.n; i++) {
    const fy = D.y0 + i * (fw + J);
    const slide = { toward: 'x+' as const, dist: D.pull, door: `suplik-${i + 1}`, label: `Pódium – šuplík ${i + 1} (od šatníka)` };
    const bx0 = x1 - FRONT - D.depth;
    out.push(
      { ...p(x1 - FRONT, fy, FRONT, fw, board + 3, top - board - 6, 'hickory'), slide },
      { ...p(bx0, fy + 15, D.depth, 15, 40, 190, 'white-matte'), slide },
      { ...p(bx0, fy + fw - 30, D.depth, 15, 40, 190, 'white-matte'), slide },
      { ...p(bx0, fy + 30, 15, fw - 60, 40, 190, 'white-matte'), slide },
      { ...p(bx0 + 15, fy + 30, D.depth - 15, fw - 60, 40, 12, 'white-matte'), slide },
    );
  }
  // posteľná bielizeň na matraci (rozmery orientačné, výkres ju nekreslí): 2 vankúše a paplón;
  // na konci zoznamu, aby sa nezmenili poradia dielov s vlastným dekorom
  const mz = h + 250;
  out.push(
    { ...p(500, 5458, 480, 720, mz, 140, 'bedding'), name: 'Vankúš', shape: { kind: 'cushion', r: 68, crown: 34, folds: 8 } },
    { ...p(500, 6238, 480, 720, mz, 140, 'bedding'), name: 'Vankúš', shape: { kind: 'cushion', r: 68, crown: 34, folds: 8 } },
    { ...p(1000, 5410, 1478, 1596, mz, 85, 'bedding'), name: 'Paplón', shape: { kind: 'cushion', r: 40, crown: 6, folds: 26 } },
  );
  return out;
}

/** hrúbka dosky korpusu a chrbta (mm) */
const BOARD = 18;
const BACK = 8;

/**
 * Vnútro šatníka od bočnice pri vitríne po východnú stenu (modul + slepý roh za stolom):
 * dole tyč na vešiaky (1650) a polica na topánky (300), pevná polica 1750, hore polica 2200.
 * Police v slepom rohu sú do hĺbky celého korpusu – dosiahne sa na ne cez modul.
 */
function wardrobeInterior(x0: number, x1: number, y0: number, front: number, top: number): FixturePart[] {
  const inX0 = x0 + BOARD;
  const inX1 = x1 - BOARD;
  const inY0 = y0 + BACK;
  const shelf = (z: number) => p(inX0, inY0, inX1 - inX0, front - inY0 - 20, z, BOARD, 'cashmere');
  return [
    p(x0, y0, BOARD, front - y0, 0, top, 'cashmere'), // bočnica pri vitríne
    p(inX1, y0, BOARD, front - y0, 0, top, 'cashmere'), // bočnica pri stene
    p(inX0, y0, inX1 - inX0, BACK, 0, top, 'cashmere'), // chrbát
    p(inX0, inY0, inX1 - inX0, front - inY0, 0, 80, 'cashmere'), // dno so soklom
    p(inX0, inY0, inX1 - inX0, front - inY0, top - BOARD, BOARD, 'cashmere'), // strop
    shelf(300), // polica na topánky
    shelf(UPPER - BOARD), // pevná polica medzi dolnou a hornou časťou
    shelf(2200),
    p(inX0, inY0 + (front - inY0) / 2 - 10, inX1 - inX0, 20, 1650, 20, 'chrome'), // tyč na vešiaky
  ];
}

/**
 * Obklad západnej steny za posteľou: zvislé lamely 40 × 20 s medzerou 15 na tmavom podklade 10,
 * od pódia po 1200 nad podlahou – pod parapet okna (1250). Navrhnuté v aplikácii (vo výkrese nie je).
 */
const BED_CLADDING = { x: 390, y0: PODIUM.y0, y1: PODIUM.y1, z0: PODIUM.h, z1: 1200, back: 10, slat: 40, gap: 15, t: 20 } as const;
function bedCladdingParts(): FixturePart[] {
  const C = BED_CLADDING;
  const h = C.z1 - C.z0;
  const n = Math.floor((C.y1 - C.y0 - C.gap) / (C.slat + C.gap));
  const off = (C.y1 - C.y0 - n * C.slat - (n - 1) * C.gap) / 2;
  return [
    { ...p(C.x, C.y0, C.back, C.y1 - C.y0, C.z0, h, 'black'), name: 'Obklad – tmavý podklad' },
    ...Array.from({ length: n }, (_, i) => ({ ...p(C.x + C.back, Math.round(C.y0 + off + i * (C.slat + C.gap)), C.t, C.slat, C.z0, h, 'hickory'), name: 'Obklad – lamela', noDims: true })),
  ];
}

const bedroom: Fixture[] = [
  {
    id: 'n-spalna-obklad',
    label: `Obklad steny za posteľou – lamely ${BED_CLADDING.slat} × ${BED_CLADDING.t} (${BED_CLADDING.y1 - BED_CLADDING.y0} × ${BED_CLADDING.z1 - BED_CLADDING.z0})`,
    kind: 'furniture',
    states: NEW,
    note: `navrhnuté v aplikácii: od pódia (${BED_CLADDING.z0}) po ${BED_CLADDING.z1} nad podlahou, pod parapet okna 1250`,
    parts: bedCladdingParts(),
  },
  {
    id: 'n-podium',
    label: 'Pódium s posteľou 1600 × 2000',
    kind: 'furniture',
    states: NEW,
    note: 'detail OBYV, LOŽNICE: 100 + 2000 + 280, hĺbka 2450; pódium končí pri šatníku (pôdorys M 1:50); výška pódia podľa prahu balkónových dverí (~300)',
    parts: podiumParts(),
  },
  {
    id: 'n-spalna-satnik',
    label: 'Šatník pri južnej stene (sklenená vitrína, modul, slepý roh za stolom)',
    kind: 'furniture',
    states: NEW,
    note: 'detail M 1:30: 1545 × 600, výška 2665 (1750 + 895 + 20 škára pod stropom), Hickory, vnútro Cashmere. Viditeľné čelo 1000 = 500 + 500; vitrína pri pódiu: sklo v čiernom ráme (ilustračný obrázok), za skrinkou so stolom slepý roh 545 „skříň pokračuje za roh“. Vitrína aj modul majú pánty na východnej strane (otvárajú sa smerom k pódiu); v rohu pri stole pevná lišta 50, inak by sa dvierka modulu pri otváraní zachytili o bok stola – modul má preto dvierka 444 namiesto ~494',
    parts: (() => {
      const { x0, x1, y0, y1 } = BED_WARDROBE;
      const plane = y1 - FRONT;
      const top = CEILING - TOP_GAP;
      const g = x0 + 500; // koniec vitríny
      const corner = DESK.x0; // začiatok slepého rohu za skrinkou so stolom
      const deep = y1 - y0 - FRONT;
      const glassDoor = (z0: number, z1: number): FixturePart[] => {
        // pánty na strane modulu: pri pódiu by hrana pri pántoch narazila do pódia
        const sw = { hinge: 'end' as const, toward: 'y+' as const, at: g, door: 'vitrina', label: 'Vitrína – sklenené dvierka' };
        return [
          { ...p(x0 + 20, plane, 500 - 40, FRONT, z0 + 20, z1 - z0 - 40, 'glass-grey'), swing: sw },
          { ...p(x0, plane, 20, FRONT, z0, z1 - z0, 'black'), swing: sw },
          { ...p(g - 20, plane, 20, FRONT, z0, z1 - z0, 'black'), swing: sw },
          { ...p(x0 + 20, plane, 500 - 40, FRONT, z0, 20, 'black'), swing: sw },
          { ...p(x0 + 20, plane, 500 - 40, FRONT, z1 - 20, 20, 'black'), swing: sw },
          // priečka rámu vo výške pevnej police (sklo je v dvoch poliach, dvierka sú jeden kus)
          { ...p(x0 + 20, plane, 500 - 40, FRONT, UPPER - 20, 20, 'black'), swing: sw },
        ];
      };
      return [
        // korpus modulu a slepého rohu: jeden priestor bez bočnice medzi nimi (prístup do rohu),
        // vnútro K5981 Cashmere – bočnica pri vitríne, chrbát, dno, strop, pevná polica 1750
        ...wardrobeInterior(g + J, x1, y0, plane, top),
        { ...p(corner, plane, x1 - corner, FRONT, 0, top, 'hickory'), front: true }, // pevné čelo slepého rohu (za skrinkou so stolom)
        // vitrína: bočnice, chrbát, dno, strop a police (vidno ich cez sklo)
        p(x0, y0, 18, deep, 0, top, 'hickory'),
        p(g - 18, y0, 18, deep, 0, top, 'hickory'),
        p(x0 + 18, y0, 500 - 36, 18, 0, top, 'cashmere'),
        p(x0 + 18, y0 + 18, 500 - 36, deep - 18, 0, 80, 'hickory'),
        p(x0 + 18, y0 + 18, 500 - 36, deep - 18, top - 18, 18, 'hickory'),
        ...[430, 780, 1130, 1480, UPPER - 18, 2200].map((z) => p(x0 + 18, y0 + 18, 500 - 36, deep - 18, z, 18, 'hickory')),
        // sklenené dvierka vitríny: jeden kus na celú výšku 5–2645 (požiadavka – nie delené na 1750)
        ...glassDoor(FLOOR_GAP, top),
        // plné dvierka modulu s pántmi pri skrinke so stolom (otvárajú sa od vitríny). V rohu je
        // pevná lišta 50: hrana pri pántoch sa pri otváraní vysunie do strany a narazila by do boku stola
        { ...p(corner - FILLER, plane, FILLER, FRONT, 0, top, 'hickory'), front: true },
        // jeden kus na celú výšku (nie delené na 1750)
        { ...p(g + J, plane, corner - FILLER - g - 2 * J, FRONT, FLOOR_GAP, top - FLOOR_GAP, 'hickory'), swing: { hinge: 'end', toward: 'y+', label: 'Šatník – dvierka' } },
      ];
    })(),
  },
  {
    id: 'n-spalna-skrina-stol',
    label: 'Skrinka s pracovným stolom (otvorená nika, horné dvierka)',
    kind: 'furniture',
    states: NEW,
    note: 'detail M 1:30: 950 × 545, boky 47,5 → svetlá šírka 855; doska 720–750, nika 1000, hore 2 × 465 / 895, 20 pod strop; vnútro K5981 Cashmere; polička v nike podľa ilustračného obrázka. Spodná časť je vždy otvorená bez dvierok (upresnenie klienta – výkres kreslí kapsové dvierka „systém otevírání dveří“)',
    parts: (() => {
      const { x0, x1, y0, y1 } = DESK;
      const plane = x0; // čelá smerom do izby (na západ)
      const side = DESK_SIDE;
      const top = CEILING - TOP_GAP;
      const upHalf = (950 - FILLER - 2 * J) / 2;
      const back = 20;
      return [
        // boky po celej výške niky a stola (čelo v rovine dvierok)
        p(x0, y0, x1 - x0, side, 0, UPPER, 'hickory'),
        p(x0, y1 - side, x1 - x0, side, 0, UPPER, 'hickory'),
        // chrbát, doska stola (lícuje s bokmi), polička
        p(x1 - back, y0 + side, back, 950 - 2 * side, 0, UPPER, 'cashmere'),
        p(x0, y0 + side, x1 - x0 - back, 950 - 2 * side, 720, 30, 'cashmere'),
        p(x1 - back - 200, y0 + side, 200, 950 - 2 * side, 1350, 18, 'cashmere'),
        // horná skrinka: dutý korpus s policou (vnútro Cashmere, viditeľný severný bok Hickory)
        p(x0 + FRONT, y0, x1 - x0 - FRONT, BOARD, UPPER, top - UPPER, 'cashmere'),
        p(x0 + FRONT, y1 - BOARD, x1 - x0 - FRONT, BOARD, UPPER, top - UPPER, 'hickory'),
        p(x1 - BACK, y0 + BOARD, BACK, y1 - y0 - 2 * BOARD, UPPER, top - UPPER, 'cashmere'),
        p(x0 + FRONT, y0 + BOARD, x1 - x0 - FRONT - BACK, y1 - y0 - 2 * BOARD, UPPER, BOARD, 'cashmere'),
        p(x0 + FRONT, y0 + BOARD, x1 - x0 - FRONT - BACK, y1 - y0 - 2 * BOARD, top - BOARD, BOARD, 'cashmere'),
        p(x0 + FRONT + 20, y0 + BOARD, x1 - x0 - FRONT - BACK - 20, y1 - y0 - 2 * BOARD, 2200, BOARD, 'cashmere'), // polica
        // horné dvojkrídlové dvierka sa otvárajú od seba: južné pánty pri šatníku, severné pri severnom boku;
        // horné dvierka: južné pánty pri šatníku – v rohu pevná lišta 50, aby sa hrana
        // pri pántoch pri otváraní nezachytila o lištu šatníka; dvierka 2 × 447 namiesto 2 × 465
        { ...p(plane, y0, FRONT, FILLER, UPPER, top - UPPER, 'hickory'), front: true },
        { ...p(plane, y0 + FILLER + J, FRONT, upHalf, UPPER, top - UPPER, 'hickory'), swing: { hinge: 'start', toward: 'x-', label: 'Skrinka nad stolom – južné dvierka' } },
        { ...p(plane, y1 - upHalf, FRONT, upHalf, UPPER, top - UPPER, 'hickory'), swing: { hinge: 'end', toward: 'x-', label: 'Skrinka nad stolom – severné dvierka' } },
      ];
    })(),
  },
  {
    id: 'n-spalna-stolicka',
    label: 'Kreslo k pracovnému stolu',
    kind: 'furniture',
    states: NEW,
    note: 'pôdorys zariadenia + detail M 1:30: okrúhly sedák Ø 450, opierky a operadlo 550 × 275; stredom 59 mm pred čelom stola, sedák zasunutý pod dosku',
    parts: (() => {
      const R = 225;
      const cx = DESK.x0 - 59; // stred sedáka 59 mm pred čelom (pôdorys zariadenia)
      const cy = (DESK.y0 + DESK.y1) / 2;
      const back = cx - 275 + 225; // operadlo 275 za stredom (smerom do izby), vrátane hrúbky 50
      return [
        { ...p(cx - R, cy - R, 2 * R, 2 * R, 410, 40, 'cashmere'), r: { sw: R, se: R, ne: R, nw: R } },
        p(cx - 275, cy - 275, 50, 550, 450, 330, 'cashmere'), // operadlo
        p(back, cy - 275, 275 - 50 - 60, 40, 450, 200, 'cashmere'), // opierky
        p(back, cy + 235, 275 - 50 - 60, 40, 450, 200, 'cashmere'),
        ...[
          [-150, -150],
          [-150, 130],
          [130, -150],
          [130, 130],
        ].map(([dx, dy]) => p(cx + dx, cy + dy, 20, 20, 0, 410, 'black')),
      ];
    })(),
  },
  {
    id: 'n-spalna-satnik-obsah',
    label: 'Obsah šatníka a vitríny (ilustračne)',
    kind: 'textile',
    states: NEW,
    note: 'orientačné – aby bolo po otvorení vidieť využitie: vešiaky na tyči, poskladané veci na policiach, topánky, knihy a keramika vo vitríne',
    parts: (() => {
      const { x0, y0 } = BED_WARDROBE;
      const g = x0 + 500;
      const inX0 = g + J + BOARD;
      const mid = y0 + BACK + (BED_WARDROBE.y1 - FRONT - y0 - BACK) / 2;
      const cloth: MaterialId[] = ['cashmere', 'upholstery', 'bedding', 'ceramic-red', 'white-matte', 'black', 'cashmere', 'upholstery'];
      const out: FixturePart[] = [];
      // oblečenie na vešiakoch (dĺžky košeľa / sako / šaty)
      cloth.forEach((m, i) => {
        const len = [950, 1000, 1150, 900, 1050, 1000, 950, 1100][i];
        out.push(p(inX0 + 20 + i * 52, mid - 240, 30, 480, 1640 - len, len, m));
      });
      // topánky na polici 300
      [0, 1, 2].forEach((i) => out.push(p(inX0 + 30 + i * 140, mid - 150, 110, 300, 318, 110, i === 1 ? 'white-matte' : 'black')));
      // poskladané veci na policiach 1750 a 2200
      for (const z of [UPPER, 2200 + BOARD])
        [0, 1].forEach((i) => out.push(p(inX0 + 30 + i * 200, mid - 160, 170, 320, z, 160 + i * 40, i ? 'bedding' : 'cashmere')));
      // vitrína: knihy a keramika na policiach
      const vx = x0 + 18 + 30;
      for (const z of [80, 430 + 18, 780 + 18, 1130 + 18, 1480 + 18]) {
        out.push(p(vx, y0 + 60, 25, 200, z, 210, 'ceramic-red'), p(vx + 27, y0 + 60, 35, 210, z, 225, 'cashmere'), p(vx + 64, y0 + 60, 28, 190, z, 195, 'black'));
        out.push(p(vx + 250, y0 + 150, 120, 120, z, 150, z % 2 ? 'white-matte' : 'upholstery')); // váza / misa
      }
      return out;
    })(),
  },
  {
    id: 'n-spalna-knihy',
    label: 'Knihy a doplnky v nike stola',
    kind: 'textile',
    states: NEW,
    note: 'podľa ilustračného obrázka skrytého pracovného stola – orientačné',
    parts: [
      p(DESK.x1 - 20 - 180, DESK.y0 + 300, 180, 30, 1368, 230, 'ceramic-red'),
      p(DESK.x1 - 20 - 180, DESK.y0 + 332, 180, 40, 1368, 250, 'upholstery'),
      p(DESK.x1 - 20 - 180, DESK.y0 + 374, 180, 25, 1368, 210, 'cashmere'),
      p(DESK.x1 - 20 - 160, DESK.y0 + 600, 140, 140, 750, 40, 'white-matte'), // krabička na doske
    ],
  },
  {
    id: 'n-spalna-lampa',
    label: 'Stolová lampa',
    kind: 'light',
    states: NEW,
    parts: [
      p(DESK.x1 - 20 - 160, DESK.y0 + 47.5 + 120, 120, 120, 750, 15, 'black'),
      p(DESK.x1 - 20 - 105, DESK.y0 + 47.5 + 175, 10, 10, 765, 380, 'black'),
      p(DESK.x1 - 20 - 180, DESK.y0 + 47.5 + 100, 160, 160, 1100, 90, 'bulb'),
    ],
  },
];

// ── Kúpeľňa a WC ────────────────────────────────────────────────────────────
// ── Kúpeľňa: vysoká skriňa s práčkou a závesná umývadlová skrinka (Ceramic Red) ──
// Čelá smerom na juh (y−), chrbát na stene y 5162. Vnútro biele.
/** Skrinka pod umývadielko vo WC (pri stene kúpeľne, čelo na juh = y−). */
export const WC_CABINET = { x0: 6566, x1: 7011, back: 2714, depth: 250, z0: 205, z1: 750, groove: 25 } as const;
function wcCabinetParts(): FixturePart[] {
  const { x0, x1, back, depth, z0, z1, groove } = WC_CABINET;
  const y0 = back - depth;
  const plane = y0 + FRONT; // líce korpusu za dvierkami
  const red = 'ceramic-red' as const;
  const mid = (x0 + x1) / 2;
  const doorTop = z1 - groove;
  return [
    ...named('Skrinka pod umývadielko 445 × 250 × 545', [
      p(x0, plane, KB, back - plane, z0, z1 - z0, red),
      p(x1 - KB, plane, KB, back - plane, z0, z1 - z0, red),
      p(x0 + KB, back - 8, x1 - x0 - 2 * KB, 8, z0, z1 - z0, 'white-matte'),
      p(x0 + KB, plane, x1 - x0 - 2 * KB, back - 8 - plane, z0, KB, red),
      p(x0 + KB, plane + 40, x1 - x0 - 2 * KB, back - 8 - plane - 40, z1 - KB, KB, red), // vrch – vpredu drážka
      { ...p(x0 + KB, plane, x1 - x0 - 2 * KB, 40, doorTop, groove, red), noDims: true }, // zadná stena drážky
      p(x0 + KB + 2, plane + 10, x1 - x0 - 2 * KB - 4, back - 18 - plane, z0 + 260, KB, 'white-matte'), // polica
      { ...p(x0, y0, mid - 1.5 - x0, FRONT, z0, doorTop - z0, red), swing: { hinge: 'start', toward: 'y-', label: 'WC – skrinka pod umývadielkom, ľavé dvierka' } },
      { ...p(mid + 1.5, y0, x1 - mid - 1.5, FRONT, z0, doorTop - z0, red), swing: { hinge: 'end', toward: 'y-', label: 'WC – skrinka pod umývadielkom, pravé dvierka' } },
    ]),
    ...named('Umývadielko Kielle Arkas I 42 × 23', [
      // umývadielko 420 × 230 na skrinke 445 × 250 (pri stene, na strede), otvor na batériu vľavo
      { ...p(mid - 210, back - 230, 420, 230, z1, 120, 'white-gloss'), model: 'kielle Arkas I – umývadielko 420 × 230 mm, bez prepadu, otvor na batériu vľavo, biela (30611400L); výšku overiť' },
      { ...p(mid - 90, back - 200, 270, 160, z1 + 120, 1, 'grey-gloss'), noDims: true }, // misa (vpravo od batérie)
      // batéria v otvore vľavo (pri pohľade na stenu) – v zozname vybavenia zatiaľ nie je, výkres: čierna
      { ...p(mid - 170, back - 75, 30, 30, z1 + 120, 140, 'black'), noDims: true, model: 'batéria k umývadielku – v zozname vybavenia chýba (výkres: čierna)' },
      { ...p(mid - 170, back - 75, 110, 22, z1 + 238, 22, 'black'), noDims: true },
    ]),
  ];
}

/** Sapho Orinoko OR101: 1000 × 420, výška ~100 (výšku overiť v technickom liste) – na strede skrinky 1061 */
const BASIN = { x0: 7180 + (1061 - 1000) / 2, w: 1000, d: 420, h: 100 } as const;
const BATH = { y0: 4617, y1: 5162, tall: [6520, 7180], vanity: [7180, 8241], top: CEILING - 10 } as const;
export const BATH_FURNITURE = BATH;

function bathTallParts(): FixturePart[] {
  const [x0, x1] = BATH.tall;
  const { y0, y1, top } = BATH;
  const side = 20;
  const c0 = y0 + FRONT; // za čelami
  const inner = 'white-matte' as const;
  const ix0 = x0 + side;
  const ix1 = x1 - side;
  const drawer = { toward: 'y-' as const, dist: 400, door: 'kupelna-vysuv-pracka', label: 'Kúpeľňa – výsuv pod práčkou' };
  return [
    // bočnice (vonkajšie, Ceramic Red), chrbát, dno, podesta pod práčku, strop niky, strop
    p(x0, y0, side, y1 - y0, 0, top, 'ceramic-red'),
    p(ix1, y0, side, y1 - y0, 0, top, 'ceramic-red'),
    p(ix0, y1 - 8, ix1 - ix0, 8, 0, top, inner),
    p(ix0, c0, ix1 - ix0, y1 - 8 - c0, 0, 60, inner),
    p(ix0, y0, ix1 - ix0, y1 - 8 - y0, 482, 18, inner), // podesta pod práčkou
    p(ix0, y0, ix1 - ix0, y1 - 8 - y0, 1350, 18, inner), // strop niky
    p(ix0, c0, ix1 - ix0, y1 - 8 - c0, top - KB, KB, inner),
    ...[1720, 2090].map((z) => p(ix0, c0 + 20, ix1 - ix0, y1 - 8 - c0 - 20, z, KB, inner)),
    // výsuv 500 pod práčkou (čelo vložené medzi bočnice ako horné dvierka)
    { ...p(ix0 + 2, y0, ix1 - ix0 - 4, FRONT, FLOOR_GAP, 479 - FLOOR_GAP, 'ceramic-red'), slide: drawer },
    { ...p(ix0 + 12, c0, 15, 450, 70, 260, inner), slide: drawer },
    { ...p(ix1 - 27, c0, 15, 450, 70, 260, inner), slide: drawer },
    { ...p(ix0 + 27, c0 + 435, ix1 - ix0 - 54, 15, 70, 260, inner), slide: drawer },
    { ...p(ix0 + 27, c0, ix1 - ix0 - 54, 435, 70, 12, inner), slide: drawer },
    // práčka 600 × 850 v otvorenej nike: biela skriňa, okrúhle dvierka, ovládací panel
    p(ix0 + 10, y0 + 20, 600, 520, 500, 850, 'white-gloss'),
    { ...p(ix0 + 145, y0 + 12, 330, 8, 585, 330, 'chrome'), noDims: true }, // rám dvierok
    { ...p(ix0 + 160, y0 + 10, 300, 6, 600, 300, 'glass-grey'), noDims: true }, // dvierka bubna (v pôdoryse oblé hrany nejdú – štvorcové)
    { ...p(ix0 + 40, y0 + 16, 140, 4, 1265, 50, 'black'), noDims: true }, // displej
    { ...p(ix0 + 430, y0 + 14, 60, 6, 1260, 60, 'chrome'), noDims: true }, // otočný volič
    { ...p(ix0 + 30, y0 + 16, 560, 4, 1250, 80, 'grey-gloss'), noDims: true },
    // horné dvierka 1030 tip-on, vložené medzi bočnice, pánty pri stene (západ)
    {
      ...p(ix0 + 2, y0, ix1 - ix0 - 4, FRONT, 1371, top - 3 - 1371, 'ceramic-red'),
      swing: { hinge: 'start', toward: 'y-', label: 'Kúpeľňa – vysoká skriňa, dvierka nad práčkou' },
    },
  ];
}

function bathVanityParts(): FixturePart[] {
  const [x0, x1] = BATH.vanity;
  const { y0, y1 } = BATH;
  const z0 = 500;
  const fronts = z0 + 324;
  const inner = 'white-matte' as const;
  const c0 = y0 + FRONT;
  const half = (x1 - x0 - 3 * 1.5 * 2) / 2;
  const out: FixturePart[] = [
    p(x0, c0, KB, y1 - c0, z0, 344, 'ceramic-red'),
    p(x1 - KB, c0, KB, y1 - c0, z0, 344, 'ceramic-red'),
    p(x0 + KB, y1 - 8, x1 - x0 - 2 * KB, 8, z0, 344, inner),
    p(x0 + KB, c0, x1 - x0 - 2 * KB, y1 - 8 - c0, z0, KB, 'ceramic-red'), // dno (vidno zospodu)
    { ...p(x0, y0 + 15, x1 - x0, 5, fronts, 20, 'ceramic-red'), noDims: true }, // úchopová drážka
    p(x0, y0, x1 - x0, y1 - y0, fronts + 20, 18, 'white-matte'), // doska 18
    // dvojumývadlo Sapho Orinoko 100 × 42 (liaty mramor, 2 otvory na batériu) na doske, pri stene
    ...named('Dvojumývadlo Sapho Orinoko 100 × 42', [
      { ...p(BASIN.x0, y1 - BASIN.d, BASIN.w, BASIN.d, fronts + 38, BASIN.h, 'white-gloss'), noDims: true, model: 'Sapho Orinoko OR101 – dvojumývadlo 1000 × 420 mm, liaty mramor, 2 otvory na batériu' },
      ...[0, 1].flatMap((i) => {
        const bx = BASIN.x0 + 40 + i * (BASIN.w / 2);
        const bw = BASIN.w / 2 - 80;
        return [
          { ...p(bx, y1 - BASIN.d + 40, bw, BASIN.d - 140, fronts + 38 + BASIN.h, 1, 'grey-gloss'), noDims: true }, // misa
          { ...p(bx + bw / 2 - 10, y1 - BASIN.d + 150, 20, 20, fronts + 39 + BASIN.h, 1, 'black'), noDims: true }, // výpusť push-open
        ];
      }),
    ]),
    // dve stojankové batérie (matná čierna) pri stene, nad stredom mís
    ...[0, 1].flatMap((i) => {
      const fx = BASIN.x0 + BASIN.w / 4 + i * (BASIN.w / 2) - 15;
      return named(`Batéria Grohe QuickFix Start ${i ? 'pravá' : 'ľavá'} (${i + 1}. ks z 2)`, [
        { ...p(fx, y1 - 75, 30, 30, fronts + 38 + BASIN.h, 170, 'black'), noDims: true, model: 'Grohe QuickFix Start – umývadlová batéria s výpusťou Push-Open, matná čierna (235502432) – 2 ks (dvojumývadlo)' },
        { ...p(fx, y1 - 195, 30, 120, fronts + 38 + BASIN.h + 150, 22, 'black'), noDims: true },
      ]);
    }),
  ];
  [0, 1].forEach((i) => {
    const a = x0 + 1.5 + i * (half + 3);
    const slide = { toward: 'y-' as const, dist: 400, door: `kupelna-umyvadlo-${i + 1}`, label: `Kúpeľňa – skrinka pod umývadlom, výsuv ${i ? 'pravý' : 'ľavý'}` };
    out.push(
      { ...p(a, y0, half, FRONT, z0 + 3, 324 - 3, 'ceramic-red'), slide },
      { ...p(a + 20, c0, 15, 420, z0 + KB + 12, 200, inner), slide },
      { ...p(a + half - 35, c0, 15, 420, z0 + KB + 12, 200, inner), slide },
      { ...p(a + 35, c0 + 405, half - 70, 15, z0 + KB + 12, 200, inner), slide },
      { ...p(a + 35, c0, half - 70, 405, z0 + KB + 12, 12, inner), slide },
    );
  });
  return out;
}

const sanitary: Fixture[] = [
  {
    id: 'n-kupelna-skrina',
    label: 'Vysoká skriňa s práčkou (kúpeľňa)',
    kind: 'sanitary',
    states: NEW,
    note: 'detail WC, KOUPELNA M 1:30: 650 (skutočne 660) – výsuv 500 | práčka 850 v otvorenej nike | dvierka 1030 tip-on s 2 policami; rozmery koordinovať s práčkou',
    parts: bathTallParts(),
  },
  {
    id: 'n-kupelna-umyvadlo',
    label: 'Závesná skrinka pod umývadlo a zrkadlo',
    kind: 'sanitary',
    states: NEW,
    note: 'detail WC, KOUPELNA M 1:30: vysoká skriňa 650 (výsuv 500 | práčka 850 v otvorenej nike | dvierka tip-on s 2 policami), závesná skrinka 1090 vo výške 500 (2 výsuvy 324, úchopová drážka 20, doska 18); na skutočných stenách 660 + 1061; rozmery koordinovať s práčkou a umývadlom',
    parts: [...bathVanityParts(), p(7300, 5142, 900, 20, 1100, 800, 'glass-grey')], // zrkadlo
  },
  {
    id: 'n-sprcha',
    label: 'Sprchový kút (Grohe matná čierna, zástena Bocco)',
    kind: 'sanitary',
    states: NEW,
    note: 'podlaha sprchy iba protišmyková dlažba; nika v predstene',
    parts: [
      // Bocco (walk-in, kolekcia Eternal) – vyrába sa v šírkach 800 / 900 × 2000; výkres má 841 → šírku overiť
      ...named('Sprchová zástena Bocco – číre sklo 841 × 2000', [{ ...p(7400, 3600, 841, 10, 0, 2000, 'glass-clear'), model: 'Bocco – sprchová zástena walk-in (typ a šírka zatiaľ neurčené; výkres 841 × 2000)' }]),
      // sprchový systém Grohe, matná čierna: hlavová sprcha, termostat, tyč s ručnou sprchou Tempesta 110
      ...named('Hlavová sprcha (Grohe, matná čierna)', [{ ...p(8051, 3200, 150, 150, 2050, 20, 'black'), model: 'sprchový systém Grohe matte black so sprchou Tempesta 110 (1053352430)' }, { ...p(8191, 3265, 50, 20, 2050, 300, 'black'), noDims: true }]),
      // termostatická batéria pod nikou a tyč s ručnou sprchou (medzi nikou a sklenenou stenou)
      ...named('Líniový žľab 700 (nerez) pri predstene', [{ ...p(8161, 2830, 70, 700, 0, 3, 'chrome') }, { ...p(8171, 2840, 50, 680, 3, 1, 'black'), noDims: true }]),
      ...named('Termostatická batéria (Grohe, matná čierna)', [{ ...p(8191, 3300, 50, 120, 950, 100, 'black'), model: 'sprchový systém Grohe matte black so sprchou Tempesta 110 (1053352430)' }]),
      ...named('Tyč s ručnou sprchou Tempesta 110', [{ ...p(8221, 3572, 20, 20, 1100, 900, 'black'), model: 'Grohe Tempesta 110 – ručná sprcha, matná čierna' }, { ...p(8171, 3567, 50, 30, 1700, 200, 'black'), noDims: true }]),
    ],
  },
  {
    id: 'n-wc',
    label: 'Závesné WC Geberit AquaClean Sela',
    kind: 'sanitary',
    states: NEW,
    note: 'WC na predstene 1200 mm',
    parts: [
      // Geberit AquaClean Sela (závesné WC s bidetovou sprškou): 375 × 565, výška misy ~390, sedátko vo výške 420;
      // misa zadnou stranou na predstene (x 7761), stred v osi pôvodného WC
      ...named('Závesné WC Geberit AquaClean Sela 375 × 565', (() => {
        const bx = 7761;
        const cy = 2280;
        const half = 375 / 2;
        return [
          { ...p(bx - 300, cy - half, 300, 375, 180, 240, 'white-gloss'), model: 'Geberit AquaClean Sela – závesné WC s bidetovou sprškou, 375 × 565 mm (potrebuje zásuvku pri WC)' },
          p(bx - 460, cy - 165, 160, 330, 200, 220, 'white-gloss'),
          p(bx - 565, cy - 130, 105, 260, 230, 190, 'white-gloss'),
          // sedátko a veko (soft-close)
          { ...p(bx - 555, cy - half + 15, 520, 345, 420, 12, 'white-gloss'), noDims: true },
          { ...p(bx - 550, cy - half + 20, 510, 335, 432, 8, 'white-matte'), noDims: true },
          { ...p(bx - 45, cy - 90, 30, 180, 432, 30, 'chrome'), noDims: true }, // pánty sedátka
        ];
      })()),
      ...named('Ovládacie tlačidlo splachovania', [p(7741, 2200, 10, 160, 1000, 120, 'chrome'), { ...p(7739, 2210, 2, 65, 1010, 100, 'white-gloss'), noDims: true }, { ...p(7739, 2285, 2, 65, 1010, 100, 'white-gloss'), noDims: true }]),
    ],
  },
  {
    id: 'n-wc-skrinka',
    label: 'Závesná skrinka pod umývadielko vo WC',
    kind: 'sanitary',
    states: NEW,
    note: 'detail WC, KOUPELNA M 1:30: 445 × 250, výška 545, dvojkrídlové dvierka tip-on (pánty na krajoch), úchopová drážka pod umývadielkom, K098 Ceramic Red; rozmery koordinovať s vybraným umývadielkom; 20 od steny kvôli pántom',
    parts: wcCabinetParts(),
  },
  {
    id: 'n-radiator-kupelna',
    label: 'Kúpeľňový radiátor Terma POC 2 E (elektrický)',
    kind: 'radiator',
    states: NEW,
    note: 'výkres KOUPELNA, pohľad B: biely rebríkový radiátor na východnej stene medzi skrinkou s umývadlom a sprchou, cca 500 × 600 vo výške ~1100; Terma POC 2 sa vyrába 450–700 × 600–1400, hĺbka 100 – presný rozmer a polohu overiť; elektrický (E) → potrebuje vývod',
    parts: [
      // rebríkový radiátor: 2 stĺpiky a priečky, 100 mm od steny
      ...named('Radiátor Terma POC 2 E 500 × 600', [
        { ...p(8241 - 100, 3990, 30, 30, 1100, 600, 'radiator'), model: 'Terma POC 2 E – kúpeľňový radiátor, elektrický (rozmer orientačne 500 × 600 × 100 podľa výkresu)' },
        p(8241 - 100, 4460, 30, 30, 1100, 600, 'radiator'),
        ...[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => ({ ...p(8241 - 95, 4020, 20, 440, 1130 + i * 58, 20, 'radiator'), noDims: true })),
      ]),
    ],
  },
];

// ── Klimatizácia: 3 vnútorné jednotky (pôdorys Nový stav) ───────────────────
// Výkres udáva len polohu („jednotka klimatizace"); typ a rozmery sa vyberajú pri realizácii
// (technická správa, bod 6). Model: bežná nástenná jednotka 2,5 kW ~800 × 300 × 200 mm.
/**
 * Vnútorné jednotky podľa objednávky klimatizácie (Daikin multi-split 3+1): 2× Comfora 2,0 kW
 * a 1× Perfera W 2,5 kW. Rozmery v × š × h z technických listov Daikin: Comfora FTXP-N9
 * 286 × 770 × 225, Perfera FTXM-A (triedy 20–50) 298 × 804 × 252; obe biele.
 * Silnejšia Perfera je v obývačke s kuchyňou (najväčšia miestnosť) – priradenie overiť s montážnikom.
 */
export const AC_MODELS = {
  comfora: { name: 'Daikin Comfora FTXP20N9 (2,0 kW)', w: 770, h: 286, d: 225 },
  perfera: { name: 'Daikin Perfera W FTXM25A (2,5 kW)', w: 804, h: 298, d: 252 },
} as const;
export type AcModel = keyof typeof AC_MODELS;
/** spodok jednotiek nad podlahou (mm) */
export const AC_Z = 2250;
/** model v každej miestnosti */
export const AC_ASSIGN: Record<string, AcModel> = { 'n-klima-izba': 'comfora', 'n-klima-spalna': 'comfora', 'n-klima-obyvacka': 'perfera' };
/** najväčšia jednotka – pre kontroly odstupov v pôdoryse */
export const AC_UNIT = { ...AC_MODELS.perfera, z: AC_Z };
/**
 * Vnútorná nástenná jednotka. Prvý diel je obálka 800 × 300 × 200 (kontroly odstupov a pôdorys),
 * ďalšie sú detaily na jej povrchu: nasávacia mriežka hore, výfukový otvor s lamelami a klapkou
 * dole vpredu, displej s LED, bočné kryty a deliaca škára čelného panelu.
 * `facing` = kam smeruje čelo (od steny do miestnosti).
 */
const ac = (id: string, label: string, x: number, y: number, facing: 'x+' | 'x-' | 'y+' | 'y-', note: string): Fixture => {
  const alongX = facing[0] === 'y';
  const model = AC_MODELS[AC_ASSIGN[id]];
  const { w: L, d: D, h: H } = model;
  const Z = AC_Z;
  const body = alongX ? p(x, y, L, D, Z, H, 'white-gloss') : p(x, y, D, L, Z, H, 'white-gloss');
  const out = facing[1] === '+';
  // lokálne súradnice: u pozdĺž steny (0–800), v od steny (0–200, môže presahovať), z od spodku jednotky
  const part = (u0: number, u1: number, v0: number, v1: number, z0: number, z1: number, mat: MaterialId): FixturePart => {
    const [a0, a1] = alongX ? [x + u0, x + u1] : [y + u0, y + u1];
    const wall = alongX ? (out ? y : y + D) : out ? x : x + D;
    const c0 = out ? wall + v0 : wall - v1;
    const c1 = out ? wall + v1 : wall - v0;
    return alongX ? p(a0, c0, a1 - a0, c1 - c0, Z + z0, z1 - z0, mat) : p(c0, a0, c1 - c0, a1 - a0, Z + z0, z1 - z0, mat);
  };
  return {
    id,
    label: `${label} – ${model.name}`,
    kind: 'hvac',
    states: NEW,
    note: `${note}; ${model.name}: ${H} × ${L} × ${D} mm (v × š × h, technický list Daikin), biela; rozvody chladiva a odvod kondenzátu v stene / priečke`,
    parts: [
      { ...body, model: `${model.name}, multi-split Daikin 3+1 (vonkajšia jednotka 4,0 kW), biela` },
      // nasávacia mriežka na vrchu: 12 lamiel
      ...Array.from({ length: 12 }, (_, i) => part(40, L - 40, 22 + i * 13, 28 + i * 13, H, H + 2, 'grey-gloss')),
      // čelný panel: deliaca škára 30 mm pod vrchom a bočné kryty
      part(0, L, D, D + 1, H - 32, H - 30, 'grey-gloss'),
      // zvislé škáry bočných krytov na čele (kryty sú v obálke – po stranách nič nepresahuje)
      part(28, 30, D, D + 1, 4, H - 4, 'grey-gloss'),
      part(L - 30, L - 28, D, D + 1, 4, H - 4, 'grey-gloss'),
      // výfukový otvor dole vpredu (tmavý), zvislé lamely a vodorovná klapka (pootvorená)
      part(60, L - 60, D, D + 1, 18, 78, 'black'),
      ...Array.from({ length: 9 }, (_, i) => part(100 + i * 75, 104 + i * 75, D + 1, D + 3, 22, 74, 'grey-gloss')),
      part(70, L - 70, D + 3, D + 33, 30, 38, 'white-matte'),
      // displej s LED (prevádzka) vpravo
      part(L - 230, L - 150, D, D + 1, 120, 150, 'glass-grey'),
      part(L - 196, L - 186, D + 1, D + 2, 130, 140, 'bulb'),
    ],
  };
};

const hvac: Fixture[] = [
  ac('n-klima-izba', 'Klimatizácia – izba', 1050, 5102 - AC_MODELS.comfora.d, 'y-', 'na severnej stene izby, vpravo od piliera'),
  // spálňa a obývačka: chrbtom k sebe na priečke nad dverami do spálne (rozvody cez priečku)
  ac('n-klima-spalna', 'Klimatizácia – spálňa', 4115 - AC_MODELS.comfora.d, 6922, 'x-', 'medzi skriňou so stolom (6858) a rohom spálne (7757) je len 899 mm – na stred, ~64 mm po stranách'),
  ac('n-klima-obyvacka', 'Klimatizácia – obývačka', 4190, 7008, 'x+', '150 mm od vysokej kuchynskej skrine'),
];

// ── Svetlá (pre večernú scénu) ──────────────────────────────────────────────
const lights: Fixture[] = [
  // závesné svietidlo nad stolom odstránené (upresnenie klienta – bez osvetlenia zo stropu)
];

/** Obsah skrine na chodbe (ilustračne): kabáty na kolmých tyčiach, topánky a krabice v module 720. */
const hallContents: Fixture = {
  id: 'n-predsien-obsah',
  label: 'Obsah skrine na chodbe (ilustračne)',
  kind: 'textile',
  states: NEW,
  note: 'orientačné – kabáty a bundy na kolmom vešaní v moduloch 780, topánky na spodných policiach, krabice a čiapky hore',
  parts: (() => {
    const c0 = HALL.front + FRONT;
    const out: FixturePart[] = [];
    const coats: MaterialId[] = ['black', 'cashmere', 'upholstery', 'ceramic-red', 'black', 'bedding', 'upholstery'];
    for (const [y0, y1] of [[2882, 3662], [2102, 2882]] as const) {
      const mid = (y0 + y1) / 2;
      coats.forEach((m, i) => {
        const len = [1100, 950, 1000, 800, 1150, 700, 900][i];
        out.push(p(c0 + 50 + i * 55, mid - 230, 35, 460, 1640 - len, len, m));
        out.push({ ...p(c0 + 60 + i * 55, mid - 210, 15, 420, 1640, 8, 'chrome'), noDims: true }); // vešiak
      });
      // topánky na dne modulu (nad soklom 60)
      [0, 1, 2, 3].forEach((i) => out.push(p(c0 + 40, y0 + 40 + i * 175, 290, 110, 333, 120, i % 2 ? 'black' : 'cashmere')));
      // krabice na hornej polici nadstavca
      out.push(p(c0 + 40, y0 + 40, 380, 320, 2408, 220, 'cashmere'), p(c0 + 40, y1 - 360, 380, 320, 2408, 180, 'white-matte'));
    }
    // modul 720: topánky po policiach, taška a čiapky
    for (const z of [HALL_VACUUM + KB, 1033]) [0, 1, 2].forEach((i) => out.push(p(c0 + 40, 4462 + 40 + i * 210, 290, 120, z, 120, i === 1 ? 'white-matte' : 'black')));
    out.push(p(c0 + 40, 4520, 350, 280, 1435, 300, 'ceramic-red'), p(c0 + 40, 4860, 300, 260, 1785, 140, 'bedding'));
    return out;
  })(),
};

/** Riad v horných skrinkách kuchyne (ilustračne). */
const kitchenContents: Fixture = {
  id: 'n-kuchyna-obsah',
  label: 'Riad v horných skrinkách (ilustračne)',
  kind: 'textile',
  states: NEW,
  note: 'orientačné – taniere a misky na policiach, poháre za dvierkami pri stene',
  parts: (() => {
    const y0 = K.wallS + 20;
    const out: FixturePart[] = [];
    const shelfTops = [K.upperZ + 20 + KB, 1980 + KB, 2320 + KB];
    // taniere (stohy) a misky v moduloch 455 a 450, poháre v module 650 pri stene
    const plates = [K.wallE - 650 - 455 + 60, K.wallE - 650 - 910 + 60, K.wallE - 650 - 910 - 450 + 60];
    for (const x of plates) {
      out.push(p(x, y0, 230, 230, shelfTops[0], 90, 'white-gloss'));
      out.push(p(x + 20, y0 + 20, 180, 180, shelfTops[1], 110, 'white-matte'));
    }
    for (let i = 0; i < 6; i++)
      for (const z of [shelfTops[0], shelfTops[1]])
        out.push(p(K.wallE - 600 + i * 95, y0 + 30, 75, 75, z, 120, 'glass-clear'));
    // dózy navrchu
    for (let i = 0; i < 4; i++) out.push(p(K.wallE - 600 + i * 140, y0 + 40, 110, 110, shelfTops[2], 180, i % 2 ? 'ceramic-red' : 'white-matte'));
    return out;
  })(),
};

/** Robotický vysávač so stanicou v nike modulu 720 skrine na chodbe (výsuvná základňa). */
const hallVacuum: Fixture = {
  id: 'n-vysavac',
  label: 'Robotický vysávač Xiaomi Robot Vacuum 6 Max so stanicou',
  kind: 'furniture',
  states: NEW,
  note: 'alza.cz: v 438 × š 425 × h 675 (stanica s rampou a robotom); v nike 600 modulu 720 – zjednodušene, spodná časť výsuvná o 300; overiť skutočnú hĺbku',
  parts: (
    // modul 720: Xiaomi Robot Vacuum 6 Max – v zasunutom stave celý v skrini za čelami. Veža stanice
    // stojí pri chrbte a prednou kapotou prekrýva robota; spodná časť (základňa s robotom) je výsuvná –
    // vysunie sa do chodby o PULL, aby robot mohol vyjsť a dať sa vybrať.
    (() => {
      const V = HALL_ROBOT;
      const yc = 4822; // stred modulu 720
      const wall = HALL.back - 8; // chrbát skrine
      const inner = HALL.front + FRONT + 4; // za rovinou čiel
      const R = V.robotD / 2;
      const hood = V.robotH + 35; // spodok kapoty nad robotom
      const rear = wall - 88; // zadná plná časť veže
      const PULL = 300;
      const slide = { toward: 'x-' as const, dist: PULL, door: 'vysavac-zakladna', label: 'Skriňa na chodbe – výsuvná základňa vysávača' };
      const name = 'Robotický vysávač Xiaomi 6 Max so stanicou (nika 600 v module 720)';
      return named(name, [
          { ...p(inner, yc - 180, wall - inner, 360, 0, 15, 'white-matte'), slide }, // výsuvná základňa
          { ...p(inner + 4, yc - R, V.robotD, V.robotD, 15, V.robotH - 15, 'white-gloss'), r: { nw: R, ne: R, sw: R, se: R }, slide },
          { ...p(inner + 4 + R - 45, yc - 45, 90, 90, V.robotH, 25, 'black'), r: { nw: 45, ne: 45, sw: 45, se: 45 }, slide }, // lidar
          p(rear, yc - 212, wall - rear, V.w, 15, V.h - 15, 'white-matte'), // veža – zadná časť
          { ...p(inner, yc - 212, rear - inner, V.w, hood, V.h - hood, 'white-matte') }, // kapota nad robotom
          p(inner - 3, yc - 120, 3, 240, hood + 60, 200, 'black'), // predný kryt (nádobky)
        ]);
    })()
  ),
};

const hallWardrobe: Fixture = {
  id: 'n-skrina-predsien',
  label: 'Skriňa v predsieni (Hickory, po strop)',
  kind: 'furniture',
  states: NEW,
  note: 'detail Skříň předsíň M 1:30: 720 + dvere 800 + 780 + 780 + 450, hĺbka 475, výška 2100 + 545; na skutočných stenách vychádza 746 + 800 + 1560 + 450 – rozdiel 26 mm doladiť pri zameraní',
  parts: hallWardrobeParts(),
};

const kitchenTall: Fixture = {
  id: 'n-kuchyna-vysoka',
  label: 'Vysoká kuchynská skriňa – chladnička, rúra, mikrovlnka',
  kind: 'kitchen',
  states: NEW,
  note: 'detail OBYV, LOŽNICE M 1:30: 750 vstavaná chladnička | 600 (dvierka 750, rúra + mikrovlnka v nike 1040, dvierka 310) | 200 pevný panel R 200; nadstavec 565; hĺbka 600; tip-on. Lišta 50 pri stene pri chladničke je doplnená (pánty pri stene). Rozmery koordinovať so spotrebičmi',
  parts: kitchenTallParts(),
};

export const fixturesNew: Fixture[] = [
  hallWardrobe,
  hallVacuum,
  hallContents,
  kitchenTall,
  kitchenContents,
  kitchenRun,
  kitchenSplash,
  kitchenUpper,
  kitchenShelves,
  ...diningFixtures(DINING_DEFAULT),
  ...living,
  ...bedroom,
  ...sanitary,
  ...hvac,
  ...lights,
];
