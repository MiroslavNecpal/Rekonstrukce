// Dátový model bytu. Všetky rozmery sú v milimetroch.
// Súradnice: os X doprava, os Y „hore" v pôdoryse (v 3D sa mapuje na -Z), výška je os Z (v 3D os Y).

export type Point = { x: number; y: number };

/** Stav bytu, ktorý sa zobrazuje. */
export type ViewState = 'current' | 'demolition' | 'new';

/** Životný cyklus prvku stavby voči rekonštrukcii. */
export type ElementStatus =
  | 'existing' // ostáva
  | 'demolished' // búra sa
  | 'new'; // pribúda

/**
 * Stena je presný obdĺžnik: os od `start` po `end` (koncové body ležia na čelách steny,
 * dĺžka sa nepredlžuje) a hrúbka symetricky na obe strany osi.
 */
export type Wall = {
  id: string;
  start: Point;
  end: Point;
  /** hrúbka steny v mm */
  thickness: number;
  /** výška steny v mm; ak chýba, použije sa výška stropu */
  height?: number;
  status: ElementStatus;
  /** napr. „Ytong 100 mm", „SDK predstena" */
  material?: string;
  note?: string;
};

/** niche = výklenok v predstene (otvor do hĺbky predsteny, v pôdoryse nad rovinou rezu – nekreslí sa) */
export type OpeningKind = 'door' | 'window' | 'balcony-door' | 'passage' | 'niche';

export type Opening = {
  id: string;
  wallId: string;
  kind: OpeningKind;
  /** vzdialenosť začiatku otvoru od začiatku steny (mm) */
  offset: number;
  width: number;
  height: number;
  /** výška parapetu nad podlahou (mm), pri dverách 0 */
  sill: number;
  status: ElementStatus;
  /** napr. „výška predpokladaná – overiť na mieste" */
  note?: string;
  /** názov v zozname na otváranie (napr. „Vstupné dvere“) */
  label?: string;
  /** dverné krídlo podľa výkresu: pánty na začiatku/konci otvoru, otvára sa smerom (svetová strana) */
  swing?: { hinge: 'start' | 'end'; toward: 'x+' | 'x-' | 'y+' | 'y-' };
  /** zárubňa: skrytá (krídlo v rovine steny, bez obložiek) alebo obložková */
  frame?: 'hidden' | 'classic';
  /** materiál/farba krídla */
  leaf?: 'wall' | 'white' | 'anthracite' | 'hickory';
  /** krídlo nie je v stene, ale v rovine čiel skrine: súradnica jeho líca kolmo na stenu (mm) */
  leafPlane?: number;
  /** výška krídla, ak je iná ako otvor (napr. dvere v skrini) */
  leafHeight?: number;
};

export type Room = {
  id: string;
  /** číslo z výkresu, napr. „04" */
  number: string;
  name: string;
  /** obrys miestnosti (svetlé rozmery), v smere hodinových ručičiek alebo proti */
  outline: Point[];
  /** plocha podľa výkresu v m² – slúži na kontrolu presnosti modelu */
  drawingArea?: number;
  /** v ktorých stavoch miestnosť existuje */
  states: ViewState[];
  /** body pre režim prechádzky */
  viewpoints?: Point[];
  /** poloha popisu v pôdoryse, ak ťažisko padá mimo voľnú plochu (tvar L) */
  labelAt?: Point;
  /** svetlá výška miestnosti (mm), ak sa líši od stropu bytu – napr. SDK podhľad */
  ceilingHeight?: number;
  /** výška podlahy voči podlahe bytu (mm), napr. balkón +170 */
  floorLevel?: number;
  /** vonkajší priestor (balkón): bez stropu a maľby, rohy pri zábradlí nie sú na stene */
  outdoor?: boolean;
  note?: string;
};

/** Kontrolná kóta z výkresu: vzdialenosť dvoch bodov v mm. */
export type CheckDimension = {
  label: string;
  from: Point;
  to: Point;
  /** hodnota kóty na výkrese (mm) */
  drawing: number;
};

