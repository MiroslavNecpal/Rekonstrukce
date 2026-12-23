/** Ukazuje hotové fotky nad 3D plátnom: kocka 6 obrázkov okolo kamery, nič sa nepočíta. */
import * as THREE from 'three';
import { hybeSa, pohyb } from './pohyb';
import { roomAt } from '../../geometry/walk';
import { Premietanie, type Premietnuta } from './premietanie';
import { StenaMaterial, type Plochy, type Pomer } from './vymena';
import { subor } from './stahovanie';
import type { Rozbalene, Uloha } from './rozbal.worker';
import { Nabytok, type Vstup } from './nabytok';
import { DOMCEK, snimka, STENY, type Miesto } from './miesta';

/** kvalita: malý náhľad (všetkých 6 stien v páse) je hneď, ostré steny ho nahradia po stiahnutí */
type Kocka = { skupina: THREE.Group; mat: StenaMaterial[]; ukaz: boolean; pouzita: number; cesta: string; pripona: string; /** obrázky na výmenu dekoru: koľko stien je pripravených, null = nesťahované */ vymena: Set<string> | null; oko: THREE.Vector3; /** to isté miesto bez pohyblivých vecí */ prazdna?: { skupina: THREE.Group; mat: StenaMaterial[]; hotove: Set<number>; steny: number[] }; /** snímka domčeka: natočenie kamery pri fotení */ natocenie?: THREE.Quaternion; ciel?: THREE.WebGLRenderTarget; /** pre aký pohľad je pomer nakreslený */ stav?: string; /** oporná snímka: nevyhadzuje sa */ oporna?: boolean; /** snímka domčeka pripravená na pohyb */ pohyb?: Premietnuta & { cielObrazu: THREE.WebGLRenderTarget; cielHlbky: THREE.WebGLRenderTarget; verzia: string } };

const NIC: ReadonlySet<string> = new Set();
const PRECHOD = 260;
const PAMAT = 4;
/** s obrázkami na výmenu dekoru má každé miesto trikrát toľko obrázkov */
const PAMAT_VYMENA = 3;
/** snímky domčeka sú menšie a pri otáčaní sa rýchlo striedajú */
const PAMAT_DOMCEK = 14;
/** rozmer obrazu a hĺbky snímky pri pohybe domčeka */
const OBRAZ: [number, number] = [3840, 1600], HLBKA: [number, number] = [1920, 800];
/** obraz s presunutým nábytkom sa skladá z viacerých, stačí menší */
const OBRAZ_VECI: [number, number] = [2880, 1200];
/** najviac bodov obrazu s presunutým nábytkom počas pohybu */
const NAJVIAC_BODOV = 900_000;
/** výška pásu, po ktorom ide veľká fotka do grafiky */
const PAS = 256;
/** každá šiesta snímka domčeka ostáva v pamäti, aby bolo pri rýchlom otáčaní vždy z čoho kresliť */
const OPORNA = 6;
type Pasy = { w: number; h: number; pasy: ImageBitmap[] };
/** pomocníci (podľa počtu jadier, 2 až 6) rozbaľujú obrázky mimo hlavného vlákna */
let pomocnici: Worker[] | null = null;
const cakaju = new Map<number, (r: Rozbalene) => void>();
let cislo = 0;
function vPomocnikovi(url: string, pas: number): Promise<Rozbalene> {
  pomocnici ??= Array.from({ length: Math.min(6, Math.max(2, (navigator.hardwareConcurrency || 4) - 2)) }, () => {
    const w = new Worker(new URL('./rozbal.worker.ts', import.meta.url), { type: 'module' });
    w.onmessage = ({ data }: MessageEvent<Rozbalene>) => {
      cakaju.get(data.id)?.(data);
      cakaju.delete(data.id);
    };
    w.onerror = () => {
      for (const [id, f] of cakaju) f({ id, chyba: true });
      cakaju.clear();
    };
    return w;
  });
  const id = ++cislo;
  return new Promise((ok) => {
    cakaju.set(id, ok);
    pomocnici![id % pomocnici!.length].postMessage({ id, url, pas } satisfies Uloha);
  });
}
/** rozbalená fotka v pásoch (`pas` 0 = vcelku); prehliadač, ktorý to nevie, použije bežné načítanie */
async function rozbal(url: string, pas: number): Promise<Pasy | HTMLImageElement | null> {
  const r = await vPomocnikovi(url, pas).catch(() => null);
  if (r && !('chyba' in r)) return r;
  const img = new Image();
  img.src = url;
  return img.decode().then(() => img, () => null);
}
const zahod = (m: StenaMaterial) => {
  for (const u of ['fotka', 'n', 'd']) (m.uniforms[u].value as THREE.Texture | null)?.dispose();
  m.dispose();
};

