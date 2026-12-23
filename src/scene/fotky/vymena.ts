/**
 * Výmena dekoru v hotovej fotke. K fotke sú uložené dva obrázky toho istého miesta s neutrálnymi
 * povrchmi (priemerná farba dekoru bez kresby): `n` = celé svetlo, `d` = bez lesku. Nový povrch je potom
 * lesk + rozptýlené svetlo × (nová farba / neutrálna farba). Kde je ktorý povrch, určuje živá 3D scéna.
 */
import * as THREE from 'three';
import { fabricTextures } from '../fabricTextures';
import { metreUV, nacitajDrevo } from '../realisticky/scena';
import { tkanina } from '../realisticky/textury';

/** obrázky na výmenu sú tmavšie než fotka, aby slnečné miesta neboli vypálené (z bielej sa svetlo nedá spätne vypočítať) */
export const STLMENIE = 0.4;
let priadza: THREE.Texture | null = null;

/** kresba dreva z fotky; null = ešte sa sťahuje, false = nedá sa načítať (ostane farba) */
let kresba: { map: THREE.Texture; zosilni: number } | null | false | undefined;
function kresbaDreva() {
  if (kresba === undefined) {
    kresba = null;
    nacitajDrevo().then((x) => (kresba = x), () => (kresba = false));
  }
  return kresba;
}
const zjemnene = new WeakMap<THREE.Texture, THREE.Texture>();
/** polovičný kontrast: zblízka sú rebrá vidieť, z druhého konca izby nepôsobia ako pásy */
function zjemnena(t: THREE.CanvasTexture): THREE.Texture {
  let n = zjemnene.get(t);
  if (!n) {
    const img = t.image as HTMLCanvasElement;
    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    const g = c.getContext('2d')!;
    g.fillStyle = '#d8d8d8';
    g.fillRect(0, 0, c.width, c.height);
    g.globalAlpha = 0.45;
    g.drawImage(img, 0, 0);
    n = t.clone();
    n.source = new THREE.Source(c);
    n.needsUpdate = true;
    zjemnene.set(t, n);
  }
  return n;
}
/** kvádre s kresbou na tom istom mieste, kde ju má fotka (reliéf dreva v nej ostáva) */
const sVlaknami = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();
function vlakna(g: THREE.BufferGeometry): THREE.BufferGeometry {
  if (g.type !== 'BoxGeometry') return g;
  let n = sVlaknami.get(g);
  if (!n) {
    const p = (g as THREE.BoxGeometry).parameters;
    n = metreUV(new THREE.BoxGeometry(p.width, p.height, p.depth), [p.width, p.height, p.depth], true);
    sVlaknami.set(g, n);
  }
  return n;
}

/** neutrálna farba (lineárna), podpis a skutočná priemerná farba povrchu pri fotení, podľa polohy a rozmeru plochy */
export type Plochy = Record<string, [number, number, number, string, number, number, number]>;
type Std = THREE.MeshStandardMaterial;
type Plocha = THREE.Mesh<THREE.BufferGeometry, Std>;

const viditelny = (o: THREE.Object3D | null): boolean => {
  for (; o; o = o.parent) if (!o.visible) return false;
  return true;
};
const jePlocha = (o: THREE.Object3D): o is Plocha => {
  const m = o as Plocha;
  return m.isMesh && !Array.isArray(m.material) && m.material instanceof THREE.MeshStandardMaterial && m.material.visible && !m.material.transparent && viditelny(m);
};

