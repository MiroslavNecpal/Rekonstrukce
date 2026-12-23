import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { byt3kk } from '../../../data/building/byt-3kk';
import { materials } from '../materials';
import { electro } from '../../../data/building/elektro';
import { fabricTextures } from '../fabricTextures';
import { povrchDekoru } from './povrchy';
import { zelen, type Sklo } from './zelen';
import { dekorDreva, drevo, obrazok, omietka, parketa, perlicka, reliefZ, tkanina } from './textury';

export type Svetlo = {
  slnkoSmer: [number, number, number];
  slnko: number;
  obloha: number;
  /** sila denného svetla v oknách a jeho farba */
  okna: number;
  farba: [number, number, number];
  /** farba slnka; bez nej teplá podľa výšky nad obzorom */
  slnkoFarba?: [number, number, number];
  lampy: boolean;
  /** zasvietiť aj samo, keď je kamera v miestnosti bez okna */
  lampyAuto: boolean;
  /** bez skutočného výhľadu z okien (fotky idú na verejný web, výhľad by prezradil polohu bytu) */
  bezVyhladu?: boolean;
  /** iba veci s materiálmi, bez okolia a svetiel (presunutý nábytok vo fotke) */
  ibaVeci?: boolean;
  /** pohľad na byt zhora: bez stromov a stropov okolo */
  domcek?: boolean;
};

/** mesh, ktorý sa prenáša do výpočtu (nie čiary, popisky ani neviditeľné plochy na klikanie) */
const patriDnu = (m: THREE.Mesh): boolean => {
  if (!m.isMesh || Array.isArray(m.material) || !m.material.visible) return false;
  const x = m.material;
  if (!(x instanceof THREE.MeshStandardMaterial) && !(x instanceof THREE.MeshBasicMaterial && x.map && x.opacity === 1)) return false;
  return viditelny(m);
};

/** odtlačok obsahu scény: zmení sa pri inom dekore, kuse nábytku, polohe aj pri otváraní dverí */
export function odtlacok(ziva: THREE.Scene): number {
  let h = 0;
  const pridaj = (v: number) => {
    h = (Math.imul(h, 31) + v) | 0;
  };
  ziva.traverse((o) => {
    const m = o as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
    if (!patriDnu(m)) return;
    pridaj(m.geometry.id);
    const x = m.material;
    pridaj(x.color.getHex());
    pridaj(x.map ? x.map.id * 7 + x.map.version : 0);
    pridaj(Math.round(x.opacity * 100));
    const e = m.matrixWorld.elements;
    for (const i of [0, 1, 2, 4, 5, 6, 8, 9, 10, 12, 13, 14]) pridaj(Math.round(e[i] * 5000));
  });
  return h;
}

/** svietivosť jednej lampy (cd) */
const LAMPA = 10;
const LAMPA_FARBA = new THREE.Color(1, 0.975, 0.93);
/** väčšie textúry sa zmenšia (atlas výpočtu nezvláda strany nad 2048 px) */
const MAX_TEX = 2048;

const vyrobTextury = (dub: HTMLImageElement) => ({ drevo: drevo(dub), parketa: parketa(dub), omietka: omietka(), perlicka: perlicka(), tkanina: tkanina() });
/** iba kresba dreva pre odtiene bez vzorky výrobcu (výmena dekoru vo fotke) */
export const nacitajDrevo = () => obrazok(`${import.meta.env.BASE_URL}dekory/velke/egg-h3395-st12.webp`).catch(() => obrazok(`${import.meta.env.BASE_URL}dekory/egg-h3395-st12.webp`)).then(drevo);
let textury: Promise<ReturnType<typeof vyrobTextury>> | null = null;
/** kresba dreva, parkety a omietky sa počíta raz (niekoľko sekúnd), ďalšie zábery ju použijú znova */
export const nacitajTextury = () =>
  (textury ??= obrazok(`${import.meta.env.BASE_URL}dekory/velke/egg-h3395-st12.webp`).catch(() => obrazok(`${import.meta.env.BASE_URL}dekory/egg-h3395-st12.webp`)).then(
    vyrobTextury,
    (e) => {
      textury = null;
      throw e;
    },
  ));