/** Materiál dielu zariadenia (farby a lesk v src/scene/materials.ts). */
export type MaterialId =
  | 'lampion'
  | 'stoneware'
  | 'oak'
  | 'white-gloss'
  | 'white-matte'
  | 'sofa-grey'
  | 'rug-dark'
  | 'black'
  | 'glass-grey'
  | 'chrome'
  | 'leather-green'
  | 'radiator'
  | 'curtain'
  | 'water'
  | 'brown-wood'
  | 'bulb'
  | 'hickory'
  | 'cashmere'
  | 'ceramic-red'
  | 'glass-clear'
  | 'fabric-beige'
  | 'bedding'
  | 'upholstery'
  | 'worktop-grey'
  /** K750 Agra Travertine – pracovná doska, obklad za linkou, polica */
  | 'travertine'
  | 'grey-gloss'
  /** brúsený nerez (drez, batéria) – menej kovový ako chróm, aby v interiéri nepôsobil čierno */
  | 'steel'
  /** doplnky (rastliny, stromček, veci na linke) */
  | 'leaf'
  | 'leaf-dark'
  | 'leaf-olive'
  | 'spruce'
  | 'terracotta'
  | 'fruit-red'
  | 'fruit-orange'
  | 'fruit-yellow'
  | 'gold'
  /** farby obrazov v doplnkoch */
  | 'art-navy'
  | 'art-sky'
  | 'art-mustard'
  | 'art-blush'
  | 'art-teal'
  | 'art-sand'
  | 'art-charcoal'
  | 'art-sage'
  | 'art-paper'
  /** pes (čokoládový stavač) – farba obrysu v pôdoryse, v 3D organický model */
  | 'dog-coat';

/** Roh v pôdoryse: sw = [x, y], se = [x+w, y], ne = [x+w, y+d], nw = [x, y+d]. */
export type Corner = 'sw' | 'se' | 'ne' | 'nw';

/** Kváder zariadenia v pôdoryse: [x, y] = ľavý dolný roh, w × d (mm), z = spodok, h = výška. */
/** organické tvary dielu (pozri `FixturePart.organic`) */
export type OrganicKind =
  | 'pot' // kvetináč
  | 'bush' // krík – listy v kopuli
  | 'sword' // svokrin jazyk – vzpriamené mečovité listy
  | 'trailing' // previsnutá (potos) – trs navrchu a šľahúne dolu
  | 'vine' // visiaci šľahúň bez kvetináča (pergola)
  | 'climber' // popínavá rastlina po mriežke
  | 'grass' // vodné rastliny / tráva
  | 'monstera' // veľké srdcové listy na stopkách
  | 'paddle' // strelícia – veľké pádlovité listy na stopkách
  | 'zz' // zamiokulkas – stonky s lístkami
  | 'palm' // palma – oblúkovité perovité listy
  | 'ficus' // stromček s veľkými listami
  | 'olive' // stromček s drobnými striebristými listami
  | 'cactus'; // kaktus

/**
 * Skutočný tvar dielu v 3D (mm); w × d × h dielu je jeho obálka – 2D, rozmery, kontroly a výber idú podľa nej.
 * Súradnice sú od rohu dielu, aby sa tvar posúval spolu s ním.
 */
export type PartShape =
  /** oblá (aj kónická, šikmá) tyč z bodu do bodu: noha, priečka; `square` = hranol (r = polovica strany) s vodorovnými koncami */
  | { kind: 'rod'; from: [number, number, number]; to: [number, number, number]; r0: number; r1: number; square?: boolean }
  /** sedák: oblý obrys (superelipsa, n = 2 elipsa … 8 takmer obdĺžnik), polomer hrany, vypuklosť (−  = priehlbina), zadná šírka ako podiel prednej */
  | { kind: 'pad'; n: number; edge: number; crown?: number; back?: number }
  /** ohýbané operadlo: konce dopredu (+y) o `bow`, hrúbka t, polomer rohov, hrany, záklon a pokles koncov */
  | { kind: 'bend'; bow: number; t: number; round: number; edge: number; lean?: number; droop?: number }
  /**
   * čalúnenie: polomer hrán, vypuklosť plôch, `lean` = o koľko je hore tenšie spredu (+x);
   * `seams` = počet polí prešitia v osiach, `depth` hĺbka švu, `sharp` > 1 úzky šev, inak nafúknuté polia;
   * `folds` = výška voľných záhybov bielizne (mm)
   */
  | { kind: 'cushion'; r: number; crown?: number; lean?: number; seams?: { x?: number; y?: number; z?: number }; depth?: number; sharp?: number; folds?: number }
  /** sústružený tvar okolo zvislej osi (misa, váza, ovocie, lampión): profil [polomer, výška od spodku] v mm, zdola nahor */
  | { kind: 'lathe'; profile: [number, number][] };

