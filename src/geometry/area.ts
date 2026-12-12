import type { Point } from '../types/model';

/** Plocha polygónu v m² (vstup v mm), shoelace formula. */
export function polygonAreaM2(points: Point[]): number {
  let sum = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    sum += a.x * b.y - b.x * a.y;
  }
  return Math.abs(sum) / 2 / 1_000_000;
}

/** Relatívna odchýlka vypočítanej plochy od plochy z výkresu (0.01 = 1 %). */
export function areaDeviation(points: Point[], drawingArea: number): number {
  return Math.abs(polygonAreaM2(points) - drawingArea) / drawingArea;
}
