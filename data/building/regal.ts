import type { Fixture, FixturePart, MaterialId } from '../../src/types/model';

/**
 * Regál / držiak na kvety na konci kuchynskej linky (detail OBYTNÁ MÍSTNOST M 1:30: 600 × 230,
 * polkruhový koniec R 115 smerom do izby). Opticky oddeľuje kuchyňu od zvyšku miestnosti.
 * V byte je vždy jeden – variant sa vyberá v aplikácii (klik na regál v 3D). Všetky varianty
 * stoja na rovnakom mieste v pôdoryse 600 × 230 (nezasahujú do linky ani do skrinky pod TV);
 * líšia sa výškou a konštrukciou. Police sú povrch „Regál so stĺpikmi“ (dekor podľa variantu),
 * kovové časti čierne. Rozmery okrem variantu podľa výkresu sú návrh (orientačné).
 */
export type ShelfVariant =
  | 'vykres'
  | 'kaskada'
  | 'lamely'
  | 'strop'
  | 'oble'
  | 'etazer'
  | 'mriezka'
  | 'zavesne'
  | 'kocky'
  | 'cikcak'
  | 'nizka'
  | 'piedestaly'
  | 'ram'
  | 'schody'
  | 'barovy'
  | 'sklenena'
  | 'zaves'
  | 'knihy'
  | 'akvarium'
  | 'pergola';
export type ShelfOptions = { variant: ShelfVariant; plants: boolean };
/** regál = drží sa pôdorysu 600 × 230 z výkresu; predel = iné riešenie v širšej zóne medzi koncom linky a TV skrinkou */
export type ShelfGroup = 'regal' | 'predel';

export const SHELF_ID = 'n-regal-stlpiky';
export const SHELF_DEFAULT: ShelfOptions = { variant: 'vykres', plants: false };

export const SHELF_GROUPS: { value: ShelfGroup; label: string }[] = [
  { value: 'regal', label: 'Regál na kvety (pôdorys 600 × 230)' },
  { value: 'predel', label: 'Iné riešenie predelu' },
];

export const SHELF_VARIANTS: { value: ShelfVariant; label: string; desc: string; family: ShelfGroup }[] = [
  { value: 'vykres', family: 'regal', label: 'Podľa výkresu', desc: '4 čierne stĺpiky, 4 police s oblým koncom, výška 2150' },
  { value: 'kaskada', family: 'regal', label: 'Kaskáda', desc: 'police sa smerom hore skracujú – prevísajúce rastliny, výška 1800' },
  { value: 'lamely', family: 'regal', label: 'Lamelová priečka', desc: 'zvislé drevené lamely s 3 policami – vzdušná zástena, výška 2400' },
  { value: 'strop', family: 'regal', label: 'Od podlahy po strop', desc: '2 stĺpiky až po strop a 6 políc – najviac miesta na kvety' },
  { value: 'oble', family: 'regal', label: 'Oblé police', desc: 'police oblé na oboch koncoch, 2 stĺpiky v strede, výška 1900' },
  { value: 'etazer', family: 'regal', label: 'Etažér s podnosmi', desc: 'jeden stĺpik a okrúhle podnosy striedavo do strán, výška 1600' },
  { value: 'mriezka', family: 'regal', label: 'Mriežka na popínavé', desc: 'čierna mriežka nad truhlíkom – popínavé rastliny ako zelená stena' },
  { value: 'zavesne', family: 'regal', label: 'Závesné kvetináče', desc: 'nízka lavica a 3 kvetináče zavesené zo stropu' },
  { value: 'kocky', family: 'regal', label: 'Šachovnica z kociek', desc: 'otvorené drevené kocky 300 × 300 – stĺpec pri stene, pri oblom konci kocky na preskáčku, výška 1800' },
  { value: 'cikcak', family: 'regal', label: 'Cik-cak na paneli', desc: 'drevený panel v strede, tenké čierne police striedavo na strane kuchyne a obývačky' },
  { value: 'nizka', family: 'regal', label: 'Nízka skrinka s truhlíkom', desc: 'skrinka 820 s truhlíkom navrchu – zóny oddelí, výhľad nechá voľný' },
  { value: 'piedestaly', family: 'regal', label: 'Travertínové podstavce', desc: 'tri valce v rôznej výške ako socha z rastlín – ladia s doskou K750 Travertine' },
  { value: 'ram', family: 'regal', label: 'Čierny rám so sklom', desc: 'oceľový rám po strop a sklenené police – rastliny akoby levitovali' },
  { value: 'schody', family: 'regal', label: 'Schodový regál', desc: 'stupne 600 / 1200 / 1800 stúpajúce k stene – nízko pri prechode, vysoko pri linke' },
  { value: 'barovy', family: 'predel', label: 'Barový pult so stoličkami', desc: 'pult 800 × 420 vo výške 1060 s presahom do obývačky, 2 barové stoličky a 2 závesné svietidlá' },
  { value: 'sklenena', family: 'predel', label: 'Sklenená priečka v ráme', desc: 'industriálna priečka po strop s čiernymi priečľami – tlmí pachy a hluk, svetlo prejde' },
  { value: 'zaves', family: 'predel', label: 'Ľanový záves', desc: 'záves na stropnej koľajnici – mäkké oddelenie, dá sa odtiahnuť' },
  { value: 'knihy', family: 'predel', label: 'Obojstranná knižnica', desc: 'knižnica 700 × 300 × 2100 prístupná z oboch strán, knihy a doplnky' },
  { value: 'akvarium', family: 'predel', label: 'Akvárium na skrinke', desc: 'skrinka s akváriom 680 × 280 × 500 a nad ním dve police na stĺpikoch po strop' },
  { value: 'pergola', family: 'predel', label: 'Drevená pergola', desc: 'dva hranoly a lamely pod stropom – „zelený strop“ s previsnutými rastlinami, dole lavica' },
];

