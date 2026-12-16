import type { ElectroPoint } from '../types/model';

/** text do tooltipu / popisu: názov, výška, okruh a poznámka */
export const electroTitle = (e: ElectroPoint) =>
  [e.label, e.z !== undefined ? `výška ${e.z} mm` : 'strop', e.circuit && `okruh ${e.circuit}`, e.note].filter(Boolean).join(' · ');

/** jednotkový vektor od steny do miestnosti */
export const electroNormal = (face: ElectroPoint['face']): [number, number] =>
  ({ 'x+': [-1, 0], 'x-': [1, 0], 'y+': [0, -1], 'y-': [0, 1] }) [face ?? 'x+'] as [number, number];
