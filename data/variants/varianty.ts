import { JUNG_LE_CORBUSIER, jungId } from '../catalog/jung';
import { handles } from '../catalog/uchytky';
import { decors, paints, tiles } from '../catalog/povrchy';
import { ARLO_DECORS, IRONICA_DECORS, KRYLBO_DECORS, NORMA_DECORS } from '../catalog/jedalen';
import { CURTAIN_DECORS } from '../catalog/zaclony';
import type { MaterialId } from '../../src/types/model';

/** Povrchy, ktoré sa dajú v konfigurátore meniť. */
export type SurfaceId =
  | 'bathFloor'
  | 'curtain'
  | 'kitFloor'
  | 'showerFloor'
  | 'bathWallLower'
  | 'bathWallUpper'
  | 'wcWallLower'
  | 'wood'
  | 'accent'
  | 'sofa'
  // spálňa – dekor každého kusu nábytku zvlášť
  | 'bedPodium'
  | 'bedCladding'
  | 'bedWardrobe'
  | 'bedDesk'
  | 'bedChair'
  // kuchyňa a obývačka – dekor každého kusu nábytku zvlášť
  | 'kitRun'
  | 'kitUpper'
  | 'kitTall'
  | 'kitShelf'
  | 'livTv'
  | 'livShelf'
  | 'livSeat'
  | 'livTable'
  | 'livChairsNorma'
  | 'livChairsKrylbo'
  | 'livChairs'
  | 'livCoffee'
  // chodba a kúpeľňa
  | 'hallWardrobe'
  | 'bathTall'
  | 'bathVanity'
  // kamenné povrchy kuchyne a WC
  | 'kitTop'
  // zástena za linkou (východná / južná stena)
  | 'kitSplashE'
  | 'kitSplashS'
  | 'kitShelfStone'
  | 'wcCabinet'
  // úchytky kuchyne
  | 'kitHandles'
  | 'livSeatTop'
  // dvere: krídla a zárubne (maľba / lak)
  | 'doorLeaf'
  | 'doorFrame'
  // obývačka – podsedák a koberec (gauč je spoločný povrch `sofa`)
  | 'ottoman'
  | 'rug'
  // rámčeky vypínačov a zásuviek (JUNG Les Couleurs Le Corbusier)
  | 'switchFrame';

export type SurfaceDef = {
  id: SurfaceId;
  label: string;
  kind: 'tile' | 'decor' | 'fabric' | 'handle' | 'paint' | 'jung';
  /** povolené položky katalógu */
  allowed: () => string[];
  note?: string;
  /** skupina v paneli (napr. „Spálňa – nábytok“) */
  group?: string;
  /** dekor jedného kusu nábytku: nahrádza materiál `replaces` iba v tomto kuse */
  fixture?: string;
  replaces?: MaterialId;
  /** hodnota INHERIT = rovnaký dekor ako tento spoločný povrch */
  inherit?: SurfaceId;
  /** bez `inherit`: názov materiálu z výkresu pre hodnotu INHERIT (napr. „sivý lesk“) */
  drawing?: string;
};

/** „rovnako ako Nábytok – drevo“ – kus nábytku nemá vlastný dekor */
export const INHERIT = 'ako-spolocny';

const allTiles = () => tiles.map((t) => t.id);
/** dekory jedálenského kúta (Arlo, Ironica) sú len pre stôl a stoličky */
const dining = (d: { id: string }) => /^(arlo|ironica|norma|krylbo)-/.test(d.id) || isCurtain(d);
/** farby záclon a závesov sú len pre záclony */
const isCurtain = (d: { id: string }) => d.id.startsWith('zaclona-') || d.id.startsWith('zaves-');
const furniture = () => decors.filter((d) => !d.id.startsWith('latka') && !dining(d)).map((d) => d.id);
/** stôl Arlo: jeho tri odtiene dubu, alebo ktorýkoľvek dekor nábytku */
const arlo = () => [...ARLO_DECORS.map((d) => d.id), ...furniture()];
const ironica = () => IRONICA_DECORS.map((d) => d.id);
const norma = () => NORMA_DECORS.map((d) => d.id);
const krylbo = () => KRYLBO_DECORS.map((d) => d.id);
/** pracovné dosky: dekory Kronospan a Egger dostupné ako pracovné alebo kompaktné dosky, + dekory projektu */
const stone = () =>
  decors
    .filter(
      (d) =>
        !d.id.startsWith('latka') &&
        !dining(d) &&
        ((!d.id.startsWith('kro-') && !d.id.startsWith('egg-')) || !!d.pouzitie?.some((u) => u === 'Pracovné dosky' || u === 'Kompaktné dosky')),
    )
    .map((d) => d.id);
