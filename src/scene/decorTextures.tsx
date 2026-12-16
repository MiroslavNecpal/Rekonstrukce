import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { useDecorMap } from './decorTex';

/**
 * Kváder s UV v metroch (každá stena podľa svojich rozmerov) – textúra dekoru sa na čelách,
 * bokoch aj doskách opakuje v rovnakej mierke a kresba nie je natiahnutá.
 */
export function MeterBox({ w, h, d }: { w: number; h: number; d: number }) {
  const g = useMemo(() => {
    const geo = new THREE.BoxGeometry(w, h, d);
    const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
    // poradie stien: +x, −x, +y, −y, +z, −z (po 4 vrcholy); u, v ∈ 0..1 → metre
    const span: [number, number][] = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) {
      const i = f * 4 + k;
      uv.setXY(i, uv.getX(i) * span[f][0], uv.getY(i) * span[f][1]);
    }
    uv.needsUpdate = true;
    return geo;
  }, [w, h, d]);
  useEffect(() => () => g.dispose(), [g]);
  return <primitive object={g} attach="geometry" />;
}

/** Materiál dielu: so stiahnutou vzorkou dekoru textúra, inak farba. */
export function PartMaterial({
  tex,
  color,
  roughness,
  metalness = 0,
  opacity,
  emissive,
}: {
  tex?: string;
  color: string;
  roughness: number;
  metalness?: number;
  opacity?: number;
  emissive?: string;
}) {
  const map = useDecorMap(tex);
  return (
    <meshStandardMaterial
      key={map ? 'map' : 'flat'}
      map={map}
      color={map ? '#ffffff' : color}
      roughness={roughness}
      metalness={metalness}
      transparent={opacity !== undefined}
      opacity={opacity ?? 1}
      emissive={emissive ?? '#000000'}
      emissiveIntensity={emissive ? 2 : 0}
    />
  );
}