/** zóna pre predely: od konca linky (y 7858) po TV skrinku (y 8441), 800 mm od steny – prechod pri stole ostane ~680 mm */
export const DIVIDER_ZONE = { x0: 7541, x1: 8341, y0: 7860, y1: 8440 } as const;

/** pôdorys podľa výkresu: x od voľného (oblého) konca po stenu, y naprieč */
const X0 = 7741;
const Y0 = 7971;
const W = 600;
const D = 230;
const X1 = X0 + W;
const CY = Y0 + D / 2;
const CEILING = 2665;
const R115 = 115;

const R = (n: number) => Math.round(n);
const box = (x: number, y: number, w: number, d: number, z: number, h: number, mat: MaterialId, name?: string): FixturePart => ({
  x: R(x), y: R(y), w: R(w), d: R(d), z: R(z), h: R(h), mat, ...(name ? { name } : {}),
});
/** kváder so stredom v (cx, cy) */
const cbox = (cx: number, cy: number, w: number, d: number, z: number, h: number, mat: MaterialId, name?: string) => box(cx - w / 2, cy - d / 2, w, d, z, h, mat, name);
/** valec */
const cyl = (cx: number, cy: number, dia: number, z: number, h: number, mat: MaterialId, name?: string): FixturePart => {
  const r = R(dia) / 2;
  return { ...cbox(cx, cy, dia, dia, z, h, mat, name), r: { sw: r, se: r, ne: r, nw: r } };
};
/** polica: od x po x + w, oblý koniec R 115 na voľnej strane (a voliteľne aj pri stene) */
const shelf = (x: number, w: number, z: number, both = false, t = 25): FixturePart => ({
  ...box(x, Y0, w, D, z, t, 'hickory', 'Polica'),
  r: both ? { sw: R115, nw: R115, se: R115, ne: R115 } : { sw: R115, nw: R115 },
});
const post = (x: number, y: number, h: number, z = 0, s = 20) => box(x, y, s, s, z, h, 'black', 'Stĺpik');

/** stĺpiky podľa výkresu (pri oblom konci a pri stene, vpredu a vzadu) */
const POSTS = [
  [7846, 8001],
  [7846, 8151],
  [8301, 8001],
  [8301, 8151],
] as const;

/** rastlina v kvetináči: krík, previsnutá (lístie cez okraj police) alebo vysoká (listy nahor).
 *  Dva diely – kvetináč a lístie; 3D z nich kreslí organické tvary (`organic`), 2D obrys. */
function plant(cx: number, cy: number, z: number, kind: 'kris' | 'previs' | 'vysoka', dia = 150): FixturePart[] {
  const h = dia * 0.85;
  const potMat: MaterialId = kind === 'vysoka' ? 'white-matte' : 'terracotta';
  const pot: FixturePart = { ...cyl(cx, cy, dia, z, h, potMat, 'Kvetináč'), organic: 'pot' };
  const top = z + h;
  if (kind === 'kris') return [pot, { ...cyl(cx, cy, dia * 1.25, top - 8, dia * 0.85, 'leaf', 'Rastlina'), organic: 'bush' }];
  if (kind === 'vysoka') return [pot, { ...cyl(cx, cy, dia * 0.9, top - 5, dia * 2.2, 'leaf', 'Rastlina'), organic: 'sword' }];
  // previsnutá: trs navrchu a šľahúne dolu vedľa kvetináča (nesmú ísť pod podlahu)
  const drop = Math.min(dia * 2.8, Math.max(0, top - 20));
  const zTop = top + dia * 0.28;
  return [pot, { ...cyl(cx, cy, dia * 1.15, top - drop, zTop - (top - drop), 'leaf', 'Rastlina'), organic: 'trailing' }];
}

