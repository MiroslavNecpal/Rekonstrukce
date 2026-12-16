import type { FixturePart, MaterialId } from '../../src/types/model';

/**
 * Doplnky, ktoré si používateľ sám pridá a umiestni: izbové rastliny, vianočný stromček a veci
 * na kuchynskú linku. Tvary sú zjednodušené (kvádre a valce), rozmery orientačné v mm.
 * Každý doplnok sa kreslí okolo stredu (cx, cy) so spodkom vo výške z (podlaha, linka, polica).
 */
export type DecorGroup = 'rastliny' | 'vianoce' | 'kuchyna' | 'obrazy' | 'zvierata';
export type DecorType = {
  id: string;
  label: string;
  group: DecorGroup;
  /** rozmer v pôdoryse a výška – do ponuky */
  size: string;
  /** farba ikonky v ponuke */
  color: string;
  /** 'wall' = visí na stene (obraz, zrkadlo): klik na stenu, ťahá sa po stene; inak stojí na vodorovnej ploche */
  mount?: 'wall';
  /** organický 3D model namiesto dielov (pes); diely ostávajú ako obrys v pôdoryse a na výber */
  model?: 'dog-sit' | 'dog-lie';
  parts: (cx: number, cy: number, z: number) => FixturePart[];
};

export const DECOR_GROUPS: { value: DecorGroup; label: string }[] = [
  { value: 'rastliny', label: 'Rastliny' },
  { value: 'vianoce', label: 'Vianoce' },
  { value: 'kuchyna', label: 'Na linku' },
  { value: 'obrazy', label: 'Obrazy' },
  { value: 'zvierata', label: 'Zvieratá' },
];

const R = (n: number) => Math.round(n);
/** kváder so stredom v (cx, cy) */
const box = (cx: number, cy: number, w: number, d: number, z: number, h: number, mat: MaterialId, name?: string): FixturePart => ({
  x: R(cx - w / 2), y: R(cy - d / 2), w: R(w), d: R(d), z: R(z), h: R(h), mat, ...(name ? { name } : {}),
});
/** valec (kváder so všetkými rohmi zaoblenými na polovicu) */
const cyl = (cx: number, cy: number, dia: number, z: number, h: number, mat: MaterialId, name?: string): FixturePart => {
  const r = R(dia) / 2;
  return { ...box(cx, cy, dia, dia, z, h, mat, name), r: { sw: r, se: r, ne: r, nw: r } };
};
/** guľa približne: dva valce rôzneho priemeru nad sebou */
const ball = (cx: number, cy: number, dia: number, z: number, mat: MaterialId, name?: string): FixturePart[] => [
  cyl(cx, cy, dia * 0.7, z, dia * 0.2, mat, name),
  cyl(cx, cy, dia, z + dia * 0.2, dia * 0.6, mat, name),
  cyl(cx, cy, dia * 0.7, z + dia * 0.8, dia * 0.2, mat, name),
];
/** kvetináč so zeminou */
const pot = (cx: number, cy: number, dia: number, h: number, z: number, mat: MaterialId): FixturePart[] => [
  cyl(cx, cy, dia * 0.8, z, h * 0.3, mat, 'Kvetináč'),
  cyl(cx, cy, dia, z + h * 0.3, h * 0.7, mat, 'Kvetináč'),
  cyl(cx, cy, dia - 20, z + h - 2, 4, 'brown-wood', 'Zemina'),
];
/** list okolo stredu pod uhlom a vo vzdialenosti od stredu */
/**
 * Obraz / zrkadlo na stenu: rám hĺbky `t` so stredom v (cx, cy), široký pozdĺž x, tenký pozdĺž y
 * (natočenie podľa steny dá `rot`); lícom na juh (−y) – pri zavesení sa otočí lícom do miestnosti.
 */
const frame = (cx: number, cy: number, w: number, h: number, z: number, frameMat: MaterialId, art: MaterialId, name: string, t = 30, border = 25): FixturePart[] => [
  box(cx, cy, w, t, z, h, frameMat, 'Rám'),
  box(cx, cy - t / 2 - 1, w - 2 * border, 2, z + border, h - 2 * border, art, name),
];
/**
 * Zvislý kruh (okrúhle zrkadlo, rám) na stenu: tvary dielov sú oblé len v pôdoryse, preto je kruh
 * poskladaný z tenkých vodorovných pásov so šírkou podľa tetivy (pás 20 mm – okraj je hladký).
 */
