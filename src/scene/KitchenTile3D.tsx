import { useMemo } from 'react';
import * as THREE from 'three';
import { kitchenTileOutline, type KitchenTile } from '../../data/building/dlazba-kuchyna';
import { tileById } from '../../data/catalog/povrchy';
import type { Variant } from '../../data/variants/varianty';
import { POVODNE } from '../store/fotka';
import { tileNormalMap, tileRoughness, tileTexture } from './materials';

const MM = 1 / 1000;

/** Dlažba v kuchyni nad parketou (bez voľby tvar ako na fotkách). */
export function KitchenTile3D({ variant, kitTile = POVODNE.kitTile }: { variant: Variant; kitTile?: KitchenTile }) {
  const outline = kitchenTileOutline(kitTile);
  const tile = tileById(variant.surfaces.kitFloor) ?? tileById(variant.surfaces.bathFloor)!;
  const map = useMemo(() => tileTexture(tile.farba, tile.format[0], tile.format[1], tile.povrch), [tile]);
  const normalMap = useMemo(() => tileNormalMap(tile.format[0], tile.format[1], tile.povrch), [tile]);
  const shape = useMemo(() => (outline ? new THREE.Shape(outline.map((p) => new THREE.Vector2(p.x * MM, p.y * MM))) : null), [outline]);
  if (!shape) return null;
  return (
    <group userData={{ dlazba: true }}>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.003, 0]} receiveShadow>
        <shapeGeometry args={[shape]} />
        <meshStandardMaterial map={map} normalMap={normalMap} roughness={tileRoughness(tile.povrch)} polygonOffset polygonOffsetFactor={-1} />
      </mesh>
    </group>
  );
}
