/**
 * Gauče z Bonami.cz (12/2026) a IKEA KIVIK: rady Lucien (Bobochic Paris), Nanea (Makamii), Luki (Ropez) a Loretto
 * (Cosmopolitan Design) – všetky tvary a farby, ktoré obchod pri týchto radoch ponúka. Rozmery sú
 * z parametrov produktu (mm). Farba je odčítaná z produktovej fotky (osvetlená plocha látky) –
 * na obrazovke je orientačná, presný odtieň overiť vzorkou látky.
 *
 * Strana rohu podľa Bonami: „levý roh“ = roh / ležadlo vľavo pri pohľade spredu na gauč,
 * teda vpravo pri sedení (v aplikácii „Ležadlo vpravo“).
 */
export type SofaModelShape = 'rovny' | 'lezadlo' | 'u' | 'l';
export type SofaModelColour = { id: string; nazov: string; farba: string; url: string };
export type SofaModel = {
  id: string;
  rad: string;
  znacka: string;
  /** rovný, s ležadlom, do „U“ (roh + ležadlo), do „L“ (roh) */
  tvar: SofaModelShape;
  /** strana rohu podľa Bonami (pri pohľade spredu); „obe“ = variabilný roh */
  strana: 'lavy' | 'pravy' | 'obe' | null;
  tvarNazov: string;
  material: string;
  /**
   * rozmery v mm: w šírka (dĺžka pozdĺž steny), d celková hĺbka, h výška, legH nohy, seatH sedák,
   * seatD hĺbka sedáku, seatW šírka sedáku, backH operadlo nad sedákom, armH / armW opierka,
   * baseD hĺbka základnej časti (pri rohových), chaiseSeatD hĺbka sedáku ležadla
   */
  rozmery: { w: number; d: number; h: number; legH?: number; seatH: number; seatD: number; seatW?: number; backH?: number; armH?: number; armW?: number; baseD?: number; chaiseSeatD?: number; chaiseW?: number };
  farby: SofaModelColour[];
  /** obchod, ak nie Bonami */
  obchod?: { nazov: string; url: string };
};