const obrazok = (t: THREE.Texture) => t.image as (CanvasImageSource & { width: number; height: number; complete?: boolean }) | undefined;
const nacitany = (t: THREE.Texture) => {
  const i = obrazok(t);
  return !!i && i.width > 0 && i.complete !== false;
};
const priemery = new WeakMap<object, THREE.Color>();
function priemerTextury(t: THREE.Texture): THREE.Color {
  const img = obrazok(t)!;
  return priemery.get(img) ?? spocitajPriemer(img, img);
}
function spocitajPriemer(zdroj: CanvasImageSource, img: object): THREE.Color {
  const N = 64;
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.imageSmoothingQuality = 'high';
  g.drawImage(zdroj, 0, 0, N, N);
  const d = g.getImageData(0, 0, N, N).data;
  const s = new THREE.Color(0, 0, 0), x = new THREE.Color();
  for (let i = 0; i < d.length; i += 4) s.add(x.setRGB(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255, THREE.SRGBColorSpace));
  s.multiplyScalar(1 / (N * N));
  priemery.set(img, s);
  return s;
}
const pocitaSa = new WeakSet<object>();
/** priemer vzorky sa počíta mimo hlavného vlákna, aby zmena dekoru nezasekla obraz; true = už je hotový */
function maPriemer(t: THREE.Texture): boolean {
  const img = obrazok(t)!;
  if (priemery.has(img)) return true;
  const url = (img as unknown as HTMLImageElement).src;
  // kreslené textúry (tkaniny) sú malé a hneď v pamäti
  if (!url || typeof createImageBitmap === 'undefined') return true;
  if (!pocitaSa.has(img)) {
    pocitaSa.add(img);
    void fetch(url)
      .then((r) => r.blob())
      .then((b) => createImageBitmap(b, { resizeWidth: 64, resizeHeight: 64, resizeQuality: 'high', colorSpaceConversion: 'none' }))
      .then((b) => spocitajPriemer(b, img), () => priemerTextury(t));
  }
  return false;
}
/** v pokoji pripraví kresby látok a dreva, aby na ne nečakala prvá zmena; po jednej, true = niečo urobil */
export function predohrejPovrchy(): boolean {
  if (kresbaDreva() === null) return false;
  if (!priadza) {
    priadza = tkanina().map;
    priemerTextury(priadza);
    return true;
  }
  for (const druh of ['latka', 'mansester', 'koberec', 'zaclona'] as const) {
    if (predohriate.has(druh)) continue;
    predohriate.add(druh);
    const f = fabricTextures(druh);
    priemerTextury(f.mottle);
    if (druh === 'mansester' || druh === 'koberec') priemerTextury(zjemnena(f.map));
    return true;
  }
  return false;
}
const predohriate = new Set<string>();
/** priemerná farba povrchu */
function priemer(m: Std): THREE.Color {
  const c = m.color.clone();
  return m.map ? c.multiply(priemerTextury(m.map)) : c;
}
/**
 * Farba povrchu v obrázkoch na výmenu. Dekory a látky sú sivé: delenie farbou s takmer nulovou zložkou
 * (modrá v dreve) by zosilnilo chyby obrázka na farebné fľaky.
 */
function neutralna(m: Std): THREE.Color {
  const c = priemer(m);
  if (m.userData.dekor || (m instanceof THREE.MeshPhysicalMaterial && m.sheen > 0)) {
    const l = Math.min(0.7, Math.max(0.18, 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b));
    return c.setRGB(l, l, l);
  }
  return c.setRGB(Math.max(c.r, 0.02), Math.max(c.g, 0.02), Math.max(c.b, 0.02));
}
const podpis = (m: Std) => (m.map ? `${(m.userData.dekor as string | undefined) ?? ''}|${m.map.repeat.x.toFixed(2)}|${m.map.repeat.y.toFixed(2)}` : '');