/** obloha ako equirect HDR: svetlejšia pri obzore a okolo slnka, dole teplá zem */
function obloha(smer: THREE.Vector3): THREE.DataTexture {
  const W = 256, H = 128;
  const d = new Float32Array(W * H * 4);
  const v = new THREE.Vector3();
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const phi = ((i + 0.5) / W - 0.5) * Math.PI * 2;
      const th = ((j + 0.5) / H - 0.5) * Math.PI;
      v.set(Math.cos(th) * Math.cos(phi), Math.sin(th), Math.cos(th) * Math.sin(phi));
      const k = (j * W + i) * 4;
      const up = Math.max(0, v.y);
      const g = Math.pow(Math.max(0, v.dot(smer)), 12) * 1.6;
      const c = v.y > 0 ? [1.15 - 0.8 * up ** 0.5 + g, 1.2 - 0.42 * up ** 0.5 + g * 0.85, 1.3 - 0.12 * up ** 0.5 + g * 0.6] : [0.22, 0.24, 0.16];
      d[k] = c[0]; d[k + 1] = c[1]; d[k + 2] = c[2]; d[k + 3] = 1;
    }
  const t = new THREE.DataTexture(d, W, H, THREE.RGBAFormat, THREE.FloatType);
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.colorSpace = THREE.LinearSRGBColorSpace;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.wrapS = THREE.RepeatWrapping;
  t.needsUpdate = true;
  return t;
}

/** UV v metroch podľa smeru normály; pri dreve idú vlákna (v) pozdĺž najdlhšieho rozmeru */
export function metreUV(geo: THREE.BufferGeometry, [w, h, d]: number[], vlakna = false, rez = 0) {
  const pos = geo.getAttribute('position'), nrm = geo.getAttribute('normal'), uv = geo.getAttribute('uv') as THREE.BufferAttribute;
  // každý diel je z iného miesta dosky – susedné čelá nemajú rovnakú kresbu
  const posun = vlakna ? ((w * 7.13 + h * 3.71 + d * 5.37) % 1) * 1.3 : rez * 0.377;
  for (let i = 0; i < pos.count; i++) {
    const n = [Math.abs(nrm.getX(i)), Math.abs(nrm.getY(i)), Math.abs(nrm.getZ(i))];
    const p = [pos.getX(i) + w / 2, pos.getY(i) + h / 2, pos.getZ(i) + d / 2];
    const os = n[0] >= n[1] && n[0] >= n[2] ? 0 : n[1] >= n[2] ? 1 : 2;
    let [u, v] = os === 0 ? [2, 1] : os === 1 ? [0, 2] : [0, 1];
    // drevený dekor: na čelách vlákna zvislo ako v 3D, na vodorovných doskách a ich hranách pozdĺž
    if ((vlakna || (rez > 0 && (os === 1 || h < 0.06))) && [w, h, d][u] > [w, h, d][v]) [u, v] = [v, u];
    uv.setXY(i, p[u] + posun, p[v] + posun);
  }
  uv.needsUpdate = true;
  return geo;
}
/** kváder so skosenou hranou 1,5 mm (zachytí lesk svetla ako skutočná hrana) */
const skoseny = (w: number, h: number, d: number, vlakna: boolean, rez: number) =>
  metreUV(new RoundedBoxGeometry(w, h, d, 2, Math.min(0.0015, Math.min(w, h, d) / 4)), [w, h, d], vlakna, rez);

