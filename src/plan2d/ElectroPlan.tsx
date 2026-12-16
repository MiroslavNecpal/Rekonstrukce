import type { ElectroPoint } from '../types/model';
import { electroNormal, electroTitle } from '../geometry/electro';

/** farba značiek ako vo výkrese Elektroinstalace */
const ELECTRO_INK = '#C8662F';

/**
 * Značky elektroinštalácie v pôdoryse (súradnice v mm, y nahor = −y v SVG): zásuvka = polkruh
 * s vývodom k stene, vypínač = krúžok so šikmou čiarou, vývod (príprava) = vidlica „Y“ od steny,
 * stropné svietidlo = krížik.
 */
export function ElectroPlan({ points }: { points: ElectroPoint[] }) {
  return (
    <g className="plan2d__electro" stroke={ELECTRO_INK} fill="none" strokeWidth={14}>
      {points.map((e) => {
        const X = (x: number) => x;
        const Y = (y: number) => -y;
        if (e.kind === 'light') {
          const s = 55;
          return (
            <g key={e.id} data-electro={e.id}>
              <title>{electroTitle(e)}</title>
              <path d={`M${X(e.x - s)} ${Y(e.y - s)}L${X(e.x + s)} ${Y(e.y + s)}M${X(e.x - s)} ${Y(e.y + s)}L${X(e.x + s)} ${Y(e.y - s)}`} strokeWidth={22} />
            </g>
          );
        }
        const [nx, ny] = electroNormal(e.face);
        const [tx, ty] = [-ny, nx];
        const at = (a: number, b = 0) => `${X(e.x + nx * a + tx * b)} ${Y(e.y + ny * a + ty * b)}`;
        if (e.kind === 'socket') {
          // vývod 40 od steny, polkruh r 75 (oblúkom do miestnosti)
          return (
            <g key={e.id} data-electro={e.id}>
              <title>{electroTitle(e)}</title>
              <path d={`M${at(0)}L${at(40)}M${Array.from({ length: 13 }, (_, i) => at(40 + 75 * Math.sin((i * Math.PI) / 12), 75 * Math.cos((i * Math.PI) / 12))).join('L')}Z`} />
            </g>
          );
        }
        if (e.kind === 'switch') {
          return (
            <g key={e.id} data-electro={e.id}>
              <title>{electroTitle(e)}</title>
              <circle cx={X(e.x + nx * 90)} cy={Y(e.y + ny * 90)} r={50} />
              <path d={`M${at(125, 25)}L${at(210, 75)}`} />
            </g>
          );
        }
        return (
          <g key={e.id} data-electro={e.id}>
            <title>{electroTitle(e)}</title>
            <path d={`M${at(0)}L${at(160)}L${at(260, -60)}M${at(160)}L${at(260, 60)}`} strokeWidth={22} />
          </g>
        );
      })}
    </g>
  );
}