const fabrics = () => decors.filter((d) => d.id.startsWith('latka') || d.id.startsWith('bon-') || d.id.startsWith('ikea-')).map((d) => d.id);

const surfaceList: SurfaceDef[] = [
  { id: 'bathFloor', label: 'Podlaha kúpeľne a WC', kind: 'tile', allowed: allTiles },
  { id: 'kitFloor', label: 'Dlažba v kuchyni', kind: 'tile', allowed: allTiles, note: 'iba ak je dlažba v kuchyni zapnutá' },
  {
    id: 'showerFloor',
    label: 'Podlaha sprchy',
    kind: 'tile',
    allowed: () => tiles.filter((t) => t.protismyk).map((t) => t.id),
    note: 'iba protišmykové dlažby',
  },
  { id: 'bathWallLower', label: 'Obklad kúpeľne do 1 m a sprcha', kind: 'tile', allowed: allTiles },
  { id: 'bathWallUpper', label: 'Obklad kúpeľne nad 1 m', kind: 'tile', allowed: allTiles },
  { id: 'wcWallLower', label: 'Obklad WC do 1,2 m', kind: 'tile', allowed: allTiles },
  { id: 'wood', label: 'Nábytok – drevo', kind: 'decor', allowed: furniture },
  { id: 'accent', label: 'Nábytok – akcent', kind: 'decor', allowed: furniture },
  { id: 'sofa', label: 'Sedačka', kind: 'fabric', allowed: fabrics },
  ...(
    [
      ['bedPodium', 'Pódium s posteľou', 'n-podium'],
      ['bedCladding', 'Obklad steny za posteľou (lamely)', 'n-spalna-obklad'],
      ['bedWardrobe', 'Šatník s vitrínou', 'n-spalna-satnik'],
      ['bedDesk', 'Skrinka so stolom', 'n-spalna-skrina-stol'],
    ] as const
  ).map(
    ([id, label, fixture]): SurfaceDef => ({
      id,
      label,
      kind: 'decor',
      group: 'Spálňa – nábytok',
      fixture,
      replaces: 'hickory',
      inherit: 'wood',
      allowed: () => [INHERIT, ...furniture()],
    }),
  ),
  ...(
    [
      ['kitRun', 'Spodné skrinky (čelá a korpus)', 'n-kuchyna-linka', 'Kuchyňa – linka (bez horných skriniek)'],
      ['kitTall', 'Vysoká skriňa s chladničkou, rúrou a mikrovlnkou', 'n-kuchyna-vysoka', 'Kuchyňa – časť s chladničkou'],
      ['kitShelf', 'Drevená polica pri stene', 'n-kuchyna-police', 'Kuchyňa – horné skrinky a police'],
      ['livShelf', 'Regál so stĺpikmi', 'n-regal-stlpiky', 'Obývačka – nábytok'],
      ['livSeat', 'Sedací parapet', 'n-sedaci-parapet', 'Obývačka – nábytok'],
      ['livCoffee', 'Konferenčný stolík', 'n-konferencny-stolik', 'Obývačka – nábytok'],
      ['hallWardrobe', 'Skriňa na chodbe (aj dvere do kúpeľne)', 'n-skrina-predsien', 'Chodba – nábytok'],
    ] as const
  ).map(
    ([id, label, fixture, group]): SurfaceDef => ({
      id,
      label,
      kind: 'decor',
      group,
      fixture,
      replaces: 'hickory',
      inherit: 'wood',
      allowed: () => [INHERIT, ...furniture()],
    }),
  ),
  {
    id: 'livTable',
    label: 'Jedálenský stôl Arlo',
    kind: 'decor',
    group: 'Obývačka – nábytok',
    fixture: 'n-stol',
    replaces: 'hickory',
    drawing: 'TeakPeak Arlo – masívny dub',
    allowed: arlo,
  },
  {
    id: 'curtain',
    label: 'Záclony a závesy',
    kind: 'fabric',
    group: 'Obývačka – nábytok',
    fixture: 'n-zaclony',
    replaces: 'curtain',
    allowed: () => CURTAIN_DECORS.map((d) => d.id),
  },
  {
    id: 'livChairs',
    label: 'Stoličky Ironica (všetky)',
    kind: 'decor',
    group: 'Obývačka – nábytok',
    fixture: 'n-stolicka',
    replaces: 'hickory',
    drawing: 'TON Ironica',
    allowed: ironica,
  },
  // ďalšie modely stoličiek (model sa volí v paneli Stôl a stoličky); každý má vlastný materiál dielov
  {
    id: 'livChairsNorma',
    label: 'Stoličky Norma – poťah sedáku',
    kind: 'decor',
    group: 'Obývačka – nábytok',
    fixture: 'n-stolicka',
    replaces: 'upholstery',
    drawing: 'TeakPeak Norma – rám dub masív',
    allowed: norma,
  },
  {
    id: 'livChairsKrylbo',
    label: 'Stoličky Krylbo – poťah',
    kind: 'decor',
    group: 'Obývačka – nábytok',
    fixture: 'n-stolicka',
    replaces: 'fabric-beige',
    drawing: 'IKEA Krylbo',
    allowed: krylbo,
  },
  {
    id: 'kitUpper',
    label: 'Horné skrinky (čelá a korpus)',
    kind: 'decor',
    group: 'Kuchyňa – horné skrinky a police',
    fixture: 'n-kuchyna-horne',
    replaces: 'grey-gloss',
    drawing: 'sivý lesk (výkres)',
    allowed: () => [INHERIT, ...furniture()],
  },
  ...(
    [
      ['bathTall', 'Vysoká skriňa s práčkou', 'n-kupelna-skrina'],
      ['bathVanity', 'Skrinka pod umývadlo', 'n-kupelna-umyvadlo'],
    ] as const
  ).map(
    ([id, label, fixture]): SurfaceDef => ({
      id,
      label,
      kind: 'decor',
      group: 'Kúpeľňa – nábytok',
      fixture,
      replaces: 'ceramic-red',
      inherit: 'accent',
      allowed: () => [INHERIT, ...furniture()],
    }),
  ),
  {
    id: 'wcCabinet',
    label: 'Skrinka pod umývadielko',
    kind: 'decor',
    group: 'WC – nábytok',
    fixture: 'n-wc-skrinka',
    replaces: 'ceramic-red',
    inherit: 'accent',
    allowed: () => [INHERIT, ...furniture()],
  },
  {
    id: 'kitTop',
    label: 'Pracovná doska',
    kind: 'decor',
    group: 'Kuchyňa – linka (bez horných skriniek)',
    fixture: 'n-kuchyna-linka',
    replaces: 'travertine',
    drawing: 'K750 Agra Travertine (výkres)',
    allowed: () => [INHERIT, ...stone()],
  },
  {
    id: 'kitSplashE',
    label: 'Zástena za linkou – východná stena',
    kind: 'decor',
    group: 'Kuchyňa – linka (bez horných skriniek)',
    fixture: 'n-kuchyna-zastena',
    replaces: 'travertine',
    // predvolene rovnako ako pracovná doska
    inherit: 'kitTop',
    drawing: 'K750 Agra Travertine (výkres)',
    allowed: () => [INHERIT, ...furniture()],
  },
  {
    id: 'kitSplashS',
    label: 'Zástena za linkou – južná stena',
    kind: 'decor',
    group: 'Kuchyňa – linka (bez horných skriniek)',
    fixture: 'n-kuchyna-zastena',
    replaces: 'grey-gloss',
    // predvolene rovnako ako zástena na východnej stene (jedna zástena okolo linky, nie horné skrinky)
    inherit: 'kitSplashE',
    drawing: 'ako zástena na východnej stene',
    allowed: () => [INHERIT, ...furniture()],
  },
  {
    id: 'livSeatTop',
    label: 'Sedací parapet – sedák (doska / čalúnenie)',
    kind: 'decor',
    group: 'Obývačka – nábytok',
    fixture: 'n-sedaci-parapet',
    replaces: 'cashmere',
    drawing: 'K5981 Cashmere (výkres)',
    allowed: () => [INHERIT, ...decors.map((d) => d.id)],
  },
  {
    id: 'kitHandles',
    label: 'Úchytky dvierok a zásuviek',
    kind: 'handle',
    group: 'Kuchyňa – úchytky',
    drawing: 'úchopové drážky a tip-on, bez úchytiek (výkres)',
    allowed: () => [INHERIT, ...handles.map((h) => h.id)],
  },
  {
    id: 'kitShelfStone',
    label: 'Kamenná polica nad linkou',
    kind: 'decor',
    group: 'Kuchyňa – horné skrinky a police',
    fixture: 'n-kuchyna-police',
    replaces: 'travertine',
    drawing: 'K750 Agra Travertine (výkres)',
    allowed: () => [INHERIT, ...stone()],
  },
  {
    id: 'livTv',
    label: 'Závesná skrinka pod TV',
    kind: 'decor',
    group: 'Obývačka – nábytok',
    fixture: 'n-tv-skrinka',
    replaces: 'ceramic-red',
    inherit: 'accent',
    allowed: () => [INHERIT, ...furniture()],
  },
  {
    id: 'bedChair',
    label: 'Kreslo k stolu – čalúnenie',
    kind: 'fabric',
    group: 'Spálňa – nábytok',
    fixture: 'n-spalna-stolicka',
    replaces: 'cashmere',
    allowed: () => ['cashmere', ...fabrics()],
  },
  // interiérové dvere nového stavu – farba krídel a zárubní (dvere v skrini na chodbe majú dekor skrine)
  {
    id: 'switchFrame',
    label: 'Vypínače a zásuvky – spoločná farba (jednotlivo: klik na prvok)',
    kind: 'jung',
    group: 'Elektro',
    drawing: 'JUNG LS 990 Les Couleurs® Le Corbusier – blanc (32001)',
    allowed: () => JUNG_LE_CORBUSIER.map((c) => jungId(c.kod)),
  },
  // podsedák a koberec – menia sa aj v paneli Gauč a koberec
  {
    id: 'ottoman',
    label: 'Podsedák – čalúnenie',
    kind: 'fabric',
    group: 'Obývačka – sedenie',
    fixture: 'n-podsedak',
    replaces: 'upholstery',
    inherit: 'sofa',
    allowed: () => [INHERIT, ...fabrics()],
  },
  {
    id: 'rug',
    label: 'Koberec',
    kind: 'fabric',
    group: 'Obývačka – sedenie',
    fixture: 'n-koberec',
    replaces: 'cashmere',
    allowed: () => ['cashmere', ...fabrics(), ...furniture().filter((x) => x !== 'cashmere')],
  },
  // predvolene v dekore nábytku (ako Nábytok – drevo), aby sa dvere odlíšili od steny; na výber aj maľby
  {
    id: 'doorLeaf',
    label: 'Dverné krídla',
    kind: 'paint',
    group: 'Dvere a zárubne',
    inherit: 'wood',
    allowed: () => [INHERIT, ...furniture(), ...paints.map((x) => x.id)],
  },
  {
    id: 'doorFrame',
    label: 'Zárubne okolo dverí',
    kind: 'paint',
    group: 'Dvere a zárubne',
    // predvolene rovnaká farba ako krídla
    inherit: 'doorLeaf',
    allowed: () => [INHERIT, ...furniture(), ...paints.map((x) => x.id)],
  },
];

