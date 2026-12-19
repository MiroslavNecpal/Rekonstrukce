import type { ShelfVariant } from '../building/regal';

/**
 * Kde kúpiť: hotové výrobky, ktoré sa najviac podobajú variantom predelu kuchyňa – obývačka.
 * Varianty sú návrhy (okrem „podľa výkresu“), preto ide o najbližšiu kúpiteľnú náhradu, nie o presný kus.
 * Ceny sú orientačné k dátumu dohľadania (2026-12), odkazy na stránky výrobkov boli overené.
 */
export type ShopItem = {
  /** názov výrobku */
  name: string;
  /** obchod / výrobca */
  shop: string;
  url: string;
  /** orientačná cena s menou */
  price?: string;
  /** na čo si dať pozor (rozmer, montáž, výška…) */
  note?: string;
};

export type ShopEntry = {
  items: ShopItem[];
  /** ak hotový výrobok nesedí: odporúčanie (napr. na mieru u stolára) */
  tip?: string;
};

export const SHELF_SHOP: Partial<Record<ShelfVariant, ShopEntry>> = {
  vykres: {
    items: [
      {
        name: 'AIDA – regál od podlahy po strop s oblými policami',
        shop: 'Etsy (SklepPapierowka, PL)',
        url: 'https://www.etsy.com/listing/4538809795/aida-floor-to-ceiling-bookshelf-100x30-o',
        price: '≈ 28 200 Kč',
        note: 'na mieru – objednať 600 × 230, oblý koniec iba na jednej strane',
      },
      {
        name: 'String System – stojné panely 200 × 30, čierne (2 ks)',
        shop: 'Finnish Design Shop',
        url: 'https://www.finnishdesignshop.com/en-sk/product/string-floor-panel-200-x-30-cm-2-pack-black',
        price: '326 €',
        note: 'police hranaté, k stabilite treba ukotviť',
      },
      {
        name: 'String – dubové police 58 × 30 (3 ks)',
        shop: 'Finnish Design Shop',
        url: 'https://www.finnishdesignshop.com/en-sk/product/string-shelf-58-x-30-cm-3-pack-oak',
        price: '167 €',
      },
    ],
    tip: 'Presne podľa výkresu (oblý koniec R 115) to urobí stolár (police) + zámočník (4 stĺpiky).',
  },
  kaskada: {
    items: [
      {
        name: 'Industriálny stojan na kvety, 4 stupne',
        shop: 'Etsy (HandmetalDesign, SK)',
        url: 'https://www.etsy.com/listing/4439943257/industrial-plant-stand-4-tier-metal-and',
        price: '≈ 7 900 Kč',
        note: 'štandard iba 80 cm – výrobca zo Slovenska robí aj na mieru (600 × 230 × 1800, čierny lak)',
      },
    ],
    tip: 'Hotová kaskáda vo výške 1,8 m v dobrej kvalite neexistuje – najlepšie na mieru u tohto výrobcu.',
  },
  lamely: {
    items: [
      {
        name: 'WoodUpp Embrace BM2 – lamelová priečka po strop, dub',
        shop: 'WoodUpp (DK)',
        url: 'https://woodupp.eu/products/embrace-room-divider-basic-module-2-bm2-236-252-cm',
        price: '240 €',
        note: 'šírka 72 cm, strop 236–252 cm (iný rozsah 286–302); pozor: byt má 2665',
      },
      {
        name: 'WoodUpp Lova – dubová polica k priečke',
        shop: 'WoodUpp (DK)',
        url: 'https://woodupp.eu/products/lova-wood-shelf-bm2-oak-veneer-65-8-x-20-cm',
        price: '59 € / ks',
        note: '3 police ≈ 177 €',
      },
    ],
    tip: 'Výška stropu 2665 nepasuje do rozsahov WoodUpp – overiť u výrobcu, inak lamely na mieru u stolára.',
  },
  strop: {
    items: [
      {
        name: 'Teleskopický regál – 2 čierne tyče a dubové police',
        shop: 'johann’s furniture (CH)',
        url: 'https://www.johanns.furniture/teleskopregal-planer',
        price: '≈ 1 690 CHF (6 políc)',
        note: 'bez vŕtania; zo Švajčiarska – DPH a clo pri doručení',
      },
      {
        name: 'Masívna knižnica rozpieraná od podlahy po strop, šírka 60',
        shop: 'Etsy (yzrcraft)',
        url: 'https://www.etsy.com/listing/4446849423/customizable-divider-bookshelf10depth',
        price: '≈ 29 000 Kč',
        note: 'hĺbka 25 cm, 4 drevené nohy namiesto 2 čiernych tyčí, clo zaplatené',
      },
    ],
  },
  oble: {
    items: [
      {
        name: 'AIDA – oblé police v tenkom oceľovom ráme',
        shop: 'Etsy (SklepPapierowka, PL)',
        url: 'https://www.etsy.com/listing/4538809795/aida-floor-to-ceiling-bookshelf-100x30-o',
        price: '≈ 28 200 Kč',
        note: 'objednať 600 × 230, oblé na oboch koncoch',
      },
      {
        name: 'Mono teleskopický regál – 1 tyč s okrúhlymi podnosmi',
        shop: 'johann’s furniture (CH)',
        url: 'https://www.johanns.furniture/mono-teleskopregal',
        note: 'cena v konfigurátore; podnosy oceľové',
      },
    ],
  },
  etazer: {
    items: [
      {
        name: 'Zanotta Albero (A. Castiglioni) – stojan na kvety',
        shop: 'Interni (IT)',
        url: 'https://www.internionline.it/products/zanotta-albero',
        price: '1 098 €',
        note: 'dizajnová ikona presne tohto tvaru; misky plastové, ramená otočiť pozdĺž linky',
      },
    ],
    tip: 'Verzia s drevenými podnosmi: čierna rúrka Ø 30 na kruhovej päte (zámočník) + dubové kruhy Ø 300 (stolár).',
  },
  mriezka: {
    items: [
      {
        name: 'Ferm Living Plant Box – čierny truhlík 60 × 25 × 65',
        shop: 'Finnish Design Shop',
        url: 'https://www.finnishdesignshop.com/en-sk/product/plant-box-black',
        price: '207 €',
        note: 'pôdorys takmer presne ako na výkrese; mriežka nie je súčasťou',
      },
    ],
    tip: 'Mriežku nad truhlík dať vyrobiť: zváraná sieť 100 × 100 mm, čierna prášková farba, pripevnená k truhlíku alebo do stropu.',
  },
  zavesne: {
    items: [
      {
        name: 'AYTM Globe – závesný kvetináč, veľký, čierna/zlatá',
        shop: 'Finnish Design Shop',
        url: 'https://www.finnishdesignshop.com/en-sk/product/globe-hanging-flowerpot-large-black-gold',
        price: '47 € / ks',
        note: '3 ks ≈ 140 €, nastaviteľná retiazka',
      },
      {
        name: 'Hübsch Ivy – 2 keramické závesné kvetináče na koženom popruhu',
        shop: 'Bonami',
        url: 'https://www.bonami.sk/p/dva-keramicke-zavesne-kvetinace-s-kozenym-popruhom-hubsch-ivy',
        price: '64 € / 2 ks',
        note: 'menšie (Ø 12), bez odtoku',
      },
      {
        name: 'Hübsch Nomad – dubová lavica 80 × 27',
        shop: 'Nordicnest',
        url: 'https://www.nordicnest.com/brands/hubsch/nomad-bench/',
        price: '155 €',
      },
    ],
    tip: 'Namiesto stropnej lišty 3 háky do betónového stropu – mokrý kvetináč váži 3–8 kg.',
  },
  kocky: {
    items: [
      {
        name: 'Woud Bricks Kube – otvorená dubová kocka',
        shop: 'Woud (DK)',
        url: 'https://woud.dk/products/bricks-kube-aeben-eg',
        price: '≈ 325 € / ks',
        note: 'skutočne sa stohujú s posunom; má zadnú stenu – striedať otočenie',
      },
      {
        name: 'MUJI – dubový regál z kociek, 5 poschodí',
        shop: 'MUJI EU',
        url: 'https://www.muji.eu/products/oak-narrow-5-shelf-5261',
        price: '259 €',
        note: '42 × 28,5 × 200, bez zadnej steny; doručenie iba na adresu v ČR',
      },
    ],
  },
  cikcak: {
    items: [],
    tip: 'Hotový výrobok neexistuje. Na mieru: dubový panel 600 × 2100 × 40 (stolár) a čierne oceľové police 3–4 mm prestrčené striedavo každých 350 mm (zámočník).',
  },
  nizka: {
    items: [
      {
        name: 'Ferm Living Plant Box Two-Tier – truhlík s policou, cashmere',
        shop: 'Finnish Design Shop',
        url: 'https://www.finnishdesignshop.com/en-sk/product/plant-box-two-tier-cashmere',
        price: '287 €',
        note: 'kovový, 80 × 25 × 75 – najbližšia hotová „skrinka s truhlíkom“',
      },
      {
        name: 'Lechuza Balconera Cottage 50 – samozavlažovací truhlík, pieskový',
        shop: 'Hornbach',
        url: 'https://www.hornbach.sk/p/samozavlazovaci-kvetinac-plastovy-lechuza-balconera-cottage-50-cm-pieskovy/10363695/',
        price: '30 €',
        note: 'vložka do skrinky na mieru (50 × 19 × 19)',
      },
    ],
    tip: 'Najlepšie: ďalšia skrinka od výrobcu kuchyne v dekore Hickory s otvorom na truhlík Lechuza.',
  },
  piedestaly: {
    items: [
      {
        name: 'Okrúhly travertínový podstavec Ø 20',
        shop: 'Etsy (IASOSNaturalStone, TR)',
        url: 'https://www.etsy.com/listing/4634328969/travertine-plinth-pedestal-round',
        price: '≈ 21 600 Kč / ks',
        note: 'výšky na mieru (45 / 75 / 110); z Turecka – clo, veľmi ťažké',
      },
    ],
    tip: 'Lacnejšie a farebne presné: dať vyrobiť z rovnakej dosky ako pracovná doska v kamenárstve.',
  },
  ram: {
    items: [
      {
        name: 'Actona Seaford – čierny regál so sklenenými policami',
        shop: 'Bonami',
        url: 'https://www.bonami.sk/p/cierny-skleneny-regal-35x120-cm-seaford-actona-1',
        price: '73 €',
        note: 'iba 120 cm vysoký, hĺbka 37',
      },
      {
        name: 'GUBI Keen – mosadz/dymové sklo',
        shop: 'Finnish Design Shop',
        url: 'https://www.finnishdesignshop.com/en-sk/product/keen-shelving-system-208-cm-3-shelves-black-brass-smoked-glass',
        price: '1 609 €',
        note: 'modulový, táto zostava široká a nízka',
      },
    ],
    tip: 'Po strop a do 600 mm: zámočník (čierne jäkle 20 × 20 s ukotvením do stropu) + kalené sklo 8–10 mm.',
  },
  schody: {
    items: [
      {
        name: 'Muuto Stacked – dubový modul, medium',
        shop: 'Finnish Design Shop',
        url: 'https://www.finnishdesignshop.com/en-sk/product/stacked-shelf-module-medium-oak',
        price: '194 € / modul',
        note: 'stĺpce 1 + 3 + 4 moduly dajú schody, ale šírka 131 cm',
      },
    ],
    tip: 'Do 600 mm iba na mieru u stolára (3 stĺpce po 200 mm, dub alebo dekor Hickory).',
  },
  barovy: {
    items: [
      {
        name: 'Kave Home Zahara – barová stolička 65 cm, zelená',
        shop: 'Kave Home (AT)',
        url: 'https://kavehome.com/at/en/p/green-synthetic-leather-zahara-barstool-height-65-cm',
        price: '199 € / ks',
        note: 'ekokoža; v koňakovej farbe aj na Bonami',
      },
      {
        name: 'Muuto Fiber – barová stolička 65 cm, dusty green',
        shop: 'Finnish Design Shop',
        url: 'https://www.finnishdesignshop.com/en-sk/product/fiber-counter-stool-65-cm-tube-base-dusty-green',
        price: '216 € / ks',
      },
      {
        name: 'Nuura Apiales 1 – závesné svietidlo, mosadz/opál',
        shop: 'Finnish Design Shop',
        url: 'https://www.finnishdesignshop.com/en-sk/product/apiales-1-pendant-large-brushed-brass-opal-white',
        price: '199 € / ks',
      },
      {
        name: 'Nuura Miira 1 – závesné svietidlo, mosadz/číre sklo',
        shop: 'Finnish Design Shop',
        url: 'https://www.finnishdesignshop.com/en-sk/product/miira-1-pendant-large-brass-optic-clear',
        price: '383 € / ks',
      },
    ],
    tip: 'Doska pultu: na mieru z rovnakého travertínu ako kuchynská doska, presah 250–300 mm na skrytých konzolách.',
  },
  sklenena: {
    items: [
      {
        name: 'Industriálna stena na mieru – čierna oceľ, číre sklo',
        shop: 'Metallife (CZ, montáž aj SK)',
        url: 'https://www.metallife.cz/industrialni-stena-s-dvermi-p3162',
        price: '≈ 23 500 Kč/m²',
        note: '0,8 × 2,665 m ≈ 50 000 Kč pred zameraním; pevná stena bez dverí môže byť lacnejšia',
      },
    ],
    tip: 'Pýtať 2–3 ponuky; bežní sklenári robia loftové priečky za ~5 500–15 000 Kč/m².',
  },
  zaves: {
    items: [
      {
        name: 'IKEA DYTÅG – ľanové závesy, béžové, 145 × 300',
        shop: 'IKEA',
        url: 'https://www.ikea.com/sk/sk/p/dytag-zavesy-1-par-bezova-s-riasiacou-paskou-80607820/',
        price: '79,90 € / pár',
        note: '100 % ľan; skrátiť na ~262 cm',
      },
      {
        name: 'IKEA VIDGA – stropná koľajnica 140 cm',
        shop: 'IKEA',
        url: 'https://www.ikea.com/sk/sk/p/vidga-jednoducha-kolajnica-vratane-stropneho-kovania-biela-20492916/',
        price: '7,99 €',
        note: 'jazdce a háčiky sa kupujú zvlášť',
      },
    ],
  },
  knihy: {
    items: [
      {
        name: 'Hübsch Library – dubová knižnica 80 × 45 × 190',
        shop: 'Nordicnest',
        url: 'https://www.nordicnest.com/brands/hubsch/library-shelf-large/',
        price: '829 €',
        note: 'hlbšia (45 cm); dodanie až od mája 2027',
      },
      {
        name: 'IKEA KALLAX 77 × 147, bielo morený dub',
        shop: 'IKEA',
        url: 'https://www.ikea.com/sk/sk/p/kallax-regal-dubovy-vzor-morena-nabielo-00324518/',
        price: '54,90 €',
        note: 'lacná voľba, otvorená z oboch strán, iba 147 cm',
      },
    ],
  },
  akvarium: {
    items: [
      {
        name: 'CIANO Emotions Pro 80 – akváriový set, 145 l',
        shop: 'Hornbach',
        url: 'https://www.hornbach.sk/p/akvarijny-set-ciano-emotions-pro-80-biely/12273745/',
        price: '436 €',
        note: '81 × 40 × 56, s filtrom, ohrevom a LED',
      },
      {
        name: 'CIANO Emotions Pro 80 – stolík, dub Oasis',
        shop: 'Hornbach',
        url: 'https://www.hornbach.sk/p/akvarijny-stolik-ciano-emotions-pro-80-dub-oasis/12273739/',
        price: '194 €',
        note: 'spolu ~200 kg plné – overiť nosnosť podlahy',
      },
      {
        name: 'Oase HighLine optiwhite 125 – akvárium so skrinkou',
        shop: 'Olibetta (CZ)',
        url: 'https://olibetta.com/oase/highline-optiwhite-125-combination',
        price: '24 451 Kč',
        note: 'prémiové číre sklo 50 × 50 × 50, bez techniky',
      },
    ],
  },
  pergola: {
    items: [
      {
        name: 'Akustický lamelový panel 2400 × 572, dub',
        shop: 'Hornbach',
        url: 'https://www.hornbach.sk/p/akusticky-panel-2400-x-572-x-19-mm-dub/10610123/',
        price: '83 € / ks',
        note: 'na strop; lamely bez medzier – rastliny iba na háčikoch',
      },
      {
        name: 'Ferm Living Bevel – dubová lavica',
        shop: 'Connox',
        url: 'https://www.connox.com/products/ferm-living-bevel-bench',
        price: '695 €',
      },
      {
        name: 'IKEA FEJKA – umelý previsnutý brečtan',
        shop: 'IKEA',
        url: 'https://www.ikea.com/sk/sk/p/fejka-umela-rastlina-v-kvetinaci-20615229/',
        price: '4,99 €',
        note: 'živý potos z kvetinárstva vyzerá lepšie',
      },
    ],
    tip: 'Pergolu s medzerami medzi lamelami (na prevlečenie rastlín) urobí stolár z dubových alebo smrekových hranolov.',
  },
};
