import { describe, expect, it } from 'vitest';
import { byt3kk } from '../data/building/byt-3kk';
import { KITCHEN } from '../data/building/zariadenie-nove';
import { frontAngle, frontKey, frontLeaf, frontPoints, moverKey, pivotBox, slideOffset, tiltOpenBox } from '../src/geometry/fronts';
import { wallLength, wallPieceOutline } from '../src/geometry/walls';
import { pointInPolygon } from '../src/geometry/walk';
import { isVisibleIn, type FixturePart, type Point } from '../src/types/model';

/*
 * Otváranie v kuchyni, obývačke, na chodbe a v kúpeľni – rovnaké kontroly ako v spálni:
 *  - dvierka pri otváraní (po 1/24 uhla) nenarazia do steny ani do iného nábytku,
 *  - šuplíky a výsuvy pri vysúvaní nenarazia (ani do vlastného korpusu),
 *  - pri pántoch je voľno na vysunutie hrany (skryté závesy, ±T = hrúbka dvierok),
 *  - všetko otvorené naraz sa navzájom nedotýka,
 *  - otvára sa do miestnosti, čelá nesiahajú na podlahu.
 */
/** kus → miestnosť, do ktorej sa otvára */
const ROOM_OF: Record<string, string> = {
  'n-kuchyna-linka': 'r-obyvacka',
  'n-kuchyna-horne': 'r-obyvacka',
  'n-kuchyna-vysoka': 'r-obyvacka',
  'n-tv-skrinka': 'r-obyvacka',
  'n-skrina-predsien': 'r-predsien-nova',
  'n-kupelna-skrina': 'r-kupelna',
  'n-kupelna-umyvadlo': 'r-kupelna',
  'n-wc-skrinka': 'r-wc',
};
const PIECES = Object.keys(ROOM_OF);
const T = 20;
const fixtures = byt3kk.fixtures!.filter((f) => f.states.includes('new'));
const mine = fixtures.filter((f) => PIECES.includes(f.id));
const swings = mine.flatMap((f) => f.parts.flatMap((p) => (p.swing ? [{ f, p, l: frontLeaf(p)!, key: frontKey(f.id, frontLeaf(p)!) }] : [])));
const slides = mine.flatMap((f) => f.parts.flatMap((p) => (p.slide ? [{ f, p, key: moverKey(f.id, p)! }] : [])));
const pivots = mine.flatMap((f) => f.parts.flatMap((p) => (p.pivot ? [{ f, p, key: moverKey(f.id, p)! }] : [])));
const tilts = mine.flatMap((f) => f.parts.flatMap((p) => (p.tilt ? [{ f, p, key: moverKey(f.id, p)! }] : [])));
const walls = byt3kk.walls.filter((w) => isVisibleIn(w.status, 'new')).map((w) => ({ id: w.id, o: wallPieceOutline(w, 0, wallLength(w)) }));
// textil a svetlo sú drobnosti; stoličky sa dajú odsunúť, ale aj tak ich kontrolujeme (stoja podľa výkresu)
const obstacles = fixtures
  .filter((f) => f.kind !== 'textile' && f.kind !== 'light')
  .flatMap((f) => f.parts.map((p, i) => ({ id: `${f.id}#${i}`, fid: f.id, p, key: moverKey(f.id, p) })));
const roomOf = (fid: string) => byt3kk.rooms.find((r) => r.id === ROOM_OF[fid])!;

const overlap = (a: FixturePart, b: FixturePart, tol = 0.5) => {
  const o = (a0: number, a1: number, b0: number, b1: number) => Math.min(a1, b1) - Math.max(a0, b0) > tol;
  return o(a.x, a.x + a.w, b.x, b.x + b.w) && o(a.y, a.y + a.d, b.y, b.y + b.d) && o(a.z, a.z + a.h, b.z, b.z + b.h);
};
const inside = (q: Point, b: FixturePart) => q.x > b.x + 1 && q.x < b.x + b.w - 1 && q.y > b.y + 1 && q.y < b.y + b.d - 1;
const moved = (p: FixturePart, t: number): FixturePart => {
  const o = slideOffset(p, t);
  return { ...p, x: p.x + o.x, y: p.y + o.y };
};
const boxWall = (b: FixturePart) => {
  const pts = [
    { x: b.x + 1, y: b.y + 1 },
    { x: b.x + b.w - 1, y: b.y + 1 },
    { x: b.x + 1, y: b.y + b.d - 1 },
    { x: b.x + b.w - 1, y: b.y + b.d - 1 },
    { x: b.x + b.w / 2, y: b.y + b.d / 2 },
  ];
  return walls.filter((w) => pts.some((q) => pointInPolygon(q, w.o))).map((w) => w.id);
};
/** Obdĺžnik krídla otvoreného o 90°. */
function openBox(l: NonNullable<ReturnType<typeof frontLeaf>>, p: FixturePart): FixturePart {
  const angle = frontAngle(l, 1);
  const d = { x: Math.round(Math.cos(angle)), y: Math.round(Math.sin(angle)) };
  const nrm = { x: d.y * l.side, y: -d.x * l.side };
  const a = l.hinge;
  const b = { x: a.x + d.x * l.width + nrm.x * l.thickness, y: a.y + d.y * l.width + nrm.y * l.thickness };
  return { ...p, x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(b.x - a.x), d: Math.abs(b.y - a.y) };
}