/** Skupiny vedľa seba v poradí prvého výskytu (kuchyňa: linka → horné skrinky → časť s chladničkou). */
const GROUP_ORDER: Record<string, number> = {
  'Kuchyňa – linka (bez horných skriniek)': 0,
  'Kuchyňa – horné skrinky a police': 1,
  'Kuchyňa – časť s chladničkou': 2,
  'Kuchyňa – úchytky': 3,
};
const firstSeen = new Map<string, number>();
surfaceList.forEach((s, i) => s.group && !firstSeen.has(s.group) && firstSeen.set(s.group, i));
const kitStart = Math.min(...Object.keys(GROUP_ORDER).map((g) => firstSeen.get(g) ?? Infinity));
const rank = (s: SurfaceDef, i: number) => (s.group ? (s.group in GROUP_ORDER ? kitStart + GROUP_ORDER[s.group] / 10 : firstSeen.get(s.group)!) : i);
export const surfaces: SurfaceDef[] = surfaceList
  .map((s, i) => ({ s, i, r: rank(s, i) }))
  .sort((a, b) => a.r - b.r || a.i - b.i)
  .map((x) => x.s);

/** Kus patrí k výberu: rovnaké id, alebo očíslovaná séria (`n-stolicka` → n-stolicka-1 … n-stolicka-4). */
export const isPieceOf = (fixtureId: string, piece: string) => fixtureId === piece || new RegExp(`^${piece}-\\d+$`).test(fixtureId);

