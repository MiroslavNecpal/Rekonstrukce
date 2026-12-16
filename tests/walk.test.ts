import { describe, expect, it } from 'vitest';
import { collides, moveWithCollision, obstacles, pointInPolygon, roomAt, roomViewpoint } from '../src/geometry/walk';
import { scenes, sunDirection, sunPosition } from '../src/scene/sun';
import { byt3kk } from '../data/building/byt-3kk';

const obsNew = obstacles(byt3kk, 'new');
const obsCurrent = obstacles(byt3kk, 'current');

describe('prechádzka', () => {
  it.each(byt3kk.rooms)('bod výhľadu v miestnosti $number $name je voľný a vnútri', (room) => {
    const obs = room.states.includes('new') ? obsNew : obsCurrent;
    const vp = roomViewpoint(room, obs);
    expect(pointInPolygon(vp.position, room.outline)).toBe(true);
    expect(collides(vp.position, obs)).toBe(false);
  });

  it('stena zastaví chôdzu: z izby sa nedá prejsť cez stenu do spálne', () => {
    const start = { x: 2500, y: 4800 };
    const end = moveWithCollision(start, 0, 800, obsNew);
    expect(end.y).toBeLessThan(5140);
  });

  it('dverami sa prejsť dá: z predsiene do izby', () => {
    let p = { x: 5600, y: 2560 };
    for (let i = 0; i < 30; i++) p = moveWithCollision(p, -100, 0, obsNew);
    expect(roomAt(p, byt3kk.rooms.filter((r) => r.states.includes('new')))?.id).toBe('r-izba');
  });

  it('pri stene sa kĺže pozdĺž nej', () => {
    // šikmo proti obvodovej stene obývačky (bez nábytku – sedací parapet by prekážal)
    const start = { x: 6000, y: 10775 - 230 };
    const end = moveWithCollision(start, 100, 100, obstacles({ ...byt3kk, fixtures: [] }, 'new'));
    expect(end.x).toBeCloseTo(6100, 6);
    expect(end.y).toBe(start.y);
  });

  it('cez okno s parapetom sa nevyjde', () => {
    let p = { x: 1500, y: 2800 };
    for (let i = 0; i < 30; i++) p = moveWithCollision(p, -100, 0, obsNew);
    expect(p.x).toBeGreaterThan(400);
  });

  it('nová priečka WC v súčasnom stave neprekáža', () => {
    const p = { x: 7000, y: 2760 };
    expect(collides(p, obsNew)).toBe(true);
    expect(collides(p, obsCurrent)).toBe(false);
  });
});

describe('slnko', () => {
  it('v lete na poludnie (13:00 SELČ) je v Prahe vysoko na juhu', () => {
    const s = sunPosition(172, 13.2, 2);
    expect(s.elevation).toBeGreaterThan(61);
    expect(s.elevation).toBeLessThan(65);
    expect(s.azimuth).toBeGreaterThan(170);
    expect(s.azimuth).toBeLessThan(190);
  });

  it('v zime na poludnie je nízko (~17°)', () => {
    const s = sunPosition(355, 12.1, 1);
    expect(s.elevation).toBeGreaterThan(14);
    expect(s.elevation).toBeLessThan(19);
  });

  it('ráno je slnko na východe, večer na západe', () => {
    const m = scenes.morning;
    const e = scenes.evening;
    expect(sunPosition(m.dayOfYear, m.hour, m.utcOffset).azimuth).toBeLessThan(130);
    expect(sunPosition(e.dayOfYear, e.hour, e.utcOffset).azimuth).toBeGreaterThan(240);
  });

  it.each(Object.entries(scenes))('scéna %s má slnko nad obzorom', (_, sc) => {
    expect(sunPosition(sc.dayOfYear, sc.hour, sc.utcOffset).elevation).toBeGreaterThan(2);
  });

  it('smer k slnku zohľadní otočenie severu', () => {
    const south = { elevation: 0, azimuth: 180 };
    const [x0, , z0] = sunDirection(south, 0);
    expect(x0).toBeCloseTo(0, 6);
    expect(z0).toBeCloseTo(1, 6); // juh = dole v pôdoryse = +Z v 3D
    const [x90] = sunDirection(south, 90);
    expect(x90).toBeCloseTo(-1, 6);
  });
});

describe('prechádzka a nábytok', () => {
  it.each(['current', 'new'] as const)('stanovisko v každej miestnosti je mimo nábytku (%s)', (state) => {
    const obs = obstacles(byt3kk, state);
    for (const r of byt3kk.rooms.filter((x) => x.states.includes(state))) {
      const vp = roomViewpoint(r, obs);
      expect(collides(vp.position, obs), r.id).toBe(false);
    }
  });

  it('cez kuchynskú linku sa neprejde', () => {
    const obs = obstacles(byt3kk, 'new');
    let p = { x: 7300, y: 6500 };
    for (let i = 0; i < 20; i++) p = moveWithCollision(p, 100, 0, obs);
    expect(p.x).toBeLessThan(7740);
  });
});
