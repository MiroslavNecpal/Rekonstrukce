import * as THREE from 'three';

type Diel = { mesh: THREE.Mesh; matica: THREE.Matrix4 };
/** viac dielov ako jeden tvar v súradniciach bytu: kreslí sa naraz, nie po tisícke kusov */
export function zlej(diely: Diel[], normaly = false): THREE.BufferGeometry {
  const pocet = (m: THREE.Mesh) => ((m as THREE.InstancedMesh).isInstancedMesh ? (m as THREE.InstancedMesh).count : 1);
  const bodov = diely.reduce((n, { mesh: m }) => n + (m.geometry.index?.count ?? m.geometry.getAttribute('position').count) * pocet(m), 0);
  const pos = new Float32Array(bodov * 3), nor = normaly ? new Float32Array(bodov * 3) : null;
  const v = new THREE.Vector3(), t = new THREE.Matrix4(), nm = new THREE.Matrix3();
  let k = 0;
  for (const { mesh: m, matica } of diely) {
    const p = m.geometry.getAttribute('position'), n = m.geometry.getAttribute('normal'), ix = m.geometry.index;
    for (let c = 0; c < pocet(m); c++) {
      t.copy(matica);
      if ((m as THREE.InstancedMesh).isInstancedMesh) {
        (m as THREE.InstancedMesh).getMatrixAt(c, t);
        t.premultiply(matica);
      }
      nm.getNormalMatrix(t);
      for (let j = 0; j < (ix?.count ?? p.count); j++, k += 3) {
        const i = ix ? ix.getX(j) : j;
        v.fromBufferAttribute(p, i).applyMatrix4(t).toArray(pos, k);
        if (nor) (n ? v.fromBufferAttribute(n, i).applyNormalMatrix(nm) : v.set(0, 1, 0)).toArray(nor, k);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  if (nor) g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  return g;
}