/** Dekor kusu nábytku: vlastný z variantu, inak spoločný (INHERIT), inak null = materiál z dát. */
export function fixtureDecor(variant: Variant, fixtureId: string, mat: MaterialId): string | null {
  const s = surfaces.find((x) => x.replaces === mat && x.fixture && isPieceOf(fixtureId, x.fixture));
  if (!s) return null;
  return surfaceDecor(variant, s);
}

/**
 * Materiál z výkresu pre diel, ktorého povrch preberá iný kus (zástena južná → východná): bez zvoleného
 * dekoru sa kreslí ako ten kus (travertín), nie podľa vlastného materiálu dielu.
 */
export function fixtureBaseMat(fixtureId: string, mat: MaterialId): MaterialId {
  let s = surfaces.find((x) => x.replaces === mat && x.fixture && isPieceOf(fixtureId, x.fixture));
  for (let i = 0; s?.inherit && i < 4; i++) {
    const base = surfaces.find((x) => x.id === s!.inherit);
    if (!base?.fixture || !base.replaces) break;
    s = base;
  }
  return (s?.replaces as MaterialId | undefined) ?? mat;
}

/** hodnota povrchu kusu; INHERIT → povrch `inherit` (aj ďalší kus nábytku, napr. zástena → doska), inak null */
function surfaceDecor(variant: Variant, s: SurfaceDef, depth = 0): string | null {
  const v = variant.surfaces[s.id];
  if (v && v !== INHERIT) return v;
  if (!s.inherit || depth > 4) return null;
  const base = surfaces.find((x) => x.id === s.inherit);
  if (base?.fixture) return surfaceDecor(variant, base, depth + 1);
  const b = variant.surfaces[s.inherit];
  return b && b !== INHERIT ? b : null;
}