/** plochy scény s kľúčom podľa polohy, rozmeru a natočenia */
function plochySceny(ziva: THREE.Object3D): [string, Plocha][] {
  const out: [string, Plocha][] = [];
  const pocet = new Map<string, number>();
  const v = new THREE.Vector3();
  const mm = (x: number) => Math.round(x * 1000 + 0.237);
  ziva.updateMatrixWorld(true);
  ziva.traverse((o) => {
    if (!jePlocha(o) || (o as unknown as THREE.InstancedMesh).isInstancedMesh || o.material.vertexColors) return;
    const g = o.geometry;
    if (!g.boundingBox) g.computeBoundingBox();
    const b = g.boundingBox!;
    const a = b.getCenter(v).applyMatrix4(o.matrixWorld).toArray().map(mm);
    const h = b.max.clone().applyMatrix4(o.matrixWorld).toArray().map(mm);
    const k = [...a, ...h].join(',');
    const n = pocet.get(k) ?? 0;
    pocet.set(k, n + 1);
    out.push([n ? `${k}#${n}` : k, o]);
  });
  return out;
}

export function zapisPlochy(ziva: THREE.Scene): Plochy {
  const z = (x: number) => Math.round(x * 1e4) / 1e4;
  return Object.fromEntries(plochySceny(ziva).map(([k, m]) => {
    const c = neutralna(m.material);
    return [k, [z(c.r), z(c.g), z(c.b), podpis(m.material), ...(priemer(m.material).toArray().map(z) as [number, number, number])]];
  }));
}

/** prefarbí scénu výpočtu na neutrálne povrchy; `lesk` false = iba rozptýlené svetlo */
export function neutralizuj(scena: THREE.Scene, lesk: boolean): () => void {
  const nove = new Map<THREE.Material, THREE.Material>();
  scena.traverse((o) => {
    const mesh = o as Plocha;
    const ziva = mesh.userData.ziva as Plocha | undefined;
    if (!mesh.isMesh || !ziva || !jePlocha(ziva) || (mesh as unknown as THREE.InstancedMesh).isInstancedMesh || ziva.material.vertexColors) return;
    const povodny = (mesh.userData.povodny ??= mesh.material) as Std;
    let n = nove.get(povodny) as THREE.MeshPhysicalMaterial | undefined;
    if (!n) {
      n = new THREE.MeshPhysicalMaterial({
        color: neutralna(ziva.material), roughness: povodny.roughness, metalness: povodny.metalness, side: povodny.side,
        emissive: povodny.emissive, emissiveIntensity: povodny.emissiveIntensity,
        // reliéf dekoru by v novom dekore presvital, omietka ostáva
        normalMap: ziva.material.map ? null : povodny.normalMap, normalScale: povodny.normalScale,
        specularIntensity: lesk ? 1 : 0,
      });
      const f = povodny as THREE.MeshPhysicalMaterial;
      if (lesk && f.sheen) {
        n.sheen = f.sheen;
        n.sheenRoughness = f.sheenRoughness;
        n.sheenColor.copy(f.sheenColor);
      }
      nove.set(povodny, n);
    }
    mesh.material = n;
  });
  return () => nove.forEach((m) => m.dispose());
}

export type Pomer = { scena: THREE.Scene; /** počet plôch s iným povrchom než na fotke */ zmenene: number; uprac: () => void };

/**
 * Scéna, ktorá kreslí nová farba / neutrálna farba (alfa 1) na zmenených plochách a nulu inde.
 * null = vzorky ešte nie sú načítané.
 */
