import { describe, expect, it } from 'vitest';
import { rychlostZ, velkostText, zostava } from '../src/scene/fotky/stahovanie';

const stav = { celkom: 90e6, stiahnute: 0, rychlost: 0, hotovo: false };
describe('priebeh sťahovania návrhu', () => {
  it('percentá a sekundy zo skutočne prijatých bajtov', () => {
    expect(zostava({ ...stav, stiahnute: 45e6, rychlost: 9e6 })).toEqual({ percent: 50, sekundy: 5 });
    expect(zostava(stav)).toEqual({ percent: 0, sekundy: null });
  });
  it('100 % až po stiahnutí všetkého', () => {
    expect(zostava({ ...stav, stiahnute: 89_999_999, rychlost: 9e6 })).toEqual({ percent: 99, sekundy: 1 });
    expect(zostava({ ...stav, hotovo: true }).percent).toBe(100);
  });
  it('rýchlosť za posledné sekundy; bez internetu klesne na nulu', () => {
    const m: [number, number][] = [[0, 0], [1000, 2e6], [2000, 4e6]];
    expect(rychlostZ(m, 2000)).toBe(2e6);
    expect(rychlostZ([[6000, 4e6], [8000, 4e6]], 8000)).toBe(0);
    expect(rychlostZ([[0, 0]], 100)).toBe(0);
  });
  it('veľkosť v MB a GB', () => {
    expect(velkostText(86_437_000)).toMatch(/^86,4\sMB$/);
    expect(velkostText(1_240_000_000)).toMatch(/^1,2\sGB$/);
  });
});