/** Maľba miestnosti: farba stien a stropu (id z katalógu `paints`). */
export type RoomPaint = { wall: string; ceiling: string };

export type Variant = {
  id: string;
  name: string;
  surfaces: Record<SurfaceId, string>;
  /** farby stien a stropov po miestnostiach nového stavu (id miestnosti → maľba) */
  rooms: Record<string, RoomPaint>;
  /** vlastný dekor vybraných častí nábytku: `idKusu#indexDielu` → id dekoru (má prednosť pred povrchmi) */
  parts?: Record<string, string>;
  /** farba rámčeka jednotlivých vypínačov / zásuviek: id prvku → id farby JUNG (inak spoločná `switchFrame`) */
  electro?: Record<string, string>;
};

/** kľúč dielu kusu nábytku pre `Variant.parts` */
export const partKey = (fixtureId: string, index: number) => `${fixtureId}#${index}`;
/** kusy, ktoré sú podľa výkresu celé v jednom dekore – vlastný dekor častí (aj starší uložený) sa na ne nepoužije */
export const ONE_DECOR_FIXTURES: readonly string[] = ['n-sedaci-parapet'];
/** materiály, ktoré sa dajú meniť po častiach (dekor dvierok, korpusov, čalúnenie) */
export const PART_DECOR_MATS: readonly string[] = ['hickory', 'cashmere', 'ceramic-red', 'grey-gloss', 'upholstery'];
/** dekory na výber pre časti: celý katalóg dekorov a látok */
export const partDecorOptions = () => decors.map((d) => d.id);

/** Miestnosti nového stavu, ktorým sa dá zmeniť farba stien a stropu. */
export const PAINT_ROOMS = ['r-predsien-nova', 'r-wc', 'r-kupelna', 'r-obyvacka', 'r-spalna', 'r-izba'] as const;
const DEFAULT_PAINT: RoomPaint = { wall: 'lomena-biela', ceiling: 'biela' };
const paintAll = (over: Partial<Record<(typeof PAINT_ROOMS)[number], Partial<RoomPaint>>> = {}): Record<string, RoomPaint> =>
  Object.fromEntries(PAINT_ROOMS.map((r) => [r, { ...DEFAULT_PAINT, ...over[r] }]));

/** Farba stien / stropu miestnosti vo variante (predvolene lomená biela a biela). */
export function roomPaint(variant: Variant, roomId: string): RoomPaint {
  return { ...DEFAULT_PAINT, ...variant.rooms?.[roomId] };
}
export const isPaint = (id: string) => paints.some((p) => p.id === id);