const disc = (cx: number, cy: number, dia: number, t: number, z: number, mat: MaterialId, name: string, band = 20): FixturePart[] => {
  const r = dia / 2;
  const n = Math.round(dia / band);
  return Array.from({ length: n }, (_, i) => {
    const mid = -r + (i + 0.5) * (dia / n);
    const w = 2 * Math.sqrt(Math.max(0, r * r - mid * mid));
    return box(cx, cy, Math.max(w, 10), t, z + i * (dia / n), dia / n, mat, name);
  });
};
/** zaoblený kváder (oblé zvislé hrany s polomerom r) */
const rbox = (cx: number, cy: number, w: number, d: number, z: number, h: number, mat: MaterialId, name: string, r: number): FixturePart => {
  const q = Math.min(R(r), R(w) / 2, R(d) / 2);
  return { ...box(cx, cy, w, d, z, h, mat, name), r: { sw: q, se: q, ne: q, nw: q } };
};
const around = (cx: number, cy: number, dist: number, deg: number) => ({ x: cx + dist * Math.cos((deg * Math.PI) / 180), y: cy + dist * Math.sin((deg * Math.PI) / 180) });

export const DECOR_TYPES: DecorType[] = [
  // ── izbové rastliny ──
  {
    id: 'monstera', label: 'Monstera deliciosa', group: 'rastliny', size: 'Ø 800 · v 1200', color: '#4C7D3C',
    parts: (cx, cy, z) => [
      ...pot(cx, cy, 320, 300, z, 'terracotta'),
      ...[0, 1, 2, 3, 4, 5, 6].flatMap((i) => {
        const a = around(cx, cy, 150 + (i % 3) * 70, i * 52);
        const h = z + 500 + (i % 4) * 160;
        return [box((cx + a.x) / 2, (cy + a.y) / 2, 14, 14, z + 300, h - z - 300, 'leaf-dark', 'Stonky'), cyl(a.x, a.y, 300 + (i % 2) * 60, h, 18, i % 2 ? 'leaf' : 'leaf-dark', 'Listy')];
      }),
    ],
  },
  {
    id: 'fikus', label: 'Fikus lýrovitý (Ficus lyrata)', group: 'rastliny', size: 'Ø 600 · v 1700', color: '#2F5B30',
    parts: (cx, cy, z) => [
      ...pot(cx, cy, 340, 320, z, 'white-matte'),
      box(cx, cy, 40, 40, z + 320, 700, 'brown-wood', 'Kmeň'),
      ...[0, 1, 2, 3, 4, 5].flatMap((i) => [
        cyl(cx + ((i % 3) - 1) * 60, cy + ((i % 2) * 2 - 1) * 50, 600 - i * 70, z + 1000 + i * 120, 90, i % 2 ? 'leaf' : 'leaf-dark', 'Koruna'),
      ]),
    ],
  },
  {
    id: 'sansevieria', label: 'Svokrin jazyk (Sansevieria)', group: 'rastliny', size: 'Ø 260 · v 800', color: '#6B8F45',
    parts: (cx, cy, z) => [
      ...pot(cx, cy, 260, 240, z, 'black'),
      ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
        const a = around(cx, cy, i ? 70 : 0, i * 45);
        return box(a.x, a.y, 55, 16, z + 240, 380 + ((i * 97) % 300), i % 2 ? 'leaf' : 'leaf-olive', 'Listy');
      }),
    ],
  },
  {
    id: 'zamioculcas', label: 'Zamiokulkas', group: 'rastliny', size: 'Ø 500 · v 700', color: '#3E6E35',
    parts: (cx, cy, z) => [
      ...pot(cx, cy, 280, 260, z, 'white-matte'),
      ...[0, 1, 2, 3, 4, 5].flatMap((i) => {
        const a = around(cx, cy, 140, i * 60 + 15);
        return [box((cx + a.x) / 2, (cy + a.y) / 2, 14, 14, z + 260, 300 + (i % 3) * 90, 'leaf-dark', 'Stonky'), box(a.x, a.y, 90, 60, z + 400 + (i % 3) * 90, 200, 'leaf-dark', 'Listy')];
      }),
    ],
  },
  {
    id: 'olivovnik', label: 'Olivovník', group: 'rastliny', size: 'Ø 700 · v 1600', color: '#808F5C',
    parts: (cx, cy, z) => [
      ...pot(cx, cy, 420, 380, z, 'terracotta'),
      box(cx, cy, 50, 50, z + 380, 700, 'brown-wood', 'Kmeň'),
      cyl(cx, cy, 520, z + 1050, 120, 'leaf-olive', 'Koruna'),
      cyl(cx, cy, 700, z + 1170, 200, 'leaf-olive', 'Koruna'),
      cyl(cx, cy, 560, z + 1370, 150, 'leaf-olive', 'Koruna'),
      cyl(cx, cy, 320, z + 1520, 80, 'leaf-olive', 'Koruna'),
    ],
  },
  {
    id: 'strelitzia', label: 'Strelícia (rajský vták)', group: 'rastliny', size: 'Ø 800 · v 1600', color: '#3F7442',
    parts: (cx, cy, z) => [
      ...pot(cx, cy, 380, 360, z, 'black'),
      ...[0, 1, 2, 3, 4, 5, 6].flatMap((i) => {
        const a = around(cx, cy, 120 + (i % 2) * 120, i * 51);
        const h = 900 + (i % 3) * 200;
        return [box((cx + a.x) / 2, (cy + a.y) / 2, 16, 16, z + 360, h - 360, 'leaf-dark', 'Stonky'), box(a.x, a.y, 120, 30, z + h, 420, i % 2 ? 'leaf' : 'leaf-dark', 'Listy')];
      }),
    ],
  },
  {
    id: 'kentia', label: 'Palma Kentia', group: 'rastliny', size: 'Ø 900 · v 1800', color: '#4F8240',
    parts: (cx, cy, z) => [
      ...pot(cx, cy, 380, 380, z, 'white-matte'),
      ...[0, 1, 2, 3, 4, 5, 6, 7].flatMap((i) => {
        const pts = [1, 2, 3].map((k) => around(cx, cy, 90 * k + 30, i * 45));
        return pts.map((a, k) => box(a.x, a.y, 150 - k * 25, 150 - k * 25, z + 900 + i * 60 + (2 - k) * 150, 20, k ? 'leaf' : 'leaf-dark', 'Listy'));
      }),
      box(cx, cy, 30, 30, z + 380, 900, 'leaf-olive', 'Stonky'),
    ],
  },
  {
    id: 'potos', label: 'Potos v kvetináči (na policu)', group: 'rastliny', size: 'Ø 400 · v 250', color: '#5E9445',
    parts: (cx, cy, z) => [
      ...pot(cx, cy, 160, 140, z, 'white-matte'),
      cyl(cx, cy, 260, z + 140, 80, 'leaf', 'Listy'),
      ...[0, 1, 2, 3].map((i) => {
        const a = around(cx, cy, 140, i * 90 + 30);
        return box(a.x, a.y, 70, 70, z + 40, 120, 'leaf-dark', 'Previsnuté listy');
      }),
    ],
  },
  {
    id: 'kaktus', label: 'Kaktus (malý)', group: 'rastliny', size: 'Ø 120 · v 300', color: '#6E9A4F',
    parts: (cx, cy, z) => [
      ...pot(cx, cy, 120, 100, z, 'terracotta'),
      cyl(cx, cy, 70, z + 100, 200, 'leaf', 'Kaktus'),
      cyl(cx + 45, cy, 40, z + 170, 90, 'leaf', 'Kaktus'),
    ],
  },
  {
    id: 'bylinky', label: 'Bylinky v kvetináčoch (3 ks)', group: 'rastliny', size: '420 × 140 · v 220', color: '#6FA155',
    parts: (cx, cy, z) =>
      [-140, 0, 140].flatMap((dx, i) => [...pot(cx + dx, cy, 120, 110, z, 'terracotta'), cyl(cx + dx, cy, 130, z + 110, 80 + i * 20, i === 1 ? 'leaf-dark' : 'leaf', 'Bylinky')]),
  },
  // ── vianoce ──
  {
    id: 'stromcek', label: 'Vianočný stromček (jedľa 180 cm)', group: 'vianoce', size: 'Ø 1100 · v 1800', color: '#25492E',
    parts: (cx, cy, z) => {
      const tiers = [0, 1, 2, 3, 4, 5, 6];
      const out: FixturePart[] = [cyl(cx, cy, 380, z, 60, 'black', 'Stojan'), box(cx, cy, 60, 60, z + 60, 240, 'brown-wood', 'Kmeň')];
      tiers.forEach((i) => {
        const dia = 1100 - i * 140;
        out.push(cyl(cx, cy, dia, z + 250 + i * 200, 190, 'spruce', 'Ihličie'));
        // ozdoby po obvode vrstvy
        const n = Math.max(3, 8 - i);
        for (let k = 0; k < n; k++) {
          const a = around(cx, cy, dia / 2 - 10, k * (360 / n) + i * 23);
          out.push(cyl(a.x, a.y, 70, z + 240 + i * 200, 70, k % 2 ? 'gold' : 'fruit-red', 'Ozdoby'));
        }
      });
      out.push(box(cx, cy, 120, 30, z + 1650, 150, 'gold', 'Hviezda'));
      return out;
    },
  },
  {
    id: 'stromcek-maly', label: 'Vianočný stromček malý (na stôl)', group: 'vianoce', size: 'Ø 350 · v 600', color: '#2D5A36',
    parts: (cx, cy, z) => [
      ...pot(cx, cy, 180, 150, z, 'fruit-red'),
      ...[0, 1, 2, 3].map((i) => cyl(cx, cy, 350 - i * 80, z + 150 + i * 100, 95, 'spruce', 'Ihličie')),
      box(cx, cy, 60, 20, z + 550, 60, 'gold', 'Hviezda'),
    ],
  },
  {
    id: 'darceky', label: 'Darčeky pod stromček', group: 'vianoce', size: '700 × 500 · v 300', color: '#C2332A',
    parts: (cx, cy, z) => [
      box(cx - 180, cy - 80, 300, 260, z, 220, 'fruit-red', 'Darček'),
      box(cx - 180, cy - 80, 40, 262, z + 220, 6, 'gold', 'Stuha'),
      box(cx + 170, cy + 60, 240, 240, z, 300, 'white-gloss', 'Darček'),
      box(cx + 170, cy + 60, 242, 40, z + 300, 6, 'fruit-red', 'Stuha'),
      box(cx + 60, cy - 160, 200, 160, z, 140, 'gold', 'Darček'),
    ],
  },
  {
    id: 'adventny-veniec', label: 'Adventný veniec', group: 'vianoce', size: 'Ø 350 · v 200', color: '#2F5B30',
    parts: (cx, cy, z) => [
      cyl(cx, cy, 350, z, 60, 'spruce', 'Veniec'),
      ...[45, 135, 225, 315].map((d) => {
        const a = around(cx, cy, 120, d);
        return cyl(a.x, a.y, 50, z + 60, 140, d === 45 ? 'white-matte' : 'fruit-red', 'Sviečky');
      }),
    ],
  },
  // ── na kuchynskú linku ──
  {
    id: 'ovocie', label: 'Misa s ovocím', group: 'kuchyna', size: 'Ø 300 · v 160', color: '#E5872A',
    parts: (cx, cy, z) => [
      cyl(cx, cy, 200, z, 20, 'white-gloss', 'Misa'),
      cyl(cx, cy, 300, z + 20, 70, 'white-gloss', 'Misa'),
      ...ball(cx - 60, cy - 30, 80, z + 60, 'fruit-red', 'Jablko'),
      ...ball(cx + 50, cy - 40, 85, z + 60, 'fruit-orange', 'Pomaranč'),
      ...ball(cx, cy + 60, 75, z + 60, 'fruit-red', 'Jablko'),
      box(cx + 20, cy + 10, 200, 45, z + 110, 40, 'fruit-yellow', 'Banány'),
    ],
  },
  {
    id: 'kavovar', label: 'Kávovar (automatický)', group: 'kuchyna', size: '240 × 430 · v 380', color: '#1C1C1E',
    parts: (cx, cy, z) => [
      box(cx, cy, 240, 430, z, 380, 'black', 'Kávovar'),
      box(cx, cy + 215, 200, 6, z + 260, 90, 'glass-grey', 'Displej'),
      box(cx, cy + 190, 120, 80, z + 120, 60, 'steel', 'Výpust'),
      box(cx, cy + 200, 200, 70, z, 20, 'steel', 'Odkvapkávač'),
      cyl(cx - 30, cy + 200, 70, z + 20, 90, 'white-gloss', 'Šálka'),
    ],
  },
  {
    id: 'kanvica', label: 'Rýchlovarná kanvica', group: 'kuchyna', size: 'Ø 180 · v 250', color: '#C4C7C9',
    parts: (cx, cy, z) => [cyl(cx, cy, 190, z, 20, 'black', 'Podstavec'), cyl(cx, cy, 170, z + 20, 220, 'steel', 'Kanvica'), box(cx - 100, cy, 30, 40, z + 60, 160, 'black', 'Rúčka')],
  },
  {
    id: 'hriankovac', label: 'Hriankovač', group: 'kuchyna', size: '300 × 170 · v 190', color: '#D8DADC',
    parts: (cx, cy, z) => [box(cx, cy, 300, 170, z, 190, 'steel', 'Hriankovač'), box(cx - 60, cy, 30, 130, z + 190, 2, 'black', 'Otvory'), box(cx + 60, cy, 30, 130, z + 190, 2, 'black', 'Otvory')],
  },
  {
    id: 'dozy', label: 'Dózy na potraviny (3 ks)', group: 'kuchyna', size: '400 × 120 · v 250', color: '#DCE9EE',
    parts: (cx, cy, z) =>
      [-130, 0, 130].flatMap((dx, i) => [cyl(cx + dx, cy, 110, z, 150 + i * 50, 'glass-clear', 'Dóza'), cyl(cx + dx, cy, 114, z + 150 + i * 50, 25, 'oak', 'Veko'), cyl(cx + dx, cy, 90, z, 100 + i * 30, i === 1 ? 'fruit-yellow' : 'cashmere', 'Obsah')]),
  },
  {
    id: 'doska-noze', label: 'Krájacia doska a stojan na nože', group: 'kuchyna', size: '450 × 280 · v 260', color: '#C49A62',
    parts: (cx, cy, z) => [
      box(cx - 60, cy, 400, 280, z, 25, 'oak', 'Krájacia doska'),
      box(cx + 170, cy + 60, 110, 100, z, 230, 'oak', 'Stojan na nože'),
      ...[-30, 0, 30].map((dx) => box(cx + 170 + dx, cy + 60, 14, 20, z + 230, 40, 'black', 'Nože')),
    ],
  },
  {
    id: 'riad', label: 'Riad – taniere a misky', group: 'kuchyna', size: '520 × 280 · v 160', color: '#F4F4F1',
    parts: (cx, cy, z) => [
      ...[0, 1, 2, 3, 4, 5].map((i) => cyl(cx - 120, cy, 270, z + i * 18, 16, 'white-gloss', 'Taniere')),
      ...[0, 1, 2].map((i) => cyl(cx + 150, cy, 160 - i * 5, z + i * 50, 48, 'white-matte', 'Misky')),
    ],
  },
  {
    id: 'olej', label: 'Olej, ocot a soľ', group: 'kuchyna', size: '220 × 80 · v 300', color: '#9AAB3A',
    parts: (cx, cy, z) => [
      cyl(cx - 70, cy, 65, z, 230, 'glass-clear', 'Fľaša'),
      cyl(cx - 70, cy, 55, z, 180, 'fruit-yellow', 'Olej'),
      cyl(cx - 70, cy, 25, z + 230, 60, 'black', 'Uzáver'),
      cyl(cx + 10, cy, 60, z, 200, 'glass-grey', 'Ocot'),
      cyl(cx + 85, cy, 55, z, 110, 'white-matte', 'Soľnička'),
    ],
  },
  {
    id: 'mixer', label: 'Stolný mixér', group: 'kuchyna', size: '180 × 200 · v 420', color: '#7E8A88',
    parts: (cx, cy, z) => [box(cx, cy, 180, 200, z, 140, 'black', 'Motor'), cyl(cx, cy, 150, z + 140, 250, 'glass-clear', 'Nádoba'), cyl(cx, cy, 155, z + 390, 30, 'black', 'Veko')],
  },
  {
    id: 'kuchynsky-robot', label: 'Kuchynský robot (planetárny)', group: 'kuchyna', size: '220 × 360 · v 360', color: '#C2332A',
    parts: (cx, cy, z) => [
      box(cx, cy, 220, 360, z, 40, 'fruit-red', 'Podstavec'),
      box(cx, cy - 130, 120, 100, z + 40, 280, 'fruit-red', 'Stĺp'),
      box(cx, cy - 20, 200, 300, z + 260, 100, 'fruit-red', 'Hlava'),
      cyl(cx, cy + 60, 200, z + 40, 180, 'steel', 'Misa'),
    ],
  },
  {
    id: 'odkvapkavac', label: 'Odkvapkávač s riadom', group: 'kuchyna', size: '450 × 320 · v 250', color: '#D8DADC',
    parts: (cx, cy, z) => [
      box(cx, cy, 450, 320, z, 20, 'steel', 'Podložka'),
      ...[-150, -110, -70, -30].map((dx) => box(cx + dx, cy, 12, 240, z + 20, 220, 'white-gloss', 'Taniere')),
      ...[60, 150].map((dx) => cyl(cx + dx, cy - 60, 80, z + 20, 110, 'glass-clear', 'Poháre')),
      box(cx + 110, cy + 90, 180, 90, z + 20, 120, 'steel', 'Kôš na príbory'),
    ],
  },
  {
    id: 'davkovac-mydla', label: 'Dávkovač mydla a hubka pri dreze', group: 'kuchyna', size: '200 × 80 · v 200', color: '#9AAB3A',
    parts: (cx, cy, z) => [
      cyl(cx - 50, cy, 70, z, 170, 'glass-clear', 'Dávkovač'),
      cyl(cx - 50, cy, 60, z, 120, 'leaf-olive', 'Mydlo'),
      box(cx - 50, cy, 20, 20, z + 170, 30, 'steel', 'Pumpička'),
      box(cx + 50, cy, 100, 70, z, 10, 'steel', 'Miska'),
      box(cx + 50, cy, 90, 60, z + 10, 35, 'fruit-yellow', 'Hubka'),
    ],
  },
  {
    id: 'utierky', label: 'Držiak na papierové utierky', group: 'kuchyna', size: 'Ø 150 · v 330', color: '#F3F0E9',
    parts: (cx, cy, z) => [cyl(cx, cy, 150, z, 15, 'oak', 'Podstavec'), cyl(cx, cy, 120, z + 15, 280, 'bedding', 'Utierky'), cyl(cx, cy, 20, z + 15, 315, 'oak', 'Tyčka')],
  },
  {
    id: 'nacinie', label: 'Stojan s varechami a náčiním', group: 'kuchyna', size: 'Ø 120 · v 350', color: '#B98B5B',
    parts: (cx, cy, z) => [
      cyl(cx, cy, 120, z, 160, 'white-matte', 'Nádoba'),
      ...[0, 1, 2, 3, 4].map((i) => {
        const a = around(cx, cy, 25, i * 72);
        return box(a.x, a.y, 18, 18, z + 100, 220 + (i % 3) * 30, i % 2 ? 'oak' : 'black', 'Náčinie');
      }),
    ],
  },
  {
    id: 'chlebnik', label: 'Chlebník', group: 'kuchyna', size: '400 × 260 · v 200', color: '#C49A62',
    parts: (cx, cy, z) => [box(cx, cy, 400, 260, z, 180, 'oak', 'Chlebník'), box(cx, cy, 380, 240, z + 180, 20, 'oak', 'Veko'), box(cx, cy - 131, 120, 2, z + 120, 20, 'black', 'Úchytka')],
  },
  {
    id: 'hrnce', label: 'Hrniec a panvica (na varnú dosku)', group: 'kuchyna', size: '560 × 300 · v 200', color: '#3A3B36',
    parts: (cx, cy, z) => [
      cyl(cx - 140, cy, 220, z, 160, 'steel', 'Hrniec'),
      cyl(cx - 140, cy, 230, z + 160, 15, 'glass-clear', 'Pokrievka'),
      box(cx - 140, cy, 20, 20, z + 175, 25, 'black', 'Úchytka'),
      cyl(cx + 130, cy, 260, z, 50, 'black', 'Panvica'),
      box(cx + 330, cy, 160, 30, z + 30, 25, 'black', 'Rúčka'),
    ],
  },
  {
    id: 'hrncky', label: 'Hrnčeky na kávu (4 ks) na podnose', group: 'kuchyna', size: '300 × 200 · v 110', color: '#F1F0EB',
    parts: (cx, cy, z) => [
      box(cx, cy, 300, 200, z, 15, 'oak', 'Podnos'),
      ...[[-70, -45], [70, -45], [-70, 45], [70, 45]].map(([dx, dy], i) => cyl(cx + dx, cy + dy, 85, z + 15, 95, i % 2 ? 'cashmere' : 'white-matte', 'Hrnček')),
    ],
  },
  {
    id: 'vino', label: 'Víno a poháre', group: 'kuchyna', size: '260 × 120 · v 320', color: '#6B1F2A',
    parts: (cx, cy, z) => [
      cyl(cx - 70, cy, 75, z, 220, 'brown-wood', 'Fľaša vína'),
      cyl(cx - 70, cy, 30, z + 220, 90, 'brown-wood', 'Hrdlo'),
      ...[30, 100].flatMap((dx) => [cyl(cx + dx, cy, 65, z, 8, 'glass-clear', 'Pohár'), box(cx + dx, cy, 8, 8, z + 8, 100, 'glass-clear', 'Pohár'), cyl(cx + dx, cy, 80, z + 108, 100, 'glass-clear', 'Pohár')]),
    ],
  },
  {
    id: 'vaha', label: 'Kuchynská váha', group: 'kuchyna', size: '200 × 160 · v 20', color: '#1C1C1E',
    parts: (cx, cy, z) => [box(cx, cy, 200, 160, z, 20, 'glass-grey', 'Váha'), box(cx, cy - 60, 80, 25, z + 20, 1, 'black', 'Displej')],
  },
  {
    id: 'sodastream', label: 'Výrobník sódy', group: 'kuchyna', size: '140 × 260 · v 440', color: '#F4F4F1',
    parts: (cx, cy, z) => [box(cx, cy, 140, 260, z, 440, 'white-gloss', 'Výrobník'), cyl(cx, cy + 80, 95, z + 30, 300, 'glass-clear', 'Fľaša')],
  },
  {
    id: 'korenie', label: 'Stojan na korenie', group: 'kuchyna', size: '300 × 90 · v 200', color: '#B4643E',
    parts: (cx, cy, z) => [
      box(cx, cy, 300, 90, z, 15, 'oak', 'Stojan'),
      box(cx, cy + 40, 300, 10, z, 200, 'oak', 'Stojan'),
      ...[-110, -55, 0, 55, 110].map((dx, i) => cyl(cx + dx, cy - 5, 45, z + 15, 110, i % 2 ? 'terracotta' : 'fruit-yellow', 'Korenie')),
    ],
  },
  {
    id: 'citrusy', label: 'Etažéra s ovocím', group: 'kuchyna', size: 'Ø 300 · v 380', color: '#E8C644',
    parts: (cx, cy, z) => [
      cyl(cx, cy, 300, z, 15, 'black', 'Etažéra'),
      box(cx, cy, 14, 14, z + 15, 350, 'black', 'Stĺpik'),
      cyl(cx, cy, 220, z + 210, 12, 'black', 'Etažéra'),
      ...[0, 1, 2, 3].flatMap((i) => {
        const a = around(cx, cy, 85, i * 90 + 20);
        return ball(a.x, a.y, 80, z + 15, i % 2 ? 'fruit-yellow' : 'fruit-orange', 'Ovocie');
      }),
      ...[0, 1, 2].flatMap((i) => {
        const a = around(cx, cy, 55, i * 120);
        return ball(a.x, a.y, 70, z + 222, 'fruit-red', 'Ovocie');
      }),
    ],
  },
  // ── obrazy a zrkadlá na stenu ──
  {
    id: 'obraz-platno', label: 'Obraz na plátne (abstrakcia)', group: 'obrazy', size: '600 × 800', color: '#C2332A', mount: 'wall',
    parts: (cx, cy, z) => [
      box(cx, cy, 600, 30, z, 800, 'white-matte', 'Plátno'),
      box(cx - 100, cy - 16, 300, 2, z + 420, 260, 'fruit-red', 'Maľba'),
      box(cx + 90, cy - 16, 260, 2, z + 120, 300, 'terracotta', 'Maľba'),
      box(cx - 60, cy - 17, 180, 2, z + 160, 180, 'black', 'Maľba'),
    ],
  },
  {
    id: 'obraz-velky', label: 'Veľký obraz nad gauč (krajina)', group: 'obrazy', size: '1200 × 800', color: '#4C7D3C', mount: 'wall',
    parts: (cx, cy, z) => [
      ...frame(cx, cy, 1200, 800, z, 'oak', 'cashmere', 'Obloha'),
      box(cx, cy - 17, 1150, 2, z + 25, 330, 'leaf-olive', 'Krajina'),
      box(cx + 200, cy - 18, 400, 2, z + 25, 200, 'leaf-dark', 'Krajina'),
    ],
  },
  {
    id: 'obraz-plagat', label: 'Plagát v čiernom ráme', group: 'obrazy', size: '500 × 700', color: '#1C1C1E', mount: 'wall',
    parts: (cx, cy, z) => [...frame(cx, cy, 500, 700, z, 'black', 'white-matte', 'Plagát', 20, 15), box(cx, cy - 13, 300, 2, z + 250, 300, 'fruit-orange', 'Motív')],
  },
  {
    id: 'obraz-triptych', label: 'Triptych (3 obrazy vedľa seba)', group: 'obrazy', size: '1400 × 600', color: '#808F5C', mount: 'wall',
    parts: (cx, cy, z) => [-480, 0, 480].flatMap((dx, i) => [box(cx + dx, cy, 440, 30, z, 600, 'white-matte', 'Plátno'), box(cx + dx, cy - 16, 440, 2, z, 250 + i * 80, i === 1 ? 'leaf-olive' : 'cashmere', 'Maľba')]),
  },
  {
    id: 'galeria', label: 'Galéria fotiek v rámoch (5 ks)', group: 'obrazy', size: '1100 × 700', color: '#C49A62', mount: 'wall',
    parts: (cx, cy, z) => [
      ...frame(cx - 360, cy, 360, 450, z + 250, 'oak', 'grey-gloss', 'Fotka', 20, 30),
      ...frame(cx + 40, cy, 300, 300, z + 400, 'black', 'cashmere', 'Fotka', 20, 30),
      ...frame(cx + 40, cy, 300, 300, z, 'oak', 'grey-gloss', 'Fotka', 20, 30),
      ...frame(cx + 380, cy, 260, 350, z + 300, 'white-gloss', 'leaf-olive', 'Fotka', 20, 30),
      ...frame(cx - 360, cy, 360, 220, z, 'black', 'cashmere', 'Fotka', 20, 30),
    ],
  },
  {
    id: 'zrkadlo', label: 'Zrkadlo v zlatom ráme', group: 'obrazy', size: '700 × 900', color: '#D8DADC', mount: 'wall',
    parts: (cx, cy, z) => [
      box(cx, cy, 700, 25, z, 900, 'gold', 'Rám'),
      box(cx, cy - 13, 640, 2, z + 30, 840, 'grey-gloss', 'Zrkadlo'),
    ],
  },
  {
    id: 'zrkadlo-okruhle', label: 'Okrúhle zrkadlo (drevený rám)', group: 'obrazy', size: 'Ø 700', color: '#C4C7C9', mount: 'wall',
    parts: (cx, cy, z) => [...disc(cx, cy, 700, 25, z, 'oak', 'Rám'), ...disc(cx, cy - 13, 640, 2, z + 30, 'grey-gloss', 'Zrkadlo')],
  },
  {
    id: 'hodiny', label: 'Nástenné hodiny', group: 'obrazy', size: 'Ø 350', color: '#F4F4F1', mount: 'wall',
    parts: (cx, cy, z) => [box(cx, cy, 350, 40, z, 350, 'white-gloss', 'Ciferník'), box(cx, cy - 21, 12, 2, z + 175, 140, 'black', 'Ručičky'), box(cx + 50, cy - 22, 110, 2, z + 170, 12, 'black', 'Ručičky')],
  },
  // ── pes: čokoládový krátkosrstý stavač so šedivou papuľou (podľa fotiek), kohútik ~600 mm ──
  // V 3D sa kreslí organický model (`model`), diely sú obrys do pôdorysu a pre výber / ťahanie.
  {
    id: 'pes-sedi', label: 'Pes – sedí (čokoládový stavač)', group: 'zvierata', size: '300 × 640 · v 860', color: '#3F271D', model: 'dog-sit',
    parts: (cx, cy, z) => [
      rbox(cx, cy + 80, 260, 380, z, 520, 'dog-coat', 'Pes', 120),
      rbox(cx, cy - 170, 150, 220, z + 560, 300, 'dog-coat', 'Hlava', 60),
      box(cx, cy - 120, 180, 120, z, 60, 'dog-coat', 'Labky'),
    ],
  },
  {
    id: 'pes-lezi', label: 'Pes – leží (čokoládový stavač)', group: 'zvierata', size: '330 × 1050 · v 340', color: '#5A3A2B', model: 'dog-lie',
    parts: (cx, cy, z) => [
      rbox(cx, cy + 120, 320, 620, z, 320, 'dog-coat', 'Pes', 140),
      rbox(cx, cy - 300, 200, 300, z, 200, 'dog-coat', 'Hlava a labky', 80),
    ],
  },
];

/** výška doplnku (mm) – pri zavesení na stenu je stred tam, kam sa kliklo */
export const decorHeight = (t: DecorType) => {
  const ps = t.parts(0, 0, 0);
  return Math.max(...ps.map((p) => p.z + p.h));
};

export const decorType = (id: string) => DECOR_TYPES.find((t) => t.id === id);
