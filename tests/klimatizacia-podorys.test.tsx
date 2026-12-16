import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { byt3kk } from '../data/building/byt-3kk';
import { AC_ASSIGN, AC_MODELS, AC_Z } from '../data/building/zariadenie-nove';
import { Plan2D } from '../src/plan2d/Plan2D';
import { useApp } from '../src/store/useApp';

/*
 * Klimatizácia: rozmery v 3D modeli = rozmery v pôdoryse appky (obe z rovnakých dát)
 * a popis v pôdoryse uvádza tie isté čísla.
 */
useApp.setState({ viewState: 'new' });
const html = renderToStaticMarkup(<Plan2D building={byt3kk} />);
const units = byt3kk.fixtures!.filter((f) => f.kind === 'hvac');

describe('klimatizácia – 3D model vs. pôdorys', () => {
  it.each(units.map((u) => [u.id, u] as const))('%s: obdĺžnik v pôdoryse = diel v 3D', (id, u) => {
    const p = u.parts[0];
    const m = html.match(new RegExp(`<rect[^>]*x="([\\d.]+)" y="([\\d.]+)" width="([\\d.]+)" height="([\\d.]+)"[^>]*data-fixture="${id}"`));
    expect(m, id).not.toBeNull();
    expect(m!.slice(1, 5).map(Number)).toEqual([p.x, p.y, p.w, p.d]);
    // čiarkovane – je nad hlavou
    expect(m![0]).toContain('stroke-dasharray');
  });

  it('popis v pôdoryse: KL š×h×v · +2250 podľa modelu pri každej jednotke', () => {
    const labels = [...html.matchAll(/class="plan2d__ac"[^>]*>(?:<title>[^<]*<\/title>)?([^<]+)</g)].map((x) => x[1]);
    expect(labels).toEqual(units.map((u) => {
      const m = AC_MODELS[AC_ASSIGN[u.id]];
      return `KL ${m.w}×${m.d}×${m.h} · +${AC_Z}`;
    }));
  });
});