/** čalúnený diel: oblé hrany, vypuklé plochy a jemné nerovnosti látky; rozmery ostávajú v obryse dielu */
function vankus(w: number, h: number, d: number): THREE.BufferGeometry {
  const pol = [w / 2, h / 2, d / 2];
  const n = pol.map((q) => Math.max(6, Math.min(60, Math.round((q * 2) / 0.02))));
  const geo = new THREE.BoxGeometry(w, h, d, n[0], n[1], n[2]);
  const r = Math.min(0.055, w / 3, h / 3, d / 3);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const nrm = geo.getAttribute('normal');
  const kluce = new Map<string, number[]>();
  const p = [0, 0, 0];
  const faza = (w * 31 + d * 17 + h * 7) % 6.28;
  for (let i = 0; i < pos.count; i++) {
    p[0] = pos.getX(i); p[1] = pos.getY(i); p[2] = pos.getZ(i);
    const k = p.map((q) => q.toFixed(4)).join();
    (kluce.get(k) ?? kluce.set(k, []).get(k)!).push(i);
    const jadro = p.map((q, a) => Math.max(-pol[a] + r, Math.min(pol[a] - r, q)));
    const v = p.map((q, a) => q - jadro[a]);
    const L = Math.hypot(...v) || 1;
    // stred plochy ostáva na líci, k okrajom klesá (vankúš); do 20 mm
    const t = p.map((q, a) => Math.abs(q) / pol[a]);
    const os = [nrm.getX(i), nrm.getY(i), nrm.getZ(i)].findIndex((q) => Math.abs(q) > 0.5);
    const [a, b] = [0, 1, 2].filter((q) => q !== os);
    const pokles = 0.02 * Math.max(t[a] ** 3, t[b] ** 3) * (Math.min(pol[a], pol[b]) > 0.12 ? 1 : 0.3);
    const vlna = 0.0022 * (Math.sin(p[a] * 17 + p[b] * 7 + faza) + Math.sin(p[b] * 23 - p[a] * 11 + faza * 2)) + 0.0009 * Math.sin(p[a] * 47 + Math.sin(p[b] * 19) * 2 + faza);
    const dl = r - pokles - 0.003 + vlna;
    pos.setXYZ(i, jadro[0] + (v[0] / L) * dl, jadro[1] + (v[1] / L) * dl, jadro[2] + (v[2] / L) * dl);
  }
  // UV ešte z rovných plôch, normály potom spriemerované cez hrany
  metreUV(geo, [w, h, d]);
  geo.computeVertexNormals();
  const N = geo.getAttribute('normal') as THREE.BufferAttribute;
  for (const ids of kluce.values()) {
    if (ids.length < 2) continue;
    const s = new THREE.Vector3();
    for (const i of ids) s.add(new THREE.Vector3().fromBufferAttribute(N, i));
    s.normalize();
    for (const i of ids) N.setXYZ(i, s.x, s.y, s.z);
  }
  return geo;
}

/** vytiahnutý obrys (doska stola, polica) so zaoblenou hranou 2 mm */
function oblaDoska(g: THREE.ExtrudeGeometry): THREE.BufferGeometry | null {
  const { shapes, options } = g.parameters;
  const h = options?.depth ?? 0;
  if (h < 0.008 || options?.bevelEnabled) return null;
  const b = Math.min(0.002, h / 5);
  const n = new THREE.ExtrudeGeometry(shapes, { depth: h - 2 * b, curveSegments: 1, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 3 });
  n.translate(0, 0, b);
  return n;
}

const jeKus = (o: THREE.Object3D | null): boolean => {
  for (; o; o = o.parent) if (o.userData.target?.kind === 'fixture') return true;
  return false;
};
const viditelny = (o: THREE.Object3D | null): boolean => {
  for (; o; o = o.parent) if (!o.visible) return false;
  return true;
};

/** zrkadlo: sklená tabuľa v kuse, ktorý má zrkadlo v názve, alebo zrkadlo z doplnkov */
const jeZrkadlo = (mesh: THREE.Mesh, m: THREE.Material): boolean => {
  if (!(m instanceof THREE.MeshStandardMaterial) || m.transparent) return false;
  if (m.metalness === 0.25 && m.roughness === 0.08) return true;
  if (`#${m.color.getHexString().toUpperCase()}` !== materials['glass-grey'].color.toUpperCase()) return false;
  for (let o: THREE.Object3D | null = mesh; o; o = o.parent) if (/zrkadl/i.test(o.name)) return true;
  return false;
};