/** rastliny na policiach: na každú policu jedna-dve, striedajú sa druhy */
const plantsOn = (shelves: FixturePart[], pick: (i: number) => 'kris' | 'previs' | 'vysoka' = (i) => (['previs', 'kris', 'vysoka'] as const)[i % 3]) =>
  shelves.flatMap((s, i) => {
    const kinds = pick(i);
    const n = s.w >= 450 ? 2 : 1;
    return Array.from({ length: n }, (_, k) => plant(s.x + (s.w * (k + 1)) / (n + 1), CY, s.z + s.h, k ? (kinds === 'kris' ? 'vysoka' : 'kris') : kinds, n === 2 ? 140 : 160));
  }).flat();

function variantParts(v: ShelfVariant, plants: boolean): FixturePart[] {
  switch (v) {
    case 'kaskada': {
      // police pri stene, smerom hore kratšie; stĺpiky iba pri stene a jeden pár pri najdlhšej polici
      const sh = [
        [600, 300],
        [500, 780],
        [400, 1260],
        [300, 1740],
      ].map(([w, z]) => shelf(X1 - w, w, z));
      return [
        ...sh,
        post(8301, 8001, 1764),
        post(8301, 8151, 1764),
        post(7846, 8001, 324),
        post(7846, 8151, 324),
        ...(plants ? plantsOn(sh, (i) => (i % 2 ? 'kris' : 'previs')) : []),
      ];
    }
    case 'lamely': {
      // zvislé lamely 40 × 30 v rade naprieč regálom (zástena), police prestrčené pomedzi
      const slats = Array.from({ length: 7 }, (_, i) => cbox(X0 + 60 + i * 80, CY, 40, 30, 0, 2400, 'hickory', 'Lamela'));
      const sh = [450, 1100, 1750].map((z) => shelf(X0, W, z));
      return [...slats, ...sh, ...(plants ? plantsOn(sh) : [])];
    }
    case 'strop': {
      // dva stĺpiky 40 × 40 od podlahy po strop (opreté o strop), 6 políc
      const sh = [250, 650, 1050, 1450, 1850, 2250].map((z) => shelf(X0, W, z));
      // na hornej polici iba nízke rastliny – vysoká by siahala do stropu
      return [post(7900, CY - 20, CEILING - 1, 0, 40), post(8240, CY - 20, CEILING - 1, 0, 40), ...sh, ...(plants ? plantsOn(sh, (i) => (i === sh.length - 1 ? 'previs' : (['previs', 'kris', 'vysoka'] as const)[i % 3])) : [])];
    }
    case 'oble': {
      const sh = [300, 700, 1100, 1500, 1875].map((z) => shelf(X0, W - 30, z, true));
      return [post(X0 + 200, CY - 10, 1899), post(X0 + 370, CY - 10, 1899), ...sh, ...(plants ? plantsOn(sh) : [])];
    }
    case 'etazer': {
      // stredový stĺpik Ø 40 na podstave, podnosy Ø 220 striedavo k voľnému koncu a k stene
      const cx = X0 + W / 2;
      const trays = [400, 700, 1000, 1300, 1580].map((z, i) => cyl(cx + (i % 2 ? 150 : -150), CY, 220, z, 20, 'hickory', 'Podnos'));
      const arms = trays.map((t) => box(Math.min(cx, t.x + t.w / 2), CY - 10, 150, 20, t.z - 20, 20, 'black', 'Rameno'));
      return [
        cyl(cx, CY, 220, 0, 25, 'black', 'Podstava'),
        cyl(cx, CY, 40, 25, 1575, 'black', 'Stĺpik'),
        ...arms,
        ...trays,
        ...(plants ? trays.flatMap((t, i) => plant(t.x + t.w / 2, CY, t.z + t.h, (['previs', 'kris', 'vysoka', 'kris', 'previs'] as const)[i], 150)) : []),
      ];
    }
    case 'mriezka': {
      // truhlík 600 × 230 × 400 (dekor políc) a nad ním čierna mriežka 30 × 30 mm prútov
      const top = 2100;
      const grid: FixturePart[] = [
        ...[0, 1, 2, 3, 4].map((i) => cbox(X0 + 40 + i * 130, CY, 16, 16, 400, top - 400, 'black', 'Mriežka')),
        ...Array.from({ length: 9 }, (_, i) => cbox(X0 + W / 2, CY, W - 60, 16, 560 + i * 190, 16, 'black', 'Mriežka')),
      ];
      const climb: FixturePart[] = plants ? [{ ...box(X0 + 60, CY - 34, W - 120, 22, 410, 1600, 'leaf', 'Popínavá rastlina'), organic: 'climber' }] : [];
      return [
        { ...box(X0, Y0, W, D, 0, 400, 'hickory', 'Truhlík'), r: { sw: R115, nw: R115 } },
        { ...box(X0 + 20, Y0 + 20, W - 40, D - 40, 400, 2, 'brown-wood', 'Zemina'), r: { sw: R115 - 20, nw: R115 - 20 } },
        ...grid,
        ...climb,
        ...(plants ? [{ ...cyl(X0 + 120, CY, 160, 395, 150, 'leaf-dark', 'Rastlina'), organic: 'bush' as const }, { ...cyl(X0 + 460, CY, 180, 395, 170, 'leaf', 'Rastlina'), organic: 'bush' as const }] : []),
      ];
    }
    case 'zavesne': {
      // lavica 600 × 230 vo výške 450 a nad ňou lišta na strope s tromi kvetináčmi na lanku
      const bench = shelf(X0, W, 425);
      const rail = box(X0 + 40, CY - 15, W - 80, 30, CEILING - 31, 30, 'black', 'Lišta na strope');
      const hangs = [
        [X0 + 130, 1450],
        [X0 + 300, 1750],
        [X0 + 470, 1300],
      ] as const;
      const pots = hangs.flatMap(([x, z]) => [
        cbox(x, CY, 6, 6, z + 200, CEILING - 31 - z - 200, 'black', 'Lanko'),
        { ...cyl(x, CY, 190, z, 180, plants ? 'white-matte' : 'terracotta', 'Závesný kvetináč'), organic: 'pot' as const },
        ...(plants ? plant(x, CY, z + 1, 'previs', 170).slice(1) : []),
      ]);
      return [
        bench,
        cbox(X0 + 140, CY, 30, D - 40, 0, 425, 'black', 'Noha lavice'),
        cbox(X1 - 60, CY, 30, D - 40, 0, 425, 'black', 'Noha lavice'),
        rail,
        ...pots,
        ...(plants ? [...plant(X0 + 180, CY, 450, 'vysoka', 160), ...plant(X0 + 430, CY, 450, 'kris', 170)] : []),
      ];
    }
    case 'kocky': {
      // otvorené kocky 300 × 300 z dosák 18 mm: stĺpec 6 kociek pri stene, voľné kocky na preskáčku pri oblom konci
      const S = 300;
      const T = 18;
      const cube = (x: number, z: number): FixturePart[] => [
        box(x, Y0, S, D, z, T, 'hickory', 'Kocka'),
        box(x, Y0, S, D, z + S - T, T, 'hickory', 'Kocka'),
        box(x, Y0, T, D, z + T, S - 2 * T, 'hickory', 'Kocka'),
        box(x + S - T, Y0, T, D, z + T, S - 2 * T, 'hickory', 'Kocka'),
      ];
      const wall = [0, 1, 2, 3, 4, 5].map((r) => r * S);
      const free = [0, 2, 4].map((r) => r * S);
      return [
        ...wall.flatMap((z) => cube(X1 - S, z)),
        ...free.flatMap((z) => cube(X0, z)),
        ...(plants
          ? [
              ...free.flatMap((z) => plant(X0 + S / 2, CY, z + T, 'kris', 110)),
              ...[1, 3].flatMap((r) => plant(X1 - S / 2, CY, r * S + T, 'kris', 110)),
              ...plant(X1 - S / 2, CY, 6 * S, 'vysoka', 150),
            ]
          : []),
      ];
    }
    case 'cikcak': {
      // stredový panel 20 mm, police 12 mm (čierna oceľ) striedavo na strane kuchyne (y-) a obývačky (y+)
      const PT = 20;
      const half = (D - PT) / 2;
      const sideA = [350, 950, 1550].map((z) => ({ ...box(X0, Y0, W, half, z, 12, 'black', 'Polica'), r: { sw: 60, nw: 0 } }));
      const sideB = [650, 1250, 1850].map((z) => ({ ...box(X0, CY + PT / 2, W, half, z, 12, 'black', 'Polica'), r: { nw: 60, sw: 0 } }));
      const pp = (s: FixturePart, cy: number, i: number) => [
        ...plant(X0 + 150, cy, s.z + s.h, i % 2 ? 'vysoka' : 'kris', 90),
        ...plant(X0 + 430, cy, s.z + s.h, i % 2 ? 'kris' : 'vysoka', 90),
      ];
      return [
        { ...box(X0, CY - PT / 2, W, PT, 0, 2100, 'hickory', 'Panel'), r: { sw: 10, nw: 10 } },
        ...sideA,
        ...sideB,
        ...(plants ? [...sideA.flatMap((s, i) => pp(s, Y0 + 58, i)), ...sideB.flatMap((s, i) => pp(s, Y0 + D - 58, i + 1))] : []),
      ];
    }
    case 'nizka': {
      // nízka skrinka na čiernom sokli, navrchu zapustený truhlík – výhľad z kuchyne do obývačky ostane voľný
      return [
        box(X0 + 40, Y0 + 30, W - 40, D - 60, 0, 80, 'black', 'Sokel'),
        { ...box(X0, Y0, W, D, 80, 740, 'hickory', 'Skrinka'), r: { sw: R115, nw: R115 } },
        { ...box(X0 + 25, Y0 + 25, W - 50, D - 50, 820, 2, 'brown-wood', 'Zemina'), r: { sw: R115 - 25, nw: R115 - 25 } },
        ...(plants ? [...plant(X0 + 140, CY, 822, 'vysoka', 170), ...plant(X0 + 330, CY, 822, 'kris', 170), ...plant(X0 + 500, CY, 822, 'vysoka', 150)] : []),
      ];
    }
    case 'piedestaly': {
      // tri travertínové valce Ø 190 v rôznej výške; bez rastlín nesú vázy
      const peds = [
        [X0 + 110, 450],
        [X0 + 300, 1100],
        [X0 + 490, 750],
      ] as const;
      const kinds = ['vysoka', 'previs', 'kris'] as const;
      return [
        ...peds.map(([x, h]) => cyl(x, CY, 190, 0, h, 'travertine', 'Podstavec')),
        ...peds.flatMap(([x, h], i) => (plants ? plant(x, CY, h, kinds[i], kinds[i] === 'vysoka' ? 170 : 160) : [cyl(x, CY, 70, h, 60, 'white-matte', 'Váza'), cyl(x, CY, 110, h + 60, 160 + i * 60, 'white-matte', 'Váza')])),
      ];
    }
    case 'ram': {
      // čierny rám 30 × 30 od podlahy po strop, sklenené police 10 mm na konzolách (nič sa neprekrýva – žiadne blikanie)
      const sh = [450, 850, 1250, 1650, 2050].map((z) => box(X0 + 30, Y0, W - 60, D, z, 10, 'glass-clear', 'Sklenená polica'));
      return [
        post(X0, CY - 15, CEILING - 1, 0, 30),
        post(X1 - 30, CY - 15, CEILING - 1, 0, 30),
        box(X0 + 30, CY - 15, W - 60, 30, CEILING - 31, 30, 'black', 'Rám'),
        box(X0 + 30, CY - 15, W - 60, 30, 0, 30, 'black', 'Rám'),
        ...sh.flatMap((s) => [box(X0 + 30, Y0 + 10, 40, D - 20, s.z - 20, 20, 'black', 'Konzola'), box(X1 - 70, Y0 + 10, 40, D - 20, s.z - 20, 20, 'black', 'Konzola')]),
        ...sh,
        ...(plants ? plantsOn(sh) : []),
      ];
    }
    case 'schody': {
      // tri stĺpce po 200: 600 / 1200 / 1800 – nízko pri prechode, vysoko pri stene; otvorené z oboch strán
      const T = 20;
      const cols = [
        { x: X0 + T, w: 170, h: 600 },
        { x: X0 + 210, w: 180, h: 1200 },
        { x: X0 + 410, w: 170, h: 1800 },
      ];
      const sides = [
        [X0, 600],
        [X0 + 190, 1200],
        [X0 + 390, 1800],
        [X1 - T, 1800],
      ] as const;
      const boards = cols.flatMap((c) => [...Array.from({ length: c.h / 300 }, (_, k) => box(c.x, Y0, c.w, D, k * 300, T, 'hickory', 'Polica')), box(c.x, Y0, c.w, D, c.h - T, T, 'hickory', 'Polica')]);
      return [
        ...sides.map(([x, h]) => box(x, Y0, T, D, 0, h, 'hickory', 'Bočnica')),
        ...boards,
        ...(plants
          ? [
              ...plant(X0 + 105, CY, 600, 'vysoka', 150),
              ...plant(X0 + 300, CY, 1200, 'previs', 150),
              ...plant(X0 + 495, CY, 1800, 'kris', 160),
              ...plant(X0 + 105, CY, T, 'kris', 110),
              ...plant(X0 + 300, CY, 300 + T, 'kris', 110),
              ...plant(X0 + 495, CY, 900 + T, 'kris', 110),
            ]
          : []),
      ];
    }
    case 'barovy': {
      // pult od steny: na strane kuchyne korpus 140, doska K750 s presahom 280 do obývačky (miesto na kolená)
      const { x0 } = DIVIDER_ZONE;
      const top = 1020;
      const stool = (x: number): FixturePart[] => [
        cyl(x, 8290, 300, 0, 10, 'black', 'Barová stolička'),
        cyl(x, 8290, 40, 10, 630, 'black', 'Barová stolička'),
        cyl(x, 8290, 260, 260, 12, 'black', 'Barová stolička'),
        cyl(x, 8290, 300, 640, 50, 'leather-green', 'Barová stolička'),
      ];
      const pendant = (x: number): FixturePart[] => [
        cbox(x, 8210, 6, 6, 1900, CEILING - 1 - 1900, 'black', 'Závesné svietidlo'),
        cyl(x, 8210, 240, 1700, 200, 'gold', 'Závesné svietidlo'),
        cyl(x, 8210, 70, 1660, 40, 'bulb', 'Závesné svietidlo'),
      ];
      return [
        box(x0 + 60, 8020, X1 - x0 - 60, 100, 0, 80, 'black', 'Sokel'),
        box(x0 + 20, 8000, X1 - x0 - 20, 140, 80, top - 80, 'hickory', 'Korpus pultu'),
        box(x0, 8140, 20, 280, 0, top, 'black', 'Noha pultu'),
        box(x0, 8000, 20, 140, 0, top, 'black', 'Noha pultu'),
        box(x0, 8000, X1 - x0, 420, top, 40, 'travertine', 'Doska pultu'),
        ...stool(x0 + 200),
        ...stool(x0 + 540),
        ...pendant(x0 + 200),
        ...pendant(x0 + 560),
        ...(plants ? [x0 + 340, 7741 + 470].flatMap((x, i) => plant(x, 8070, top + 40, i ? 'vysoka' : 'kris', 110)) : []),
      ];
    }
    case 'sklenena': {
      // priečka v ose y = 8220: priečle 30 × 40 každých 200 mm, ležaté priečle 36 hlboké (nekryjú sa s čelami stĺpikov)
      const { x0 } = DIVIDER_ZONE;
      const PY = 8220;
      const verts = [0, 1, 2, 3].map((k) => x0 + k * 200).concat([X1 - 30]);
      const rails = [
        [0, 120],
        [900, 30],
        [1800, 30],
        [CEILING - 41, 40],
      ] as const;
      return [
        ...verts.map((x) => box(x, PY - 20, 30, 40, 0, CEILING - 1, 'black', 'Priečka – stĺpik')),
        ...rails.map(([z, h]) => box(x0 + 2, PY - 18, X1 - x0 - 4, 36, z, h, 'black', 'Priečka – priečeľ')),
        box(x0 + 2, PY - 4, X1 - x0 - 4, 8, 120, CEILING - 41 - 120, 'glass-clear', 'Sklo'),
        ...(plants ? [...plant(7700, 8100, 0, 'vysoka', 190), ...plant(x0 + 150, 8340, 0, 'vysoka', 150)] : []),
      ];
    }
    case 'zaves': {
      // stropná koľajnica a ľanový záves v rasení (striedavé pásy 50 mm posunuté o ± 20 mm), pri podlahe nadstavený
      const { x0 } = DIVIDER_ZONE;
      const PY = 8220;
      const n = Math.floor((X1 - x0 - 20) / 50);
      return [
        box(x0, PY - 15, X1 - x0, 30, CEILING - 31, 30, 'black', 'Stropná koľajnica'),
        ...Array.from({ length: n }, (_, i) => box(x0 + 10 + i * 50, PY - 7 + (i % 2 ? 20 : -20), 52, 14, 0, CEILING - 41, 'curtain', 'Záves')),
        ...(plants ? [...plant(7700, 8090, 0, 'vysoka', 190), ...plant(x0 + 140, 8345, 0, 'vysoka', 150)] : []),
      ];
    }
    case 'knihy': {
      // knižnica 700 × 300, 2 stĺpce, 6 priehradiek nad sebou; knihy z farebných chrbtov, sem-tam stoh na ležato
      const kx0 = X1 - 700;
      const ky0 = 8020;
      const KD = 300;
      const T = 20;
      const step = 350;
      const colX = [kx0 + T, kx0 + 350];
      const colW = 330 - T / 2;
      const spines: MaterialId[] = ['art-navy', 'art-mustard', 'art-paper', 'art-teal', 'art-blush', 'art-charcoal', 'art-sand', 'art-sage', 'art-sky'];
      const shelfBoards = Array.from({ length: 7 }, (_, k) => box(kx0, ky0, 700, KD, Math.min(k * step, 2100 - T), T, 'hickory', 'Polica'));
      const plantCells = new Set(['0-3', '1-1', '1-4']);
      const books: FixturePart[] = [];
      const pp: FixturePart[] = [];
      colX.forEach((cx, c) =>
        [0, 1, 2, 3, 4, 5].forEach((r) => {
          const z = r * step + T;
          const key = `${c}-${r}`;
          if (plantCells.has(key)) {
            if (plants) pp.push(...plant(cx + colW / 2, ky0 + KD / 2, z, 'kris', 140));
            else pp.push(cyl(cx + colW / 2, ky0 + KD / 2, 120, z, 180, 'white-matte', 'Váza'));
            return;
          }
          let x = cx + 10;
          let i = r * 7 + c * 3;
          const end = cx + colW - (r % 2 ? 90 : 20);
          while (x < end - 22) {
            const t = 22 + ((i * 7) % 4) * 6;
            const h = 200 + ((i * 13) % 5) * 22;
            books.push(box(x, ky0 + 30, Math.min(t, end - x), 240, z, h, spines[i % spines.length], 'Knihy'));
            x += t + 1;
            i++;
          }
          if (r % 2) [0, 1, 2].forEach((k) => books.push(box(end + 5, ky0 + 40 + k * 4, 70, 220, z + k * 32, 30, spines[(i + k) % spines.length], 'Knihy')));
        }),
      );
      return [
        box(kx0, ky0, T, KD, 0, 2100, 'hickory', 'Bočnica'),
        box(kx0 + 340, ky0, T, KD, T, 2100 - 2 * T, 'hickory', 'Bočnica'),
        box(X1 - T, ky0, T, KD, 0, 2100, 'hickory', 'Bočnica'),
        ...shelfBoards.map((b) => ({ ...b, x: kx0 + T, w: 700 - 2 * T })),
        ...books,
        ...pp,
        ...(plants ? plant(kx0 + 170, ky0 + KD / 2, 2100, 'previs', 160) : []),
      ];
    }
    case 'akvarium': {
      // skrinka 700 × 300 × 760, akvárium 680 × 280 × 500, kryt so svetlom, nad ním 2 police na stĺpikoch po strop
      const ax0 = X1 - 700;
      const ay0 = 8020;
      const fish: [number, number, number, MaterialId][] = [
        [ax0 + 140, ay0 + 110, 980, 'fruit-orange'],
        [ax0 + 360, ay0 + 170, 1080, 'fruit-orange'],
        [ax0 + 520, ay0 + 90, 900, 'fruit-yellow'],
        [ax0 + 260, ay0 + 200, 1150, 'fruit-red'],
        [ax0 + 450, ay0 + 130, 1010, 'fruit-yellow'],
      ];
      return [
        box(ax0 + 40, ay0 + 30, 660, 240, 0, 80, 'black', 'Sokel'),
        box(ax0, ay0, 700, 300, 80, 680, 'hickory', 'Skrinka'),
        box(ax0 + 10, ay0 + 10, 680, 280, 760, 500, 'glass-clear', 'Akvárium'),
        box(ax0 + 16, ay0 + 16, 668, 268, 806, 414, 'water', 'Voda'),
        box(ax0 + 16, ay0 + 16, 668, 268, 766, 40, 'travertine', 'Štrk'),
        cyl(ax0 + 200, ay0 + 140, 110, 806, 70, 'glass-grey', 'Kameň'),
        cyl(ax0 + 470, ay0 + 180, 80, 806, 50, 'glass-grey', 'Kameň'),
        ...fish.map(([x, y, z, m]) => cbox(x, y, 45, 12, z, 22, m, 'Rybka')),
        box(ax0, ay0, 700, 300, 1260, 40, 'black', 'Kryt so svetlom'),
        post(ax0 + 20, ay0 + 140, CEILING - 1 - 1300, 1300),
        post(X1 - 40, ay0 + 140, CEILING - 1 - 1300, 1300),
        ...[1800, 2250].map((z) => box(ax0 + 40, ay0 + 10, 620, 280, z, 25, 'hickory', 'Polica')),
        ...(plants
          ? [
              ...[
                [ax0 + 30, 170, 330],
                [ax0 + 250, 120, 240],
                [ax0 + 420, 230, 380],
              ].map(([x, w, h], i) => ({ ...box(x, ay0 + 150, w, 110, 806, h, i % 2 ? 'leaf-olive' : 'leaf', 'Rastlina'), organic: 'grass' as const })),
              ...plant(ax0 + 190, ay0 + 150, 1825, 'previs', 160),
              ...plant(ax0 + 480, ay0 + 150, 1825, 'kris', 150),
              ...plant(ax0 + 340, ay0 + 150, 2275, 'kris', 140),
            ]
          : []),
      ];
    }
    case 'pergola': {
      // dva hranoly 60 × 60, nosník pod stropom a 6 lamiel naprieč; dole lavica s vankúšom
      const { x0, y0, y1 } = DIVIDER_ZONE;
      const PY = 8180;
      const beamZ = CEILING - 121;
      const slats = [0, 1, 2, 3, 4, 5].map((i) => box(x0 + 40 + i * 140, y0 + 40, 40, y1 - y0 - 40, CEILING - 61, 60, 'hickory', 'Lamela'));
      const strands = plants
        ? slats.flatMap((s, i) =>
            [0, 1].map((k) => {
              const len = 350 + ((i * 3 + k * 5) % 4) * 160;
              return { ...cbox(s.x + 20, s.y + 130 + k * 280 + (i % 2) * 60, 80, 120, CEILING - 61 - len, len, k ? 'leaf' : 'leaf-dark', 'Rastlina'), organic: 'vine' as const };
            }),
          )
        : [];
      return [
        box(x0 + 60, PY - 30, 60, 60, 0, beamZ, 'hickory', 'Hranol'),
        box(X1 - 80, PY - 30, 60, 60, 0, beamZ, 'hickory', 'Hranol'),
        box(x0, PY - 40, X1 - x0, 80, beamZ, 60, 'hickory', 'Nosník'),
        ...slats,
        box(x0 + 120, PY - 150, X1 - 80 - x0 - 120, 330, 380, 40, 'hickory', 'Lavica'),
        box(x0 + 140, PY - 140, X1 - 80 - x0 - 160, 310, 420, 60, 'fabric-beige', 'Vankúš'),
        box(x0 + 200, PY - 120, 40, 270, 0, 380, 'black', 'Noha lavice'),
        box(X1 - 200, PY - 120, 40, 270, 0, 380, 'black', 'Noha lavice'),
        ...strands,
      ];
    }
    case 'vykres':
    default: {
      const sh = [300, 900, 1500, 2100].map((z) => shelf(X0, W, z));
      // stĺpiky končia 1 mm pod hornou plochou hornej police – rovnaká výška by v 3D blikala (z-fighting)
      return [...sh, ...POSTS.map(([x, y]) => post(x, y, 2124)), ...(plants ? plantsOn(sh) : [])];
    }
  }
}

