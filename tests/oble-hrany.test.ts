import { describe, expect, it } from 'vitest';
import { byt3kk } from '../data/building/byt-3kk';
import { auditFurniture } from '../src/geometry/audit';
import { arcCenter, cornerRadius, isRounded, roundedOutline, roundedPath } from '../src/geometry/rounded';
import { wallPieceOutline, wallLength } from '../src/geometry/walls';
import { polygonAreaM2 } from '../src/geometry/area';
import { pointInPolygon } from '../src/geometry/walk';
import type { Corner, FixturePart } from '../src/types/model';
import { isVisibleIn } from '../src/types/model';

/*
 * Oblé hrany nábytku podľa kót „R“ vo výkresoch interiéru (M 1:30):
 * skriňa v predsieni R 450, vysoká kuchynská skriňa R 200, linka R 450 a R 90,
 * regál so stĺpikmi R 115 (polkruhový koniec).
 */
const EXPECTED: { fixture: string; corner: Corner; r: number; mat: string }[] = [
  { fixture: 'n-skrina-predsien', corner: 'sw', r: 450, mat: 'hickory' },
  { fixture: 'n-kuchyna-vysoka', corner: 'ne', r: 200, mat: 'hickory' },
  { fixture: 'n-kuchyna-linka', corner: 'nw', r: 450, mat: 'travertine' },
  // oválne police výsuvného karuselu v rohovej skrinke (R = polovica šírky 440)
  ...(['sw', 'se', 'ne', 'nw'] as Corner[]).map((corner) => ({ fixture: 'n-kuchyna-linka', corner, r: 220, mat: 'grey-gloss' })),
  { fixture: 'n-kuchyna-police', corner: 'nw', r: 90, mat: 'travertine' },
  { fixture: 'n-regal-stlpiky', corner: 'sw', r: 115, mat: 'hickory' },
  { fixture: 'n-regal-stlpiky', corner: 'nw', r: 115, mat: 'hickory' },
  // okrúhly stôl Ø 1000 a okrúhla stolička v spálni (Ø 450) z pôdorysu zariadenia
  ...(['sw', 'se', 'ne', 'nw'] as Corner[]).map((corner) => ({ fixture: 'n-spalna-stolicka', corner, r: 225, mat: 'cashmere' })),
  // jedálenský stôl Arlo Ø 1200 (doska R 600, skosená spodná hrana R 580) a konferenčný stolík Ø 700 (pôdorys zariadenia M 1:50);
  // stoličky Ironica sú hranaté
  ...(['sw', 'se', 'ne', 'nw'] as Corner[]).map((corner) => ({ fixture: 'n-stol', corner, r: 600, mat: 'hickory' })),
  ...(['sw', 'se', 'ne', 'nw'] as Corner[]).map((corner) => ({ fixture: 'n-stol', corner, r: 580, mat: 'hickory' })),
  ...(['sw', 'se', 'ne', 'nw'] as Corner[]).map((corner) => ({ fixture: 'n-konferencny-stolik', corner, r: 350, mat: 'hickory' })),
  // sedací parapet (detail OBYV M 1:30): pri kuchyni oblý predný roh R 400 cez celú hĺbku – korpus aj sedák
  { fixture: 'n-sedaci-parapet', corner: 'se', r: 400, mat: 'hickory' },
  { fixture: 'n-sedaci-parapet', corner: 'se', r: 400, mat: 'cashmere' },
];

