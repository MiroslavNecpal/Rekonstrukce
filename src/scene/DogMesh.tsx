import { useMemo } from 'react';
import * as THREE from 'three';
import { dogShape, EYE, EYE_DIR, type DogPose } from './dogShape';

/**
 * Pes ako doplnok (čokoládový stavač podľa fotiek): telo je jedna hladká sieť z `dogShape`,
 * oči (jantárové, lesklé) a ovisnuté uši sú samostatné, lebo sú tenšie ako mriežka siete.
 * (x, y) v mm v pôdoryse, z = výška podložky; pes hľadí na juh (−y), natočenie dá doplnok.
 */
/** ucho: sploštený elipsoid, ktorý sa nahor zužuje a jemne prehýba k hlave (vonkajšia strana +x) */
const EAR = (() => {
  const g = new THREE.SphereGeometry(1, 28, 20);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    const t = (y + 1) / 2; // 0 dole, 1 hore
    const w = 1 - 0.45 * t * t;
    p.setXYZ(i, p.getX(i) * 0.011 - 0.012 * t * t, y * 0.09, p.getZ(i) * 0.046 * w);
  }
  g.computeVertexNormals();
  return g;
})();

export function DogMesh({ pose, x, y, z }: { pose: DogPose; x: number; y: number; z: number }) {
  const shape = useMemo(() => dogShape(pose), [pose]);
  return (
    <group position={[x / 1000, z / 1000, -y / 1000]}>
      <mesh geometry={shape.geometry} castShadow receiveShadow>
        <meshPhysicalMaterial vertexColors roughness={0.78} sheen={0.35} sheenRoughness={0.8} sheenColor="#6E4A38" />
      </mesh>
      <group position={shape.headAt} rotation-x={shape.headPitch}>
        {[-1, 1].map((s) => (
          <group key={s}>
            {/* oko: jantárová dúhovka, tmavá zrenička, lesk */}
            {/* tmavé viečko okolo oka */}
            <mesh position={[s * (EYE[0] - EYE_DIR[0] * 0.006), EYE[1], EYE[2] - EYE_DIR[2] * 0.006]} scale={[1.3, 1.12, 1.3]}>
              <sphereGeometry args={[0.0115, 20, 14]} />
              <meshStandardMaterial color="#1E130F" roughness={0.4} />
            </mesh>
            <mesh position={[s * EYE[0], EYE[1], EYE[2]]}>
              <sphereGeometry args={[0.0115, 20, 14]} />
              <meshPhysicalMaterial color="#7A4416" roughness={0.05} clearcoat={1} clearcoatRoughness={0.02} />
            </mesh>
            <mesh position={[s * (EYE[0] + EYE_DIR[0] * 0.0085), EYE[1] + EYE_DIR[1] * 0.0085, EYE[2] + EYE_DIR[2] * 0.0085]}>
              <sphereGeometry args={[0.0048, 12, 10]} />
              <meshStandardMaterial color="#120C0A" roughness={0.05} />
            </mesh>
            {/* ucho: hore úzke a nasadené vysoko, nadol širšie, zaoblený koniec pri sánke, prilieha k lícu */}
            <mesh geometry={EAR} position={[s * 0.061, -0.03, -0.012]} rotation={[0.1, s * -0.14, s * 0.06]} scale={[s, 1, 1]} castShadow>
              <meshStandardMaterial color="#462B20" roughness={0.82} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
}
