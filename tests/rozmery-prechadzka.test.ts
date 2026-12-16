import { describe, expect, it } from 'vitest';
import { byt3kk } from '../data/building/byt-3kk';
import { dimAt, dimText, fixtureDims, moverDimId } from '../src/geometry/dims';
import { cabinetFronts } from '../src/geometry/fronts';

/* Rozmery nábytku v prechádzke: každý kus v miestnosti, kde stojí, s rozmermi z dát. */
const dims = fixtureDims(byt3kk, 'new');
const byId = (id: string) => dims.find((d) => d.id === id)!;

describe('rozmery nábytku v prechádzke', () => {
  it('štítok má každá skrinka, polica a ďalší kus (okrem textilu, svetiel a schodu)', () => {
    const expected = byt3kk.fixtures!.filter((f) => f.states.includes('new') && !['textile', 'light', 'step'].includes(f.kind));
    for (const f of expected) expect(dims.some((d) => d.id === f.id || d.id.startsWith(`${f.id}#`)), f.id).toBe(true);
    expect(dims.some((d) => d.id === 'n-koberec')).toBe(false);
  });

  it('každý štítok patrí do miestnosti (v prechádzke sa ukážu len kusy v miestnosti, kde stojím)', () => {
    expect(dims.filter((d) => !d.roomId).map((d) => d.id)).toEqual([]);
    expect(byId('n-spalna-satnik').roomId).toBe('r-spalna');
    expect(byId('n-kuchyna-linka').roomId).toBe('r-obyvacka');
  });

  it('rozmery zodpovedajú výkresu: šatník 1545 × 600 × 2645, TV skrinka 425 × 2000 vo výške 240–640', () => {
    const w = byId('n-spalna-satnik');
    expect([w.w, w.d, w.h]).toEqual([1545, 600, 2645]);
    const tv = dims.find((d) => d.id === 'n-tv-skrinka')!;
    expect([tv.w, tv.d]).toEqual([425, 2000]);
    expect(tv.z0).toBe(240);
    expect(dimText({ ...tv, h: 400 })).toBe('425 × 2000 mm · výška 400 (240–640 nad podlahou)');
  });

  it('kuchynská linka: výška 912 (obklad za linkou sa do rozmeru nepočíta)', () => {
    const k = byId('n-kuchyna-linka');
    expect([k.w, k.d, k.h]).toEqual([2460, 2550, 912]);
  });

  it('police pri kuchyni majú rozmery každá zvlášť (1500 a 1000 dlhé), nie spoločný obal', () => {
    const shelves = dims.filter((d) => d.id.startsWith('n-kuchyna-police#'));
    expect(shelves.map((s) => s.d).sort((a, b) => a - b)).toEqual([700, 1500]);
    expect(shelves.map((s) => s.z0).sort((a, b) => a - b)).toEqual([1345, 1612]);
  });

  it('tooltip má rozmery jednej časti: každá zásuvka, dvierka a polica zvlášť (1 časť = 1 zásuvka)', () => {
    for (const { key, label } of cabinetFronts(byt3kk, 'new')) {
      const d = dims.find((x) => x.id === moverDimId(key));
      expect(d, key).toBeDefined();
      expect(d!.name).toBe(label);
      expect(d!.mover).toBe(true);
    }
    // spodná zásuvka modulu 550 pri regáli: čelo 410 vysoké, 547 široké, s telom zásuvky 520 hlboká
    const low = dims.find((x) => x.mover && x.name === 'Kuchyňa – modul 550 pri regáli, zásuvka spodná (410)')!;
    expect([low.w, low.d, low.h]).toEqual([520, 547, 410]);
    // kurzor nad čelom zásuvky ukáže zásuvku, nie celú linku
    expect(dimAt(dims, 'n-kuchyna-linka', { x: low.box.x0 + 5, y: (low.box.y0 + low.box.y1) / 2, z: low.box.z0 + 200 })!.id).toBe(low.id);
  });

  it('v prechádzke (tlačidlo Rozmery) sa jednotlivé zásuvky neukazujú – iba kusy a pomenované časti', () => {
    expect(dims.filter((d) => d.mover).every((d) => d.part)).toBe(true);
  });
});

describe('tooltip – dekor a model', () => {
  const labels = fixtureDims(byt3kk, 'new');
  it('časti nábytku nesú materiály (dekor sa ukáže podľa variantu)', () => {
    const tall = labels.find((l) => l.name === 'Oblá skrinka 200 (R 200)')!;
    expect(tall.mats).toContain('hickory');
  });
  it('spotrebiče a klimatizácie majú model', () => {
    expect(labels.find((l) => l.name.startsWith('Indukčná doska'))!.model).toContain('TT64CB00CB');
    expect(labels.find((l) => l.id === 'n-klima-obyvacka')!.model).toContain('Daikin Perfera');
    expect(labels.find((l) => l.id === 'n-klima-izba')!.model).toContain('Daikin Comfora');
  });
  it('vybavenie podľa zoznamu (spotrebiče, sanita, batérie, radiátor)', () => {
    const model = (name: string) => labels.find((l) => l.name.startsWith(name))?.model ?? '';
    expect(model('Chladnička')).toContain('KBN96ADD0');
    expect(model('Rúra vstavaná')).toContain('HSG7584B1');
    expect(model('Mikrovlnná rúra')).toContain('BFL524MB0');
    expect(model('Drez Blanco Etagon')).toContain('Etagon 500-U');
    expect(model('Drez Blanco Etagon')).toContain('čierna');
    expect(labels.filter((l) => l.name.startsWith('Batéria Grohe QuickFix Start'))).toHaveLength(2);
    expect(labels.some((l) => l.name === 'Pevná lišta nad mikrovlnkou')).toBe(false);
    expect(model('Drezová batéria')).toContain('QuickFix Start');
    expect(model('Dvojumývadlo Sapho Orinoko')).toContain('OR101');
    expect(model('Batéria Grohe QuickFix Start ľavá')).toContain('235502432');
    expect(model('Batéria Grohe QuickFix Start pravá')).toContain('235502432');
    expect(model('Umývadielko Kielle')).toContain('30611400L');
    expect(model('Závesné WC Geberit AquaClean Sela 375')).toContain('AquaClean Sela');
    expect(model('Hlavová sprcha')).toContain('Tempesta 110');
    expect(model('Sprchová zástena Bocco')).toContain('Bocco');
    expect(model('Radiátor Terma')).toContain('POC 2 E');
    // ešte nevybrané: umývačka a batéria k umývadielku vo WC
    expect(model('Umývačka')).toContain('nevybraný');
  });
});