export function clampShelf(o: Partial<ShelfOptions>): ShelfOptions {
  return {
    variant: SHELF_VARIANTS.some((v) => v.value === o.variant) ? o.variant! : SHELF_DEFAULT.variant,
    plants: o.plants === true,
  };
}

export function shelfFixture(o: ShelfOptions = SHELF_DEFAULT): Fixture {
  const v = SHELF_VARIANTS.find((x) => x.value === o.variant) ?? SHELF_VARIANTS[0];
  return {
    id: SHELF_ID,
    label:
      o.variant === 'vykres'
        ? 'Regál so 4 stĺpikmi a 4 policami (koniec R 115)'
        : v.family === 'predel'
          ? `Predel kuchyňa – obývačka: ${v.label.toLowerCase()}`
          : `Regál na kvety – ${v.label.toLowerCase()}`,
    kind: 'furniture',
    states: ['new'],
    note:
      o.variant === 'vykres'
        ? 'detail OBYTNÁ MÍSTNOST M 1:30: 600 × 230, polkruhový koniec R 115, 4 stĺpiky (oceľ alebo drevo), police nastaviteľné – výšky políc orientačné; stĺpik 270 v pohľade medzi linkou a TV skrinkou'
        : v.family === 'predel'
          ? `návrh predelu zvolený v aplikácii (${v.desc}); mimo výkresu – medzi koncom linky a TV skrinkou, rozmery orientačné`
          : `variant zvolený v aplikácii (${v.desc}); pôdorys 600 × 230 ako na výkrese, ostatné rozmery orientačné`,
    parts: variantParts(o.variant, o.plants),
  };
}