const jeDrevo = (m: THREE.MeshStandardMaterial) => {
  if (m.map || m.metalness > 0.1 || m.transparent || m.vertexColors) return false;
  const { h, s, l } = m.color.getHSL({ h: 0, s: 0, l: 0 }, THREE.SRGBColorSpace);
  return h > 0.06 && h < 0.125 && s > 0.28 && l > 0.35 && l < 0.75;
};
/** dekor z katalógu, z ktorého vzorky je textúra dielu (dopĺňa `PartMaterial`) */
const dekorId = (m: THREE.Material): string | undefined => (m as THREE.MeshStandardMaterial).map ? (m.userData.dekor as string | undefined) : undefined;
const jeLatka = (m: THREE.Material) => m instanceof THREE.MeshPhysicalMaterial && m.sheen > 0 && !m.vertexColors;
const jeSklo = (m: THREE.Material) => m instanceof THREE.MeshPhysicalMaterial && m.transparent && m.opacity < 0.2;

/**
 * Tvary a textúry, ktoré prežijú prestavbu scény: pri zmene dekoru či posunutí kusu sa prepočíta
 * iba to, čo je naozaj nové (inak by každá zmena stála sekundy).
 */
export class Zasoby {
  boxy = new Map<string, THREE.BufferGeometry>();
  kopie = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();
  dekory = new WeakMap<THREE.Texture, { map: THREE.Texture; relief: THREE.Texture | null }>();
  zmensene = new WeakMap<THREE.Texture, THREE.Texture>();
  private vsetko = new Set<{ dispose(): void }>();
  pridaj<T extends { dispose(): void }>(x: T): T {
    this.vsetko.add(x);
    return x;
  }
  uprac() {
    for (const x of this.vsetko) x.dispose();
    this.vsetko.clear();
  }
}

let rovna: THREE.DataTexture | null = null;
/** mäkké neutrálne svetlo zo všetkých strán ako vo fotoateliéri: modrá obloha by biele steny bez stropu zafarbila */
function rovnomerna(): THREE.DataTexture {
  if (rovna) return rovna;
  const [w, h] = [32, 16];
  const d = new Float32Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      // od zeme po nadhlavník; hore najsilnejšie
      const k = 0.35 + 0.65 * Math.max(0, (y / (h - 1) - 0.4) / 0.6);
      d.set([k, k * 0.985, k * 0.955, 1], (y * w + x) * 4);
    }
  rovna = new THREE.DataTexture(d, w, h, THREE.RGBAFormat, THREE.FloatType);
  rovna.mapping = THREE.EquirectangularReflectionMapping;
  rovna.minFilter = rovna.magFilter = THREE.LinearFilter;
  rovna.wrapS = THREE.RepeatWrapping;
  rovna.needsUpdate = true;
  return rovna;
}

/** stromy, ktoré na fotkách tienia slnko (rovnaké ako pri fotení) */
export function stromyZaOknami(ziva: THREE.Object3D, smer: THREE.Vector3, miestnost: (x: number, z: number) => number) {
  const skla: Sklo[] = [], obrys = new THREE.Box3();
  ziva.updateMatrixWorld(true);
  ziva.traverse((o) => {
    const m = o as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
    if (!patriDnu(m)) return;
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
    obrys.union(m.geometry.boundingBox!.clone().applyMatrix4(m.matrixWorld));
    if (!jeSklo(m.material) || m.geometry.type !== 'BoxGeometry') return;
    const p = (m.geometry as THREE.BoxGeometry).parameters, osX = p.width > p.depth;
    const stred = new THREE.Vector3().setFromMatrixPosition(m.matrixWorld);
    const n = new THREE.Vector3(osX ? 0 : 1, 0, osX ? 1 : 0).transformDirection(m.matrixWorld);
    const [a, b] = [miestnost(stred.x + n.x * 0.6, stred.z + n.z * 0.6), miestnost(stred.x - n.x * 0.6, stred.z - n.z * 0.6)];
    if (a < 0 !== b < 0) skla.push({ stred, von: a < 0 ? n : n.negate(), sirka: Math.max(p.width, p.depth) });
  });
  return skla.length ? zelen(skla, smer, obrys) : { siete: [], uprac: () => {} };
}

