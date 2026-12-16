import { useMemo, useState } from 'react';
import { useThree } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { kitchenTileHandles, kitchenTileOutline } from '../../data/building/dlazba-kuchyna';
import { tileById } from '../../data/catalog/povrchy';
import type { Variant } from '../../data/variants/varianty';
import { useApp } from '../store/useApp';
import { tileNormalMap, tileRoughness, tileTexture } from './materials';
import { dragOnFloor } from './moveFixture';

const MM = 1 / 1000;

/** Dlažba v kuchyni nad parketou; pri otvorenom paneli úchyty na zmenu rozmerov ťahaním. */
export function KitchenTile3D({ variant }: { variant: Variant }) {
  const kitTile = useApp((s) => s.kitTile);
  const editing = useApp((s) => s.leftPanel === 'kitTile' && s.viewMode === 'dollhouse');
  const outline = kitchenTileOutline(kitTile);
  const tile = tileById(variant.surfaces.kitFloor) ?? tileById(variant.surfaces.bathFloor)!;
  const map = useMemo(() => tileTexture(tile.farba, tile.format[0], tile.format[1], tile.povrch), [tile]);
  const normalMap = useMemo(() => tileNormalMap(tile.format[0], tile.format[1], tile.povrch), [tile]);
  const shape = useMemo(() => (outline ? new THREE.Shape(outline.map((p) => new THREE.Vector2(p.x * MM, p.y * MM))) : null), [outline]);
  if (!shape) return null;
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.003, 0]} receiveShadow>
        <shapeGeometry args={[shape]} />
        <meshStandardMaterial map={map} normalMap={normalMap} roughness={tileRoughness(tile.povrch)} polygonOffset polygonOffsetFactor={-1} />
      </mesh>
      {editing && kitchenTileHandles(kitTile).map((h) => <Handle key={h.id} id={h.id} />)}
    </group>
  );
}

function Handle({ id }: { id: string }) {
  const get = useThree((s) => s.get);
  const [hover, setHover] = useState(false);
  const kitTile = useApp((s) => s.kitTile);
  const h = kitchenTileHandles(kitTile).find((x) => x.id === id);
  if (!h) return null;
  return (
    <group position={[h.at.x * MM, 0.02, -h.at.y * MM]}>
      <mesh
        onPointerDown={(e) => {
          if (e.intersections[0]?.object !== e.object) return;
          e.stopPropagation();
          dragOnFloor(
            e,
            get,
            (p) => {
              const s = useApp.getState();
              const cur = kitchenTileHandles(s.kitTile).find((x) => x.id === id);
              if (cur) s.setKitTile(cur.apply(s.kitTile, p));
            },
            2,
          );
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHover(true);
          document.body.style.cursor = h.axis === 'x' ? 'ew-resize' : h.axis === 'y' ? 'ns-resize' : 'nwse-resize';
        }}
        onPointerOut={() => {
          setHover(false);
          document.body.style.cursor = '';
        }}
      >
        <cylinderGeometry args={[0.09, 0.09, 0.04, 24]} />
        <meshStandardMaterial color={hover ? '#7a3aa8' : '#5e2787'} emissive="#5e2787" emissiveIntensity={0.35} />
      </mesh>
      {hover && (
        <Html center position={[0, 0.25, 0]} className="kit-tile__tip" pointerEvents="none">
          {h.label}
        </Html>
      )}
    </group>
  );
}
