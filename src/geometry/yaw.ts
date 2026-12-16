import type { Fixture, FixturePart } from '../types/model';

/**
 * Diely kusu tak, ako stoja v byte: pri natočenom kuse (`yaw`) obálka každého natočeného dielu
 * zarovnaná s osami (pre kontroly prerastania a kolízií; kreslí sa skutočne natočený).
 */
export function placedParts(f: Fixture): FixturePart[] {
  const y = f.yaw;
  if (!y || y.deg % 360 === 0) return f.parts;
  const t = (y.deg * Math.PI) / 180;
  const c = Math.cos(t);
  const s = Math.sin(t);
  const rot = (px: number, py: number) => ({ x: y.x + (px - y.x) * c - (py - y.y) * s, y: y.y + (px - y.x) * s + (py - y.y) * c });
  return f.parts.map((p) => {
    const pts = [rot(p.x, p.y), rot(p.x + p.w, p.y), rot(p.x, p.y + p.d), rot(p.x + p.w, p.y + p.d)];
    const x0 = Math.min(...pts.map((q) => q.x));
    const y0 = Math.min(...pts.map((q) => q.y));
    const { r: _r, ...rest } = p;
    return { ...rest, x: x0, y: y0, w: Math.max(...pts.map((q) => q.x)) - x0, d: Math.max(...pts.map((q) => q.y)) - y0 };
  });
}
