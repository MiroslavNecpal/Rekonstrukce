import { describe, expect, it } from 'vitest';
import { byt3kk } from '../data/building/byt-3kk';
import { HANDLE_FIXTURES, handleById, handles } from '../data/catalog/uchytky';
import { handlesFor } from '../src/geometry/handles';
import { surfaces, INHERIT } from '../data/variants/varianty';

const fx = (id: string) => byt3kk.fixtures!.find((f) => f.id === id)!;

describe('úchytky kuchyne', () => {
  it('výber: podľa výkresu (bez úchytiek) + celý katalóg', () => {
    const s = surfaces.find((x) => x.id === 'kitHandles')!;
    expect(s.allowed()[0]).toBe(INHERIT);
    expect(s.allowed()).toHaveLength(handles.length + 1);
  });

  it.each(['uch-tyc-160-cierna', 'uch-gombik-nerez', 'uch-lista-hlinik'])('%s: každé čelo dostane úchytku, pri zásuvkách sa vysúva s čelom', (id) => {
    const h = handleById(id)!;
    for (const fid of HANDLE_FIXTURES) {
      const f = fx(fid);
      const list = handlesFor(f, h);
      expect(list.length, fid).toBeGreaterThan(0);
      for (const { host, part } of list) {
        const front = f.parts[host];
        // rovnaký pohyb ako čelo
        if (front.slide) expect(part.slide).toBe(front.slide);
        if (front.tilt) expect(part.tilt).toBe(front.tilt);
        // úchytka je v rozsahu čela (výška aj šírka)
        expect(part.z).toBeGreaterThanOrEqual(front.z - 1);
        expect(part.z + part.h).toBeLessThanOrEqual(front.z + front.h + 1);
        // a leží pred lícom čela (nie v ňom)
        const t = front.swing?.toward ?? front.slide?.toward ?? front.tilt?.toward;
        if (t === 'y+') expect(part.y).toBeGreaterThanOrEqual(front.y + front.d - 0.5);
        if (t === 'y-') expect(part.y + part.d).toBeLessThanOrEqual(front.y + 0.5);
        if (t === 'x+') expect(part.x).toBeGreaterThanOrEqual(front.x + front.w - 0.5);
        if (t === 'x-') expect(part.x + part.w).toBeLessThanOrEqual(front.x + 0.5);
      }
    }
    // linka: zásuvky aj dvierka
    const run = handlesFor(fx('n-kuchyna-linka'), h);
    expect(run.some((x) => x.part.slide)).toBe(true);
    // horné skrinky: 5 dvierok, úchytka dole
    const up = handlesFor(fx('n-kuchyna-horne'), h);
    expect(up).toHaveLength(5);
  });
});
