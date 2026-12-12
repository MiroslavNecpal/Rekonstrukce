import type { Building } from '../../src/types/model';

// DEMO dáta na overenie kostry aplikácie (etapa 0).
// Nie sú to rozmery bytu – tie pribudnú v etape 1 digitalizáciou výkresov
// do súboru data/building/byt-3kk.ts.
export const demoBuilding: Building = {
  id: 'demo',
  name: 'Demo miestnosť',
  ceilingHeight: 2665,
  northAngle: 0,
  walls: [
    { id: 'w-s', start: { x: 0, y: 0 }, end: { x: 5000, y: 0 }, thickness: 150, status: 'existing' },
    { id: 'w-e', start: { x: 5000, y: 0 }, end: { x: 5000, y: 4000 }, thickness: 150, status: 'existing' },
    { id: 'w-n', start: { x: 5000, y: 4000 }, end: { x: 0, y: 4000 }, thickness: 150, status: 'existing' },
    { id: 'w-w', start: { x: 0, y: 4000 }, end: { x: 0, y: 0 }, thickness: 150, status: 'existing' },
    {
      id: 'w-old',
      start: { x: 2500, y: 0 },
      end: { x: 2500, y: 2200 },
      thickness: 100,
      status: 'demolished',
      note: 'Nenosná priečka – búra sa',
    },
    {
      id: 'w-new',
      start: { x: 0, y: 2200 },
      end: { x: 2500, y: 2200 },
      thickness: 100,
      status: 'new',
      material: 'Ytong 100 mm',
    },
  ],
  openings: [],
  rooms: [
    {
      id: 'r-demo',
      number: '00',
      name: 'Demo',
      outline: [
        { x: 0, y: 0 },
        { x: 5000, y: 0 },
        { x: 5000, y: 4000 },
        { x: 0, y: 4000 },
      ],
      drawingArea: 20,
      states: ['current', 'demolition', 'new'],
    },
  ],
};
