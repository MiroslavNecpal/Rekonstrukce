import { describe, expect, it } from 'vitest';
import { byt3kk } from '../data/building/byt-3kk';
import { ARLO_EXT, CHAIR_MODELS, clampDining, DINING_DEFAULT, tableLength, diningFixtures, isDiningId } from '../data/building/zariadenie-nove';
import { IRONICA_DECORS, KRYLBO_DECORS, NORMA_DECORS } from '../data/catalog/jedalen';
import { surfaces } from '../data/variants/varianty';
import { tableFits, withDining } from '../src/geometry/dining';
import { auditScene } from '../src/geometry/audit';

describe('jedálenský kút – stôl Arlo a stoličky Ironica', () => {
  it('predvolený kút je v dátach bytu a withDining ho nemení', () => {
    for (const f of diningFixtures(DINING_DEFAULT)) expect(byt3kk.fixtures!.find((x) => x.id === f.id)).toEqual(f);
    expect(withDining(byt3kk, DINING_DEFAULT).fixtures).toEqual(byt3kk.fixtures);
  });

  it('stôl Arlo: výška 760, priemer podľa voľby', () => {
    const t = diningFixtures({ ...DINING_DEFAULT, d: 1400 })[0];
    expect(Math.max(...t.parts.map((p) => p.z + p.h))).toBe(760);
    expect(t.parts[0].w).toBe(1400);
  });

  it('počet stoličiek podľa voľby (0–8) a každá natočená predkom k stredu stola', () => {
    for (const n of [0, 1, 3, 4, 6, 8]) {
      const chairs = diningFixtures({ ...DINING_DEFAULT, chairs: n }).filter((f) => f.id !== 'n-stol');
      expect(chairs).toHaveLength(n);
      for (const c of chairs) {
        expect(isDiningId(c.id)).toBe(true);
        // predok stoličky (+y) po natočení o yaw smeruje k stredu stola
        const t = (c.yaw!.deg * Math.PI) / 180;
        const front = { x: -Math.sin(t), y: Math.cos(t) };
        const toCenter = { x: DINING_DEFAULT.cx - c.yaw!.x, y: DINING_DEFAULT.cy - c.yaw!.y };
        const len = Math.hypot(toCenter.x, toCenter.y);
        expect(front.x * (toCenter.x / len) + front.y * (toCenter.y / len)).toBeGreaterThan(0.999);
      }
    }
  });

  it('voľby mimo rozsahu sa orežú', () => {
    expect(clampDining({ chairs: 99, d: 1111, cx: Number.NaN })).toEqual({ ...DINING_DEFAULT, chairs: 8 });
    expect(clampDining({ chairs: -3 }).chairs).toBe(0);
  });

  it('predvolený stôl so stoličkami do ničoho neprerastá (každý model stoličiek) a stôl je celý v miestnosti', () => {
    const ids = (s: string) => isDiningId(s.split('#')[0]);
    for (const { value } of CHAIR_MODELS) {
      const b = withDining(byt3kk, { ...DINING_DEFAULT, chair: value });
      expect(auditScene(b, 'new').filter((f) => f.type === 'prerastanie' && (ids(f.a) || ids(f.b))), value).toEqual([]);
    }
    const room = byt3kk.rooms.find((r) => r.states.includes('new') && r.outline.length && tableFits(byt3kk, DINING_DEFAULT, r.id));
    expect(room).toBeTruthy();
  }, 60_000);

  it('stoličky: na výber všetkých 41 farieb Ironica (buk aj dub)', () => {
    expect(IRONICA_DECORS).toHaveLength(41);
    expect(surfaces.find((s) => s.id === 'livChairs')!.allowed()).toEqual(IRONICA_DECORS.map((d) => d.id));
  });

  it('stoličky Norma (7 poťahov Lux) a Krylbo (3 farby) s vlastnou farbou a odkazom na výrobcu', () => {
    expect(NORMA_DECORS).toHaveLength(7);
    expect(KRYLBO_DECORS).toHaveLength(3);
    expect(surfaces.find((s) => s.id === 'livChairsNorma')!.allowed()).toEqual(NORMA_DECORS.map((d) => d.id));
    expect(surfaces.find((s) => s.id === 'livChairsKrylbo')!.allowed()).toEqual(KRYLBO_DECORS.map((d) => d.id));
    for (const d of [...NORMA_DECORS, ...KRYLBO_DECORS]) expect(d.links?.detailUrl).toMatch(/^https:\/\//);
    // model mimo ponuky sa vráti na Ironica; výška podľa výrobcu
    expect(clampDining({ chair: 'xyz' as never }).chair).toBe('ironica');
    const top = (m: (typeof CHAIR_MODELS)[number]['value']) =>
      Math.max(...diningFixtures({ ...DINING_DEFAULT, chair: m })[1].parts.map((p) => p.z + p.h));
    expect([top('norma'), top('krylbo')]).toEqual([790, 750]);
  });

  it('rozkladací stôl: ovál priemer + vložka podľa ponuky, nohy ostávajú, stoličky na koncoch sa odsunú a do stola neprerastajú', () => {
    expect(ARLO_EXT).toEqual({ 1000: 400, 1200: 500, 1300: 500, 1400: 600, 1500: 600 });
    const o = { ...DINING_DEFAULT, ext: true, chairs: 6 };
    const [closedTable] = diningFixtures({ ...o, ext: false });
    const [table, ...chairs] = diningFixtures(o);
    expect(tableLength(o)).toBe(1700);
    expect(table.parts[0].w).toBe(1700);
    expect(table.parts[0].d).toBe(1200);
    const legs = (t: typeof table) => t.parts.filter((p) => p.name === 'Noha');
    expect(legs(table)).toEqual(legs(closedTable));
    // žiadna stolička nezasahuje do dosky (doska je stadión – vzdialenosť od osi ≥ polomer)
    const r = o.d / 2;
    for (const c of chairs) {
      const front = { x: c.yaw!.x - (o.cx), y: c.yaw!.y - o.cy };
      const ax = Math.max(0, Math.abs(front.x) - 250);
      expect(Math.hypot(ax, front.y), c.id).toBeGreaterThan(r);
    }
    expect(clampDining({ ext: 'ano' as never }).ext).toBe(false);
  });

  it('otočenie: celý kút sa otočí okolo stredu stola, uhol 0–179°', () => {
    expect(clampDining({ rot: 195 }).rot).toBe(15);
    expect(clampDining({ rot: -15 }).rot).toBe(165);
    const o = { ...DINING_DEFAULT, ext: true, rot: 90 };
    const [table, ...chairs] = diningFixtures(o);
    expect(table.yaw).toEqual({ x: o.cx, y: o.cy, deg: 90 });
    const straight = diningFixtures({ ...o, rot: 0 }).slice(1);
    chairs.forEach((c, i) => {
      // stolička sa otočí o 90° okolo stredu stola: (dx, dy) → (−dy, dx)
      const a = straight[i].yaw!;
      expect(c.yaw!.x - o.cx + (a.y - o.cy)).toBeCloseTo(0);
      expect(c.yaw!.y - o.cy - (a.x - o.cx)).toBeCloseTo(0);
      expect(c.yaw!.deg).toBeCloseTo(a.deg + 90);
    });
  });
});