export function scenaPomeru(ziva: THREE.Object3D, plochy: Plochy, /** pre fotku prázdneho bytu: bez pohyblivých vecí a voči skutočnej farbe na fotke */ prazdna?: (o: THREE.Object3D) => boolean): Pomer | null {
  const out = new THREE.Scene();
  const mats: THREE.Material[] = [];
  const zakryva = new Map<THREE.Side, THREE.Material>();
  const vsetky = plochySceny(ziva);
  const kluce = new Map<THREE.Object3D, string>(vsetky.map(([k, m]) => [m, k]));
  const vzorky = new Set(vsetky.map(([, m]) => m.material.map).filter((t) => !!t));
  if ([...vzorky].some((t) => !nacitany(t))) return null;
  if ([...vzorky].filter((t) => !maPriemer(t)).length) return null;
  if (vsetky.some(([, m]) => m.material.userData.drevo) && kresbaDreva() === null) return null;
  let zmenene = 0;
  ziva.traverse((o) => {
    if (!jePlocha(o) || prazdna?.(o)) return;
    const m = o.material;
    const p = plochy[kluce.get(o) ?? ''];
    let mat: THREE.Material | undefined;
    let geo = o.geometry;
    if (p) {
      const c = priemer(m);
      const ina = p[3] !== podpis(m) || [c.r, c.g, c.b].some((x, i) => Math.abs(x - (p[4 + i] as number)) > 0.004 + 0.03 * (p[4 + i] as number));
      if (ina) {
        zmenene++;
        mat = new THREE.MeshBasicMaterial({ map: m.map, side: m.side, toneMapped: false });
        const farba = m.color.clone();
        if (m.map && obrazok(m.map) === obrazok(fabricTextures('latka').mottle)) {
          // látka má na fotke skutočnú priadzu, nie iba mramorovanie z 3D
          priadza ??= tkanina().map;
          (mat as THREE.MeshBasicMaterial).map = priadza;
          farba.copy(c).multiplyScalar(1 / priemerTextury(priadza).g);
        }
        for (const druh of ['mansester', 'koberec'] as const) {
          // rebrá manšestra a slučky koberca: na fotke boli iba v reliéfe, ktorý neutrálny obrázok nemá
          const f = fabricTextures(druh);
          if (!m.map || obrazok(m.map) !== obrazok(f.mottle)) continue;
          const t = zjemnena(f.map);
          (mat as THREE.MeshBasicMaterial).map = t;
          farba.copy(c).multiplyScalar(1 / priemerTextury(t).g);
        }
        if (m.userData.drevo && kresba) {
          (mat as THREE.MeshBasicMaterial).map = kresba.map;
          farba.multiplyScalar(kresba.zosilni);
          geo = vlakna(geo);
        }
        const [r, g, b] = prazdna ? [p[4], p[5], p[6]].map((x) => Math.max(x, 0.02)) : p;
        (mat as THREE.MeshBasicMaterial).color.setRGB(farba.r / r, farba.g / g, farba.b / b);
        mats.push(mat);
      }
    }
    if (!mat) {
      mat = zakryva.get(m.side);
      if (!mat) {
        mat = new THREE.MeshBasicMaterial({ color: 0, opacity: 0, transparent: true, blending: THREE.NoBlending, depthWrite: true, side: m.side });
        zakryva.set(m.side, mat);
        mats.push(mat);
      }
    }
    const im = o as unknown as THREE.InstancedMesh;
    const n = im.isInstancedMesh ? new THREE.InstancedMesh(geo, mat, im.count) : new THREE.Mesh(geo, mat);
    if (im.isInstancedMesh) (n as THREE.InstancedMesh).instanceMatrix = im.instanceMatrix;
    n.matrixAutoUpdate = false;
    n.matrix.copy(o.matrixWorld);
    if (m.polygonOffset) n.matrix.elements[13] += 0.0006;
    out.add(n);
  });
  out.updateMatrixWorld(true);
  return { scena: out, zmenene, uprac: () => mats.forEach((x) => x.dispose()) };
}

