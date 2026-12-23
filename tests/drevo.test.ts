import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { decorById } from '../data/catalog/povrchy';
import { surfaces } from '../data/variants/varianty';
import { povrchDekoru } from '../src/scene/realisticky/povrchy';
import { KOMENTARE } from '../src/store/comments';

const POVRCHY = ['livTable', 'livChairs', 'livCoffee', 'sofa', 'ottoman', 'rug', 'bedChair', 'bedDesk'];

describe('dekory stolov, stoličiek, gaučov a kobercov', () => {
  it('každý dekor, ktorý sa dá vybrať, je v katalógu a má farbu', () => {
    for (const id of POVRCHY) {
      const s = surfaces.find((x) => x.id === id)!;
      const zle = s.allowed().filter((d) => d !== 'ako-spolocny' && !/^#[0-9A-F]{6}$/i.test(decorById(d)?.farba ?? ''));
      expect(zle, id).toEqual([]);
    }
  });
  it('odtiene dreva bez vzorky výrobcu sú rozpoznané ako drevo (dostanú kresbu), pigmentové farby nie', () => {
    for (const d of ['arlo-dub', 'arlo-dub-beleny', 'arlo-dub-moreny', 'ironica-dub-b112', 'ironica-buk-b0', 'ironica-dub-s110']) expect(povrchDekoru(d).druh, d).toBe('drevo');
    expect(povrchDekoru('ironica-buk-c350').druh).not.toBe('drevo');
  });
  it('kresba dreva sa použije pri výmene v hotovej fotke', () => {
    expect(readFileSync(new URL('../src/scene/fotky/vymena.ts', import.meta.url), 'utf8')).toContain('m.userData.drevo');
    expect(readFileSync(new URL('../src/scene/decorTextures.tsx', import.meta.url), 'utf8')).toContain('userData-drevo');
  });
});

it('komentáre sú skryté', () => expect(KOMENTARE).toBe(false));