export class Prehliadac {
  private r: THREE.WebGLRenderer;
  private scena = new THREE.Scene();
  private kamera = new THREE.PerspectiveCamera();
  private kocky = new Map<string, Kocka>();
  private akt: Kocka | null = null;
  private stara: Kocka | null = null;
  private od = 0;
  private znacky = new THREE.Group();
  private kruh = new THREE.RingGeometry(0.13, 0.17, 40).rotateX(-Math.PI / 2);
  private kruhMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85, depthTest: false });
  readonly platno: HTMLCanvasElement;

  constructor(vedla: HTMLCanvasElement) {
    this.r = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.platno = this.r.domElement;
    this.platno.className = 'realisticky';
    vedla.after(this.platno);
    this.platno.addEventListener('prekresli', this.prekresli);
    this.znacky.renderOrder = 10;
    this.scena.add(this.znacky);
  }

  private zrusene = false;
  private async textura(cesta: string, hotovo: (t: THREE.Texture) => void) {
    const url = await subor(cesta);
    if (this.zrusene) return;
    // rozbaliť mimo kreslenia, inak by sa pohľad pri veľkej fotke zasekol
    const nahlad = cesta.includes('nahlad');
    const img = await rozbal(url, nahlad ? 0 : PAS);
    if (!img || this.zrusene) return;
    const nastav = (t: THREE.Texture) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.generateMipmaps = false;
      t.minFilter = t.magFilter = THREE.LinearFilter;
      return t;
    };
    if (img instanceof HTMLImageElement || nahlad) {
      const t = nastav(new THREE.Texture(img instanceof HTMLImageElement ? img : img.pasy[0]));
      if (!(img instanceof HTMLImageElement)) t.flipY = false;
      t.needsUpdate = true;
      this.zaradit(cesta, () => {
        this.r.initTexture(t);
        hotovo(t);
      });
      return;
    }
    // veľká fotka ide do grafiky po pásoch, inak by sa obraz pri pohybe zasekol
    const { w, h, pasy } = img;
    const t = nastav(new THREE.DataTexture(null, w, h));
    t.needsUpdate = true;
    this.zaradit(cesta, () => this.r.initTexture(t));
    pasy.forEach((pas, i) =>
      this.zaradit(cesta, () => {
        const z = nastav(new THREE.Texture(pas));
        z.flipY = false;
        this.r.copyTextureToTexture(z, t, null, new THREE.Vector2(0, i * PAS));
        pas.close();
        if (i === pasy.length - 1) hotovo(t);
      }),
    );
  }
  /** práca s grafikou po malých kúskoch: na jeden snímok obrazovky iba toľko, čo sa stihne */
  private zaradit(cesta: string, krok: () => void) {
    this.kroky.push({ cesta, krok });
    if (this.kroky.length === 1) requestAnimationFrame(this.pracuj);
  }
  private kroky: { cesta: string; krok: () => void }[] = [];
  /** fotka, na ktorú sa práve čaká, ide do grafiky prvá */
  private prednost: { cesta: string; caka: boolean } = { cesta: '-', caka: false };
  private pracuj = () => {
    if (this.zrusene) return;
    if (hybeSa() && !this.prednost.caka) return void requestAnimationFrame(this.pracuj);
    const od = performance.now();
    // pri čakaní na obraz sa nič nehýbe: možno pracovať dlhšie
    const cas = this.prednost.caka ? 24 : 5;
    do {
      const i = Math.max(0, this.kroky.findIndex((x) => x.cesta.startsWith(this.prednost.cesta)));
      this.kroky[i].krok();
      this.kroky.splice(i, 1);
    } while (this.kroky.length && performance.now() - od < cas);
    if (this.kroky.length) requestAnimationFrame(this.pracuj);
  };

  private plochyCache = new Map<string, Promise<Plochy>>();
  /** povrchy, ktoré boli na fotke */
  plochy(kluc: string, domcek = false): Promise<Plochy> {
    const cesta = `${kluc}/plochy${domcek ? '-domcek' : ''}.json`;
    let p = this.plochyCache.get(cesta);
    if (!p) {
      p = subor(cesta).then((u) => fetch(u)).then((r) => r.json() as Promise<Plochy>);
      this.plochyCache.set(cesta, p);
    }
    return p;
  }
  private pomer: Pomer | null = null;
  private verzia = 0;
  /** odkedy sa čaká na obrázky */
  private caka: number | null = null;
  /** na čo sa čaká: izba po Domčeku čaká odznova, inak by hneď ukázala pôvodné rozmiestnenie */
  private cakaNa = '';
  private hlasene = '';
  /** nové povrchy; null = fotka ostáva, aká je */
  nastavPomer(p: Pomer | null) {
    if (p === this.pomer) return;
    this.pomer?.uprac();
    this.pomer = p;
    this.verzia++;
  }
  /** koľko susedných miest chystať dopredu: až keď je zobrazené práve toto, a len čo sa zmestí do pamäte (inak by sa navzájom vyhadzovali) */
  dopredu(k: Kocka): number {
    return k !== this.akt ? 0 : this.pomer?.zmenene ? PAMAT_VYMENA - 2 : PAMAT - 2;
  }
  private pripravVymenu(k: Kocka) {
    if (k.vymena) return;
    const hotove = (k.vymena = new Set<string>());
    for (const druh of ['n', 'd'])
      k.mat.forEach((m, i) =>
        this.textura(`${k.cesta}-${druh}-${i}.${k.pripona}`, (t) => {
          if (!k.mat.length) return t.dispose();
          m.uniforms[druh].value = t;
          hotove.add(`${druh}${i}`);
        }),
      );
  }
  /** nakreslí nové povrchy z miesta fotky do pomocného obrázka */
  private kresliPomer(k: Kocka, w = this.platno.width, h = this.platno.height, kamera = this.kamera) {
    const p = k.vymena?.size === 2 * k.mat.length ? this.pomer : null;
    for (const m of k.mat) m.uniforms.vymen.value = p?.zmenene ? 1 : 0;
    if (!p?.zmenene) return;
    if (!k.ciel) k.ciel = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    if (k.ciel.width !== w || k.ciel.height !== h) k.ciel.setSize(w, h);
    for (const m of k.mat) m.uniforms.pomer.value = k.ciel.texture;
    const smer = k.natocenie ?? kamera.quaternion, v = kamera.view;
    const stav = [this.verzia, w, h, kamera.fov, kamera.aspect, v?.enabled ? [v.offsetX, v.offsetY, v.width].join() : '', ...smer.toArray().map((x) => x.toFixed(6))].join();
    if (k.stav === stav) return;
    k.stav = stav;
    this.kameraPomeru.copy(kamera);
    this.kameraPomeru.quaternion.copy(smer);
    this.kameraPomeru.position.copy(k.oko);
    // domček je ďaleko: s blízkou rovinou pri oku by sa tenké vrstvy (maľba na stene) prebíjali
    if (k.natocenie) this.kameraPomeru.near = 2;
    this.kameraPomeru.updateProjectionMatrix();
    this.kameraPomeru.updateMatrixWorld(true);
    this.r.setRenderTarget(k.ciel);
    this.r.setClearColor(0, 0);
    this.r.render(p.scena, this.kameraPomeru);
    this.r.setRenderTarget(null);
  }
  private kameraPomeru = new THREE.PerspectiveCamera();

  private nova(kluc: string, pripona: string): Kocka {
    const k: Kocka = { skupina: new THREE.Group(), mat: [], ukaz: false, pouzita: performance.now(), cesta: kluc, pripona, vymena: null, oko: new THREE.Vector3() };
    k.skupina.visible = false;
    this.scena.add(k.skupina);
    this.kocky.set(kluc, k);
    // staré kocky z pamäte (každá má ~230 MB v grafike)
    for (const [id, s] of [...this.kocky].sort((a, b) => a[1].pouzita - b[1].pouzita)) {
      const rovnake = [...this.kocky.values()].filter((q) => !!q.natocenie === !!s.natocenie).length;
      const dost = s.natocenie ? PAMAT_DOMCEK : this.pomer?.zmenene ? PAMAT_VYMENA : PAMAT;
      if (rovnake <= dost || s.oporna || s === k || s === this.akt || s === this.stara) continue;
      this.scena.remove(s.skupina);
      s.mat.forEach(zahod);
      this.zahodPrazdnu(s);
      s.ciel?.dispose();
      s.pohyb?.cielObrazu.dispose();
      s.pohyb?.cielHlbky.dispose();
      for (const o of s.skupina.children) (o as THREE.Mesh).geometry.dispose();
      s.mat = [];
      this.kocky.delete(id);
    }
    return k;
  }
  private stena(k: Kocka, geo: THREE.BufferGeometry, q: THREE.Quaternion) {
    const m = new StenaMaterial();
    const mesh = new THREE.Mesh(geo, m);
    mesh.quaternion.copy(q);
    mesh.position.set(0, 0, -1).applyQuaternion(q);
    k.skupina.add(mesh);
    k.mat.push(m);
    return m;
  }

  /** pripraví (stiahne) kocku miesta */
  priprav(sada: string, id: string, pripona: string): Kocka {
    const kluc = `${sada}/${id}`;
    const hit = this.kocky.get(kluc);
    if (hit) return hit;
    const k = this.nova(kluc, pripona);
    const oko = new THREE.PerspectiveCamera();
    const steny = STENY.map(({ smer, hore }) => {
      oko.up.set(...hore);
      oko.lookAt(...smer);
      return this.stena(k, new THREE.PlaneGeometry(2, 2), oko.quaternion);
    });
    const ostre = new Set<number>();
    this.textura(`${kluc}-nahlad.${pripona}`, (t) => {
      steny.forEach((m, i) => {
        if (ostre.has(i)) return;
        const c = i ? t.clone() : t;
        // pol bodu od kraja, aby do steny nepresvitala susedná
        const px = 0.5 / (t.image as HTMLImageElement).width;
        m.uniforms.vyrez.value.set(1 / 6 - 2 * px, 1, i / 6 + px, 0);
        m.uniforms.fotka.value = c;
      });
      k.ukaz = true;
    });
    steny.forEach((m, i) =>
      this.textura(`${kluc}-${i}.${pripona}`, (t) => {
        if (!k.mat.length) return t.dispose();
        ostre.add(i);
        m.uniforms.fotka.value?.dispose();
        m.uniforms.vyrez.value.set(1, 1, 0, 0);
        m.uniforms.fotka.value = t;
        if (ostre.size === 6) k.ukaz = true;
      }),
    );
    return k;
  }

  private zahodPrazdnu(k: Kocka) {
    // stena bez prázdnej fotky používa obrázok bežnej fotky, ten nepatrí jej
    k.prazdna?.mat.forEach((m, i) => {
      if (!k.prazdna!.steny.includes(i)) m.uniforms.fotka.value = null;
      zahod(m);
    });
    k.prazdna?.skupina.children.forEach((o) => (o as THREE.Mesh).geometry.dispose());
    k.prazdna = undefined;
  }
  /** prázdny byt z toho istého miesta; steny, z ktorých nič nevidno, majú iba bežnú fotku */
  private pripravPrazdnu(k: Kocka, steny: number[]) {
    if (k.prazdna?.steny.join() === steny.join()) return k.prazdna;
    if (k.prazdna) this.zahodPrazdnu(k);
    const p = (k.prazdna = { skupina: new THREE.Group(), mat: [] as StenaMaterial[], hotove: new Set<number>(), steny });
    k.skupina.children.forEach((o, i) => {
      const m = new StenaMaterial(), mesh = new THREE.Mesh((o as THREE.Mesh).geometry.clone(), m);
      mesh.quaternion.copy(o.quaternion);
      mesh.position.copy(o.position);
      p.skupina.add(mesh);
      p.mat.push(m);
      if (steny.includes(i))
        this.textura(`${k.cesta}-p-${k.natocenie ? 0 : i}.${k.pripona}`, (t) => {
          if (k.prazdna !== p) return t.dispose();
          m.uniforms.fotka.value = t;
          p.hotove.add(i);
        });
    });
    p.skupina.visible = false;
    this.scena.add(p.skupina);
    return p;
  }

  private nab: Nabytok | null = null;
  private vstup: Vstup | null = null;
  private pomerPrazdnej: Pomer | null = null;
  /** terajšie rozmiestnenie; null = všetko stojí ako na fotkách */
  nastavNabytok(v: Vstup, zmenene: boolean) {
    this.vstup = zmenene ? v : null;
    this.pripravene = null;
    this.zaklad = v;
  }
  private zaklad: Vstup | null = null;
  /** nábytok je pripravený (zisťuje sa raz za snímok) */
  private pripravene: boolean | null = null;
  /** nové povrchy pre fotku prázdneho bytu */
  nastavPomerPrazdnej(p: Pomer | null) {
    this.pomerPrazdnej?.uprac();
    this.pomerPrazdnej = p;
    this.verzia++;
  }
  get nabytok() {
    return (this.nab ??= new Nabytok(this.r));
  }
  private cielPrazdnej: THREE.WebGLRenderTarget | null = null;
  /** fotka (alebo prázdny byt) z miesta `k` bez ladenia farieb do daného cieľa */
  private fotkaDo(k: Kocka, prazdna: boolean, ciel: THREE.WebGLRenderTarget, kamera: THREE.PerspectiveCamera) {
    const p = prazdna ? k.prazdna : undefined;
    const mat = p?.mat ?? k.mat, skupina = p?.skupina ?? k.skupina;
    if (p) {
      p.mat.forEach((m, i) => {
        if (p.steny.includes(i)) return;
        m.uniforms.fotka.value = k.mat[i].uniforms.fotka.value;
        (m.uniforms.vyrez.value as THREE.Vector4).copy(k.mat[i].uniforms.vyrez.value as THREE.Vector4);
      });
      const x = this.pomerPrazdnej;
      mat.forEach((m) => (m.uniforms.vymen.value = x?.zmenene ? 2 : 0));
      if (x?.zmenene) {
        const c = (this.cielPrazdnej ??= new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }));
        if (c.width !== ciel.width || c.height !== ciel.height) c.setSize(ciel.width, ciel.height);
        this.kameraPomeru.copy(kamera);
        this.kameraPomeru.position.copy(k.oko);
        if (k.natocenie) this.kameraPomeru.near = 2;
        this.kameraPomeru.updateProjectionMatrix();
        this.kameraPomeru.updateMatrixWorld(true);
        this.r.setRenderTarget(c);
        this.r.setClearColor(0, 0);
        this.r.render(x.scena, this.kameraPomeru);
        mat.forEach((m) => (m.uniforms.pomer.value = c.texture));
      }
    } else this.kresliPomer(k, ciel.width, ciel.height, kamera);
    const vidno = this.scena.children.map((o) => [o, o.visible] as const);
    for (const [o] of vidno) o.visible = o === skupina;
    if (k.natocenie) skupina.quaternion.copy(k.natocenie);
    for (const m of mat) [m.uniforms.sila.value, m.uniforms.doObrazu.value] = [1, 2];
    this.r.setRenderTarget(ciel);
    this.r.setClearColor(0, 0);
    this.r.clear();
    this.r.render(this.scena, kamera);
    this.r.setRenderTarget(null);
    for (const m of mat) m.uniforms.doObrazu.value = 0;
    for (const [o, v] of vidno) o.visible = v;
  }
  private pokoj = { smer: new THREE.Quaternion(), od: 0 };
  /** kamera v byte s pohľadom terajšej fotky */
  private kameraBytu = new THREE.PerspectiveCamera();
  private naPlatne = { kluc: '', zmena: 0, ostre: false };
  /** stojaci obraz sa nekreslí stále dookola; kto z plátna číta, požiada o nový */
  prekresli = () => {
    this.naPlatne.kluc = '';
    this.hned = true;
  };
  /** ďalší obraz rovno v plnom rozlíšení */
  private hned = false;
  /** fotka s presunutým nábytkom; pri pohybe v nižšom rozlíšení, po zastavení naplno a potom už iba stojí */
  private kresliNabytok(k: Kocka, w: number, h: number, dpr: number) {
    const t = performance.now(), c = this.kamera, v = c.view, n = this.naPlatne;
    const kluc = [k.cesta, this.verzia, this.nabytok.verzia, k.mat.map((m) => (m.uniforms.fotka.value as THREE.Texture | null)?.id).join('.'), w, h, dpr, c.fov, v?.enabled ? [v.offsetX, v.offsetY, v.width].join('.') : '', ...c.quaternion.toArray().map((x) => x.toFixed(6)), this.znacky.children.map((z) => z.position.toArray().map((x) => x.toFixed(3))).join('.')].join();
    if (n.kluc !== kluc) {
      n.zmena = t;
      n.ostre = false;
    } else if (n.ostre || t - n.zmena < 140) {
      // aj s vlastným rozmiestnením sa v pokoji prichystá prvé otvorenie dverí a prvý presun
      if (n.ostre && t - n.zmena > 900 && this.zaklad) this.nabytok.predohrej(this.zaklad);
      return;
    }
    n.ostre = n.kluc === kluc || this.hned;
    this.hned = false;
    n.kluc = kluc;
    const mierka = n.ostre ? dpr : Math.min(dpr, Math.sqrt(NAJVIAC_BODOV / (w * h)));
    const [cw, ch] = [Math.round(w * mierka), Math.round(h * mierka)];
    if (this.platno.width !== cw || this.platno.height !== ch) this.r.setSize(cw, ch, false);
    this.kresliVeci(k, cw, ch, c, null);
    // značky na podlahe
    const vidno = this.scena.children.map((o) => [o, o.visible] as const);
    for (const [o] of vidno) o.visible = o === this.znacky;
    this.r.autoClear = false;
    this.r.render(this.scena, this.kamera);
    this.r.autoClear = true;
    for (const [o, x] of vidno) o.visible = x;
  }
  private kresliVeci(k: Kocka, w: number, h: number, pohlad: THREE.PerspectiveCamera, ciel: THREE.WebGLRenderTarget | null) {
    const b = this.kameraBytu.copy(pohlad);
    b.position.copy(k.oko);
    [b.near, b.far] = k.natocenie ? [2, 80] : [0.05, 60];
    b.updateProjectionMatrix();
    b.updateMatrixWorld(true);
    this.nabytok.vlozenie.kresli(b, w, h, (prazdna, do_) => this.fotkaDo(k, prazdna, do_, pohlad), ciel);
  }
  /** nábytok aj prázdna fotka sú pripravené na kreslenie z miesta `k` */
  private nabytokHotovy(k: Kocka): boolean {
    if (!this.vstup) return true;
    // kým nie sú stiahnuté údaje o svetle, nevie sa, ktoré prázdne fotky k miestu patria
    const steny = this.vstup.svetla[this.vstup.miesto]?.prazdne;
    if (!steny) return false;
    const p = this.pripravPrazdnu(k, steny);
    return (this.pripravene ??= this.nabytok.aktualizuj(this.vstup)) && p.hotove.size === steny.length;
  }

  /** zladenie nábytku s fotkou miesta (iba pri príprave fotiek); null = obrázky ešte nie sú stiahnuté */
  zladNabytok(k: Kocka, vstup: Vstup, iba?: string): Record<string, number[]> | null {
    this.vstup = vstup;
    this.pripravene = null;
    const hotovo = k.ukaz && this.nabytokHotovy(k);
    this.vstup = this.pripravene = null;
    if (!hotovo) return null;
    const oko = new THREE.PerspectiveCamera(90, 1, 0.05, 60);
    const zhora = new THREE.PerspectiveCamera(DOMCEK.uhol, DOMCEK.pomer, 2, 80);
    zhora.position.copy(k.oko);
    if (k.natocenie) zhora.quaternion.copy(k.natocenie);
    zhora.updateMatrixWorld(true);
    const pohlady = k.natocenie ? [zhora] : STENY.map(({ smer, hore }) => {
      const c = oko.clone();
      c.position.copy(k.oko);
      c.up.set(...hore);
      c.lookAt(k.oko.x + smer[0], k.oko.y + smer[1], k.oko.z + smer[2]);
      c.updateMatrixWorld(true);
      return c;
    });
    const n = this.nabytok;
    this.verzia++;
    const izby = vstup.foteny.rooms.filter((q) => q.states.includes('new') && !q.outdoor);
    const izba = (p: THREE.Vector3) => roomAt({ x: p.x * 1000, y: -p.z * 1000 }, izby), moja = izba(k.oko);
    if (iba === 'odrazBytu') {
      const o = n.vlozenie.zladPrazdnu(n.naFotke, pohlady, (prazdna, ciel, kam) => this.fotkaDo(k, prazdna, ciel, this.bezPolohy(kam)), k.natocenie ? () => true : (p) => izba(p) === moja);
      n.zabudni();
      return { odrazBytu: o.smer, odrazStien: o.stien, ...(k.natocenie ? o.dvere : {}) };
    }
    if (iba === 'odraz') {
      const obyvacka = izby.find((q) => q.id === 'r-obyvacka');
      const vedla = !k.natocenie && moja !== obyvacka && vstup.svetla[vstup.miesto].prazdne.length ? (p: THREE.Vector3) => izba(p) === obyvacka : undefined;
      const o = n.vlozenie.zladPrazdnu(n.naFotke, pohlady, (prazdna, ciel, kam) => this.fotkaDo(k, prazdna, ciel, this.bezPolohy(kam)), undefined, vedla);
      n.zabudni();
      return { odraz: o.smer };
    }
    const z = n.vlozenie.kalibruj(n.naFotke, pohlady, (prazdna, ciel, kam) => this.fotkaDo(k, prazdna, ciel, this.bezPolohy(kam)), iba);
    n.zabudni();
    return Object.fromEntries([...z].map(([id, q]) => [id, q.toArray().map((x) => Math.round(x * 1000) / 1000)]));
  }
  /** fotky sú okolo počiatku */
  private bezPolohy(k: THREE.PerspectiveCamera) {
    const c = k.clone();
    c.position.set(0, 0, 0);
    c.near = 0.01;
    c.updateProjectionMatrix();
    c.updateMatrixWorld(true);
    return c;
  }

  /** pripraví snímku domčeka z daného uhla */
  pripravDomcek(sada: string, pripona: string, uhol: number, kam: THREE.PerspectiveCamera): Kocka {
    const kluc = `${sada}/${snimka(uhol)}`;
    const hit = this.kocky.get(kluc);
    if (hit) return hit;
    const k = this.nova(kluc, pripona);
    k.natocenie = kam.quaternion.clone();
    k.oporna = uhol % OPORNA === 0;
    k.oko.copy(kam.position);
    const h = 2 * Math.tan((DOMCEK.uhol * Math.PI) / 360);
    // trikrát väčšia plocha: okraj snímky (iba zem) sa natiahne, aby vyplnila aj vysoké a veľmi široké okno
    const plocha = new THREE.PlaneGeometry(3 * h * DOMCEK.pomer, 3 * h);
    const uv = plocha.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 3 - 1, uv.getY(i) * 3 - 1);
    const m = this.stena(k, plocha, new THREE.Quaternion());
    this.textura(`${kluc}.${pripona}`, (t) => {
      if (!k.mat.length) return t.dispose();
      m.uniforms.fotka.value = t;
      k.ukaz = true;
    });
    return k;
  }

  /** vykreslí fotku; false = ešte nie je stiahnutá (ukáže sa hlásenie o načítavaní) */
  kresli(k: Kocka, ziva: THREE.PerspectiveCamera, w: number, h: number, dpr: number, susedia: Miesto[]): boolean {
    k.pouzita = performance.now();
    if (!k.natocenie) k.oko.copy(ziva.position);
    const vymen = !!this.pomer?.zmenene;
    if (vymen) this.pripravVymenu(k);
    const nabytok = this.nabytokHotovy(k);
    pohyb.caka = nabytok ? 0 : pohyb.caka || performance.now();
    const chyba = !k.ukaz || !nabytok || (vymen && k.vymena!.size < 2 * k.mat.length);
    this.prednost = { cesta: k.cesta, caka: chyba };
    if (chyba) {
      // kým sa obrázky chystajú, ostáva predošlá fotka, potom fotka s pôvodným dekorom; 3D scéna nikdy
      const t = performance.now(), na = k.natocenie ? 'domcek' : k.cesta;
      if (this.cakaNa !== na) this.caka = null;
      this.cakaNa = na;
      const dlho = t - (this.caka ??= t);
      const drzana = this.akt && !!this.akt.natocenie === !!k.natocenie && this.platno.classList.contains('je-vidno') ? this.akt : null;
      // s vlastným rozmiestnením ostáva predošlý obraz, kým nie je hotový nový
      if (this.vstup && drzana && dlho < 9000) return true;
      if (this.vstup && dlho > 9000 && this.hlasene !== na) {
        this.hlasene = na;
        console.error(`Zmeny v byte sa nepodarilo vykresliť (${k.cesta}): fotka ${k.ukaz}, nábytok ${this.pripravene ? 'hotový' : this.nabytok.dovod}, prázdny byt ${k.prazdna?.hotove.size}/${this.vstup.svetla[this.vstup.miesto]?.prazdne.length}, dekory ${vymen ? k.vymena?.size : '-'}`);
      }
      const nahrada = k.ukaz && dlho > (this.vstup ? 9000 : 1500) ? k : dlho < 4000 ? drzana : null;
      if (!nahrada) {
        this.skry();
        return false;
      }
      k = nahrada;
    } else {
      this.caka = null;
      this.hlasene = '';
    }
    if (this.akt !== k) {
      // medzi domčekom a miestnosťou sa neprelína
      this.stara = this.platno.classList.contains('je-vidno') && !this.vstup && !!this.akt?.natocenie === !!k.natocenie ? this.akt : null;
      this.akt = k;
      this.od = performance.now();
    }
    const t = this.stara ? Math.min(1, (performance.now() - this.od) / (k.natocenie ? 1 : PRECHOD)) : 1;
    if (t === 1) this.stara = null;
    for (const q of this.kocky.values()) q.skupina.visible = q === k || q === this.stara;
    const nastav = (q: Kocka, o: number, r: number) => {
      q.skupina.children.forEach((m) => (m.renderOrder = r));
      q.mat.forEach((m) => (m.uniforms.sila.value = o));
    };
    if (this.stara) nastav(this.stara, 1, 0);
    nastav(k, t, 1);

    ziva.updateMatrixWorld();
    ziva.getWorldQuaternion(this.kamera.quaternion);
    this.kamera.fov = ziva.fov;
    this.kamera.aspect = w / h;
    // priblíženie domčeka = výrez snímky
    this.kamera.view = ziva.view?.enabled ? { ...ziva.view } : null;
    for (const q of [k, this.stara]) if (q?.natocenie) q.skupina.quaternion.copy(this.kamera.quaternion);
    this.kamera.near = 0.01;
    this.kamera.far = 100;
    this.kamera.updateProjectionMatrix();
    while (this.znacky.children.length > susedia.length) this.znacky.remove(this.znacky.children[this.znacky.children.length - 1]);
    susedia.forEach((s, i) => {
      let z = this.znacky.children[i] as THREE.Mesh | undefined;
      if (!z) this.znacky.add((z = new THREE.Mesh(this.kruh, this.kruhMat)));
      z.renderOrder = 10;
      z.position.set(s.x / 1000, s.podlaha / 1000 + 0.02, -s.y / 1000).sub(ziva.position);
    });
    if (this.vstup && nabytok && !chyba) {
      this.kresliNabytok(k, w, h, dpr);
      this.platno.classList.add('je-vidno');
      return true;
    }
    this.naPlatne.kluc = '';
    const [cw, ch] = [Math.round(w * dpr), Math.round(h * dpr)];
    if (this.platno.width !== cw || this.platno.height !== ch) this.r.setSize(cw, ch, false);
    if (this.stara) this.kresliPomer(this.stara);
    this.kresliPomer(k);
    // fotky prázdnej izby hneď po bežných, ešte pred susednými miestami: čaká sa na ne pri prvom otvorení
    const svetlo = this.zaklad?.svetla[this.zaklad.miesto];
    if (svetlo && k.ukaz && !k.natocenie) this.pripravPrazdnu(k, svetlo.prazdne);
    // keď sa pohľad chvíľu nehýbe, chystá sa nábytok na prvý presun
    const smer = this.kamera.quaternion;
    if (!smer.equals(this.pokoj.smer) || this.stara) this.pokoj = { smer: smer.clone(), od: performance.now() };
    else if (this.zaklad?.svetla[this.zaklad.miesto] && performance.now() - this.pokoj.od > 400) {
      this.pripravPrazdnu(k, this.zaklad.svetla[this.zaklad.miesto].prazdne);
      this.nabytok.predohrej(this.zaklad);
    }
    this.r.render(this.scena, this.kamera);
    this.platno.classList.add('je-vidno');
    return true;
  }

  private premietanie = new Premietanie();
  private tvary: string | null = null;
  private ustalene = { podoba: '', od: 0 };
  private hotova = (k: Kocka) => k.ukaz && (!this.pomer?.zmenene || k.vymena?.size === 2 * k.mat.length) && this.nabytokHotovy(k);
  /** podoba dekorov a nábytku, pre ktorú je snímka nakreslená */
  private podoba = () => `${this.verzia}/${this.vstup ? this.nabytok.verzia : ''}`;
  /** snímka aj s novými dekormi a jej hĺbka; počíta sa raz pre každý uhol a zmenu dekoru */
  private naPohyb(k: Kocka): Premietnuta {
    const podoba = this.podoba();
    if (k.pohyb?.verzia === podoba) return k.pohyb;
    let p = k.pohyb;
    if (!p) {
      const kamera = new THREE.PerspectiveCamera(DOMCEK.uhol, DOMCEK.pomer, 2, 80);
      kamera.position.copy(k.oko);
      kamera.quaternion.copy(k.natocenie!);
      kamera.updateMatrixWorld(true);
      const cielObrazu = new THREE.WebGLRenderTarget(...OBRAZ, { depthBuffer: false, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true });
      cielObrazu.texture.anisotropy = 4;
      const cielHlbky = new THREE.WebGLRenderTarget(...HLBKA, { depthTexture: new THREE.DepthTexture(...HLBKA, THREE.UnsignedIntType) });
      p = k.pohyb = { kamera, cielObrazu, cielHlbky, obraz: cielObrazu.texture, hlbka: cielHlbky.depthTexture!, verzia: '' };
      this.premietanie.hlbka(this.r, kamera, cielHlbky);
    }
    const oko = new THREE.PerspectiveCamera(DOMCEK.uhol, DOMCEK.pomer, 0.01, 100);
    oko.quaternion.copy(k.natocenie!);
    k.skupina.quaternion.copy(k.natocenie!);
    const [ow, oh] = this.vstup ? OBRAZ_VECI : OBRAZ;
    if (p.cielObrazu.width !== ow) {
      // skladá sa zo skutočných tvarov: bez hĺbky by veci presvitali cez steny
      p.cielObrazu.dispose();
      p.cielObrazu.depthBuffer = !!this.vstup;
      p.cielObrazu.setSize(ow, oh);
    }
    if (this.vstup) {
      this.kresliVeci(k, ow, oh, oko, p.cielObrazu);
      p.verzia = podoba;
      return p;
    }
    this.kresliPomer(k, ...OBRAZ, oko);
    const viditelne = [...this.kocky.values()].map((q) => [q, q.skupina.visible] as const);
    for (const [q] of viditelne) q.skupina.visible = q === k;
    this.znacky.visible = false;
    for (const m of k.mat) [m.uniforms.sila.value, m.uniforms.doObrazu.value] = [1, 1];
    this.r.setRenderTarget(p.cielObrazu);
    this.r.render(this.scena, oko);
    this.r.setRenderTarget(null);
    for (const m of k.mat) m.uniforms.doObrazu.value = 0;
    for (const [q, v] of viditelne) q.skupina.visible = v;
    this.znacky.visible = true;
    p.verzia = podoba;
    return p;
  }

  private nastavTvary(byt: THREE.Scene) {
    const kluc = this.vstup ? `${this.nabytok.verzia}` : '';
    if (this.tvary === kluc) return;
    this.tvary = kluc;
    this.premietanie.nastav(byt, this.vstup?.zmeny.stare ?? NIC);
    for (const k of this.kocky.values()) {
      k.pohyb?.cielObrazu.dispose();
      k.pohyb?.cielHlbky.dispose();
      k.pohyb = undefined;
    }
  }
  /** kým domček stojí: po jednej pripraví snímky, ktoré bude otáčanie potrebovať */
  chystajPohyb(snimky: Kocka[], byt: THREE.Scene) {
    // počas ťahania nábytku nie: až keď chvíľu stojí
    const v = this.podoba(), t = performance.now();
    if (this.ustalene.podoba !== v) this.ustalene = { podoba: v, od: t };
    if (this.vstup && (t - this.ustalene.od < 500 || !this.pripravene)) return;
    this.nastavTvary(byt);
    for (const k of snimky) {
      k.pouzita = performance.now();
      if (this.pomer?.zmenene) this.pripravVymenu(k);
      if (k.pohyb?.verzia !== this.podoba() && this.hotova(k)) {
        this.naPohyb(k);
        return;
      }
    }
  }
  /**
   * Domček medzi snímkami: `snimky` zoradené od najbližšej k pohľadu s poradím uhla. false = ešte nie je
   * z čoho kresliť (použije sa najbližšia snímka).
   */
  kresliPohyb(snimky: { k: Kocka; uhol: number }[], uhol: number, byt: THREE.Scene, ziva: THREE.PerspectiveCamera, w: number, h: number, dpr: number): boolean {
    for (const { k } of snimky) {
      k.pouzita = performance.now();
      if (this.pomer?.zmenene) this.pripravVymenu(k);
    }
    if (this.vstup && !this.nabytokHotovy(snimky[0].k)) return false;
    this.nastavTvary(byt);
    // kreslí sa z už pripravených snímok; chýbajúca sa pripraví najviac jedna za snímok obrazovky
    const maPohyb = (s: { k: Kocka }) => s.k.pohyb?.verzia === this.podoba();

    const vyber = () => {
      const p = snimky.filter(maPohyb);
      return [p.filter((s) => s.uhol <= uhol)[0], p.filter((s) => s.uhol > uhol)[0]] as const;
    };
    const chyba = snimky.find((s) => !maPohyb(s) && this.hotova(s.k));
    if (chyba) this.naPohyb(chyba.k);
    const [a, b] = vyber();
    if (!a && !b) return false;
    this.caka = null;
    const [cw, ch] = [Math.round(w * dpr), Math.round(h * dpr)];
    if (this.platno.width !== cw || this.platno.height !== ch) this.r.setSize(cw, ch, false);
    const pa = this.naPohyb((a ?? b).k), pb = this.naPohyb((b ?? a).k);
    ziva.updateMatrixWorld();
    this.kameraPomeru.copy(ziva);
    this.kameraPomeru.near = 2;
    this.kameraPomeru.far = 80;
    this.kameraPomeru.updateProjectionMatrix();
    this.kameraPomeru.updateMatrixWorld(true);
    this.premietanie.kresli(this.r, this.kameraPomeru, pa, pb, a && b ? (uhol - a.uhol) / (b.uhol - a.uhol) : 0);
    this.akt = (a ?? b).k;
    this.stara = null;
    this.platno.classList.add('je-vidno');
    return true;
  }

  skry() {
    pohyb.caka = 0;
    this.platno.classList.remove('je-vidno');
  }

  /** aktuálna fotka ako obrázok (bez značiek na podlahe) */
  uloz = () =>
    new Promise<Blob | null>((ok) => {
      this.znacky.visible = false;
      if (this.vstup && this.akt) this.kresliVeci(this.akt, this.platno.width, this.platno.height, this.kamera, null);
      else this.r.render(this.scena, this.kamera);
      this.platno.toBlob(ok, 'image/png');
      this.naPlatne.kluc = '';
      this.znacky.visible = true;
    });

  zrus() {
    this.zrusene = true;
    for (const k of this.kocky.values()) {
      k.mat.forEach(zahod);
      this.zahodPrazdnu(k);
      k.ciel?.dispose();
      k.pohyb?.cielObrazu.dispose();
      k.pohyb?.cielHlbky.dispose();
    }
    this.premietanie.zrus();
    this.nastavPomer(null);
    this.pomerPrazdnej?.uprac();
    this.cielPrazdnej?.dispose();
    this.nab?.zrus();
    this.kruh.dispose();
    this.kruhMat.dispose();
    this.r.dispose();
    this.platno.remove();
  }
}