/** prevod medzi jasom scény a fotkou (tam a späť) a výsledné ladenie farieb */
export const TON = /* glsl */ `
        // Khronos Neutral, jas je už vo fotke
        vec3 tam(vec3 c){
          float x = min(c.r, min(c.g, c.b)); c -= x < 0.08 ? x - 6.25 * x * x : 0.04;
          float p = max(c.r, max(c.g, c.b)); if (p < 0.76) return c;
          float q = 1.0 - 0.0576 / (p + 0.24 - 0.76); c *= q / p;
          return mix(c, vec3(q), 1.0 - 1.0 / (0.15 * (p - q) + 1.0));
        }
        vec3 spat(vec3 c){
          float q = max(c.r, max(c.g, c.b));
          if (q > 0.76) {
            float qq = min(q, 0.985), p = 0.0576 / (1.0 - qq) - 0.24 + 0.76;
            c = max((c - q) * (0.15 * (p - qq) + 1.0) + qq, 0.0) * p / qq;
          }
          float y = max(min(c.r, min(c.g, c.b)), 0.0);
          return c + (y < 0.04 ? 0.4 * sqrt(y) - y : 0.04);
        }
        // fotografický kontrast: hlbšie tiene, pokojnejšie farby
        vec3 fotograficky(vec3 c){
          vec3 f = pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
          f = mix(f, f * f * (3.0 - 2.0 * f), 0.4);
          f = mix(vec3(dot(f, vec3(0.2126, 0.7152, 0.0722))), f, 0.94);
          return pow(f, vec3(2.2));
        }
`;

/** Stena kocky: fotka, na zmenených plochách prepočítaná na nový povrch. */
export class StenaMaterial extends THREE.ShaderMaterial {
  constructor() {
    super({
      transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
      uniforms: { fotka: { value: null }, vyrez: { value: new THREE.Vector4(1, 1, 0, 0) }, n: { value: null }, d: { value: null }, pomer: { value: null }, vymen: { value: 0 }, sila: { value: 1 }, doObrazu: { value: 0 } },
      vertexShader: /* glsl */ `varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D fotka, n, d, pomer; uniform vec4 vyrez; uniform float vymen, sila, doObrazu; varying vec2 vU;
        ${TON}
        // vyhladí škvrny z kompresie (v tmavom dekore by ich nová farba zosilnila), hrany a tiene ostanú
        void svetlo(out vec3 dd, out vec3 nn){
          vec3 d0 = texture2D(d, vU).rgb, sd = vec3(0.0), sn = vec3(0.0);
          float l0 = dot(d0, vec3(0.3333)), sw = 0.0; vec2 px = 4.0 / vec2(textureSize(d, 0));
          for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) {
            vec2 u = vU + vec2(x, y) * px;
            vec3 q = texture2D(d, u).rgb;
            float e = (dot(q, vec3(0.3333)) - l0) / (0.16 * l0 + 0.006), w = exp(-e * e);
            sd += q * w; sn += texture2D(n, u).rgb * w; sw += w;
          }
          dd = sd / sw; nn = sn / sw;
        }
        void main(){
          vec3 c = texture2D(fotka, vU * vyrez.xy + vyrez.zw).rgb;
          if (vymen > 0.5) {
            vec4 r = texelFetch(pomer, ivec2(gl_FragCoord.xy), 0);
            if (r.a > 0.01) {
              // fotka prázdneho bytu nemá neutrálne obrázky: priamo pomer novej a pôvodnej farby
              if (vymen > 1.5) c = mix(c, tam(spat(c) * r.rgb / r.a), min(r.a, 1.0)); else {
              vec3 dd, nn; svetlo(dd, nn); dd = spat(dd);
              vec3 s = max(spat(nn) - dd, 0.0);
              c = mix(c, tam((s + dd * r.rgb / r.a) / ${STLMENIE.toFixed(2)}), min(r.a, 1.0));
            } }
          }
          // mimo snímky domčeka (vysoké alebo úzke okno) prejde natiahnutý okraj do čistej zeme
          vec2 von = max(-vU, vU - 1.0);
          c = mix(c, texture2D(fotka, vec2(0.005, 0.5)).rgb, smoothstep(0.0, 0.3, max(von.x, von.y)));
          // nespracovaný obraz pre vkladanie presunutého nábytku
          if (doObrazu > 0.5) { gl_FragColor = doObrazu > 1.5 ? vec4(c, 1.0) : sRGBTransferOETF(vec4(clamp(c, 0.0, 1.0), 1.0)); return; }
          c = fotograficky(c);
          gl_FragColor = vec4(c, sila);
          #include <colorspace_fragment>
        }`,
    });
  }
}
