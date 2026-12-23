import * as THREE from 'three';

/** počet snímok domčeka dookola (krok 10°) */
export const UHLY = 36;

/** kamera snímky `i`: smer ako východisková, otočená okolo stredu bytu */
export function domcekUhol(center: [number, number, number], i: number): THREE.PerspectiveCamera {
  const c = domcekKamera(center);
  const s = new THREE.Vector3(...center);
  // o kúsok ďalej, aby sa byt z nijakej strany nerezal o okraj
  c.position.sub(s).multiplyScalar(1.14).applyAxisAngle(new THREE.Vector3(0, 1, 0), (i * 2 * Math.PI) / UHLY).add(s);
  c.lookAt(s);
  c.updateMatrixWorld(true);
  return c;
}

/** východisková kamera nad bytom (domček); na výšku je ďalej, aby sa byt zmestil do šírky */
export function domcekKamera(center: [number, number, number], naVysku = false): THREE.PerspectiveCamera {
  const k = naVysku ? 1.75 : 1;
  const c = new THREE.PerspectiveCamera(40);
  c.position.set(center[0] + 7 * k, 11 * k, center[2] + 10 * k);
  c.lookAt(...center);
  return c;
}