export const sofaModels: SofaModel[] = [
  {
    id: "lucien-u-lavy-mansestr",
    rad: "Lucien",
    znacka: "Bobochic Paris",
    tvar: "u",
    strana: "lavy",
    tvarNazov: "Levý roh, do tvaru \"U\"",
    material: "Manšestr",
    rozmery: { w: 4080, d: 1980, h: 900, legH: 50, seatH: 460, seatD: 720, seatW: 3250, backH: 440, armW: 320, baseD: 1220, chaiseSeatD: 1190 },
    farby: [
      { id: "bon-1698846", nazov: "Cihlová", farba: "#764735", url: "https://www.bonami.cz/p/mansestrova-rozkladaci-s-uloznym-prostorem-rohova-pohovka-v-cihlove-barve-levy-roh-do-u-lucien-bobochic-paris" },
      { id: "bon-1698870", nazov: "Tmavě šedá", farba: "#959591", url: "https://www.bonami.cz/p/tmave-seda-mansestrova-rozkladaci-s-uloznym-prostorem-rohova-pohovka-levy-roh-do-u-lucien-bobochic-paris" },
      { id: "bon-1699016", nazov: "Hořčicová", farba: "#B69461", url: "https://www.bonami.cz/p/mansestrova-rozkladaci-s-uloznym-prostorem-rohova-pohovka-v-horcicove-barve-levy-roh-do-u-lucien-bobochic-paris" },
      { id: "bon-1699018", nazov: "Tmavě zelená", farba: "#414E3D", url: "https://www.bonami.cz/p/tmave-zelena-mansestrova-rozkladaci-s-uloznym-prostorem-rohova-pohovka-levy-roh-do-u-lucien-bobochic-paris" },
      { id: "bon-1699022", nazov: "Světle šedá, béžová", farba: "#B0A9A4", url: "https://www.bonami.cz/p/svetle-seda-bezova-mansestrova-rozkladaci-s-uloznym-prostorem-rohova-pohovka-levy-roh-do-u-lucien-bobochic-paris" },
      { id: "bon-1699032", nazov: "Tmavě modrá", farba: "#353E48", url: "https://www.bonami.cz/p/tmave-modra-mansestrova-rozkladaci-s-uloznym-prostorem-rohova-pohovka-levy-roh-do-u-lucien-bobochic-paris" },
      { id: "bon-1699056", nazov: "Krémová", farba: "#CECBC5", url: "https://www.bonami.cz/p/kremova-mansestrova-rozkladaci-s-uloznym-prostorem-rohova-pohovka-levy-roh-do-u-lucien-bobochic-paris" },
    ],
  },
  {
    id: "lucien-lezadlo-lavy-mansestr",
    rad: "Lucien",
    znacka: "Bobochic Paris",
    tvar: "lezadlo",
    strana: "lavy",
    tvarNazov: "Levý roh, s lenoškou",
    material: "Manšestr",
    rozmery: { w: 3140, d: 1670, h: 900, legH: 50, seatH: 460, seatD: 750, seatW: 2500, backH: 440, armW: 320, baseD: 1210, chaiseSeatD: 1230 },
    farby: [
      { id: "bon-1699076", nazov: "Cihlová", farba: "#673B2B", url: "https://www.bonami.cz/p/mansestrova-rozkladaci-rohova-pohovka-v-cihlove-barve-levy-roh-lucien-bobochic-paris" },
      { id: "bon-1698848", nazov: "Krémová", farba: "#C9C4BE", url: "https://www.bonami.cz/p/kremova-mansestrova-rozkladaci-rohova-pohovka-levy-roh-lucien-bobochic-paris" },
      { id: "bon-1698884", nazov: "Hořčicová", farba: "#AB8755", url: "https://www.bonami.cz/p/mansestrova-rozkladaci-rohova-pohovka-v-horcicove-barve-levy-roh-lucien-bobochic-paris" },
      { id: "bon-1699006", nazov: "Tmavě šedá", farba: "#8B8A86", url: "https://www.bonami.cz/p/tmave-seda-mansestrova-rozkladaci-rohova-pohovka-levy-roh-lucien-bobochic-paris" },
      { id: "bon-1699066", nazov: "Tmavě zelená", farba: "#374235", url: "https://www.bonami.cz/p/tmave-zelena-mansestrova-rozkladaci-rohova-pohovka-levy-roh-lucien-bobochic-paris" },
      { id: "bon-1699078", nazov: "Tmavě modrá", farba: "#2D353E", url: "https://www.bonami.cz/p/tmave-modra-mansestrova-rozkladaci-rohova-pohovka-levy-roh-lucien-bobochic-paris" },
      { id: "bon-1699084", nazov: "Světle šedá, béžová", farba: "#A7A09A", url: "https://www.bonami.cz/p/svetle-sedo-bezova-mansestrova-rozkladaci-rohova-pohovka-levy-roh-lucien-bobochic-paris" },
    ],
  },
  {
    id: "lucien-u-pravy-mansestr",
    rad: "Lucien",
    znacka: "Bobochic Paris",
    tvar: "u",
    strana: "pravy",
    tvarNazov: "Pravý roh, do tvaru \"U\"",
    material: "Manšestr",
    rozmery: { w: 4080, d: 1980, h: 900, legH: 50, seatH: 460, seatD: 720, seatW: 3250, backH: 440, armW: 320, baseD: 1220, chaiseSeatD: 1190 },
    farby: [
      { id: "bon-1698872", nazov: "Cihlová", farba: "#764634", url: "https://www.bonami.cz/p/mansestrova-rozkladaci-s-uloznym-prostorem-rohova-pohovka-v-cihlove-barve-pravy-roh-do-u-lucien-bobochic-paris" },
      { id: "bon-1698854", nazov: "Krémová", farba: "#CECBC6", url: "https://www.bonami.cz/p/kremova-mansestrova-rozkladaci-s-uloznym-prostorem-rohova-pohovka-pravy-roh-do-u-lucien-bobochic-paris" },
      { id: "bon-1698862", nazov: "Světle šedá, béžová", farba: "#B0AAA4", url: "https://www.bonami.cz/p/svetle-seda-bezova-mansestrova-rozkladaci-s-uloznym-prostorem-rohova-pohovka-pravy-roh-do-u-lucien-bobochic-paris" },
      { id: "bon-1698904", nazov: "Tmavě zelená", farba: "#414E3E", url: "https://www.bonami.cz/p/tmave-zelena-mansestrova-rozkladaci-s-uloznym-prostorem-rohova-pohovka-pravy-roh-do-u-lucien-bobochic-paris" },
      { id: "bon-1698988", nazov: "Tmavě modrá", farba: "#363E49", url: "https://www.bonami.cz/p/tmave-modra-mansestrova-rozkladaci-s-uloznym-prostorem-rohova-pohovka-pravy-roh-do-u-lucien-bobochic-paris" },
      { id: "bon-1698994", nazov: "Tmavě šedá", farba: "#959591", url: "https://www.bonami.cz/p/tmave-seda-mansestrova-rozkladaci-s-uloznym-prostorem-rohova-pohovka-pravy-roh-do-u-lucien-bobochic-paris" },
      { id: "bon-1699046", nazov: "Hořčicová", farba: "#B69361", url: "https://www.bonami.cz/p/mansestrova-rozkladaci-s-uloznym-prostorem-rohova-pohovka-v-horcicove-barve-pravy-roh-do-u-lucien-bobochic-paris" },
    ],
  },
  {
    id: "lucien-lezadlo-pravy-mansestr",
    rad: "Lucien",
    znacka: "Bobochic Paris",
    tvar: "lezadlo",
    strana: "pravy",
    tvarNazov: "Pravý roh, s lenoškou",
    material: "Manšestr",
    rozmery: { w: 3140, d: 1670, h: 900, legH: 50, seatH: 460, seatD: 750, seatW: 2500, backH: 440, armW: 320, baseD: 1210, chaiseSeatD: 1230 },
    farby: [
      { id: "bon-1698894", nazov: "Cihlová", farba: "#673B2A", url: "https://www.bonami.cz/p/mansestrova-rozkladaci-rohova-pohovka-v-cihlove-barve-pravy-roh-lucien-bobochic-paris" },
      { id: "bon-1698868", nazov: "Tmavě šedá", farba: "#8B8A86", url: "https://www.bonami.cz/p/tmave-seda-mansestrova-rozkladaci-rohova-pohovka-pravy-roh-lucien-bobochic-paris" },
      { id: "bon-1698880", nazov: "Hořčicová", farba: "#AB8754", url: "https://www.bonami.cz/p/mansestrova-rozkladaci-rohova-pohovka-v-horcicove-barve-pravy-roh-lucien-bobochic-paris" },
      { id: "bon-1698906", nazov: "Tmavě modrá", farba: "#2D353E", url: "https://www.bonami.cz/p/tmave-modra-mansestrova-rozkladaci-rohova-pohovka-pravy-roh-lucien-bobochic-paris" },
      { id: "bon-1698940", nazov: "Krémová", farba: "#C9C4BE", url: "https://www.bonami.cz/p/kremova-mansestrova-rozkladaci-rohova-pohovka-pravy-roh-lucien-bobochic-paris" },
      { id: "bon-1698990", nazov: "Světle šedá, béžová", farba: "#A7A09A", url: "https://www.bonami.cz/p/svetle-sedo-bezova-mansestrova-rozkladaci-rohova-pohovka-pravy-roh-lucien-bobochic-paris" },
      { id: "bon-1699042", nazov: "Tmavě zelená", farba: "#374235", url: "https://www.bonami.cz/p/tmave-zelena-mansestrova-rozkladaci-rohova-pohovka-pravy-roh-lucien-bobochic-paris" },
    ],
  },
  {
    id: "lucien-rovny-latka",
    rad: "Lucien",
    znacka: "Bobochic Paris",
    tvar: "rovny",
    strana: null,
    tvarNazov: "Rovná",
    material: "Látka",
    rozmery: { w: 2570, d: 1220, h: 900, legH: 50, seatH: 460, seatD: 720, seatW: 1920, armH: 680, armW: 330 },
    farby: [
      { id: "bon-1953730", nazov: "Béžová", farba: "#CBC6BA", url: "https://www.bonami.cz/p/bezova-rozkladaci-s-uloznym-prostorem-pohovka-257-cm-lucien-bobochic-paris" },
      { id: "bon-1953786", nazov: "Tmavě šedá", farba: "#656661", url: "https://www.bonami.cz/p/tmave-seda-rozkladaci-s-uloznym-prostorem-pohovka-257-cm-lucien-bobochic-paris" },
      { id: "bon-1953808", nazov: "Světle šedá", farba: "#A6A5A3", url: "https://www.bonami.cz/p/svetle-seda-rozkladaci-s-uloznym-prostorem-pohovka-257-cm-lucien-bobochic-paris" },
      { id: "bon-1953982", nazov: "Tmavě modrá", farba: "#3A434B", url: "https://www.bonami.cz/p/tmave-modra-rozkladaci-s-uloznym-prostorem-pohovka-257-cm-lucien-bobochic-paris" },
      { id: "bon-1953998", nazov: "Zelená", farba: "#3D4C3C", url: "https://www.bonami.cz/p/zelena-rozkladaci-s-uloznym-prostorem-pohovka-257-cm-lucien-bobochic-paris" },
      { id: "bon-1954002", nazov: "Oranžová", farba: "#834830", url: "https://www.bonami.cz/p/oranzova-rozkladaci-s-uloznym-prostorem-pohovka-257-cm-lucien-bobochic-paris" },
      { id: "bon-1954022", nazov: "Taupe", farba: "#80786A", url: "https://www.bonami.cz/p/taupe-rozkladaci-s-uloznym-prostorem-pohovka-257-cm-lucien-bobochic-paris" },
    ],
  },
  {
    id: "lucien-rovny-mansestr",
    rad: "Lucien",
    znacka: "Bobochic Paris",
    tvar: "rovny",
    strana: null,
    tvarNazov: "Rovná",
    material: "Manšestr",
    rozmery: { w: 2570, d: 1220, h: 900, legH: 50, seatH: 460, seatD: 720, seatW: 1920, backH: 440, armW: 320 },
    farby: [
      { id: "bon-1698934", nazov: "Cihlová", farba: "#6A3B2A", url: "https://www.bonami.cz/p/mansestrova-rozkladaci-pohovka-v-cihlove-barve-257-cm-lucien-bobochic-paris" },
      { id: "bon-1698844", nazov: "Světle šedá, béžová", farba: "#A9A29C", url: "https://www.bonami.cz/p/svetle-sedo-bezova-mansestrova-rozkladaci-pohovka-257-cm-lucien-bobochic-paris" },
      { id: "bon-1698864", nazov: "Tmavě šedá", farba: "#8D8C88", url: "https://www.bonami.cz/p/tmave-seda-mansestrova-rozkladaci-pohovka-257-cm-lucien-bobochic-paris" },
      { id: "bon-1698964", nazov: "Hořčicová", farba: "#AD8955", url: "https://www.bonami.cz/p/mansestrova-rozkladaci-pohovka-v-horcicove-barve-257-cm-lucien-bobochic-paris" },
      { id: "bon-1699040", nazov: "Krémová", farba: "#CDC9C4", url: "https://www.bonami.cz/p/kremova-mansestrova-rozkladaci-pohovka-257-cm-lucien-bobochic-paris" },
      { id: "bon-1699054", nazov: "Tmavě zelená", farba: "#364235", url: "https://www.bonami.cz/p/tmave-zelena-mansestrova-rozkladaci-pohovka-257-cm-lucien-bobochic-paris" },
      { id: "bon-1699072", nazov: "Tmavě modrá", farba: "#2C353E", url: "https://www.bonami.cz/p/tmave-modra-mansestrova-rozkladaci-pohovka-257-cm-lucien-bobochic-paris" },
    ],
  },
  {
    id: "nanea-rovny-latka",
    rad: "Nanea",
    znacka: "Makamii",
    tvar: "rovny",
    strana: null,
    tvarNazov: "Rovná",
    material: "Látka",
    rozmery: { w: 2160, d: 1050, h: 860, legH: 30, seatH: 390, seatD: 620, seatW: 2000, backH: 470, armH: 780, armW: 80 },
    farby: [
      { id: "bon-1731406", nazov: "Krémová", farba: "#C6C2B6", url: "https://www.bonami.cz/p/kremova-rozkladaci-s-uloznym-prostorem-pohovka-216-cm-nanea-makamii" },
      { id: "bon-1730880", nazov: "Modrá", farba: "#465861", url: "https://www.bonami.cz/p/modra-rozkladaci-s-uloznym-prostorem-pohovka-216-cm-nanea-makamii" },
      { id: "bon-1731076", nazov: "Šedá", farba: "#606465", url: "https://www.bonami.cz/p/seda-rozkladaci-s-uloznym-prostorem-pohovka-216-cm-nanea-makamii" },
      { id: "bon-1731166", nazov: "Zelená", farba: "#464D3C", url: "https://www.bonami.cz/p/zelena-rozkladaci-s-uloznym-prostorem-pohovka-216-cm-nanea-makamii" },
      { id: "bon-1731626", nazov: "Růžová", farba: "#795D53", url: "https://www.bonami.cz/p/ruzova-rozkladaci-s-uloznym-prostorem-pohovka-216-cm-nanea-makamii" },
      { id: "bon-1731828", nazov: "Béžová", farba: "#918A7A", url: "https://www.bonami.cz/p/bezova-rozkladaci-s-uloznym-prostorem-pohovka-216-cm-nanea-makamii" },
      { id: "bon-1731880", nazov: "Oranžová", farba: "#886143", url: "https://www.bonami.cz/p/oranzova-rozkladaci-s-uloznym-prostorem-pohovka-216-cm-nanea-makamii" },
    ],
  },
  {
    id: "luki-lezadlo-obe-latka",
    rad: "Luki",
    znacka: "Ropez",
    tvar: "lezadlo",
    strana: "obe",
    tvarNazov: "Pravý roh, levý roh, variabilní roh, s lenoškou",
    material: "Látka",
    rozmery: { w: 2330, d: 1420, h: 880, legH: 50, seatH: 440, seatD: 620, seatW: 1910, backH: 270, armH: 550, armW: 210, baseD: 1000, chaiseSeatD: 1040 },
    farby: [
      { id: "bon-1675438", nazov: "Světle šedá", farba: "#9C9C9C", url: "https://www.bonami.cz/p/svetle-seda-rohova-pohovka-variabilni-luki-ropez" },
      { id: "bon-1675428", nazov: "Béžová, světle hnědá", farba: "#B9B1A6", url: "https://www.bonami.cz/p/bezova-rohova-pohovka-variabilni-luki-ropez" },
      { id: "bon-1696262", nazov: "Bílá", farba: "#DADAD8", url: "https://www.bonami.cz/p/bila-rozkladaci-rohova-pohovka-variabilni-luki-ropez" },
      { id: "bon-1696268", nazov: "Béžová", farba: "#C6B9B1", url: "https://www.bonami.cz/p/bezova-rozkladaci-rohova-pohovka-variabilni-luki-ropez" },
      { id: "bon-1696270", nazov: "Světle zelená", farba: "#788071", url: "https://www.bonami.cz/p/svetle-zelena-rozkladaci-rohova-pohovka-variabilni-luki-ropez" },
      { id: "bon-1696274", nazov: "Šedá", farba: "#707070", url: "https://www.bonami.cz/p/seda-rozkladaci-rohova-pohovka-variabilni-luki-ropez" },
    ],
  },
  {
    id: "loretto-u-lavy-latka",
    rad: "Loretto",
    znacka: "Cosmopolitan Design",
    tvar: "u",
    strana: "lavy",
    tvarNazov: "Levý roh, do tvaru \"U\"",
    material: "Látka",
    rozmery: { w: 3450, d: 2500, h: 680, legH: 25, seatH: 400, seatD: 700, seatW: 3350, backH: 270, armH: 680, armW: 300, baseD: 1000, chaiseSeatD: 1170 },
    farby: [
      { id: "bon-1799168", nazov: "Béžová", farba: "#DBD6D0", url: "https://www.bonami.cz/p/bezova-rohova-pohovka-levy-roh-do-u-loretto-cosmopolitan-design" },
      { id: "bon-1799120", nazov: "Světle modrá", farba: "#9FAAB0", url: "https://www.bonami.cz/p/svetle-modra-rohova-pohovka-levy-roh-do-u-loretto-cosmopolitan-design" },
      { id: "bon-1799216", nazov: "Hnědá", farba: "#A19086", url: "https://www.bonami.cz/p/hneda-rohova-pohovka-levy-roh-do-u-loretto-cosmopolitan-design" },
    ],
  },
  {
    id: "loretto-u-lavy-samet",
    rad: "Loretto",
    znacka: "Cosmopolitan Design",
    tvar: "u",
    strana: "lavy",
    tvarNazov: "Levý roh, do tvaru \"U\"",
    material: "Samet",
    rozmery: { w: 3450, d: 2500, h: 680, legH: 25, seatH: 400, seatD: 700, seatW: 3350, backH: 270, armH: 680, armW: 300, baseD: 1000, chaiseSeatD: 1170 },
    farby: [
      { id: "bon-1798804", nazov: "Béžová", farba: "#CDC1AE", url: "https://www.bonami.cz/p/bezova-sametova-rohova-pohovka-levy-roh-do-u-loretto-cosmopolitan-design" },
      { id: "bon-1798782", nazov: "Tmavě modrá", farba: "#1C2F38", url: "https://www.bonami.cz/p/tmave-modra-sametova-rohova-pohovka-levy-roh-do-u-loretto-cosmopolitan-design" },
      { id: "bon-1798836", nazov: "Hnědá", farba: "#A18A79", url: "https://www.bonami.cz/p/hneda-sametova-rohova-pohovka-levy-roh-do-u-loretto-cosmopolitan-design" },
      { id: "bon-1798928", nazov: "Zelená", farba: "#444936", url: "https://www.bonami.cz/p/zelena-sametova-rohova-pohovka-levy-roh-do-u-loretto-cosmopolitan-design" },
      { id: "bon-1799020", nazov: "Tmavě hnědá", farba: "#443125", url: "https://www.bonami.cz/p/tmave-hneda-sametova-rohova-pohovka-levy-roh-do-u-loretto-cosmopolitan-design" },
    ],
  },
  {
    id: "loretto-lezadlo-lavy-latka",
    rad: "Loretto",
    znacka: "Cosmopolitan Design",
    tvar: "lezadlo",
    strana: "lavy",
    tvarNazov: "Levý roh, s lenoškou",
    material: "Látka",
    rozmery: { w: 2500, d: 1470, h: 680, legH: 25, seatH: 400, seatD: 700, seatW: 1900, backH: 270, armH: 680, armW: 300, baseD: 1000, chaiseSeatD: 1170 },
    farby: [
      { id: "bon-1798530", nazov: "Béžová", farba: "#DEDAD3", url: "https://www.bonami.cz/p/bezova-rohova-pohovka-levy-roh-s-lenoskou-loretto-cosmopolitan-design" },
      { id: "bon-1798560", nazov: "Cihlová", farba: "#AF6952", url: "https://www.bonami.cz/p/rohova-pohovka-v-cihlove-barve-levy-roh-s-lenoskou-loretto-cosmopolitan-design" },
      { id: "bon-1798878", nazov: "Hnědá", farba: "#A69489", url: "https://www.bonami.cz/p/hneda-rohova-pohovka-levy-roh-s-lenoskou-loretto-cosmopolitan-design" },
      { id: "bon-1798948", nazov: "Světle modrá", farba: "#A3AEB4", url: "https://www.bonami.cz/p/svetle-modra-rohova-pohovka-levy-roh-s-lenoskou-loretto-cosmopolitan-design" },
    ],
  },
  {
    id: "loretto-lezadlo-lavy-samet",
    rad: "Loretto",
    znacka: "Cosmopolitan Design",
    tvar: "lezadlo",
    strana: "lavy",
    tvarNazov: "Levý roh, s lenoškou",
    material: "Samet",
    rozmery: { w: 2500, d: 1470, h: 680, legH: 25, seatH: 400, seatD: 700, seatW: 1900, backH: 270, armH: 680, armW: 300, baseD: 1000, chaiseSeatD: 1170 },
    farby: [
      { id: "bon-1798582", nazov: "Béžová", farba: "#D2C6B4", url: "https://www.bonami.cz/p/bezova-sametova-rohova-pohovka-levy-roh-s-lenoskou-loretto-cosmopolitan-design" },
      { id: "bon-1798506", nazov: "Tmavě modrá", farba: "#223640", url: "https://www.bonami.cz/p/tmave-modra-sametova-rohova-pohovka-levy-roh-s-lenoskou-loretto-cosmopolitan-design" },
      { id: "bon-1798532", nazov: "Zelená", farba: "#4D523D", url: "https://www.bonami.cz/p/zelena-sametova-rohova-pohovka-levy-roh-s-lenoskou-loretto-cosmopolitan-design" },
      { id: "bon-1798566", nazov: "Tmavě hnědá", farba: "#4B3529", url: "https://www.bonami.cz/p/tmave-hneda-sametova-rohova-pohovka-levy-roh-s-lenoskou-loretto-cosmopolitan-design" },
      { id: "bon-1798774", nazov: "Šedá", farba: "#7D7978", url: "https://www.bonami.cz/p/seda-sametova-rohova-pohovka-levy-roh-s-lenoskou-loretto-cosmopolitan-design" },
      { id: "bon-1799062", nazov: "Hnědá", farba: "#A79180", url: "https://www.bonami.cz/p/hneda-sametova-rohova-pohovka-levy-roh-s-lenoskou-loretto-cosmopolitan-design" },
    ],
  },
  {
    id: "loretto-u-pravy-latka",
    rad: "Loretto",
    znacka: "Cosmopolitan Design",
    tvar: "u",
    strana: "pravy",
    tvarNazov: "Pravý roh, do tvaru \"U\"",
    material: "Látka",
    rozmery: { w: 3450, d: 2500, h: 680, legH: 25, seatH: 400, seatD: 700, seatW: 3350, backH: 270, armH: 680, armW: 300, baseD: 1000, chaiseSeatD: 1170 },
    farby: [
      { id: "bon-1798756", nazov: "Béžová", farba: "#DBD7D0", url: "https://www.bonami.cz/p/bezova-rohova-pohovka-pravy-roh-do-u-loretto-cosmopolitan-design" },
      { id: "bon-1798512", nazov: "Hnědá", farba: "#A29086", url: "https://www.bonami.cz/p/hneda-rohova-pohovka-pravy-roh-do-u-loretto-cosmopolitan-design" },
      { id: "bon-1798520", nazov: "Světle modrá", farba: "#9EAAB0", url: "https://www.bonami.cz/p/svetle-modra-rohova-pohovka-pravy-roh-do-u-loretto-cosmopolitan-design" },
    ],
  },
  {
    id: "loretto-u-pravy-samet",
    rad: "Loretto",
    znacka: "Cosmopolitan Design",
    tvar: "u",
    strana: "pravy",
    tvarNazov: "Pravý roh, do tvaru \"U\"",
    material: "Samet",
    rozmery: { w: 3450, d: 2500, h: 680, legH: 25, seatH: 400, seatD: 700, seatW: 3350, backH: 270, armH: 680, armW: 300, baseD: 1000, chaiseSeatD: 1170 },
    farby: [
      { id: "bon-1798620", nazov: "Béžová", farba: "#D1C4B2", url: "https://www.bonami.cz/p/bezova-sametova-rohova-pohovka-pravy-roh-do-u-loretto-cosmopolitan-design" },
      { id: "bon-1798992", nazov: "Hnědá", farba: "#A7907F", url: "https://www.bonami.cz/p/hneda-sametova-rohova-pohovka-pravy-roh-do-u-loretto-cosmopolitan-design" },
      { id: "bon-1799092", nazov: "Tmavě modrá", farba: "#20343E", url: "https://www.bonami.cz/p/tmave-modra-sametova-rohova-pohovka-pravy-roh-do-u-loretto-cosmopolitan-design" },
      { id: "bon-1799158", nazov: "Tmavě hnědá", farba: "#4A3428", url: "https://www.bonami.cz/p/tmave-hneda-sametova-rohova-pohovka-pravy-roh-do-u-loretto-cosmopolitan-design" },
    ],
  },
  {
    id: "loretto-l-obe-latka",
    rad: "Loretto",
    znacka: "Cosmopolitan Design",
    tvar: "l",
    strana: "obe",
    tvarNazov: "Pravý roh, levý roh, do tvaru L",
    material: "Látka",
    rozmery: { w: 2500, d: 2500, h: 680, legH: 25, seatH: 400, seatD: 700, seatW: 2400, backH: 280, armH: 680, armW: 300, baseD: 1000 },
    farby: [
      { id: "bon-1799164", nazov: "Béžová", farba: "#DAD5CF", url: "https://www.bonami.cz/p/bezova-rohova-pohovka-loretto-cosmopolitan-design" },
      { id: "bon-1798882", nazov: "Hnědá", farba: "#A18F85", url: "https://www.bonami.cz/p/hneda-rohova-pohovka-loretto-cosmopolitan-design" },
      { id: "bon-1798920", nazov: "Světle modrá", farba: "#9EAAAF", url: "https://www.bonami.cz/p/svetle-modra-rohova-pohovka-loretto-cosmopolitan-design" },
    ],
  },
  {
    id: "loretto-l-obe-samet",
    rad: "Loretto",
    znacka: "Cosmopolitan Design",
    tvar: "l",
    strana: "obe",
    tvarNazov: "Pravý roh, levý roh, do tvaru L",
    material: "Samet",
    rozmery: { w: 2500, d: 2500, h: 680, legH: 25, seatH: 400, seatD: 700, seatW: 2400, backH: 280, armH: 680, armW: 300, baseD: 1000 },
    farby: [
      { id: "bon-1798912", nazov: "Béžová", farba: "#CFC3B0", url: "https://www.bonami.cz/p/bezova-sametova-rohova-pohovka-loretto-cosmopolitan-design" },
      { id: "bon-1798714", nazov: "Tmavě modrá", farba: "#20333D", url: "https://www.bonami.cz/p/tmave-modra-sametova-rohova-pohovka-loretto-cosmopolitan-design" },
      { id: "bon-1798726", nazov: "Hnědá", farba: "#A38C7B", url: "https://www.bonami.cz/p/hneda-sametova-rohova-pohovka-loretto-cosmopolitan-design" },
      { id: "bon-1799210", nazov: "Tmavě hnědá", farba: "#473327", url: "https://www.bonami.cz/p/tmave-hneda-sametova-rohova-pohovka-loretto-cosmopolitan-design" },
    ],
  },
  {
    id: "loretto-lezadlo-pravy-latka",
    rad: "Loretto",
    znacka: "Cosmopolitan Design",
    tvar: "lezadlo",
    strana: "pravy",
    tvarNazov: "Pravý roh, s lenoškou",
    material: "Látka",
    rozmery: { w: 2500, d: 1470, h: 680, legH: 25, seatH: 400, seatD: 700, seatW: 1900, backH: 270, armH: 680, armW: 300, baseD: 1000, chaiseSeatD: 1170 },
    farby: [
      { id: "bon-1799044", nazov: "Béžová", farba: "#DED9D4", url: "https://www.bonami.cz/p/bezova-rohova-pohovka-pravy-roh-s-lenoskou-loretto-cosmopolitan-design" },
      { id: "bon-1798660", nazov: "Hnědá", farba: "#A69489", url: "https://www.bonami.cz/p/hneda-rohova-pohovka-pravy-roh-s-lenoskou-loretto-cosmopolitan-design" },
      { id: "bon-1798670", nazov: "Cihlová", farba: "#AF6952", url: "https://www.bonami.cz/p/rohova-pohovka-v-cihlove-barve-pravy-roh-s-lenoskou-loretto-cosmopolitan-design" },
      { id: "bon-1799174", nazov: "Světle modrá", farba: "#A3AEB4", url: "https://www.bonami.cz/p/svetle-modra-rohova-pohovka-pravy-roh-s-lenoskou-loretto-cosmopolitan-design" },
    ],
  },
  {
    id: "loretto-lezadlo-pravy-samet",
    rad: "Loretto",
    znacka: "Cosmopolitan Design",
    tvar: "lezadlo",
    strana: "pravy",
    tvarNazov: "Pravý roh, s lenoškou",
    material: "Samet",
    rozmery: { w: 2500, d: 1470, h: 680, legH: 25, seatH: 400, seatD: 700, seatW: 1900, backH: 270, armH: 680, armW: 300, baseD: 1000, chaiseSeatD: 1170 },
    farby: [
      { id: "bon-1798720", nazov: "Béžová", farba: "#D3C6B3", url: "https://www.bonami.cz/p/bezova-sametova-rohova-pohovka-pravy-roh-s-lenoskou-loretto-cosmopolitan-design" },
      { id: "bon-1798500", nazov: "Tmavě hnědá", farba: "#4B3529", url: "https://www.bonami.cz/p/tmave-hneda-sametova-rohova-pohovka-pravy-roh-s-lenoskou-loretto-cosmopolitan-design" },
      { id: "bon-1798694", nazov: "Tmavě modrá", farba: "#223741", url: "https://www.bonami.cz/p/tmave-modra-sametova-rohova-pohovka-pravy-roh-s-lenoskou-loretto-cosmopolitan-design" },
      { id: "bon-1798704", nazov: "Šedá", farba: "#7D7978", url: "https://www.bonami.cz/p/seda-sametova-rohova-pohovka-pravy-roh-s-lenoskou-loretto-cosmopolitan-design" },
      { id: "bon-1798986", nazov: "Zelená", farba: "#4E533E", url: "https://www.bonami.cz/p/zelena-sametova-rohova-pohovka-pravy-roh-s-lenoskou-loretto-cosmopolitan-design" },
      { id: "bon-1799038", nazov: "Hnědá", farba: "#A89280", url: "https://www.bonami.cz/p/hneda-sametova-rohova-pohovka-pravy-roh-s-lenoskou-loretto-cosmopolitan-design" },
    ],
  },
  // IKEA KIVIK (12/2026): rozmery z ikea.com (karta Rozměry a nákres): 280 × 163 × 83, hĺbka 95, sedák v 45,
  // hĺbka 60 / ležadlo 124, ležadlo široké 90, opierky 24; ležadlo vľavo pri pohľade spredu (nákres aj foto)
  {
    id: "kivik-lezadlo-lavy-latka",
    rad: "KIVIK",
    znacka: "IKEA",
    tvar: "lezadlo",
    strana: "lavy",
    tvarNazov: "3místná pohovka s lenoškou",
    material: "Látka Tibbleby",
    rozmery: { w: 2800, d: 1630, h: 830, seatH: 450, seatD: 600, seatW: 2320, backH: 380, armW: 240, baseD: 950, chaiseSeatD: 1240, chaiseW: 900 },
    farby: [
      { id: "ikea-s99440590", nazov: "Tibbleby béžová/šedá", farba: "#ABADAD", url: "https://www.ikea.com/cz/cs/p/kivik-3mistna-pohovka-s-lenoskou-tibbleby-bezove-sede-s99440590/" },
    ],
    obchod: { nazov: "IKEA", url: "https://www.ikea.com/cz/cs/" },
  },
];