export type FixturePart = {
  x: number;
  y: number;
  w: number;
  d: number;
  z: number;
  h: number;
  mat: MaterialId;
  /** oblé zvislé hrany: polomer v pôdoryse (mm) pre jednotlivé rohy */
  r?: Partial<Record<Corner, number>>;
  /** pevné čelo (umývačka, lišta, slepé čelo) – v 3D s priznanou škárou ako dvierka */
  front?: boolean;
  /** nepatrí do rozmerov kusu (napr. obklad za linkou) */
  noDims?: boolean;
  /**
   * Organický tvar: 3D namiesto kvádra/valca nakreslí v obryse dielu kvetináč (sústružený, s okrajom a zeminou)
   * alebo rastlinu z listov; 2D, výber a rozmery ostávajú podľa obrysu.
   */
  organic?: OrganicKind;
  /** skutočný tvar v 3D namiesto kvádra (stoličky, gauč) */
  shape?: PartShape;
  /** názov časti (spotrebič, skrinka) – tooltip a rozmery ho ukážu samostatne, napr. „Chladnička“ */
  name?: string;
  /** spotrebič / elektronika: výrobca a model (tooltip); stačí na jednom diele časti */
  model?: string;
  /** sklápacie dvierka (umývačka): otáčajú sa okolo spodnej hrany do vodorovnej polohy smerom `toward` */
  /**
   * Oblé dvierka (štvrťkruh): diel je obal oblúka s r na rohu; v 3D sa kreslí oblúk hrúbky t okolo stredu (cx, cy)
   * s polomerom r a otáča sa okolo pántu (hx, hy) o `angle` stupňov (kladne = proti smeru hodín v pôdoryse).
   */
  arc?: { cx: number; cy: number; r: number; t: number; from: number; to: number; hx: number; hy: number; angle: number; door: string; label?: string };
  tilt?: { toward: 'x+' | 'x-' | 'y+' | 'y-'; door: string; label?: string; /** rovina líca dvierok (mm) */ at: number; /** spodná hrana = os otáčania (mm nad podlahou) */ z: number };
  /** otváracie dvierka: pánty na začiatku/konci (menšia/väčšia súradnica), otvárajú sa smerom */
  swing?: { hinge: 'start' | 'end'; toward: 'x+' | 'x-' | 'y+' | 'y-'; /** spoločná os pántov pre viac dielov jedných dvierok (mm) */ at?: number; /** diely jedných dvierok (sklo + rám) majú rovnaké id */ door?: string; /** názov v zozname na otváranie */ label?: string };
  /** šuplík: diel sa vysúva v smere `toward` o `dist` mm; diely jedného šuplíka majú rovnaké `door` */
  slide?: {
    toward: 'x+' | 'x-' | 'y+' | 'y-';
    dist: number;
    door: string;
    label?: string;
    /** druhá fáza po vysunutí: posun do boku (rohový výsuv – koše idú von a potom nabok) */
    then?: { toward: 'x+' | 'x-' | 'y+' | 'y-'; dist: number };
  };
  /** výklopné veko: otáča sa nahor okolo vodorovnej hrany `hinge` (strana dielu s pántami) */
  /** otočná polica (karusel): otáča sa okolo zvislej osy (x, y) o `angle` stupňov proti smeru hodinových ručičiek v pôdoryse */
  pivot?: {
    x: number;
    y: number;
    angle: number;
    door: string;
    label?: string;
    /** najprv vysunutie von (prvá polovica pohybu), potom otočenie okolo posunutej osi */
    out?: { toward: 'x+' | 'x-' | 'y+' | 'y-'; dist: number };
  };
  lift?: { hinge: 'x+' | 'x-' | 'y+' | 'y-'; door: string; label?: string; /** uhol otvorenia v stupňoch, predvolene 85 */ angle?: number };
};

