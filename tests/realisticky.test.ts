import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { odtlacok } from '../src/scene/realisticky/scena';
import { povrchDekoru } from '../src/scene/realisticky/povrchy';
import { JAS, opravaExpozicie, SVETLA } from '../src/scene/realisticky/volby';
import { dalsieMiesto, klucNastavenia, klucTvaru, navrhniMiesta } from '../src/scene/fotky/miesta';
import { collides, obstacles, pointInPolygon } from '../src/geometry/walk';
import { presetVariants } from '../data/variants/varianty';
import { decors } from '../data/catalog/povrchy';
import { byt3kk } from '../data/building/byt-3kk';
import { partGeometry } from '../src/scene/partShapes';
import { scenes } from '../src/scene/sun';

describe('realistický pohľad', () => {
  it('každá scéna má svoje svetlo', () => {
    expect(Object.keys(SVETLA).sort()).toEqual(Object.keys(scenes).sort());
  });
  it('miesta fotiek: v každej miestnosti aspoň jedno, vnútri a mimo nábytku', () => {
    const m = navrhniMiesta(byt3kk);
    const obs = obstacles(byt3kk, 'new');
    const izby = byt3kk.rooms.filter((r) => r.states.includes('new') && !r.outdoor);
    for (const r of izby) expect(m.filter((q) => pointInPolygon(q, r.outline)).length, r.id).toBeGreaterThan(0);
    expect(new Set(m.map((q) => q.id)).size).toBe(m.length);
    // východiskový bod miestnosti môže byť daný dátami; ostatné majú odstup
    for (const q of m) if (!q.id.endsWith('-1')) expect(collides(q, obs), q.id).toBe(false);
  });
  it('krok ide k susedovi v smere chôdze, nie cez stenu', () => {
    const p = (id: string, x: number, y: number, susedia: string[]) => ({ id, x, y, podlaha: 0, susedia });
    const vsetky = [p('a', 0, 0, ['b', 'c']), p('b', 1500, 0, ['a']), p('c', 0, 1500, ['a']), p('d', 800, 0, [])];
    expect(dalsieMiesto(vsetky, vsetky[0], 0)?.id).toBe('b');
    expect(dalsieMiesto(vsetky, vsetky[0], Math.PI / 2)?.id).toBe('c');
    expect(dalsieMiesto(vsetky, vsetky[0], Math.PI)).toBeNull();
  });
  it('fotka patrí iba k rovnakému nastaveniu', () => {
    const [A, B] = presetVariants;
    const n = { viewState: 'new', scene: 'summer', variant: A, kitTile: { on: true }, doorsClosed: {}, frontsOpen: {} };
    const k = klucNastavenia(byt3kk, n);
    expect(k).toMatch(/^[0-9a-f]{16}$/);
    expect(klucNastavenia(structuredClone(byt3kk), { ...n, variant: { ...A, name: 'iný názov' }, doorsClosed: { x: false } })).toBe(k);
    expect(klucNastavenia(byt3kk, { ...n, variant: B })).not.toBe(k);
    expect(klucNastavenia(byt3kk, { ...n, scene: 'evening' })).not.toBe(k);
    expect(klucNastavenia(byt3kk, { ...n, doorsClosed: { x: true } })).not.toBe(k);
    expect(klucNastavenia({ ...byt3kk, ceilingHeight: 2700 }, n)).not.toBe(k);
  });

  it('výmena dekoru: iný dekor a maľba patria k tej istej fotke, iný tvar nie', () => {
    const [A] = presetVariants;
    const n = { viewState: 'new', scene: 'summer', variant: A, kitTile: { on: true }, doorsClosed: {}, frontsOpen: {} };
    const t = klucTvaru(byt3kk, n);
    expect(klucTvaru(byt3kk, { ...n, variant: { ...A, surfaces: { ...A.surfaces, wood: 'dub-svetly', sofa: 'latka-piesok' }, parts: { 'x#1': 'olivova' } } })).toBe(t);
    expect(klucTvaru(byt3kk, { ...n, scene: 'evening' })).not.toBe(t);
    expect(klucTvaru(byt3kk, { ...n, doorsClosed: { x: true } })).not.toBe(t);
    expect(klucTvaru({ ...byt3kk, ceilingHeight: 2700 }, n)).not.toBe(t);
  });
  it('expozícia: tmavý obraz zosvetlí, prepálený stmaví, správny nechá', () => {
    const plocha = (v: number) => new Uint8ClampedArray(400).fill(v);
    expect(Object.keys(JAS).sort()).toEqual(Object.keys(scenes).sort());
    expect(opravaExpozicie(plocha(120), 0.9)).toBeGreaterThan(1);
    expect(opravaExpozicie(plocha(255), 0.9)).toBeLessThan(1);
    expect(opravaExpozicie(plocha(Math.round(0.9 * 255)), 0.9)).toBe(1);
  });
  it('každý dekor má povrch; drevo, jednofarebné a lesklé sa líšia', () => {
    for (const d of decors) {
      const p = povrchDekoru(d.id);
      expect(p.drsnost, d.id).toBeGreaterThan(0);
      expect(p.drsnost, d.id).toBeLessThanOrEqual(1);
      if (d.kategoria === 'Drevo') expect(p.druh, d.id).toBe('drevo');
    }
    expect(povrchDekoru('cashmere').druh).toBe('uni');
    expect(povrchDekoru('egg-u999-pg').drsnost).toBeLessThan(0.1);
  });
  it('posteľná bielizeň ostáva v obálke dielu a leží na matraci', () => {
    const diely = byt3kk.fixtures!.find((f) => f.id === 'n-podium')!.parts.filter((p) => p.name === 'Vankúš' || p.name === 'Paplón');
    expect(diely).toHaveLength(3);
    for (const p of diely) {
      const g = partGeometry(p);
      g.computeBoundingBox();
      const b = g.boundingBox!;
      expect(b.max.y).toBeLessThanOrEqual(p.h / 2000 + 1e-6);
      expect(b.max.x).toBeLessThanOrEqual(p.w / 2000 + 1e-6);
      expect(b.max.z).toBeLessThanOrEqual(p.d / 2000 + 1e-6);
      expect(p.z).toBe(550);
    }
  });
  it('odtlačok zachytí zmenu farby, polohy aj viditeľnosti, nie však neviditeľné plochy', () => {
    const s = new THREE.Scene();
    const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: '#aabbcc' }));
    s.add(m);
    s.updateMatrixWorld(true);
    const a = odtlacok(s);
    expect(odtlacok(s)).toBe(a);
    m.material.color.set('#ffffff');
    const b = odtlacok(s);
    expect(b).not.toBe(a);
    m.position.x = 0.01;
    s.updateMatrixWorld(true);
    const c = odtlacok(s);
    expect(c).not.toBe(b);
    s.add(new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.MeshBasicMaterial({ visible: false })));
    expect(odtlacok(s)).toBe(c);
    m.visible = false;
    expect(odtlacok(s)).not.toBe(c);
  });
});
