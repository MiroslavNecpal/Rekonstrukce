import type { ElementStatus, ViewState, Wall } from '../types/model';

export type WallBox = {
  id: string;
  /** stred v metroch (three.js súradnice: x, y = výška, z = -y z pôdorysu) */
  position: [number, number, number];
  /** rozmery v metroch: dĺžka, výška, hrúbka */
  size: [number, number, number];
  /** rotácia okolo zvislej osi (rad) */
  rotationY: number;
  status: ElementStatus;
};

const MM = 1 / 1000;

/** Prevedie stenu z pôdorysu na kváder pre 3D scénu. */
export function wallToBox(wall: Wall, ceilingHeight: number): WallBox {
  const dx = wall.end.x - wall.start.x;
  const dy = wall.end.y - wall.start.y;
  const length = Math.hypot(dx, dy);
  const height = wall.height ?? ceilingHeight;
  const cx = (wall.start.x + wall.end.x) / 2;
  const cy = (wall.start.y + wall.end.y) / 2;
  return {
    id: wall.id,
    // dĺžka sa predĺži o hrúbku, aby sa rohy prekryli a nevznikla škára
    size: [(length + wall.thickness) * MM, height * MM, wall.thickness * MM],
    position: [cx * MM, (height * MM) / 2, -cy * MM],
    rotationY: Math.atan2(dy, dx),
    status: wall.status,
  };
}

/** Farebný význam stavu steny v danom pohľade. */
export function wallTone(status: ElementStatus, state: ViewState): 'neutral' | 'demolished' | 'new' {
  if (state === 'demolition' && status === 'demolished') return 'demolished';
  if (state === 'new' && status === 'new') return 'new';
  return 'neutral';
}