/** kuchyňa a obývačka: každý kus predvolene ako spoločný dekor / podľa výkresu */
const PIECES_INHERIT = {
  kitTop: INHERIT,
  kitSplashE: INHERIT,
  kitSplashS: INHERIT,
  kitHandles: INHERIT,
  livSeatTop: INHERIT,
  kitShelfStone: INHERIT,
  wcCabinet: INHERIT,
  kitRun: INHERIT,
  kitUpper: INHERIT,
  kitTall: INHERIT,
  kitShelf: INHERIT,
  livTv: INHERIT,
  livShelf: INHERIT,
  livSeat: INHERIT,
  livTable: 'arlo-dub',
  livChairs: 'ironica-dub-b0',
  livChairsNorma: 'norma-lux25',
  livChairsKrylbo: 'krylbo-60566745',
  livCoffee: INHERIT,
  hallWardrobe: 'egg-h1385-st40', // Egger H1385 ST40 Dub Casella prírodný
  bathTall: INHERIT,
  bathVanity: INHERIT,
  doorLeaf: INHERIT,
  doorFrame: INHERIT,
  ottoman: INHERIT,
  rug: 'cashmere',
  switchFrame: 'jung-32001',
} as const;

/** Variant A = vzhľad z renderov architektky. */
export const variantA: Variant = {
  id: 'A',
  name: 'A – podľa renderov',
  surfaces: {
    bathFloor: 'a-podlaha-1200',
    kitFloor: 'a-podlaha-1200',
    showerFloor: 'a-podlaha-sprcha',
    bathWallLower: 'a-salvia-200',
    bathWallUpper: 'a-bez-1200',
    wcWallLower: 'a-salvia-200',
    wood: 'hickory',
    accent: 'ceramic-red',
    sofa: 'latka-olivova',
    curtain: 'zaclona-cloud-dancer',
    bedPodium: INHERIT,
    bedCladding: INHERIT,
    bedWardrobe: INHERIT,
    bedDesk: INHERIT,
    bedChair: 'cashmere',
    ...PIECES_INHERIT,
  },
  rooms: paintAll(),
};

/** Ďalšie pripravené varianty – východisko na úpravy. */
export const presetVariants: Variant[] = [
  variantA,
  {
    id: 'B',
    name: 'B – svetlý',
    surfaces: {
      bathFloor: 'pv-floor-p880-mat',
      kitFloor: 'pv-floor-p880-mat',
      showerFloor: 'pv-floor-p880-as',
      bathWallLower: 'metro-biela',
      bathWallUpper: 'pv-plain-1941-20x20',
      wcWallLower: 'metro-biela',
      wood: 'dub-svetly',
      accent: 'olivova',
      sofa: 'latka-piesok',
      curtain: 'zaclona-cloud-dancer',
      bedPodium: INHERIT,
      bedCladding: INHERIT,
      bedWardrobe: INHERIT,
      bedDesk: INHERIT,
      bedChair: 'latka-piesok',
      ...PIECES_INHERIT,
    },
    rooms: paintAll(),
  },
  {
    id: 'C',
    name: 'C – tmavý',
    surfaces: {
      bathFloor: 'fb-antracit',
      kitFloor: 'fb-antracit',
      showerFloor: 'fb-antracit-ps',
      bathWallLower: 'cesi-terakota',
      bathWallUpper: 'fb-greige',
      wcWallLower: 'cesi-terakota',
      wood: 'orech',
      accent: 'antracit',
      sofa: 'latka-siva',
      curtain: 'zaclona-cloud-dancer',
      bedPodium: INHERIT,
      bedCladding: INHERIT,
      bedWardrobe: INHERIT,
      bedDesk: INHERIT,
      bedChair: 'latka-siva',
      ...PIECES_INHERIT,
    },
    rooms: paintAll({ 'r-obyvacka': { wall: 'piesok' }, 'r-spalna': { wall: 'kasmir' } }),
  },
];

/** Je hodnota pre povrch povolená? (napr. sprcha iba protišmyk) */
export function isAllowed(surface: SurfaceId, itemId: string): boolean {
  return surfaces.find((s) => s.id === surface)!.allowed().includes(itemId);
}

/** Farba dverného krídla alebo zárubne vo variante: maľba alebo dekor; krídlo INHERIT = dekor Nábytok – drevo, zárubňa INHERIT = ako krídlo. */
export function doorPaint(variant: Variant, part: 'doorLeaf' | 'doorFrame'): string | null {
  const raw = variant.surfaces[part];
  // zárubňa „ako krídla“ preberá farbu krídla (aj keď je krídlo samo „ako nábytok“)
  if ((!raw || raw === INHERIT) && part === 'doorFrame') return doorPaint(variant, 'doorLeaf');
  const id = !raw || raw === INHERIT ? variant.surfaces.wood : raw;
  return paints.find((x) => x.id === id)?.farba ?? decors.find((x) => x.id === id)?.farba ?? null;
}
