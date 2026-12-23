/**
 * Pripravené 360° fotky: realistický obraz sa počíta raz vopred (iba pri vývoji, `priprava.ts`)
 * a prehliadač už len ukazuje hotové obrázky z `public/fotky360/`. Fotka patrí k presnému nastaveniu
 * bytu (kľúč z dát), takže sa nikdy neukáže k inému dekoru, nábytku ani svetlu.
 */
import { isVisibleIn, type Building, type Point } from '../../types/model';
import { surfaces as POVRCHY, type Variant } from '../../../data/variants/varianty';
import { doorLeaf, openingsOf } from '../../geometry/walls';
import { collides, distanceToSegment, obstacles, pointInPolygon, roomViewpoint } from '../../geometry/walk';

export type Miesto = { id: string; x: number; y: number; /** výška podlahy (mm) */ podlaha: number; /** miesta, kam sa dá odtiaľto prejsť */ susedia: string[] };
export type Sada = { pripona: string; miesta: Miesto[]; /** kľúč tvaru bytu: pri rovnakom sa dá v týchto fotkách vymeniť dekor */ tvar?: string; /** počet snímok domčeka dookola */ uhly?: number; /** veľkosť obrázkov v bajtoch (doplní sa pri zostavení webu zo súborov) */ velkosti?: Record<string, number> };
export type IndexFotiek = Record<string, Sada>;

export const FOTKY = `${import.meta.env?.BASE_URL ?? '/'}fotky360/`;

/** 6 stien kocky: smer pohľadu a smer nahor (three.js) */
export const STENY: { smer: [number, number, number]; hore: [number, number, number] }[] = [
  { smer: [1, 0, 0], hore: [0, 1, 0] },
  { smer: [-1, 0, 0], hore: [0, 1, 0] },
  { smer: [0, 0, 1], hore: [0, 1, 0] },
  { smer: [0, 0, -1], hore: [0, 1, 0] },
  { smer: [0, 1, 0], hore: [0, 0, 1] },
  { smer: [0, -1, 0], hore: [0, 0, 1] },
];
/** pomer strán a uhol pripraveného pohľadu na domček (širší, než potrebuje bežná obrazovka) */
/** názov súboru snímky domčeka */
export const snimka = (i: number) => `domcek-${String(i).padStart(2, '0')}`;
export const DOMCEK = { pomer: 2.4, uhol: 40 } as const;

/** FNV-1a, 2 × 32 bitov */
function odtlacokTextu(s: string): string {
  let a = 0x811c9dc5, b = 0x1b873593;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193);
    b = Math.imul(b ^ c, 0x85ebca6b);
    b ^= b >>> 13;
  }
  return (a >>> 0).toString(16).padStart(8, '0') + (b >>> 0).toString(16).padStart(8, '0');
}

const zoradene = (o: unknown): unknown =>
  o && typeof o === 'object' && !Array.isArray(o) ? Object.fromEntries(Object.entries(o).sort(([p], [q]) => (p < q ? -1 : 1)).map(([k, v]) => [k, zoradene(v)])) : o;
const zapnute = (o: Record<string, boolean>) => Object.keys(o).filter((k) => o[k]).sort();

/** rozmery na stotinu mm: sínusy vychádzajú v Safari a v Chrome na poslednom mieste inak, kľúč by sa líšil */
const zaokruhli = (_: string, v: unknown) => (typeof v === 'number' ? Math.round(v * 100) / 100 + 0 : v);
const kluceBytu = new WeakMap<Building, string>();
/** kľúč nastavenia; názov variantu naň nemá vplyv, všetko viditeľné áno (aj zmena rozmerov v dátach) */
export function klucNastavenia(byt: Building, n: { viewState: string; scene: string; variant: Variant; kitTile: unknown; doorsClosed: Record<string, boolean>; frontsOpen: Record<string, boolean> }): string {
  let b = kluceBytu.get(byt);
  if (!b) kluceBytu.set(byt, (b = odtlacokTextu(JSON.stringify(byt, zaokruhli))));
  const { surfaces, rooms, parts, electro } = n.variant;
  return odtlacokTextu(JSON.stringify([b, n.viewState, n.scene, zoradene({ surfaces, rooms, parts: parts ?? {}, electro: electro ?? {}, tile: n.kitTile }), zapnute(n.doorsClosed), zapnute(n.frontsOpen)]));
}

/** kľúč všetkého okrem farieb a dekorov (úchytky menia tvar, záclona priehľadnosť) */
export function klucTvaru(byt: Building, n: Parameters<typeof klucNastavenia>[1]): string {
  const surfaces = Object.fromEntries(POVRCHY.filter((s) => s.kind === 'handle' || s.id === 'curtain').map((s) => [s.id, n.variant.surfaces[s.id]])) as Variant['surfaces'];
  return klucNastavenia(byt, { ...n, variant: { id: '', name: '', surfaces, rooms: {} } });
}

