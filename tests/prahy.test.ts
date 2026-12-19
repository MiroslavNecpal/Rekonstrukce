import { describe, expect, it } from 'vitest';
import { byt3kk } from '../data/building/byt-3kk';
import { currentFinishes } from '../data/building/sucasny-stav';
import { doorThresholds } from '../src/geometry/thresholds';

describe('prahy v dverách', () => {
  const t = doorThresholds(byt3kk, 'new', currentFinishes.floorOf, 'parquet');

  it('každé dvere medzi miestnosťami majú podlahu cez hrúbku steny', () => {
    expect(t.length).toBeGreaterThan(3);
    for (const x of t) expect(x.outline).toHaveLength(4);
  });

  it('pri dlažbe na jednej strane je prah v dlažbe, medzi parketami v parkete', () => {
    const doors = byt3kk.openings.filter((o) => o.kind === 'door');
    expect(t.some((x) => x.floor !== 'parquet')).toBe(true);
    expect(t.every((x) => doors.some((d) => d.id === x.id))).toBe(true);
  });
});
