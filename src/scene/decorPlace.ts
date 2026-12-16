import * as THREE from 'three';
import { decorHeight, decorType } from '../../data/catalog/doplnky';

const MM = 1 / 1000;
type Hit = { point: THREE.Vector3; face?: THREE.Face | null; object: THREE.Object3D };

/** id kusu zariadenia, ku ktorému patrí 3D objekt (podľa userData skupiny) */
function targetId(o: THREE.Object3D | null): string | undefined {
  for (let x = o; x; x = x.parent) {
    const t = x.userData?.target as { id?: string } | undefined;
    if (t?.id) return t.id;
  }
  return undefined;
}

/**
 * Miesto pre doplnok z lúča myši: vec na vodorovnú plochu (podlaha, linka, stôl, polica),
 * obraz na zvislú (stena, skriňa) – stred tam, kam mieri myš, lícom do miestnosti.
 * `skip` = id kusu, ktorý sa práve ťahá (lúč ním prejde).
 */
export function decorSpot(type: string, hits: Hit[], skip?: string): { x: number; y: number; z: number; rot?: number } | null {
  const t = decorType(type);
  if (!t) return null;
  const n = new THREE.Vector3();
  for (const h of hits) {
    if (!h.face || (skip && targetId(h.object) === skip)) continue;
    n.copy(h.face.normal).transformDirection(h.object.matrixWorld);
    const p = h.point;
    if (t.mount === 'wall') {
      if (Math.abs(n.y) > 0.3) continue;
      // normála v pôdoryse: x = východ, y = sever (= −z v 3D)
      const nx = n.x, ny = -n.z;
      const hh = decorHeight(t);
      const off = 20; // polovica hrúbky rámu – zadná strana na stene
      return {
        x: p.x / MM + nx * off,
        y: -p.z / MM + ny * off,
        z: Math.max(0, p.y / MM - hh / 2),
        // líce dielov je na −y; otočiť tak, aby mieralo po normále steny
        rot: Math.round(((Math.atan2(ny, nx) * 180) / Math.PI + 90 + 360) % 360),
      };
    }
    if (n.y > 0.7) return { x: p.x / MM, y: -p.z / MM, z: Math.max(0, p.y / MM) };
  }
  return null;
}