/** rozostup miest (mm) a odstup od nábytku a stien */
const ROZOSTUP = 1600;
const ODSTUP = 330;
/** prázdna izba vyzerá odvšadiaľ podobne, stačia redšie miesta */
const ROZOSTUP_IZBY: Record<string, number> = { 'r-izba': 2300 };
/** miesta, bez ktorých by sa nedalo prejsť medzi miestnosťami: oproti dverám do kúpeľne a izby a v rohu predsiene */
const PRECHODY: Record<string, Point[]> = {
  'r-predsien-nova': [{ x: 5560, y: 4100 }, { x: 5276, y: 2600 }, { x: 5376, y: 1250 }],
  'r-kupelna': [{ x: 7000, y: 4160 }],
};
/** od otvoreného krídla dverí ďalej, inak zakryje pol pohľadu */
const ODSTUP_DVERE = 800;

/** miesta na státie: v každej miestnosti východiskový bod a ďalšie rovnomerne po voľnej podlahe */
export function navrhniMiesta(byt: Building): Omit<Miesto, 'susedia'>[] {
  const obs = obstacles(byt, 'new');
  const kridla = byt.walls.flatMap((w) => (isVisibleIn(w.status, 'new') ? openingsOf(w, byt.openings, 'new').flatMap((o) => doorLeaf(w, o) ?? []) : []))
    .map((l) => [l.hinge, { x: l.hinge.x + Math.cos(l.open) * l.width, y: l.hinge.y + Math.sin(l.open) * l.width }] as const);
  const odDveri = (p: Point) => Math.min(ODSTUP_DVERE, ...kridla.map(([a, b]) => distanceToSegment(p, a, b)));
  const out: Omit<Miesto, 'susedia'>[] = [];
  for (const r of byt.rooms) {
    if (r.outdoor || !r.states.includes('new')) continue;
    const vybrane: Point[] = [roomViewpoint(r, obs).position];
    const volne: Point[] = [];
    // aj od okien a dverí: vo výklenku okna by bolo vidno len sklo
    const priKraji = (p: Point) => r.outline.some((a, i) => distanceToSegment(p, a, r.outline[(i + 1) % r.outline.length]) < ODSTUP);
    const [xs, ys] = [r.outline.map((p) => p.x), r.outline.map((p) => p.y)];
    for (let x = Math.min(...xs) + 100; x < Math.max(...xs); x += 100)
      for (let y = Math.min(...ys) + 100; y < Math.max(...ys); y += 100) if (pointInPolygon({ x, y }, r.outline) && !priKraji({ x, y }) && !collides({ x, y }, obs, ODSTUP)) volne.push({ x, y });
    // východisko tesne pri krídle dverí: posunúť na najbližšie voľné miesto (v úzkej chodbe aspoň čo najďalej od krídel)
    if (odDveri(vybrane[0]) < ODSTUP_DVERE && volne.length) {
      const naj = Math.max(...volne.map(odDveri)), od = vybrane[0];
      const dost = volne.filter((p) => odDveri(p) >= naj - 1);
      vybrane[0] = dost.reduce((a, b) => (Math.hypot(b.x - od.x, b.y - od.y) < Math.hypot(a.x - od.x, a.y - od.y) ? b : a));
    }
    vybrane.push(...(PRECHODY[r.id] ?? []));
    const k = (p: Point) => Math.min(...vybrane.map((q) => Math.hypot(p.x - q.x, p.y - q.y)));
    for (;;) {
      let naj: Point | null = null, d = ROZOSTUP_IZBY[r.id] ?? ROZOSTUP;
      for (const p of volne) if (k(p) > d && odDveri(p) > ODSTUP) [naj, d] = [p, k(p)];
      if (!naj) break;
      vybrane.push(naj);
    }
    vybrane.forEach((p, i) => out.push({ id: `${r.id.replace(/^r-/, '')}-${i + 1}`, x: p.x, y: p.y, podlaha: r.floorLevel ?? 0 }));
  }
  return out;
}

/** sused v smere chôdze (rad v pôdoryse) alebo null */
export function dalsieMiesto(miesta: Miesto[], z: Miesto, smer: number): Miesto | null {
  let naj: Miesto | null = null, skore = Infinity;
  for (const m of miesta) {
    if (!z.susedia.includes(m.id)) continue;
    const u = Math.atan2(m.y - z.y, m.x - z.x) - smer;
    const uhol = Math.abs(Math.atan2(Math.sin(u), Math.cos(u)));
    if (uhol > 1.2) continue;
    const s = Math.hypot(m.x - z.x, m.y - z.y) * (1 + 1.5 * uhol);
    if (s < skore) [naj, skore] = [m, s];
  }
  return naj;
}

export const najblizsie = (miesta: Miesto[], p: Point): Miesto => miesta.reduce((a, b) => (Math.hypot(b.x - p.x, b.y - p.y) < Math.hypot(a.x - p.x, a.y - p.y) ? b : a));