export const sofaModel = (id: string | undefined): SofaModel | undefined => (id ? sofaModels.find((m) => m.id === id) : undefined);

const TVAR: Record<SofaModelShape, string> = { rovny: 'rovný', lezadlo: 'ležadlo', u: 'do „U“', l: 'roh do „L“' };
const STRANA = { lavy: 'vľavo', pravy: 'vpravo', obe: 'vľavo / vpravo' } as const;
/** „Lucien · ležadlo vľavo · manšestr · 314 × 167 cm“ (strana pri pohľade spredu, ako na Bonami) */
export function sofaModelLabel(m: SofaModel): string {
  const shape = m.strana ? `${TVAR[m.tvar]} ${STRANA[m.strana]}` : TVAR[m.tvar];
  return `${m.rad} · ${shape} · ${m.material.toLowerCase()} · ${m.rozmery.w / 10} × ${m.rozmery.d / 10} cm`;
}
/** farba gauča (látka) ako dekor pre povrch „Sedačka“ */
export const sofaColourDecors = sofaModels.flatMap((m) =>
  m.farby.map((f) => ({ id: f.id, nazov: `${m.rad} ${m.material.toLowerCase()} – ${f.nazov.toLowerCase()}`, farba: f.farba, url: f.url, znacka: m.znacka })),
);
