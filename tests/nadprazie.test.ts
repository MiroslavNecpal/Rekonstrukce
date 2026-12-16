import { describe, expect, it } from 'vitest';
import { byt3kk } from '../data/building/byt-3kk';
import { doorLintel, openingsOf } from '../src/geometry/walls';
import { isVisibleIn } from '../src/types/model';

/* Nad každými dverami nového stavu je pás vo farbe krídla až po strop, z oboch strán steny. */
const doors = byt3kk.walls
  .filter((w) => isVisibleIn(w.status, 'new'))
  .flatMap((w) => openingsOf(w, byt3kk.openings, 'new').filter((o) => o.kind === 'door').map((o) => ({ w, o })));

describe('nadpražie vo farbe dverí', () => {
  it('všetky dvere nového stavu majú pás nad sebou z oboch strán', () => {
    expect(doors.length).toBeGreaterThan(3);
    for (const { w, o } of doors) {
      const l = doorLintel(w, o, byt3kk.ceilingHeight);
      expect(l.length, o.id).toBe(2);
      for (const b of l) {
        // výška pásu = od hlavy dverí (pri klasickej zárubni nad obložkou 60) po strop
        const h = Math.round(b.size[1] / 0.001);
        expect(h, o.id).toBe(byt3kk.ceilingHeight - (o.sill + o.height + (o.frame === 'classic' ? 60 : 0)));
      }
    }
  });
  it('okná nemajú pás', () => {
    const w = byt3kk.walls.find((x) => x.id === 'w-obyvacka-okna')!;
    for (const o of openingsOf(w, byt3kk.openings, 'new')) expect(doorLintel(w, o, byt3kk.ceilingHeight)).toEqual([]);
  });
});
