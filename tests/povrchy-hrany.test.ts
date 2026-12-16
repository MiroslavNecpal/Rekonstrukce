import { describe, expect, it } from 'vitest';
import { byt3kk } from '../data/building/byt-3kk';
import { auditScene, isKnownConflict, KNOWN_CONFLICTS } from '../src/geometry/audit';

/*
 * Kontrola povrchov a hrán 3D modelu: blikajúce plochy (z-fighting), štrbiny medzi
 * stenami, nábytok tesne vedľa steny a prerastanie kusov nábytku.
 */
describe.each(['current', 'demolition', 'new'] as const)('povrchy a hrany – %s', (state) => {
  const findings = auditScene(byt3kk, state);
  const real = findings.filter((f) => !isKnownConflict(f));

  it.each(['z-fighting', 'štrbina', 'nedorovnané', 'prerastanie'] as const)('%s: žiadne nálezy', (type) => {
    const list = real.filter((f) => f.type === type).map((f) => `${f.a} × ${f.b} (${f.detail})`);
    expect(list).toEqual([]);
  });
});

describe('známe konflikty projektu', () => {
  it('sú zdokumentované a v novom stave naozaj nastávajú', () => {
    const found = auditScene(byt3kk, 'new').filter(isKnownConflict);
    for (const k of KNOWN_CONFLICTS) {
      expect(found.some((f) => f.a.startsWith(k.a) || f.b.startsWith(k.a)), k.reason).toBe(true);
    }
  }, 30_000);
});