describe('otváranie v kuchyni, obývačke, na chodbe a v kúpeľni', () => {
  it('čo sa otvára: 5 horných skriniek, vysoká skriňa 5 (chladnička + 4 skrinky), 4 dvierka TV skrinky, 5 zásuviek, rohová skrinka (dvierka k drezu + výsuv), oblé dvierka a výsuv drezu', () => {
    const count = (id: string, list: { f: { id: string }; key: string }[]) => new Set(list.filter((x) => x.f.id === id).map((x) => x.key)).size;
    expect(count('n-kuchyna-horne', swings)).toBe(5);
    // chladnička, skrinka pod rúrou, nad mikrovlnkou a 2 horné nad chladničkou / rúrou
    expect(count('n-kuchyna-vysoka', swings)).toBe(5);
    expect(count('n-tv-skrinka', swings)).toBe(4);
    // modul 550: 3 zásuvky, modul 800 pod varnou doskou: 2 zásuvky (horné čelo je slepé – za ním telo odsávania),
    // výsuv drezu, zadné koše zo slepého rohu; polkruhové police sa otáčajú
    expect(count('n-kuchyna-linka', slides)).toBe(7);
    expect(count('n-kuchyna-linka', pivots)).toBe(1);
    // rohová skrinka pri dreze: jedno krídlo (3 čelá) s pántmi pri rohu, otvára sa do boku k drezu
    const corner = swings.filter((x) => x.f.id === 'n-kuchyna-linka');
    expect(new Set(corner.map((x) => x.key)).size).toBe(1);
    for (const { l } of corner) {
      expect(l.hinge.y).toBe(KITCHEN.wallS + KITCHEN.depth + 3);
      expect(Math.round(Math.cos(l.open))).toBe(-1);
    }
    // oblé dvierka: rohová skrinka linky R 450, vysoká skriňa R 200 (dole a hore), modul skrine na chodbe R 450 (dole a hore)
    expect(new Set(mine.flatMap((f) => f.parts.filter((p) => p.arc).map((p) => moverKey(f.id, p)))).size).toBe(5);
  });

  it('chodba: 6 dvierok (720, 780, 780 – dolné a horné), oblý modul 450 je pevný; kúpeľňa: dvierka + 3 výsuvy', () => {
    const count = (id: string, list: { f: { id: string }; key: string }[]) => new Set(list.filter((x) => x.f.id === id).map((x) => x.key)).size;
    expect(count('n-skrina-predsien', swings)).toBe(6);
    expect(count('n-kupelna-skrina', swings)).toBe(1);
    expect(count('n-kupelna-skrina', slides)).toBe(1);
    expect(count('n-kupelna-umyvadlo', slides)).toBe(2);
    // WC: skrinka pod umývadielkom – dvojkrídlové dvierka
    expect(count('n-wc-skrinka', swings)).toBe(2);
  });

  it('dvierka aj šuplíky sa otvárajú do svojej miestnosti', () => {
    for (const { f, key, l } of swings) {
      const tip = { x: l.hinge.x + Math.cos(l.open) * l.width * 0.9, y: l.hinge.y + Math.sin(l.open) * l.width * 0.9 };
      expect(pointInPolygon(tip, roomOf(f.id).outline), key).toBe(true);
    }
    for (const { f, key, p } of slides) {
      const m = moved(p, 1);
      expect(pointInPolygon({ x: m.x + m.w / 2, y: m.y + m.d / 2 }, roomOf(f.id).outline), key).toBe(true);
    }
  });

  it.each(swings.map((x, i) => [`${x.key}#${i}`, x] as const))('%s: dvierka pri otváraní nenarazia', (_id, { f, p, l, key }) => {
    const hits = new Set<string>();
    for (let k = 1; k <= 24; k++)
      for (const q of frontPoints(l, frontAngle(l, k / 24))) {
        for (const o of obstacles) {
          if (o.fid === f.id && o.key === key) continue;
          if (o.fid === f.id && o.key) continue; // iné čelá tej istej skrine – kontroluje test „všetko naraz“
          if (o.p.z >= p.z + p.h || o.p.z + o.p.h <= p.z) continue;
          if (inside(q, o.p)) hits.add(o.id);
        }
        for (const w of walls) if (pointInPolygon(q, w.o)) hits.add(w.id);
      }
    expect([...hits]).toEqual([]);
  });

  it.each([...new Set(slides.map((s) => s.key))])('%s: šuplík pri vysúvaní nenarazí (stena, nábytok, vlastný korpus)', (key) => {
    const parts = slides.filter((s) => s.key === key);
    const hits = new Set<string>();
    for (let k = 0; k <= 8; k++)
      for (const { p } of parts) {
        const m = moved(p, k / 8);
        for (const o of obstacles) if (!o.key && overlap(m, o.p)) hits.add(o.id);
        for (const w of boxWall(m)) hits.add(w);
      }
    expect([...hits]).toEqual([]);
  });

  it('oblé dvierka rohovej skrinky R 450: pri otvorení o 100° sa nedotknú stien ani iného nábytku', () => {
    const arcs = mine.flatMap((f) => f.parts.filter((p) => p.arc).map((p) => ({ f, p })));
    const hits = new Set<string>();
    for (const { f, p } of arcs) {
      const a = p.arc!;
      for (let k = 1; k <= 10; k++) {
        const rot = ((a.angle * Math.PI) / 180) * (k / 10);
        for (let i = 0; i <= 12; i++) {
          const ang = a.from + ((a.to - a.from) * i) / 12;
          const x = a.cx + a.r * Math.cos(ang) - a.hx;
          const y = a.cy + a.r * Math.sin(ang) - a.hy;
          const q = { x: a.hx + x * Math.cos(rot) - y * Math.sin(rot), y: a.hy + x * Math.sin(rot) + y * Math.cos(rot) };
          if (Math.hypot(q.x - a.hx, q.y - a.hy) < 30) continue; // pri pánte
          const b: FixturePart = { ...p, x: q.x - 5, y: q.y - 5, w: 10, d: 10 };
          for (const o of obstacles) if (o.fid !== f.id && !o.key && overlap(b, o.p)) hits.add(o.id);
          for (const w of boxWall(b)) hits.add(w);
        }
      }
    }
    expect([...hits]).toEqual([]);
  });

  it('umývačka: sklápacie dvierka (čelo s dekorom + nerezové vnútro) ležia otvorené vodorovne pred linkou a nikam nenarazia', () => {
    expect(new Set(tilts.map((t) => t.key))).toEqual(new Set(['n-kuchyna-linka@umyvacka']));
    const front = tilts.find((t) => t.p.mat === 'hickory')!.p;
    const open = tiltOpenBox(front);
    expect([open.y, open.y + open.d]).toEqual([front.tilt!.at, front.tilt!.at + front.h]);
    expect([open.z, open.z + open.h]).toEqual([front.tilt!.z - front.d, front.tilt!.z]);
    const hits = new Set<string>();
    for (const { p } of tilts) {
      const b = tiltOpenBox(p);
      // stolička pri stole je voľne posuvná – otvorené dvierka siahajú ~70 mm pod jej sedák, pred otvorením sa odsunie
      for (const o of obstacles) if (!o.key && !o.fid.startsWith('n-stolicka-') && overlap(b, o.p)) hits.add(o.id);
      for (const w of boxWall(b)) hits.add(w);
    }
    expect([...hits]).toEqual([]);
  });

  it('pri pántoch je voľno na vysunutie hrany (stena, iný nábytok)', () => {
    const hits: string[] = [];
    for (const { f, p, l, key } of swings) {
      const dir = { x: Math.round(Math.cos(l.closed)), y: Math.round(Math.sin(l.closed)) };
      const out = { x: Math.round(Math.cos(l.open)), y: Math.round(Math.sin(l.open)) };
      const a = { x: l.hinge.x - dir.x * T, y: l.hinge.y - dir.y * T };
      const b = { x: l.hinge.x + out.x * T, y: l.hinge.y + out.y * T };
      const z: FixturePart = { ...p, x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(b.x - a.x) || T, d: Math.abs(b.y - a.y) || T };
      for (const o of obstacles) {
        if (o.fid === f.id && !o.p.swing) continue; // vlastný korpus je za lícom
        if (o.fid === f.id && o.key === key) continue;
        if (overlap(z, o.p)) hits.push(`${key} × ${o.id}`);
      }
      for (const w of boxWall(z)) hits.push(`${key} × ${w}`);
    }
    expect([...new Set(hits)]).toEqual([]);
  });

  it('rohová skrinka (karusel ako UTRUSTA): oválne police sa vysunú von a otočia o 90°, zadné koše zo slepého rohu prídu do otvoru', () => {
    const shelves = pivots.filter((x) => x.key === 'n-kuchyna-linka@roh-karusel');
    const rear = slides.filter((x) => x.key === 'n-kuchyna-linka@roh-zadne' && x.p.mat === 'chrome' && x.p.h === 4);
    expect(shelves.length).toBe(2);
    expect(rear.length).toBe(2);
    const plane = KITCHEN.wallE - KITCHEN.depth;
    const corner = KITCHEN.wallS + KITCHEN.depth; // začiatok modulu 550 (koniec slepého rohu)
    for (const { p } of shelves) {
      expect(p.x).toBeGreaterThanOrEqual(plane + 20); // zatvorená je za dvierkami, medzi bokmi modulu
      expect(p.y).toBeGreaterThanOrEqual(corner + 18);
      expect(p.y + p.d).toBeLessThanOrEqual(corner + 550 - 18);
      // v polovici pohybu je celá vonku (otáča sa až mimo korpusu)
      const half = pivotBox(p, 0.5);
      expect(half.x + half.w).toBeLessThanOrEqual(plane);
      const m = pivotBox(p, 1);
      expect(m.x + m.w).toBeLessThanOrEqual(plane);
      expect(m.d).toBeGreaterThan(m.w); // otočená pozdĺž linky
      expect(m.y).toBeGreaterThan(corner + 20); // mimo otvorených dvierok pri dreze
    }
    for (const { p } of rear) {
      expect(p.y + p.d).toBeLessThanOrEqual(corner); // zatvorený je v slepom rohu
      const m = moved(p, 1);
      expect(m.y).toBeGreaterThanOrEqual(corner); // otvorený je v otvore modulu
      for (const f of shelves) expect(overlap(m, pivotBox(f.p, 1))).toBe(false);
    }
  });

  it('všetko otvorené naraz sa nedotýka – okrem vnútorného rohu linky (výsuv drezu × rohová skrinka)', () => {
    const open = [
      ...swings.map(({ key, l, p }) => ({ key, box: openBox(l, p) })),
      ...slides.map(({ key, p }) => ({ key, box: moved(p, 1) })),
      ...tilts.map(({ key, p }) => ({ key, box: tiltOpenBox(p) })),
      ...pivots.map(({ key, p }) => ({ key, box: pivotBox(p, 1) })),
    ];
    const hits = new Set<string>();
    for (const a of open) for (const b of open) if (a.key !== b.key && overlap(a.box, b.box)) hits.add([a.key, b.key].sort().join(' × '));
    // linka do L: výsuv drezu (južná linka) a rohová skrinka (východná linka) sa otvárajú do toho istého rohu –
    // dvierka sa otáčajú k drezu a police karuselu sa otočia pred skrinku, takže naraz s výsuvom drezu sa nedajú
    // otvoriť (zatvorené čelá nezavadzajú)
    // otvorený karusel stojí aj pred zásuvkami pod varnou doskou
    expect([...hits].sort()).toEqual([
      'n-kuchyna-linka@drez-vysuv × n-kuchyna-linka@roh-dvierka',
      'n-kuchyna-linka@drez-vysuv × n-kuchyna-linka@roh-karusel',
      'n-kuchyna-linka@modul 800 pod varnou doskou-0 × n-kuchyna-linka@roh-karusel',
      'n-kuchyna-linka@modul 800 pod varnou doskou-1 × n-kuchyna-linka@roh-karusel',
    ]);
  });

  it('čelá nesiahajú na podlahu (≥ 5 mm) – spodné čelá linky sú nad soklom', () => {
    const low = [...swings, ...slides].filter(({ p }) => p.z < 5 && (p.mat !== 'white-matte'));
    expect(low.map((x) => x.key)).toEqual([]);
  });
});
