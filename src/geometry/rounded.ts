import type { Corner, FixturePart, Point } from '../types/model';

const CORNERS: Corner[] = ['sw', 'se', 'ne', 'nw'];

/** Polomer rohu obmedzený na polovicu kratšej strany (aby sa oblúky neprekrývali). */
export function cornerRadius(p: FixturePart, c: Corner): number {
  const r = p.r?.[c] ?? 0;
  return Math.max(0, Math.min(r, p.w, p.d));
}

/** Stred oblúka rohu v pôdoryse (mm). */
export function arcCenter(p: FixturePart, c: Corner): Point {
  const r = cornerRadius(p, c);
  const x = c === 'sw' || c === 'nw' ? p.x + r : p.x + p.w - r;
  const y = c === 'sw' || c === 'se' ? p.y + r : p.y + p.d - r;
  return { x, y };
}

/**
 * Obrys dielu v pôdoryse s oblými rohmi ako polygón (mm), proti smeru hodín.
 * `seg` = počet úsekov na štvrťkruh.
 */
export function roundedOutline(p: FixturePart, seg = 12): Point[] {
  const out: Point[] = [];
  const start: Record<Corner, number> = { sw: Math.PI, se: 1.5 * Math.PI, ne: 0, nw: 0.5 * Math.PI };
  for (const c of CORNERS) {
    const r = cornerRadius(p, c);
    const corner = {
      x: c === 'sw' || c === 'nw' ? p.x : p.x + p.w,
      y: c === 'sw' || c === 'se' ? p.y : p.y + p.d,
    };
    if (r < 0.5) {
      out.push(corner);
      continue;
    }
    const ctr = arcCenter(p, c);
    for (let i = 0; i <= seg; i++) {
      const a = start[c] + (i / seg) * (Math.PI / 2);
      out.push({ x: ctr.x + r * Math.cos(a), y: ctr.y + r * Math.sin(a) });
    }
  }
  return out;
}

export const isRounded = (p: FixturePart) => CORNERS.some((c) => cornerRadius(p, c) > 0.5);

/** SVG cesta obrysu s oblúkmi (súradnice pôdorysu, os Y hore). */
export function roundedPath(p: FixturePart): string {
  const pts: string[] = [];
  const r = (c: Corner) => cornerRadius(p, c);
  const x0 = p.x;
  const x1 = p.x + p.w;
  const y0 = p.y;
  const y1 = p.y + p.d;
  pts.push(`M ${x0 + r('sw')} ${y0}`);
  pts.push(`L ${x1 - r('se')} ${y0}`);
  if (r('se')) pts.push(`A ${r('se')} ${r('se')} 0 0 1 ${x1} ${y0 + r('se')}`);
  pts.push(`L ${x1} ${y1 - r('ne')}`);
  if (r('ne')) pts.push(`A ${r('ne')} ${r('ne')} 0 0 1 ${x1 - r('ne')} ${y1}`);
  pts.push(`L ${x0 + r('nw')} ${y1}`);
  if (r('nw')) pts.push(`A ${r('nw')} ${r('nw')} 0 0 1 ${x0} ${y1 - r('nw')}`);
  pts.push(`L ${x0} ${y0 + r('sw')}`);
  if (r('sw')) pts.push(`A ${r('sw')} ${r('sw')} 0 0 1 ${x0 + r('sw')} ${y0}`);
  pts.push('Z');
  return pts.join(' ');
}