const fixtures = byt3kk.fixtures ?? [];
const roundedParts = fixtures.flatMap((f) => f.parts.filter(isRounded).map((p) => ({ f, p })));
const CORNERS: Corner[] = ['sw', 'se', 'ne', 'nw'];
const cornerPoint = (p: FixturePart, c: Corner) => ({
  x: c === 'sw' || c === 'nw' ? p.x : p.x + p.w,
  y: c === 'sw' || c === 'se' ? p.y : p.y + p.d,
});
const wallBoxes = byt3kk.walls
  .filter((w) => isVisibleIn(w.status, 'new'))
  .map((w) => {
    const o = wallPieceOutline(w, 0, wallLength(w));
    const xs = o.map((q) => q.x);
    const ys = o.map((q) => q.y);
    return { id: w.id, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
  });

describe('oblé hrany podľa výkresov', () => {
  it.each(EXPECTED)('$fixture: roh $corner má R $r', ({ fixture, corner, r, mat }) => {
    const parts = fixtures.find((f) => f.id === fixture)?.parts.filter((p) => p.mat === mat) ?? [];
    expect(parts.some((p) => cornerRadius(p, corner) === r)).toBe(true);
  });

  it('žiadny iný nábytok nemá oblé rohy, ktoré nie sú vo výkresoch', () => {
    const ids = new Set(EXPECTED.map((e) => e.fixture));
    // ilustračný obsah skríň, robotický vysávač a kupované stoličky nie sú nábytok z výkresov
    expect(roundedParts.filter(({ f }) => !ids.has(f.id) && f.id !== 'n-predsien-obsah' && f.id !== 'n-vysavac' && !/^n-stolicka-\d+$/.test(f.id)).map(({ f }) => f.id)).toEqual([]);
  });

  it('polomer sa zmestí: susedné oblúky na jednej strane sa neprekrývajú', () => {
    for (const { f, p } of roundedParts) {
      const r = (c: Corner) => p.r?.[c] ?? 0;
      expect(r('sw') + r('se'), f.id).toBeLessThanOrEqual(p.w);
      expect(r('nw') + r('ne'), f.id).toBeLessThanOrEqual(p.w);
      expect(r('sw') + r('nw'), f.id).toBeLessThanOrEqual(p.d);
      expect(r('se') + r('ne'), f.id).toBeLessThanOrEqual(p.d);
      for (const c of CORNERS) expect(cornerRadius(p, c), `${f.id} ${c}`).toBe(r(c));
    }
  });

  it('oblý roh je voľný – nie je pri stene a leží v miestnosti', () => {
    for (const { f, p } of roundedParts) {
      for (const c of CORNERS.filter((c) => cornerRadius(p, c) > 0)) {
        const q = cornerPoint(p, c);
        const near = wallBoxes.filter((b) => q.x > b.x0 - 5 && q.x < b.x1 + 5 && q.y > b.y0 - 5 && q.y < b.y1 + 5);
        expect(near.map((b) => b.id), `${f.id} ${c}`).toEqual([]);
        expect(byt3kk.rooms.some((room) => room.states.includes('new') && pointInPolygon(q, room.outline)), `${f.id} ${c}`).toBe(true);
      }
    }
  });

  it('diely nad sebou majú sústredné oblúky (sokel, korpus, doska, nadstavec)', () => {
    for (const f of fixtures) {
      const rp = f.parts.filter(isRounded);
      for (const a of rp) {
        for (const b of rp) {
          for (const c of CORNERS) {
            if (!cornerRadius(a, c) || !cornerRadius(b, c)) continue;
            // len vrstvy nad sebou (prekryv viac ako polovica väčšieho dielu) – malé okrúhle prvky
            // na doske (zóny varnej dosky, výpusť drezu, batéria) nie sú vrstvy linky
            const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
            const oy = Math.min(a.y + a.d, b.y + b.d) - Math.max(a.y, b.y);
            if (ox < Math.max(a.w, b.w) / 2 || oy < Math.max(a.d, b.d) / 2) continue;
            const ca = arcCenter(a, c);
            const cb = arcCenter(b, c);
            expect(Math.hypot(ca.x - cb.x, ca.y - cb.y), `${f.id} ${c}`).toBeLessThan(0.5);
          }
        }
      }
    }
  });

  it('obrys v 3D má plochu w·d − (4 − π)/4 · ΣR²', () => {
    for (const { f, p } of roundedParts) {
      const cut = CORNERS.reduce((s, c) => s + ((4 - Math.PI) / 4) * cornerRadius(p, c) ** 2, 0);
      const exact = (p.w * p.d - cut) / 1e6;
      expect(Math.abs(polygonAreaM2(roundedOutline(p, 64)) - exact), f.id).toBeLessThan(0.0005);
    }
  });

  it('obrys v 3D aj cesta v pôdoryse sa dotýkajú strán dielu presne v bodoch dotyku oblúka', () => {
    for (const { f, p } of roundedParts) {
      const pts = roundedOutline(p);
      const xs = pts.map((q) => q.x);
      const ys = pts.map((q) => q.y);
      expect([Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)].map((v) => Math.round(v)), f.id).toEqual([
        p.x,
        p.x + p.w,
        p.y,
        p.y + p.d,
      ]);
      const d = roundedPath(p);
      for (const c of CORNERS.filter((c) => cornerRadius(p, c) > 0)) {
        const r = cornerRadius(p, c);
        expect(d, `${f.id} ${c}`).toContain(`A ${r} ${r} 0 0 1`);
      }
    }
  });
});

describe('hrany nábytku', () => {
  it.each(['current', 'new'] as const)('%s: škáry 2–4 mm, zarovnané čelá, žiadne medzery medzi kusmi', (state) => {
    expect(auditFurniture(byt3kk, state).map((f) => `${f.type}: ${f.a} × ${f.b} (${f.detail})`)).toEqual([]);
  });
});
