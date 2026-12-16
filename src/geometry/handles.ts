import type { Fixture, FixturePart, MaterialId } from '../types/model';
import type { Handle } from '../../data/catalog/uchytky';

/** materiály čiel, na ktoré sa dáva úchytka (vnútro skriniek, koše a spotrebiče nie) */
const FRONT_MATS: MaterialId[] = ['hickory', 'grey-gloss', 'ceramic-red'];
const BAR = 12; // prierez tyčovej úchytky
const STANDOFF = 30; // odsadenie od čela

type Dir = 'x+' | 'x-' | 'y+' | 'y-';
const towardOf = (p: FixturePart): Dir | undefined => p.swing?.toward ?? p.slide?.toward ?? p.tilt?.toward;
const thick = (p: FixturePart, t: Dir) => (t[0] === 'x' ? p.w : p.d);

export type HandlePart = { host: number; part: FixturePart };

/**
 * Úchytky pre čelá kusu nábytku. Vracia diely v súradniciach bytu; pri dvierkach (swing) `host`
 * je index dvierok (kreslia sa spolu s nimi), pri zásuvkách a sklápacích dvierkach diel
 * dostane rovnaký pohyb (`slide` / `tilt`) ako čelo.
 */
export function handlesFor(f: Fixture, h: Handle): HandlePart[] {
  const out: HandlePart[] = [];
  // čelo pohyblivej skupiny = najvzdialenejší tenký diel v smere otvárania
  const groups = new Map<string, number>();
  f.parts.forEach((p, i) => {
    const t = towardOf(p);
    if (!t || p.arc || !FRONT_MATS.includes(p.mat) || thick(p, t) > 25) return;
    const along = t[0] === 'x' ? p.d : p.w;
    if (along < 100 || p.h < 100) return;
    const key = p.swing ? `s${i}` : `${p.slide?.door ?? p.tilt?.door}`;
    const prev = groups.get(key);
    const face = (q: FixturePart) => (t === 'x+' ? q.x + q.w : t === 'x-' ? -q.x : t === 'y+' ? q.y + q.d : -q.y);
    if (prev === undefined || face(p) > face(f.parts[prev])) groups.set(key, i);
  });
  for (const i of groups.values()) {
    const p = f.parts[i];
    const t = towardOf(p)!;
    const alongX = t[0] === 'y';
    const a0 = alongX ? p.x : p.y;
    const len = alongX ? p.w : p.d;
    const outer = t === 'x+' ? p.x + p.w : t === 'x-' ? p.x : t === 'y+' ? p.y + p.d : p.y;
    const top = p.z + p.h;
    const upper = p.z >= 1300; // horné skrinky a nadstavce: úchytka dole
    const box = (s0: number, sl: number, z: number, hz: number, depth: number): FixturePart => {
      const n0 = t.endsWith('+') ? outer : outer - depth;
      const part: FixturePart = alongX
        ? { x: a0 + s0, y: n0, w: sl, d: depth, z, h: hz, mat: 'chrome', noDims: true }
        : { x: n0, y: a0 + s0, w: depth, d: sl, z, h: hz, mat: 'chrome', noDims: true };
      if (p.slide) part.slide = p.slide;
      if (p.tilt) part.tilt = p.tilt;
      return part;
    };
    if (h.tvar === 'edge') {
      // profil po celej šírke na hornej (dolnej pri horných skrinkách) hrane čela
      out.push({ host: i, part: box(2, len - 4, upper ? p.z : top - 25, 25, 12) });
      continue;
    }
    if (p.swing) {
      // pri voľnej hrane (oproti pántom), zvislo
      const free = p.swing.hinge === 'start' ? len - 50 : 50;
      const L = Math.min(h.tvar === 'knob' ? 30 : h.dlzka, p.h - 120);
      const z0 = upper ? p.z + 60 : p.h > 1000 ? Math.min(Math.max(1000 - L / 2, p.z + 60), top - 60 - L) : top - 60 - L;
      const w = h.tvar === 'knob' ? 30 : BAR;
      out.push({ host: i, part: box(free - w / 2, w, z0, L, h.tvar === 'knob' ? 25 : STANDOFF) });
    } else {
      // zásuvky a sklápacie dvierka: vodorovne v strede pri hornej hrane
      const L = Math.min(h.tvar === 'knob' ? 30 : h.dlzka, len - 80);
      const hz = h.tvar === 'knob' ? 30 : BAR;
      out.push({ host: i, part: box((len - L) / 2, L, top - 45 - hz, hz, h.tvar === 'knob' ? 25 : STANDOFF) });
    }
  }
  return out;
}