export type Pripravena = { scene: THREE.Scene; uprac: () => void };

/**
 * Kópia živej scény pre výpočet: rozmery a poloha sa nemenia, pribudnú iba skosené hrany, kresba
 * a lesk povrchov a svetlo. `miestnost(x, z)` = index miestnosti v bode, −1 = vonku.
 */
export async function pripravScenu(ziva: THREE.Object3D, s: Svetlo, miestnost: (x: number, z: number) => number, kamera: THREE.Vector3, zasoby: Zasoby): Promise<Pripravena> {
  const { drevo: tDrevo, parketa: tParketa, omietka: tOmietka, perlicka: tPerlicka, tkanina: tTkanina } = await nacitajTextury();
  const latka = fabricTextures('latka').mottle;
  const { boxy, kopie, dekory, zmensene } = zasoby;
  /** materiály tejto podoby scény – po prestavbe sa uvoľnia */
  const docasne = new Set<{ dispose(): void }>();
  const sOknom = new Set<number>();
  const skla: Sklo[] = [];
  ziva.updateMatrixWorld(true);
  const out = new THREE.Scene();
  const smer = new THREE.Vector3(...s.slnkoSmer).normalize();
  const mats = new Map<THREE.Material, THREE.Material>();

  const zrkadlo = new THREE.MeshStandardMaterial({ color: '#e9eeec', metalness: 1, roughness: 0.01 });
  docasne.add(zrkadlo);
  const mensia = (t: THREE.Texture): THREE.Texture => {
    const img = t.image as (CanvasImageSource & { width: number; height: number }) | undefined;
    if (!img || !(Math.max(img.width, img.height) > MAX_TEX)) return t;
    const hit = zmensene.get(t);
    if (hit) return hit;
    const k = MAX_TEX / Math.max(img.width, img.height);
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * k);
    c.height = Math.round(img.height * k);
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    const n = t.clone();
    n.source = new THREE.Source(c);
    n.needsUpdate = true;
    zmensene.set(t, n);
    return zasoby.pridaj(n);
  };

  /** materiál s reliéfom a skutočnejším leskom; farba a dekor ostávajú podľa variantu */
  const lepsi = (m: THREE.MeshStandardMaterial): THREE.Material => {
    const n = m.clone();
    if (jeSklo(m)) {
      n.opacity = 0.06;
      n.roughness = 0;
      n.color.set('#ffffff');
      return n;
    }
    if (m.map && Math.abs(m.map.repeat.x - 1 / 1.2) < 1e-3 && m.map.image instanceof HTMLCanvasElement) {
      n.map = tParketa.map;
      n.normalMap = tParketa.normal;
      n.normalScale.set(0.5, 0.5);
      n.roughnessMap = tParketa.drsnost;
      n.roughness = 0.34;
      return n;
    }
    const id = dekorId(m);
    if (id && m.map && !jeLatka(m) && m.map.image instanceof HTMLImageElement && m.map.image.width) {
      // vzorka dekoru: lesk a reliéf podľa štruktúry povrchu, drevo s doplnenými pórmi
      const { druh, drsnost, relief } = povrchDekoru(id);
      let t = dekory.get(m.map);
      if (!t) {
        const ako = (c: HTMLCanvasElement, farba: boolean) => {
          const x = new THREE.CanvasTexture(c);
          x.wrapS = x.wrapT = THREE.RepeatWrapping;
          x.repeat.copy(m.map!.repeat);
          x.colorSpace = farba ? THREE.SRGBColorSpace : THREE.NoColorSpace;
          return zasoby.pridaj(x);
        };
        if (druh === 'drevo') {
          const z = dekorDreva(m.map.image);
          t = { map: ako(z.farba, true), relief: ako(z.relief, false) };
        } else if (druh === 'kamen' || druh === 'textil') t = { map: m.map, relief: ako(reliefZ(m.map.image, m.map.image.width, m.map.image.height, 1), false) };
        // jednofarebný dekor nemá kresbu – reliéf zo vzorky by bol iba šum fotky
        else t = { map: m.map, relief: null };
        dekory.set(m.map, t);
      }
      n.map = t.map;
      if (relief > 0) {
        n.normalMap = t.relief ?? tPerlicka;
        n.normalScale.set(relief, relief);
      }
      n.roughness = drsnost;
      if (druh === 'kov') n.metalness = 0.7;
      return n;
    }
    if (jeLatka(m)) {
      const f = n as THREE.MeshPhysicalMaterial;
      f.sheen = Math.min(f.sheen, 0.35);
      if (m.map === latka) {
        f.map = tTkanina.map;
        f.normalMap = tTkanina.normal;
        f.normalScale.set(0.7, 0.7);
        f.color.multiplyScalar(1.25); // priemer priadze je ~0,8
      }
      return f;
    }
    if (jeDrevo(m)) {
      n.map = tDrevo.map;
      n.normalMap = tDrevo.normal;
      n.color.multiplyScalar(tDrevo.zosilni);
      n.roughness = 0.45;
      return n;
    }
    if (!m.map && m.roughness >= 0.9 && !m.transparent && !m.vertexColors) {
      n.normalMap = tOmietka;
      n.normalScale.set(0.35, 0.35);
    }
    return n;
  };

  const material = (m: THREE.Material): THREE.Material | null => {
    const hit = mats.get(m);
    if (hit) return hit;
    let n: THREE.Material | null = null;
    if (m instanceof THREE.MeshStandardMaterial) n = lepsi(m);
    else if (!s.bezVyhladu && m instanceof THREE.MeshBasicMaterial && m.map && m.opacity === 1) {
      // (priesvitné plochy sú pomocné tiene domčeka – skutočné tiene vzniknú výpočtom)
      // výhľad z okna: fotka svieti ako skutočné okolie
      n = new THREE.MeshStandardMaterial({ color: 0, emissive: 0xffffff, emissiveMap: m.map, emissiveIntensity: 2.6 * s.obloha, roughness: 1 });
    }
    if (n) {
      mats.set(m, n);
      docasne.add(n);
      const e = n as THREE.MeshStandardMaterial;
      if (e.map) e.map = mensia(e.map);
      if (e.emissiveMap) e.emissiveMap = mensia(e.emissiveMap);
    }
    return n;
  };

  ziva.traverse((o) => {
    const mesh = o as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
    if (!patriDnu(mesh)) return;
    const m = jeZrkadlo(mesh, mesh.material) ? zrkadlo : material(mesh.material);
    if (!m) return;
    let g = mesh.geometry;
    const kus = jeKus(mesh);
    const p = (g as THREE.BoxGeometry).parameters;
    if (!m.transparent) {
      const std = mesh.material as THREE.MeshStandardMaterial;
      if (jeLatka(std) && std.roughness < 1 && (g.type === 'RoundedBoxGeometry' || g.type === 'BoxGeometry')) {
        g.computeBoundingBox();
        const v = g.boundingBox!.getSize(new THREE.Vector3());
        if (Math.min(v.x, v.y, v.z) > 0.05) {
          const k = `v|${v.x.toFixed(4)}|${v.y.toFixed(4)}|${v.z.toFixed(4)}`;
          g = boxy.get(k) ?? zasoby.pridaj(vankus(v.x, v.y, v.z));
          boxy.set(k, g);
        }
      } else if (g.type === 'BoxGeometry' && !(kus && Math.min(p.width, p.height, p.depth) <= 0.006)) {
        const vlakna = jeDrevo(std);
        const id = dekorId(std);
        const rez = id && povrchDekoru(id).druh === 'drevo' ? 1 + (mesh.id % 7) : 0;
        const uprav = kus || vlakna || !std.map || rez > 0;
        const k = [p.width, p.height, p.depth].map((q) => q.toFixed(5)).join('|') + vlakna + kus + rez;
        if (uprav) {
          g = boxy.get(k) ?? (kus || vlakna || rez ? skoseny(p.width, p.height, p.depth, vlakna, rez) : metreUV(new THREE.BoxGeometry(p.width, p.height, p.depth), [p.width, p.height, p.depth]));
          boxy.set(k, zasoby.pridaj(g));
        }
      } else if (g.type === 'ExtrudeGeometry' && kus) {
        const hotova = kopie.get(g) ?? oblaDoska(g as THREE.ExtrudeGeometry);
        if (hotova) {
          kopie.set(g, zasoby.pridaj(hotova));
          g = hotova;
        }
      }
    }
    // výpočet si do geometrie dopĺňa atribúty – živá scéna musí ostať nedotknutá
    if (g === mesh.geometry) {
      g = kopie.get(g) ?? zasoby.pridaj(g.clone());
      kopie.set(mesh.geometry, g);
    }
    const im = mesh as THREE.InstancedMesh;
    const c = im.isInstancedMesh ? new THREE.InstancedMesh(g, m, im.count) : new THREE.Mesh(g, m);
    if (im.isInstancedMesh) {
      const ci = c as THREE.InstancedMesh;
      ci.instanceMatrix = im.instanceMatrix;
      ci.instanceColor = im.instanceColor;
    }
    c.userData.ziva = mesh;
    c.matrixAutoUpdate = false;
    c.matrix.copy(mesh.matrixWorld);
    // vrstvy na podlahe (dlažba v kuchyni) nemajú polygonOffset – zdvihnúť o 0,6 mm
    if ((mesh.material as THREE.Material).polygonOffset) c.matrix.elements[13] += 0.0006;
    if ((m as THREE.MeshStandardMaterial).emissiveMap) (c as unknown as { visibleToShadowRays: boolean }).visibleToShadowRays = false;
    out.add(c);
    // okno: plošné svetlo v rovine skla smerom dnu = obloha za oknom (oveľa menej šumu než náhodné lúče von)
    if (s.okna > 0 && jeSklo(mesh.material)) {
      const sirka = Math.max(p.width, p.depth), osX = p.width > p.depth;
      const stred = new THREE.Vector3().setFromMatrixPosition(mesh.matrixWorld);
      const nn = new THREE.Vector3(osX ? 0 : 1, 0, osX ? 1 : 0).transformDirection(mesh.matrixWorld);
      const plus = miestnost(stred.x + nn.x * 0.6, stred.z + nn.z * 0.6), minus = miestnost(stred.x - nn.x * 0.6, stred.z - nn.z * 0.6);
      if (plus < 0 !== minus < 0) {
        if (plus < 0) nn.negate();
        skla.push({ stred, von: nn.clone().negate(), sirka });
        sOknom.add(Math.max(plus, minus));
        const l = new THREE.RectAreaLight(new THREE.Color(...s.farba), s.okna, sirka, p.height);
        l.position.copy(stred).addScaledVector(nn, 0.03);
        l.lookAt(l.position.clone().add(nn));
        (l as unknown as { visibleToCameraRays: boolean }).visibleToCameraRays = false;
        out.add(l);
      }
    }
  });

  if (s.ibaVeci) {
    out.updateMatrixWorld(true);
    return { scene: out, uprac: () => docasne.forEach((d) => d.dispose()) };
  }
  if (s.bezVyhladu && !s.domcek && skla.length) {
    out.updateMatrixWorld(true);
    const obrys = new THREE.Box3();
    for (const o of out.children) if ((o as THREE.Mesh).isMesh) obrys.expandByObject(o);
    const z = zelen(skla, smer, obrys);
    out.add(...z.siete);
    docasne.add({ dispose: z.uprac });
    const doska = (stred: [number, number, number], rozmer: [number, number, number], farba: string) => {
      const g = new THREE.BoxGeometry(...rozmer), m = new THREE.MeshStandardMaterial({ color: farba, roughness: 0.9 });
      const d = new THREE.Mesh(g, m);
      d.position.set(...stred);
      docasne.add(g).add(m);
      out.add(d);
    };
    // spoločná chodba domu za vchodovými dverami (iba náznak), inak by tam bola tráva
    doska([9.5, -0.03, -1], [1.9, 0.05, 2.1], '#a9a49c');
    doska([9.5, 2.66, -1], [1.9, 0.05, 2.1], '#eeebe5');
    doska([10.4, 1.3, -1], [0.05, 2.75, 2.1], '#e4e0d8');
    for (const y of [0, 2]) doska([9.5, 1.3, -y], [1.9, 2.75, 0.05], '#e4e0d8');
    // stropy miestností na seba nenadväzujú (priečky, inštalačná šachta), cez škáry by svietilo slnko a obloha
    doska([6.5, byt3kk.ceilingHeight / 1000 + 0.03, -2.65], [4.1, 0.05, 5.2], '#ffffff');
    const l = new THREE.RectAreaLight(LAMPA_FARBA, 40, 0.4, 0.4);
    l.position.set(9.5, 2.6, -1);
    l.lookAt(9.5, 0, -1);
    (l as unknown as { visibleToCameraRays: boolean }).visibleToCameraRays = false;
    out.add(l);
  }
  const env = s.domcek ? rovnomerna() : obloha(smer);
  out.environment = env;
  out.background = env;
  out.environmentIntensity = s.okna > 0 ? s.obloha * 0.25 : s.obloha;
  out.backgroundIntensity = s.obloha;
  if (s.slnko > 0 && smer.y > 0) {
    // slnko nie je bod: viac smerov v kotúči 0,6° dá tieňom mäkký okraj, ktorý rastie so vzdialenosťou
    const N = s.bezVyhladu ? 7 : 1;
    const a = new THREE.Vector3(0, 1, 0).cross(smer).normalize(), b = smer.clone().cross(a);
    for (let i = 0; i < N; i++) {
      const l = new THREE.DirectionalLight(s.slnkoFarba ? new THREE.Color(...s.slnkoFarba) : new THREE.Color().setHSL(0.09, 0.75, 0.72 + 0.2 * smer.y), s.slnko / N);
      const u = (i * Math.PI) / 3, r = i ? 0.3 : 0;
      l.position.copy(smer).addScaledVector(a, r * 0.0105 * Math.cos(u)).addScaledVector(b, r * 0.0105 * Math.sin(u)).multiplyScalar(50);
      out.add(l, l.target);
    }
  }
  const tu = miestnost(kamera.x, kamera.z);
  const lampy = s.lampy || (s.lampyAuto && tu >= 0 && !sOknom.has(tu));
  out.updateMatrixWorld(true);
  if (lampy) {
    // stropné svietidlá na vývodoch z výkresu elektroinštalácie, tesne pod stropom (aj zníženým)
    const luc = new THREE.Raycaster();
    const hore = new THREE.Vector3(0, 1, 0);
    const svietidlo = (x: number, y: number, z: number, strana: number, cd: number) => {
      const l = new THREE.RectAreaLight(LAMPA_FARBA, cd / (strana * strana), strana, strana);
      l.position.set(x, y, z);
      l.lookAt(x, y - 1, z);
      (l as unknown as { visibleToCameraRays: boolean }).visibleToCameraRays = false;
      out.add(l);
    };
    for (const e of electro) {
      if (e.kind !== 'light') continue;
      const x = e.x / 1000, z = -e.y / 1000;
      luc.set(new THREE.Vector3(x, 1.9, z), hore);
      const strop = luc.intersectObjects(out.children, false)[0];
      svietidlo(x, (strop?.point.y ?? byt3kk.ceilingHeight / 1000) - 0.03, z, 0.35, LAMPA);
    }
    // lampy, ktoré sú v scéne ako kus (stolová lampa)
    ziva.traverse((o) => {
      if (!(o as THREE.PointLight).isPointLight || !viditelny(o)) return;
      const p = new THREE.Vector3().setFromMatrixPosition(o.matrixWorld);
      svietidlo(p.x, p.y, p.z, 0.12, LAMPA / 5);
    });
  }
  out.updateMatrixWorld(true);
  docasne.add(env);
  return { scene: out, uprac: () => docasne.forEach((d) => d.dispose()) };
}