/** Nábytok, spotrebiče, radiátory… – 2D aj 3D sa kreslí z týchto dielov. */
export type Fixture = {
  id: string;
  label: string;
  kind: 'kitchen' | 'furniture' | 'radiator' | 'textile' | 'light' | 'step' | 'sanitary' | 'hvac';
  states: ViewState[];
  parts: FixturePart[];
  /** zdroj / presnosť rozmerov */
  note?: string;
  /** rozmery v prechádzke po dieloch (napr. samostatné police), inak celý kus */
  dimsPerPart?: boolean;
  /**
   * Natočenie celého kusu v pôdoryse okolo zvislej osi (x, y) o `deg` stupňov proti smeru hodín
   * (stolička natočená k okrúhlemu stolu). Diely sú zadané nenatočené; 2D aj 3D ich natočia rovnako.
   */
  yaw?: { x: number; y: number; deg: number };
  /** organický 3D model namiesto dielov (pes); diely sú v 3D neviditeľné – výber, rozmery, ťahanie */
  model?: 'dog-sit' | 'dog-lie';
  /** obrazy, zrkadlá a hodiny na stene: v 3D kreslené ako rám + maľovaný motív; diely sú obrys a výber */
  art?: ArtPiece[];
};

/**
 * Jeden obraz / zrkadlo na stene (mm). Stred spodnej hrany (x, z), `y` = stred hrúbky; líce je na −y
 * (natočenie dáva `yaw` kusu). Motív sa kreslí v 3D na plátno (kľúč `motif`), `mat` je farba obrysu v 2D.
 */
export type ArtPiece = {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  /** hrúbka celého kusu (rám / blindrám) */
  depth: number;
  shape: 'rect' | 'circle';
  motif: string;
  mat: MaterialId;
  name: string;
  /** rám: farba, šírka lišty; bez rámu = plátno napnuté na blindráme (motív pokračuje na boky farbou `edge`) */
  frame?: { color: string; width: number; metal?: boolean };
  /** pasparta (biely okraj pod sklom) v mm */
  passe?: number;
  /** farba bokov plátna bez rámu */
  edge?: string;
  /** zrkadlo: lesklé líce namiesto motívu */
  mirror?: boolean;
};

/** Koncový prvok elektroinštalácie (výkres Elektroinstalace): zásuvka, vypínač, vývod (príprava) alebo stropné svietidlo. */
export type ElectroPoint = {
  id: string;
  kind: 'socket' | 'switch' | 'outlet' | 'light';
  /** stred prvku na líci steny (mm); pri svietidle bod na strope */
  x: number;
  y: number;
  /** výška stredu nad podlahou (mm); svietidlo je na strope */
  z?: number;
  /** smer od prvku k stene */
  face?: 'x+' | 'x-' | 'y+' | 'y-';
  label: string;
  circuit?: string;
  note?: string;
};

export type Building = {
  id: string;
  name: string;
  /** výška stropu v mm */
  ceilingHeight: number;
  /** uhol severu v stupňoch (0 = sever hore v pôdoryse) */
  northAngle: number;
  walls: Wall[];
  openings: Opening[];
  rooms: Room[];
  /** kóty z výkresu na kontrolu presnosti digitalizácie */
  checks?: CheckDimension[];
  /** zariadenie (nábytok, kuchyňa, radiátory…) */
  fixtures?: Fixture[];
  /** elektroinštalácia nového stavu */
  electro?: ElectroPoint[];
};

/** Ktoré prvky sú viditeľné v danom stave. */
export function isVisibleIn(status: ElementStatus, state: ViewState): boolean {
  switch (state) {
    case 'current':
      return status !== 'new';
    case 'demolition':
      return status !== 'new';
    case 'new':
      return status !== 'demolished';
  }
}
