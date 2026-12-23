import type { ArtPiece, FixturePart, MaterialId, OrganicKind } from '../../src/types/model';

/**
 * Doplnky, ktoré si používateľ sám pridá a umiestni: izbové rastliny, vianočný stromček a veci
 * na kuchynskú linku. Tvary sú zjednodušené (kvádre a valce), rozmery orientačné v mm.
 * Každý doplnok sa kreslí okolo stredu (cx, cy) so spodkom vo výške z (podlaha, linka, polica).
 */
export type DecorGroup = 'rastliny' | 'vianoce' | 'kuchyna' | 'dekoracie' | 'obrazy' | 'zvierata';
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
  /** obrazy na stene: rám a maľovaný motív v 3D (diely sú z nich odvodený obrys) */
  art?: (cx: number, cy: number, z: number) => ArtPiece[];
  parts: (cx: number, cy: number, z: number) => FixturePart[];
};

export const DECOR_GROUPS: { value: DecorGroup; label: string }[] = [
  { value: 'rastliny', label: 'Rastliny' },
  { value: 'vianoce', label: 'Vianoce' },
  { value: 'kuchyna', label: 'Na linku' },
  { value: 'dekoracie', label: 'Dekorácie' },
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
/** sústružený tvar: profil [polomer, výška] v mm zdola nahor */
const lathe = (cx: number, cy: number, z: number, profile: [number, number][], mat: MaterialId, name?: string): FixturePart => ({
  ...cyl(cx, cy, 2 * Math.max(...profile.map(([r]) => r)), z, Math.max(...profile.map(([, h]) => h)), mat, name),
  shape: { kind: 'lathe', profile },
});
/** guľa (ovocie, ozdoby) */
const ball = (cx: number, cy: number, dia: number, z: number, mat: MaterialId, name?: string): FixturePart[] => [
  lathe(cx, cy, z, Array.from({ length: 17 }, (_, i) => [(dia / 2) * Math.sin((i * Math.PI) / 16), (dia / 2) * (1 - Math.cos((i * Math.PI) / 16))]), mat, name),
];
/** misa: vonkajšia strana, okraj a dutina */
const bowl = (cx: number, cy: number, dia: number, h: number, z: number, mat: MaterialId, name = 'Misa'): FixturePart => {
  const R0 = dia / 2, t = 6;
  const pts: [number, number][] = [[0, 0], [R0 * 0.42, 0]];
  for (let i = 1; i <= 8; i++) pts.push([R0 * (0.42 + 0.58 * Math.sin((i * Math.PI) / 16)), h * (i / 8) ** 1.5]);
  for (let i = 8; i >= 1; i--) pts.push([R0 * (0.42 + 0.58 * Math.sin((i * Math.PI) / 16)) - t, h * (i / 8) ** 1.5 + (i === 8 ? 0 : t)]);
  pts.push([0, t]);
  return lathe(cx, cy, z, pts, mat, name);
};
/** váza / džbán: brucho, hrdlo a okraj */
const vase = (cx: number, cy: number, dia: number, h: number, z: number, mat: MaterialId, name = 'Váza'): FixturePart => {
  const q: [number, number][] = [[0, 0], [0.62, 0], [0.78, 0.06], [0.95, 0.2], [1, 0.34], [0.95, 0.48], [0.76, 0.63], [0.52, 0.76], [0.42, 0.86], [0.44, 0.95], [0.5, 1], [0.44, 1], [0.37, 0.9], [0.36, 0.8], [0, 0.7]];
  return lathe(cx, cy, z, q.map(([r, y]) => [(r * dia) / 2, y * h]), mat, name);
};
/** rad kníh postavených vedľa seba, prvá začína v x0 */
const BOOKS: MaterialId[] = ['art-paper', 'terracotta', 'stoneware', 'leaf-olive', 'black', 'cashmere', 'art-paper', 'leaf-dark', 'stoneware'];
const books = (x0: number, cy: number, z: number, n: number): FixturePart[] => {
  let x = x0;
  return Array.from({ length: n }, (_, i) => {
    const w = 18 + ((i * 7) % 5) * 5;
    const p = box(x + w / 2, cy, w, 140 + ((i * 5) % 4) * 10, z, 195 + ((i * 11) % 6) * 13, BOOKS[i % BOOKS.length], 'Kniha');
    x += w + 1;
    return p;
  });
};
/** kvetináč so zeminou */
const pot = (cx: number, cy: number, dia: number, h: number, z: number, mat: MaterialId): FixturePart[] => [{ ...cyl(cx, cy, dia, z, h, mat, 'Kvetináč'), organic: 'pot' }];
/** lístie rastliny v obryse valca: 3D kreslí organický tvar `kind` (listy, stonky), 2D obrys */
const leaves = (cx: number, cy: number, dia: number, z: number, h: number, mat: MaterialId, kind: OrganicKind, name = 'Listy'): FixturePart => ({ ...cyl(cx, cy, dia, z, h, mat, name), organic: kind });
/** list okolo stredu pod uhlom a vo vzdialenosti od stredu */
/** zadná strana obrazu je 20 mm za stredom zavesenia (`decorSpot`) – na líci steny */
const WALL = 20;
type PieceOpts = Omit<ArtPiece, 'x' | 'y' | 'z' | 'w' | 'h' | 'depth' | 'shape' | 'motif' | 'mat' | 'name'> & {
  dx?: number;
  dz?: number;
  depth?: number;
  shape?: ArtPiece['shape'];
  mat?: MaterialId;
  name?: string;
};
/** jeden obraz na stene: (dx, dz) = posun stredu spodku od miesta zavesenia */
const piece = (cx: number, cy: number, z: number, w: number, h: number, motif: string, o: PieceOpts = {}): ArtPiece => {
  const depth = o.depth ?? 30;
  const { dx = 0, dz = 0, shape = 'rect', mat = 'white-matte', name = 'Obraz', ...rest } = o;
  return { x: cx + dx, y: cy + WALL - depth / 2, z: z + dz, w, h, depth, shape, motif, mat, name, ...rest };
};
/** obrys kusu do pôdorysu a na výber (kváder hrúbky obrazu) */
const pieceBox = (p: ArtPiece): FixturePart => box(p.x, p.y, p.w, p.depth, p.z, p.h, p.mat, p.name);
/** obraz / zrkadlo / hodiny na stenu: 3D kreslí `art` (rám + motív), diely sú z neho odvodený obrys */
const wallArt = (t: Omit<DecorType, 'parts' | 'art' | 'mount' | 'group'>, pieces: (cx: number, cy: number, z: number) => ArtPiece[]): DecorType => ({
  ...t,
  group: 'obrazy',
  mount: 'wall',
  art: pieces,
  parts: (cx, cy, z) => pieces(cx, cy, z).map(pieceBox),
});
const OAK = { color: '#C49A62', width: 22 };
const BLACK = { color: '#1C1C1E', width: 18 };
const WHITE = { color: '#F2F1EC', width: 22 };
const GOLD = { color: '#D9B451', width: 40, metal: true };
/** zaoblený kváder (oblé zvislé hrany s polomerom r) */
const rbox = (cx: number, cy: number, w: number, d: number, z: number, h: number, mat: MaterialId, name: string, r: number): FixturePart => {
  const q = Math.min(R(r), R(w) / 2, R(d) / 2);
  return { ...box(cx, cy, w, d, z, h, mat, name), r: { sw: q, se: q, ne: q, nw: q } };
};
const around = (cx: number, cy: number, dist: number, deg: number) => ({ x: cx + dist * Math.cos((deg * Math.PI) / 180), y: cy + dist * Math.sin((deg * Math.PI) / 180) });

export const DECOR_TYPES: DecorType[] = [
  // ── izbové rastliny ── (kvetináč + lístie; tvar listov kreslí 3D podľa `organic`)
  {
    id: 'monstera', label: 'Monstera deliciosa', group: 'rastliny', size: 'Ø 800 · v 1200', color: '#4C7D3C',
    parts: (cx, cy, z) => [...pot(cx, cy, 320, 300, z, 'terracotta'), leaves(cx, cy, 800, z + 280, 920, 'leaf', 'monstera')],
  },
  {
    id: 'fikus', label: 'Fikus lýrovitý (Ficus lyrata)', group: 'rastliny', size: 'Ø 600 · v 1700', color: '#2F5B30',
    parts: (cx, cy, z) => [...pot(cx, cy, 340, 320, z, 'white-matte'), leaves(cx, cy, 600, z + 300, 1400, 'leaf-dark', 'ficus')],
  },
  {
    id: 'sansevieria', label: 'Svokrin jazyk (Sansevieria)', group: 'rastliny', size: 'Ø 260 · v 800', color: '#6B8F45',
    parts: (cx, cy, z) => [...pot(cx, cy, 260, 240, z, 'black'), leaves(cx, cy, 240, z + 230, 570, 'leaf', 'sword')],
  },
  {
    id: 'zamioculcas', label: 'Zamiokulkas', group: 'rastliny', size: 'Ø 500 · v 700', color: '#3E6E35',
    parts: (cx, cy, z) => [...pot(cx, cy, 280, 260, z, 'white-matte'), leaves(cx, cy, 500, z + 245, 455, 'leaf-dark', 'zz')],
  },
  {
    id: 'olivovnik', label: 'Olivovník', group: 'rastliny', size: 'Ø 700 · v 1600', color: '#808F5C',
    parts: (cx, cy, z) => [...pot(cx, cy, 420, 380, z, 'terracotta'), leaves(cx, cy, 700, z + 370, 1230, 'leaf-olive', 'olive')],
  },
  {
    id: 'strelitzia', label: 'Strelícia (rajský vták)', group: 'rastliny', size: 'Ø 800 · v 1600', color: '#3F7442',
    parts: (cx, cy, z) => [...pot(cx, cy, 380, 360, z, 'black'), leaves(cx, cy, 800, z + 350, 1250, 'leaf', 'paddle')],
  },
  {
    id: 'kentia', label: 'Palma Kentia', group: 'rastliny', size: 'Ø 900 · v 1800', color: '#4F8240',
    parts: (cx, cy, z) => [...pot(cx, cy, 380, 380, z, 'white-matte'), leaves(cx, cy, 900, z + 370, 1430, 'leaf', 'palm')],
  },
  {
    id: 'potos', label: 'Potos v kvetináči (na policu)', group: 'rastliny', size: 'Ø 400 · v 250', color: '#5E9445',
    parts: (cx, cy, z) => [...pot(cx, cy, 160, 140, z, 'white-matte'), leaves(cx, cy, 200, z + 20, 200, 'leaf', 'trailing', 'Previsnuté listy')],
  },
  {
    id: 'kaktus', label: 'Kaktus (malý)', group: 'rastliny', size: 'Ø 120 · v 300', color: '#6E9A4F',
    parts: (cx, cy, z) => [...pot(cx, cy, 120, 100, z, 'terracotta'), leaves(cx, cy, 110, z + 92, 208, 'leaf', 'cactus', 'Kaktus')],
  },
  {
    id: 'bylinky', label: 'Bylinky v kvetináčoch (3 ks)', group: 'rastliny', size: '420 × 140 · v 220', color: '#6FA155',
    parts: (cx, cy, z) => [-140, 0, 140].flatMap((dx, i) => [...pot(cx + dx, cy, 120, 110, z, 'terracotta'), leaves(cx + dx, cy, 135, z + 100, 90 + i * 20, i === 1 ? 'leaf-dark' : 'leaf', 'bush', 'Bylinky')]),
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
  // ── dekorácie ──
  {
    id: 'lampion', label: 'Papierový lampión nad stôl Ø 500 (záves k stropu)', group: 'dekoracie', size: 'Ø 500 · spodok 1500 nad podlahou', color: '#F3E7D0',
    parts: (cx, cy, z) => {
      // rebrá z drôtu: papier medzi nimi je mierne vypuklý
      const N = 96, rebra = 24;
      const p: [number, number][] = Array.from({ length: N + 1 }, (_, i) => {
        const u = 0.14 + ((Math.PI - 0.28) * i) / N;
        return [250 * Math.sin(u) * (0.988 + 0.012 * Math.abs(Math.sin((i * Math.PI * rebra) / N))), 240 * (1 - Math.cos(u) / Math.cos(0.14))];
      });
      return [lathe(cx, cy, z, p, 'lampion', 'Lampión'), cyl(cx, cy, 5, z + 480, Math.max(60, 2665 - z - 480), 'black', 'Kábel')];
    },
  },
  {
    id: 'vaza', label: 'Kameninová váza s vetvičkami', group: 'dekoracie', size: 'Ø 260 · v 430', color: '#DDD6C8',
    parts: (cx, cy, z) => [vase(cx, cy, 150, 210, z, 'stoneware'), leaves(cx, cy, 260, z + 190, 240, 'leaf-olive', 'bush', 'Vetvičky')],
  },
  {
    id: 'dzban', label: 'Džbán a miska', group: 'dekoracie', size: '330 × 160 · v 230', color: '#DDD6C8',
    parts: (cx, cy, z) => [vase(cx - 80, cy, 160, 230, z, 'stoneware', 'Džbán'), bowl(cx + 85, cy + 10, 130, 55, z, 'cashmere', 'Miska')],
  },
  {
    id: 'knihy', label: 'Knihy na policu (rad)', group: 'dekoracie', size: '270 × 170 · v 260', color: '#B4643E',
    parts: (cx, cy, z) => books(cx - 130, cy, z, 9),
  },
  {
    id: 'knihy-stolik', label: 'Knihy a miska na stolík', group: 'dekoracie', size: '280 × 210 · v 115', color: '#C9C0B0',
    parts: (cx, cy, z) => [box(cx, cy, 280, 210, z, 28, 'art-paper', 'Kniha'), box(cx - 8, cy + 6, 240, 180, z + 28, 24, 'terracotta', 'Kniha'), bowl(cx + 5, cy, 130, 55, z + 52, 'stoneware', 'Miska')],
  },
  {
    id: 'vankuse', label: 'Dva vankúše na gauč', group: 'dekoracie', size: '150 × 900 · v 420', color: '#C9C0B0',
    parts: (cx, cy, z) => [-215, 215].map((dy, i) => ({ ...box(cx, cy + dy, 150, 440, z, 420 - i * 30, i ? 'fabric-beige' : 'bedding', 'Vankúš'), shape: { kind: 'cushion' as const, r: 62, crown: 26 } })),
  },
  {
    id: 'misky', label: 'Stoh kameninových misiek', group: 'dekoracie', size: 'Ø 170 · v 130', color: '#DDD6C8',
    parts: (cx, cy, z) => [0, 1, 2].map((i) => bowl(cx, cy, 170 - i * 6, 62, z + i * 32, i % 2 ? 'cashmere' : 'stoneware')),
  },
  // ── na kuchynskú linku ──
  {
    id: 'ovocie', label: 'Misa s ovocím', group: 'kuchyna', size: 'Ø 300 · v 160', color: '#E5872A',
    parts: (cx, cy, z) => [
      bowl(cx, cy, 300, 85, z, 'stoneware'),
      ...ball(cx - 68, cy - 30, 78, z + 26, 'fruit-red', 'Jablko'),
      ...ball(cx + 52, cy - 52, 84, z + 28, 'fruit-orange', 'Pomaranč'),
      ...ball(cx - 18, cy + 66, 76, z + 26, 'fruit-red', 'Jablko'),
      ...ball(cx + 66, cy + 38, 72, z + 28, 'fruit-yellow', 'Citrón'),
      ...ball(cx, cy - 2, 80, z + 72, 'fruit-orange', 'Pomaranč'),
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
    // Tefal GC727D10 OptiGrill+ XL – rozmery podľa parametrov predajcu: š 445 × h 365 × v 175 mm, nerez, 5,2 kg
    id: 'gril-optigrill', label: 'Kontaktný gril Tefal OptiGrill+ XL (GC727D10)', group: 'kuchyna', size: '445 × 365 · v 175', color: '#A9ADB0',
    parts: (cx, cy, z) => [
      box(cx, cy - 10, 445, 345, z, 75, 'black', 'Spodná časť s odkvapkávacou nádobou'),
      box(cx, cy - 10, 445, 345, z + 75, 100, 'steel', 'Veko'),
      box(cx, cy + 167.5, 260, 30, z + 115, 50, 'black', 'Rukoväť s ovládaním'),
      box(cx, cy + 180, 110, 5, z + 135, 22, 'glass-grey', 'Indikátor prepečenia'),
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
      lathe(cx, cy, z, [[0, 0], [54, 0], [58, 6], [60, 60], [58, 150], [60, 160], [55, 160], [52, 150], [53, 20], [0, 14]], 'stoneware', 'Nádoba'),
      // varechy sa opierajú o okraj nádoby
      ...[0, 1, 2, 3, 4].flatMap((i) => {
        const h = 300 + (i % 3) * 25;
        const o = around(cx, cy, 14, i * 72 + 160), a = around(cx, cy, 62, i * 72);
        const mat: MaterialId = i % 2 ? 'hickory' : 'oak';
        const x0 = Math.min(o.x, a.x) - 6, y0 = Math.min(o.y, a.y) - 6;
        const rod = { ...box(0, 0, Math.abs(a.x - o.x) + 12, Math.abs(a.y - o.y) + 12, z + 16, h - 60, mat, 'Náčinie'), x: R(x0), y: R(y0) };
        return [
          { ...rod, shape: { kind: 'rod' as const, from: [o.x - rod.x, o.y - rod.y, 0] as [number, number, number], to: [a.x - rod.x, a.y - rod.y, h - 60] as [number, number, number], r0: 5, r1: 6 } },
          { ...box(a.x, a.y, 46, 14, z + h - 60, 78, mat, 'Náčinie'), shape: { kind: 'cushion' as const, r: 7, crown: 5 } },
        ];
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
  // ── obrazy, zrkadlá a hodiny na stenu (motívy kreslí 3D – src/scene/artTextures.ts) ──
  wallArt({ id: 'obraz-platno', label: 'Obraz na plátne (abstrakcia)', size: '600 × 800', color: '#C2332A' }, (cx, cy, z) => [
    piece(cx, cy, z, 600, 800, 'abstrakcia', { edge: '#F1F0EB', name: 'Plátno' }),
  ]),
  wallArt({ id: 'obraz-velky', label: 'Veľký obraz nad gauč (krajina)', size: '1200 × 800', color: '#4C7D3C' }, (cx, cy, z) => [
    piece(cx, cy, z, 1200, 800, 'krajina', { frame: OAK, mat: 'oak' }),
  ]),
  wallArt({ id: 'obraz-plagat', label: 'Plagát v čiernom ráme', size: '500 × 700', color: '#1C1C1E' }, (cx, cy, z) => [
    piece(cx, cy, z, 500, 700, 'plagat', { frame: BLACK, mat: 'black', depth: 20, name: 'Plagát' }),
  ]),
  wallArt({ id: 'obraz-triptych', label: 'Triptych (3 obrazy vedľa seba)', size: '1400 × 600', color: '#808F5C' }, (cx, cy, z) =>
    [-480, 0, 480].map((dx, i) => piece(cx, cy, z, 440, 600, `triptych-${i}`, { dx, edge: '#E9E4D8', name: 'Plátno' })),
  ),
  wallArt({ id: 'galeria', label: 'Galéria fotiek v rámoch (5 ks)', size: '1100 × 700', color: '#C49A62' }, (cx, cy, z) => [
    piece(cx, cy, z, 360, 450, 'foto-0', { dx: -360, dz: 250, frame: OAK, passe: 40, depth: 20, mat: 'oak', name: 'Fotka' }),
    piece(cx, cy, z, 300, 300, 'foto-1', { dx: 40, dz: 400, frame: BLACK, passe: 35, depth: 20, mat: 'black', name: 'Fotka' }),
    piece(cx, cy, z, 300, 300, 'foto-2', { dx: 40, frame: OAK, passe: 35, depth: 20, mat: 'oak', name: 'Fotka' }),
    piece(cx, cy, z, 260, 350, 'foto-3', { dx: 380, dz: 300, frame: WHITE, passe: 30, depth: 20, mat: 'white-gloss', name: 'Fotka' }),
    piece(cx, cy, z, 360, 220, 'foto-4', { dx: -360, frame: BLACK, passe: 30, depth: 20, mat: 'black', name: 'Fotka' }),
  ]),
  wallArt({ id: 'obraz-more', label: 'Morská krajina s horizontom', size: '1000 × 700', color: '#9DBBD3' }, (cx, cy, z) => [
    piece(cx, cy, z, 1000, 700, 'more', { frame: WHITE, mat: 'white-gloss' }),
  ]),
  wallArt({ id: 'obraz-hory', label: 'Hory pri západe slnka', size: '900 × 600', color: '#E2B4A3' }, (cx, cy, z) => [
    piece(cx, cy, z, 900, 600, 'hory', { frame: OAK, mat: 'oak' }),
  ]),
  wallArt({ id: 'obraz-geometria', label: 'Geometrická abstrakcia (Bauhaus)', size: '800 × 800', color: '#D6A436' }, (cx, cy, z) => [
    piece(cx, cy, z, 800, 800, 'bauhaus', { edge: '#F7F4EC', mat: 'art-paper', name: 'Plátno' }),
  ]),
  wallArt({ id: 'obraz-botanicky', label: 'Botanické plagáty (2 ks)', size: '900 × 500', color: '#A9B79C' }, (cx, cy, z) =>
    [-235, 235].map((dx, i) => piece(cx, cy, z, 400, 500, `botanika-${i}`, { dx, frame: OAK, passe: 30, depth: 20, mat: 'oak', name: 'Plagát' })),
  ),
  wallArt({ id: 'obraz-linie', label: 'Kresba jednou líniou (line art)', size: '500 × 700', color: '#3B3B3D' }, (cx, cy, z) => [
    piece(cx, cy, z, 500, 700, 'linia', { frame: { color: '#1C1C1E', width: 12 }, passe: 60, depth: 20, mat: 'black', name: 'Kresba' }),
  ]),
  wallArt({ id: 'obraz-akvarel', label: 'Akvarel v bielej pasparte', size: '600 × 800', color: '#9DBBD3' }, (cx, cy, z) => [
    piece(cx, cy, z, 600, 800, 'akvarel', { frame: OAK, passe: 90, depth: 20, mat: 'oak', name: 'Akvarel' }),
  ]),
  wallArt({ id: 'obraz-fotografia', label: 'Čiernobiela fotografia (veľká)', size: '700 × 1000', color: '#3B3B3D' }, (cx, cy, z) => [
    piece(cx, cy, z, 700, 1000, 'fotografia', { frame: BLACK, passe: 70, depth: 20, mat: 'black', name: 'Fotografia' }),
  ]),
  wallArt({ id: 'obraz-panorama', label: 'Panoráma mesta (dlhý obraz)', size: '1600 × 500', color: '#25395A' }, (cx, cy, z) => [
    piece(cx, cy, z, 1600, 500, 'panorama', { frame: BLACK, depth: 25, mat: 'black' }),
  ]),
  wallArt({ id: 'obraz-okruhly', label: 'Okrúhly obraz (abstrakcia)', size: 'Ø 600', color: '#2F6F6B' }, (cx, cy, z) => [
    piece(cx, cy, z, 600, 600, 'okruhly', { shape: 'circle', edge: '#E4D5B7', mat: 'art-sand', name: 'Plátno' }),
  ]),
  wallArt({ id: 'obraz-mapa', label: 'Mapa sveta', size: '1200 × 700', color: '#9DBBD3' }, (cx, cy, z) => [
    piece(cx, cy, z, 1200, 700, 'mapa', { frame: OAK, depth: 25, mat: 'oak', name: 'Mapa' }),
  ]),
  wallArt({ id: 'obraz-detsky', label: 'Detské obrázky (3 ks, do detskej izby)', size: '1000 × 400', color: '#E8C644' }, (cx, cy, z) =>
    [-340, 0, 340].map((dx, i) => piece(cx, cy, z, 300, 400, `detsky-${i}`, { dx, frame: WHITE, depth: 20, mat: 'white-gloss', name: 'Obrázok' })),
  ),
  wallArt({ id: 'obraz-zatisie', label: 'Olejomaľba – zátišie s kvetmi (zlatý rám)', size: '700 × 900', color: '#5A4A36' }, (cx, cy, z) => [
    piece(cx, cy, z, 700, 900, 'zatisie', { frame: GOLD, depth: 45, mat: 'gold', name: 'Olejomaľba' }),
  ]),
  wallArt({ id: 'obraz-popart', label: 'Pop art (4 farebné polia)', size: '800 × 800', color: '#E0457B' }, (cx, cy, z) => [
    piece(cx, cy, z, 800, 800, 'popart', { edge: '#1C1C1E', mat: 'black', name: 'Plátno' }),
  ]),
  wallArt({ id: 'obraz-japonsko', label: 'Japonský motív – hora a sakura (zvislý)', size: '450 × 1000', color: '#C8463B' }, (cx, cy, z) => [
    piece(cx, cy, z, 450, 1000, 'japonsko', { frame: { color: '#3B2A22', width: 15 }, depth: 20, mat: 'brown-wood', name: 'Drevorez' }),
  ]),
  wallArt({ id: 'obraz-tapiseria', label: 'Tkaná tapiséria so strapcami', size: '600 × 900', color: '#C77B4A' }, (cx, cy, z) => [
    piece(cx, cy, z, 600, 900, 'tapiseria', { edge: '#E9DFCC', depth: 12, mat: 'bedding', name: 'Tapiséria' }),
  ]),
  wallArt({ id: 'obraz-citat', label: 'Typografický plagát s citátom', size: '500 × 700', color: '#EFE9DD' }, (cx, cy, z) => [
    piece(cx, cy, z, 500, 700, 'citat', { frame: OAK, passe: 40, depth: 20, mat: 'oak', name: 'Plagát' }),
  ]),
  wallArt({ id: 'obraz-mramor', label: 'Mramor so zlatými žilkami (fluid art)', size: '1000 × 700', color: '#C9A24A' }, (cx, cy, z) => [
    piece(cx, cy, z, 1000, 700, 'mramor', { frame: { color: '#C9A24A', width: 15, metal: true }, depth: 30, mat: 'gold', name: 'Obraz' }),
  ]),
  wallArt({ id: 'obraz-obluky', label: 'Boho oblúky (2 plagáty)', size: '900 × 600', color: '#C77B4A' }, (cx, cy, z) =>
    [-235, 235].map((dx, i) => piece(cx, cy, z, 420, 600, `obluky-${i}`, { dx, frame: WHITE, passe: 35, depth: 20, mat: 'white-gloss', name: 'Plagát' })),
  ),
  wallArt({ id: 'obraz-mesiac', label: 'Fázy mesiaca (5 okrúhlych)', size: '1300 × 220', color: '#1E2433' }, (cx, cy, z) =>
    [-540, -270, 0, 270, 540].map((dx, i) => piece(cx, cy, z, 220, 220, `mesiac-${i}`, { dx, shape: 'circle', edge: '#1E2433', depth: 20, mat: 'black', name: 'Mesiac' })),
  ),
  wallArt({ id: 'obraz-planik', label: 'Architektonický plán (modrotlač)', size: '700 × 500', color: '#1F4E79' }, (cx, cy, z) => [
    piece(cx, cy, z, 700, 500, 'planik', { frame: BLACK, depth: 20, mat: 'black', name: 'Plán' }),
  ]),
  wallArt({ id: 'obraz-citrony', label: 'Citróny – plagát do kuchyne', size: '400 × 500', color: '#F2C230' }, (cx, cy, z) => [
    piece(cx, cy, z, 400, 500, 'citrony', { frame: WHITE, passe: 30, depth: 20, mat: 'white-gloss', name: 'Plagát' }),
  ]),
  wallArt({ id: 'zrkadlo', label: 'Zrkadlo v zlatom ráme', size: '700 × 900', color: '#D8DADC' }, (cx, cy, z) => [
    piece(cx, cy, z, 700, 900, 'zrkadlo', { frame: GOLD, mirror: true, depth: 25, mat: 'gold', name: 'Zrkadlo' }),
  ]),
  wallArt({ id: 'zrkadlo-okruhle', label: 'Okrúhle zrkadlo (drevený rám)', size: 'Ø 700', color: '#C4C7C9' }, (cx, cy, z) => [
    piece(cx, cy, z, 700, 700, 'zrkadlo', { shape: 'circle', frame: { color: '#C49A62', width: 35 }, mirror: true, depth: 25, mat: 'oak', name: 'Zrkadlo' }),
  ]),
  wallArt({ id: 'hodiny', label: 'Nástenné hodiny', size: 'Ø 350', color: '#F4F4F1' }, (cx, cy, z) => [
    piece(cx, cy, z, 350, 350, 'hodiny', { shape: 'circle', frame: { color: '#1C1C1E', width: 14 }, depth: 40, mat: 'white-gloss', name: 'Hodiny' }),
  ]),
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

/** Východisková výzdoba obývačky; platí, kým si používateľ doplnky sám neupraví. */
export const DEFAULT_DECOR: { uid: string; type: string; x: number; y: number; z: number; rot: number }[] = [
  { uid: 'v-lampion', type: 'lampion', x: 6266, y: 7384, z: 1560, rot: 0 }, // vývod svietidla nad stolom
  { uid: 'v-ovocie', type: 'ovocie', x: 6180, y: 7420, z: 760, rot: 20 },
  { uid: 'v-vaza', type: 'vaza', x: 6430, y: 7190, z: 760, rot: 0 },
  { uid: 'v-doska', type: 'doska-noze', x: 6130, y: 5500, z: 912, rot: 0 },
  { uid: 'v-dzban', type: 'dzban', x: 6620, y: 5480, z: 912, rot: 0 },
  { uid: 'v-nacinie', type: 'nacinie', x: 8230, y: 6420, z: 912, rot: 0 },
  { uid: 'v-bylinky', type: 'bylinky', x: 8200, y: 5760, z: 912, rot: 90 },
  { uid: 'v-knihy', type: 'knihy', x: 8180, y: 8086, z: 1525, rot: 0 },
  { uid: 'v-misky', type: 'misky', x: 7900, y: 8086, z: 1525, rot: 0 },
  { uid: 'v-potos', type: 'potos', x: 8130, y: 8086, z: 2125, rot: 0 },
  { uid: 'v-vaza-regal', type: 'dzban', x: 8060, y: 8086, z: 925, rot: 0 },
  { uid: 'v-stolik', type: 'knihy-stolik', x: 6540, y: 9680, z: 400, rot: 25 },
  { uid: 'v-vankuse', type: 'vankuse', x: 5485, y: 9690, z: 430, rot: 0 }, // pri operadle gauča
  { uid: 'v-fikus', type: 'fikus', x: 6480, y: 10440, z: 0, rot: 0 },
];
