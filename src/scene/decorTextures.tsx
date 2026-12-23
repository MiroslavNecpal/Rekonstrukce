import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { useDecorMap } from './decorTex';
import { FABRIC_LOOK, fabricTextures, type FabricKind } from './fabricTextures';
import { povrchDekoru } from './realisticky/povrchy';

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

/**
 * Čalúnený diel (sedák, operadlo, podsedák): kváder so zaoblenými hranami – látka cez hranu
 * prechádza oblúkom ako na skutočnom gauči. UV sa premietnu z polohy podľa smeru normály v metroch,
 * takže tkanina má všade rovnakú mierku.
 */
export function SoftBox({ w, h, d, radius }: { w: number; h: number; d: number; radius: number }) {
  const g = useMemo(() => {
    const r = Math.min(radius, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4);
    const geo = new RoundedBoxGeometry(w, h, d, 3, Math.max(r, 1e-4));
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    const nrm = geo.getAttribute('normal') as THREE.BufferAttribute;
    const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const ax = Math.abs(nrm.getX(i));
      const ay = Math.abs(nrm.getY(i));
      const az = Math.abs(nrm.getZ(i));
      const [u, v] = ax >= ay && ax >= az ? [pos.getZ(i), pos.getY(i)] : ay >= az ? [pos.getX(i), pos.getZ(i)] : [pos.getX(i), pos.getY(i)];
      uv.setXY(i, u, v);
    }
    uv.needsUpdate = true;
    return geo;
  }, [w, h, d, radius]);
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
  fabric,
}: {
  tex?: string;
  color: string;
  roughness: number;
  metalness?: number;
  opacity?: number;
  emissive?: string;
  /** tkanina: kresba vlákien (násobí farbu) a normálová mapa väzby */
  fabric?: FabricKind;
}) {
  const decorMap = useDecorMap(tex);
  const f = fabric ? fabricTextures(fabric) : null;
  const sheenColor = useMemo(() => new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.35), [color]);
  if (fabric && f) {
    // tkanina: farba × mramorovanie (stiahnutá vzorka dekoru má prednosť), reliéf väzby, zamatový lesk
    const look = FABRIC_LOOK[fabric];
    // koberec: fotka dosky dekoru by pôsobila ako laminát – farba dekoru a vlastná kresba vlasu
    const img = fabric === 'koberec' ? null : decorMap;
    return (
      <meshPhysicalMaterial
        key={`fabric-${fabric}-${img ? 'map' : 'flat'}`}
        map={img ?? f.mottle}
        normalMap={f.normal}
        normalScale={new THREE.Vector2(look.normalScale, look.normalScale)}
        color={img ? '#ffffff' : color}
        roughness={Math.max(roughness, look.roughness)}
        sheen={look.sheen}
        sheenRoughness={look.sheenRoughness}
        sheenColor={sheenColor}
        transparent={opacity !== undefined}
        opacity={opacity ?? 1}
        side={opacity !== undefined ? THREE.DoubleSide : THREE.FrontSide}
      />
    );
  }
  const map = decorMap;
  return (
    <meshStandardMaterial
      key={map ? 'map' : 'flat'}
      userData-dekor={map ? tex : undefined}
      // odtieň dreva bez vzorky výrobcu (stôl, stoličky): kresbu dostane vo fotke
      userData-drevo={!map && !!tex && povrchDekoru(tex).druh === 'drevo'}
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
