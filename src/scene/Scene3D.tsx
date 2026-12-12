import { Canvas } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer, OrbitControls } from '@react-three/drei';
import { Suspense, useMemo } from 'react';
import type { Building } from '../types/model';
import { isVisibleIn } from '../types/model';
import { wallToBox, wallTone } from '../geometry/walls';
import { useApp } from '../store/useApp';
import { palette, wallColors } from '../theme';

type Props = { building: Building };

/** 3D pohľad „domček": byt bez stropu, otáčanie a zoom myšou alebo trackpadom. */
export function Scene3D({ building }: Props) {
  const viewState = useApp((s) => s.viewState);

  const boxes = useMemo(
    () =>
      building.walls
        .filter((w) => isVisibleIn(w.status, viewState))
        .map((w) => wallToBox(w, building.ceilingHeight)),
    [building, viewState],
  );

  // stred bytu, aby sa kamera točila okolo neho
  const center = useMemo(() => {
    const xs = building.walls.flatMap((w) => [w.start.x, w.end.x]);
    const ys = building.walls.flatMap((w) => [w.start.y, w.end.y]);
    return [
      (Math.min(...xs) + Math.max(...xs)) / 2000,
      0,
      -(Math.min(...ys) + Math.max(...ys)) / 2000,
    ] as [number, number, number];
  }, [building]);

  return (
    <Canvas shadows camera={{ position: [center[0] + 6, 7, center[2] + 7], fov: 40 }} dpr={[1, 2]}>
      <color attach="background" args={[palette.paper]} />
      <ambientLight intensity={0.9} />
      <hemisphereLight args={["#ffffff", "#d9d2c7", 0.8]} />
      <directionalLight position={[-6, 9, -4]} intensity={2.2} castShadow shadow-mapSize={[2048, 2048]} />
      {/* Lokálne generované okolie (bez sťahovania HDRI z internetu) */}
      <Suspense fallback={null}>
        <Environment resolution={256}>
          <Lightformer intensity={1.2} position={[0, 5, -9]} scale={[10, 5, 1]} />
          <Lightformer intensity={0.6} position={[-9, 3, 0]} rotation-y={Math.PI / 2} scale={[10, 3, 1]} />
          <Lightformer intensity={0.4} position={[9, 3, 0]} rotation-y={-Math.PI / 2} scale={[10, 3, 1]} />
        </Environment>
      </Suspense>

      {/* podlaha */}
      <mesh rotation-x={-Math.PI / 2} position={[center[0], 0, center[2]]} receiveShadow>
        <planeGeometry args={[30, 30]} />
        <meshStandardMaterial color={palette.cloudDancer} />
      </mesh>

      {boxes.map((b) => {
        const tone = wallTone(b.status, viewState);
        return (
          <mesh key={b.id} position={b.position} rotation-y={b.rotationY} castShadow receiveShadow>
            <boxGeometry args={b.size} />
            <meshStandardMaterial
              color={wallColors[tone]}
              roughness={0.9}
              transparent={tone === 'demolished'}
              opacity={tone === 'demolished' ? 0.75 : 1}
            />
          </mesh>
        );
      })}

      <ContactShadows position={[center[0], 0.001, center[2]]} scale={20} opacity={0.35} blur={2.5} />
      <OrbitControls target={center} makeDefault maxPolarAngle={Math.PI / 2.05} enableDamping />
    </Canvas>
  );
}
