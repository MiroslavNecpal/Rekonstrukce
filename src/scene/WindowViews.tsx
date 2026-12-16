import { useMemo } from 'react';
import * as THREE from 'three';

/*
 * Výhľad z okien: výrezy z vlastných fotiek z okien (podklady/vyhlad/*.jpg – mimo gitu,
 * do repa sa nedostanú). Ak súbory chýbajú, výhľad sa nezobrazí.
 * Zobrazuje sa iba pri prechádzke ako kulisa 25 m pred fasádou, horizont fotky vo výške očí.
 */
import { viewFiles as files } from './viewFiles';
const urlOf = (name: string) => Object.entries(files).find(([k]) => k.split('/').pop()!.startsWith(name))?.[1];

const MM = 0.001;
/** fasády s oknami (mm): sever = obývačka a balkón, západ = izba, spálňa, roh obývačky */
const VIEWS = [
  { name: 'sever', center: { x: 4000, y: 11188 + 25000 }, rotY: 0, width: 60000 },
  { name: 'zapad', center: { x: -24 - 25000, y: 6000 }, rotY: Math.PI / 2, width: 60000 },
] as const;
/** výška kulisy; horizont fotky (~ polovica) vo výške očí na 2NP */
const HEIGHT = 26000;
const HORIZON = 1600;

function ViewPlane({ url, center, rotY, width }: { url: string; center: { x: number; y: number }; rotY: number; width: number }) {
  const tex = useMemo(() => {
    const t = new THREE.TextureLoader().load(url, (img) => {
      // šírka dlaždice podľa pomeru strán fotky, zrkadlové opakovanie (bez švov)
      const aspect = img.image.width / img.image.height;
      img.repeat.set(width / (HEIGHT * aspect), 1);
      img.needsUpdate = true;
    });
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.MirroredRepeatWrapping;
    return t;
  }, [url, width]);
  return (
    <mesh position={[center.x * MM, HORIZON * MM, -center.y * MM]} rotation-y={rotY}>
      <planeGeometry args={[width * MM, HEIGHT * MM]} />
      <meshBasicMaterial map={tex} toneMapped={false} fog={false} />
    </mesh>
  );
}

export function WindowViews() {
  return (
    <group>
      {VIEWS.map((v) => {
        const url = urlOf(v.name);
        return url ? <ViewPlane key={v.name} url={url} center={v.center} rotY={v.rotY} width={v.width} /> : null;
      })}
    </group>
  );
}

