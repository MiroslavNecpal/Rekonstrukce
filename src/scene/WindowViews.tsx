import { useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';
import { PANORAMA, poskladajPanoramu } from './panorama';
/*
 * Výhľad z okien: panoráma z vlastných fotiek (podklady/vyhlad/*.jpg – mimo gitu, do repa sa
 * nedostanú; pozri panorama.ts). Ak súbory chýbajú, výhľad sa nezobrazí.
 * Zobrazuje sa iba pri prechádzke ako valcová plocha okolo západnej a severnej fasády.
 */
import { viewFiles as files } from './viewFiles';
const urlOf = (name: string) => Object.entries(files).find(([k]) => k.split('/').pop()!.startsWith(name))?.[1];

/** stred valca (byt, m), polomer a výška očí na 2NP, v ktorej je horizont */
const STRED = { x: 4, z: -6 };
const POLOMER = 60;
const HORIZONT = 1.6;

/** časť valca videná zvnútra; u zľava doprava, v zdola hore (sever = −z, východ = +x) */
function oblukGeo(od: number, po: number) {
  const N = 32;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= N; i++) {
    const a = ((od + ((po - od) * i) / N) * Math.PI) / 180;
    for (const v of [0, 1]) {
      pos.push(Math.sin(a) * POLOMER, v ? PANORAMA.hore * POLOMER : -PANORAMA.dole * POLOMER, -Math.cos(a) * POLOMER);
      uv.push(i / N, v);
    }
    if (i) {
      const q = i * 2;
      idx.push(q - 2, q, q + 1, q - 2, q + 1, q - 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const nacitaj = (url: string) =>
  new Promise<HTMLImageElement>((ok, zle) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = zle;
    i.src = url;
  });

/** raz poskladané textúry (návrat do prechádzky ich neskladá znova) */
let hotove: Promise<THREE.Texture[]> | null = null;
function textury(): Promise<THREE.Texture[]> {
  const zapad = urlOf('zapad');
  const sever = urlOf('sever');
  if (!zapad || !sever) return Promise.resolve([]);
  return (hotove ??= Promise.all([nacitaj(zapad), nacitaj(sever)]).then(([z, s]) =>
    poskladajPanoramu(z, s).map((c) => {
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      return t;
    }),
  ));
}

export function WindowViews() {
  const [tex, setTex] = useState<THREE.Texture[]>([]);
  useEffect(() => {
    let zije = true;
    textury().then((t) => zije && setTex(t), () => undefined);
    return () => { zije = false; };
  }, []);
  const geo = useMemo(() => tex.map((_, i) => {
    const d = (PANORAMA.do - PANORAMA.od) / tex.length;
    return oblukGeo(PANORAMA.od + i * d, PANORAMA.od + (i + 1) * d);
  }), [tex]);
  return (
    <group position={[STRED.x, HORIZONT, STRED.z]}>
      {tex.map((t, i) => (
        <mesh key={i} geometry={geo[i]}>
          <meshBasicMaterial map={t} toneMapped={false} fog={false} />
        </mesh>
      ))}
    </group>
  );
}
