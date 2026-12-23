import { Box3, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { hladko, krokPohybu, pohyb, stoji } from '../src/scene/fotky/pohyb';
import { spojBlizke } from '../src/scene/fotky/vlozenie';

describe('pohyb dvierok', () => {
  it('ide po malých krokoch a skončí presne', () => {
    let f = 0, krokov = 0;
    while (f !== 1 && krokov < 200) {
      const n = krokPohybu(f, 1, 1 / 60);
      expect(n).toBeGreaterThan(f);
      expect(n - f).toBeLessThan(0.05);
      f = n;
      krokov++;
    }
    expect(f).toBe(1);
    expect(krokov).toBeGreaterThan(25);
    expect(krokov).toBeLessThan(45);
  });
  it('po dlhom snímku nepreskočí', () => {
    expect(krokPohybu(0, 1, 2)).toBeLessThan(0.1);
    expect(krokPohybu(1, 0, 2)).toBeGreaterThan(0.9);
  });
  it('na krajoch je zatvorené a otvorené presne', () => {
    expect([hladko(0), hladko(1)]).toEqual([0, 1]);
  });
  it('na obraz čaká, ale nie donekonečna', () => {
    pohyb.caka = 1000;
    expect(stoji(1500)).toBe(true);
    expect(stoji(3500)).toBe(false);
    pohyb.caka = 0;
    expect(stoji(1500)).toBe(false);
  });
});

describe('spájanie blízkych vecí', () => {
  const kocka = (x: number) => new Box3(new Vector3(x, 0, 0), new Vector3(x + 1, 1, 1));
  it('spojí najbližšie a nikoho nevynechá', () => {
    const s = spojBlizke([kocka(0), kocka(10), kocka(0.1), kocka(20)], 3);
    expect(s[0]).toBe(s[2]);
    expect(new Set(s).size).toBe(3);
    expect(Math.max(...s)).toBeLessThan(3);
  });
  it('zvládne všetky dvierka bytu za okamih', () => {
    const od = performance.now();
    expect(new Set(spojBlizke(Array.from({ length: 160 }, (_, i) => kocka(i * 3)), 32)).size).toBe(32);
    expect(performance.now() - od).toBeLessThan(200);
  });
});
