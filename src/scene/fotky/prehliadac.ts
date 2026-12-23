/** Ukazuje hotové fotky nad 3D plátnom: kocka 6 obrázkov okolo kamery, nič sa nepočíta. */
import * as THREE from 'three';
import { hybeSa, pohyb } from './pohyb';
import { roomAt } from '../../geometry/walk';
import { Premietanie, type Premietnuta } from './premietanie';
import { predohrejPovrchy, StenaMaterial, type Plochy, type Pomer } from './vymena';
import { subor } from './stahovanie';
import type { Rozbalene, Uloha } from './rozbal.worker';
import { Nabytok, type Vstup } from './nabytok';
import { DOMCEK, snimka, STENY, type Miesto } from './miesta';

/** kvalita: malý náhľad (všetkých 6 stien v páse) je hneď, ostré steny ho nahradia po stiahnutí */
type Kocka = { skupina: THREE.Group; mat: StenaMaterial[]; ukaz: boolean; pouzita: number; cesta: string; pripona: string; /** obrázky na výmenu dekoru: koľko stien je pripravených, null = nesťahované */ vymena: Set<string> | null; oko: THREE.Vector3; /** to isté miesto bez pohyblivých vecí */ prazdna?: { skupina: THREE.Group; mat: StenaMaterial[]; hotove: Set<number>; steny: number[] }; /** snímka domčeka: natočenie kamery pri fotení */ natocenie?: THREE.Quaternion; ciel?: THREE.WebGLRenderTarget; };
/** pohľad domčeka pripravený na otáčanie: hotový obraz s novými dekormi aj nábytkom a jeho hĺbka */
type Pohyb = Premietnuta & { cielObrazu: THREE.WebGLRenderTarget; cielHlbky: THREE.WebGLRenderTarget; verzia: string; tvary: string };

const NIC: ReadonlySet<string> = new Set();
const PRECHOD = 260;
const PAMAT = 4;
/** s obrázkami na výmenu dekoru má každé miesto trikrát toľko obrázkov */
const PAMAT_VYMENA = 3;
/** z fotiek domčeka sa skladajú pohľady na otáčanie; po zložení už fotky netreba (hotových pohľadov je v pamäti všetkých 36) */
const PAMAT_DOMCEK = 6;
/** rozmer obrazu a hĺbky snímky pri pohybe domčeka */
const OBRAZ: [number, number] = [3200, 1334], HLBKA: [number, number] = [1600, 667];
/** koľko nepripravených pohľadov sa chystá naraz */
const NARAZ = 3;
/** najviac bodov obrazu s presunutým nábytkom počas pohybu */
const NAJVIAC_BODOV = 900_000;
/** výška pásu, po ktorom ide veľká fotka do grafiky */
const PAS = 128;
type Pasy = { w: number; h: number; pasy: (ImageBitmap | Uint8Array<ArrayBuffer>)[] };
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

const ladna = <T extends THREE.Texture>(t: T): T => {
  t.colorSpace = THREE.SRGBColorSpace;
  t.generateMipmaps = false;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  return t;
};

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
  private async textura(cesta: string, hotovo: (t: THREE.Texture) => void, /** obrázok ešte treba */ plati = () => true) {
    const url = await subor(cesta);
    if (this.zrusene || !plati()) return;
    // rozbaliť mimo kreslenia, inak by sa pohľad pri veľkej fotke zasekol
    const nahlad = cesta.includes('nahlad');
    const img = await rozbal(url, nahlad ? 0 : PAS);
    if (!img || this.zrusene) return;
    if (img instanceof HTMLImageElement || nahlad) {
      const t = ladna(new THREE.Texture(img instanceof HTMLImageElement ? img : (img.pasy[0] as ImageBitmap)));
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
    const t = ladna(new THREE.DataTexture(null, w, h));
    t.needsUpdate = true;
    this.zaradit(cesta, () => void (plati() && this.r.initTexture(t)));
    pasy.forEach((pas, i) =>
      this.zaradit(cesta, () => {
        if (!plati()) return i === pasy.length - 1 ? t.dispose() : undefined;
        if (pas instanceof Uint8Array) this.zapis(t, pas, w, i * PAS, Math.min(PAS, h - i * PAS));
        else {
          const z = ladna(new THREE.Texture(pas));
          z.flipY = false;
          this.r.copyTextureToTexture(z, t, null, new THREE.Vector2(0, i * PAS));
          pas.close();
        }
        if (i === pasy.length - 1) hotovo(t);
      }),
    );
  }
  /** zápis cez medzipamäť grafiky: priamy zápis farebného obrázka je 5× pomalší a otáčanie sa pri ňom zasekáva */
  private zapis(t: THREE.Texture, body: Uint8Array<ArrayBuffer>, w: number, y: number, h: number) {
    const gl = this.r.getContext() as WebGL2RenderingContext, s = this.r.state;
    const b = gl.createBuffer();
    gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, b);
    gl.bufferData(gl.PIXEL_UNPACK_BUFFER, body, gl.STREAM_DRAW);
    s.activeTexture(gl.TEXTURE0);
    s.bindTexture(gl.TEXTURE_2D, (this.r.properties.get(t) as { __webglTexture: WebGLTexture }).__webglTexture);
    for (const [k, v] of [[gl.UNPACK_FLIP_Y_WEBGL, 0], [gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 0], [gl.UNPACK_ALIGNMENT, 4], [gl.UNPACK_ROW_LENGTH, 0], [gl.UNPACK_SKIP_ROWS, 0], [gl.UNPACK_SKIP_PIXELS, 0]] as const) s.pixelStorei(k, v);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, w, h, gl.RGBA, gl.UNSIGNED_BYTE, 0);
    gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null);
    gl.deleteBuffer(b);
    s.unbindTexture();
  }
  /** práca s grafikou po malých kúskoch: na jeden snímok obrazovky iba toľko, čo sa stihne */
  private zaradit(cesta: string, krok: () => void) {
    this.kroky.push({ cesta, krok });
    if (this.kroky.length === 1) requestAnimationFrame(this.pracuj);
  }
  private kroky: { cesta: string; krok: () => void }[] = [];
  private davka: WebGLSync | null = null;
  private vynechane = 0;
  /** fotka, na ktorú sa práve čaká, ide do grafiky prvá */
  private prednost: { cesta: string; caka: boolean } = { cesta: '-', caka: false };
  private pracuj = () => {
    if (this.zrusene) return;
    if (hybeSa() && !this.prednost.caka) return void requestAnimationFrame(this.pracuj);
    // grafika ešte nestihla predošlú dávku: ďalšia by zablokovala hlavné vlákno a otáčanie by zaseklo
    const gl = this.r.getContext() as WebGL2RenderingContext;
    if (this.davka && !this.prednost.caka && this.vynechane++ < 8 && gl.clientWaitSync(this.davka, 0, 0) === gl.TIMEOUT_EXPIRED) return void requestAnimationFrame(this.pracuj);
    this.vynechane = 0;
    const od = performance.now();
    // pri čakaní na obraz sa nič nehýbe: možno pracovať dlhšie
    const cas = this.uvod ? 16 : this.prednost.caka ? 24 : this.zPohybu ? 0 : 4;
    do {
      const i = Math.max(0, this.kroky.findIndex((x) => x.cesta.startsWith(this.prednost.cesta)));
      this.kroky[i].krok();
      this.kroky.splice(i, 1);
    } while (this.kroky.length && performance.now() - od < cas);
    if (this.davka) gl.deleteSync(this.davka);
    this.davka = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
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
          if (!k.mat.length || k.vymena !== hotove) return t.dispose();
          m.uniforms[druh].value = t;
          hotove.add(`${druh}${i}`);
        }, () => !!k.mat.length && k.vymena === hotove),
      );
  }
  /** v pokoji stiahne obrázky na výmenu dekoru dopredu (iba pre toto miesto), aby sa prvá zmena farby ukázala hneď */
  private vymenaDopredu(k: Kocka) {
    if (!this.nabytok.pohriate || predohrejPovrchy() || k.vymena) return;
    for (const q of this.kocky.values()) {
      if (q === k || !q.vymena || this.pomer?.zmenene) continue;
      for (const m of q.mat) for (const u of ['n', 'd']) {
        (m.uniforms[u].value as THREE.Texture | null)?.dispose();
        m.uniforms[u].value = null;
      }
      q.vymena = null;
    }
    this.pripravVymenu(k);
  }
  /** nakreslí nové povrchy z miesta fotky do pomocného obrázka */
  private kresliPomer(k: Kocka, w = this.platno.width, h = this.platno.height, kamera = this.kamera) {
    const p = this.vymenaHotova(k) ? this.pomer : null;
    for (const m of k.mat) m.uniforms.vymen.value = p?.zmenene ? 1 : 0;
    if (!p?.zmenene) return;
    const novy = () => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    let ciel: THREE.WebGLRenderTarget;
    if (k.natocenie) {
      // pohľady domčeka sa kreslia po jednom: stačí im spoločný obrázok (vlastný by mal každý 170 MB)
      const i = this.cielePomeru.findIndex((c) => c.width === w && c.height === h);
      ciel = i < 0 ? novy() : this.cielePomeru.splice(i, 1)[0];
      this.cielePomeru.unshift(ciel);
      while (this.cielePomeru.length > 3) this.cielePomeru.pop()!.dispose();
    } else {
      ciel = k.ciel ??= novy();
      if (ciel.width !== w || ciel.height !== h) ciel.setSize(w, h);
    }
    for (const m of k.mat) m.uniforms.pomer.value = ciel.texture;
    const smer = k.natocenie ?? kamera.quaternion, v = kamera.view;
    const stav = [k.cesta, this.verzia, w, h, kamera.fov, kamera.aspect, v?.enabled ? [v.offsetX, v.offsetY, v.width].join() : '', ...smer.toArray().map((x) => x.toFixed(6))].join();
    if (this.stavy.get(ciel) === stav) return;
    this.stavy.set(ciel, stav);
    this.kameraPomeru.copy(kamera);
    this.kameraPomeru.quaternion.copy(smer);
    this.kameraPomeru.position.copy(k.oko);
    // domček je ďaleko: s blízkou rovinou pri oku by sa tenké vrstvy (maľba na stene) prebíjali
    if (k.natocenie) this.kameraPomeru.near = 2;
    this.kameraPomeru.updateProjectionMatrix();
    this.kameraPomeru.updateMatrixWorld(true);
    this.r.setRenderTarget(ciel);
    this.r.setClearColor(0, 0);
    this.r.render(p.scena, this.kameraPomeru);
    this.r.setRenderTarget(null);
  }
  private kameraPomeru = new THREE.PerspectiveCamera();
  private cielePomeru: THREE.WebGLRenderTarget[] = [];
  private stavy = new WeakMap<THREE.WebGLRenderTarget, string>();

  private nova(kluc: string, pripona: string): Kocka {
    const k: Kocka = { skupina: new THREE.Group(), mat: [], ukaz: false, pouzita: performance.now(), cesta: kluc, pripona, vymena: null, oko: new THREE.Vector3() };
    k.skupina.visible = false;
    this.scena.add(k.skupina);
    this.kocky.set(kluc, k);
    // staré kocky z pamäte (každá má ~230 MB v grafike)
    for (const [id, s] of [...this.kocky].sort((a, b) => a[1].pouzita - b[1].pouzita)) {
      const rovnake = [...this.kocky.values()].filter((q) => !!q.natocenie === !!s.natocenie).length;
      const dost = s.natocenie ? PAMAT_DOMCEK : this.pomer?.zmenene ? PAMAT_VYMENA : PAMAT;
      if (rovnake <= dost || s === k || s === this.akt || s === this.stara) continue;
      this.scena.remove(s.skupina);
      s.mat.forEach(zahod);
      this.zahodPrazdnu(s);
      s.ciel?.dispose();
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
        }, () => k.prazdna === p);
    });
    p.skupina.visible = false;
    this.scena.add(p.skupina);
    return p;
  }

  private nab: Nabytok | null = null;
  private vstup: Vstup | null = null;
  private pomerPrazdnej: Pomer | null = null;
  private chystaPrazdnej: (() => Pomer | null) | null = null;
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
  nastavPomerPrazdnej(/** pripraví sa, až keď ju treba */ p: (() => Pomer | null) | null) {
    this.pomerPrazdnej?.uprac();
    this.pomerPrazdnej = null;
    this.chystaPrazdnej = p;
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
      const x = (this.pomerPrazdnej ??= this.chystaPrazdnej?.() ?? null);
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
    const kluc = [k.cesta, this.verzia, this.nabytok.verzia, k.prazdna?.hotove.size, k.vymena?.size, k.mat.map((m) => (m.uniforms.fotka.value as THREE.Texture | null)?.id).join('.'), w, h, dpr, c.fov, v?.enabled ? [v.offsetX, v.offsetY, v.width].join('.') : '', ...c.quaternion.toArray().map((x) => x.toFixed(6)), this.znacky.children.map((z) => z.position.toArray().map((x) => x.toFixed(3))).join('.')].join();
    if (n.kluc !== kluc) {
      n.zmena = t;
      n.ostre = false;
    } else if (n.ostre || t - n.zmena < 140) {
      // aj s vlastným rozmiestnením sa v pokoji prichystá prvé otvorenie dverí a prvý presun
      if (n.ostre && t - n.zmena > 900 && this.zaklad) {
        this.nabytok.predohrej(this.zaklad);
        this.vymenaDopredu(k);
      }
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
    return (this.pripravene ??= this.nabytok.aktualizuj(this.vstup)) && steny.every((i) => p.hotove.has(i) || (this.zaber && !this.zaber.has(i)));
  }
  /** steny kocky, ktoré je práve vidno; null = treba všetky */
  private zaber: Set<number> | null = null;
  /** stačí čakať na obrázky, ktoré je vidno; ostatné sa medzitým dotiahnu */
  private stenyVZabere(ziva: THREE.PerspectiveCamera): Set<number> {
    const c = this.bezPolohy(ziva), f = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse));
    const stena = new THREE.Box3(), r = new THREE.Vector3(1, 1, 1);
    return new Set(STENY.flatMap(({ smer }, i) => {
      const s = new THREE.Vector3(...smer), a = r.clone().sub(s.clone().multiply(s));
      stena.min.copy(s).sub(a);
      stena.max.copy(s).add(a);
      return f.intersectsBox(stena) ? [i] : [];
    }));
  }
  private vymenaHotova = (k: Kocka) => !!k.vymena && k.mat.every((_, i) => (k.vymena!.has(`n${i}`) && k.vymena!.has(`d${i}`)) || (!k.natocenie && this.zaber && !this.zaber.has(i)));

  /** zladenie nábytku s fotkou miesta (iba pri príprave fotiek); null = obrázky ešte nie sú stiahnuté */
  zladNabytok(k: Kocka, vstup: Vstup, iba?: string): Record<string, number[]> | null {
    this.zaber = null;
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
    }, () => !!k.mat.length);
    return k;
  }

  /** vykreslí fotku; false = ešte nie je stiahnutá (ukáže sa hlásenie o načítavaní) */
  kresli(k: Kocka, ziva: THREE.PerspectiveCamera, w: number, h: number, dpr: number, susedia: Miesto[]): boolean {
    k.pouzita = performance.now();
    if (!k.natocenie) k.oko.copy(ziva.position);
    const vymen = !!this.pomer?.zmenene;
    if (vymen) this.pripravVymenu(k);
    this.zaber = k.natocenie ? null : this.stenyVZabere(ziva);
    const nabytok = this.nabytokHotovy(k);
    pohyb.caka = nabytok ? 0 : pohyb.caka || performance.now();
    const chyba = !k.ukaz || !nabytok || (vymen && !this.vymenaHotova(k));
    this.prednost = { cesta: k.cesta, caka: chyba };
    if (chyba) {
      // kým sa obrázky chystajú, ostáva predošlá fotka, potom fotka s pôvodným dekorom; 3D scéna nikdy
      const t = performance.now(), na = k.natocenie ? 'domcek' : k.cesta;
      if (this.cakaNa !== na) this.caka = null;
      this.cakaNa = na;
      const dlho = t - (this.caka ??= t);
      // po otáčaní ostáva posledný obraz, kým nie je hotová ostrá fotka tohto uhla
      if (this.zPohybu && dlho < 9000) return true;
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
    this.zPohybu = false;
    if (this.akt !== k) {
      // medzi domčekom a miestnosťou sa neprelína; pohľady domčeka na seba nadväzujú
      this.stara = !k.natocenie && this.platno.classList.contains('je-vidno') && !this.vstup && !!this.akt?.natocenie === !!k.natocenie ? this.akt : null;
      this.akt = k;
      this.od = performance.now();
    }
    const t = this.stara ? Math.min(1, (performance.now() - this.od) / PRECHOD) : 1;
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
    else if (this.zaklad?.svetla[this.zaklad.miesto] && (this.uvod || performance.now() - this.pokoj.od > 400)) {
      this.pripravPrazdnu(k, this.zaklad.svetla[this.zaklad.miesto].prazdne);
      this.nabytok.predohrej(this.zaklad);
      this.vymenaDopredu(k);
    }
    this.r.render(this.scena, this.kamera);
    this.platno.classList.add('je-vidno');
    return true;
  }

  private premietanie = new Premietanie();
  private tvary: string | null = null;
  private ustalene = { podoba: '', od: 0 };
  private hotova = (k: Kocka) => k.ukaz && (!this.pomer?.zmenene || this.vymenaHotova(k)) && this.nabytokHotovy(k);
  /** podoba dekorov a nábytku, pre ktorú je snímka nakreslená */
  private podoba = () => `${this.verzia}/${this.vstup ? this.nabytok.verzia : ''}`;
  /** pohľady domčeka pripravené na otáčanie podľa cesty snímky */
  private pohyby = new Map<string, Pohyb>();
  /** na plátne je obraz z otáčania, nie fotka */
  private zPohybu = false;
  private spolocny: THREE.WebGLRenderTarget | null = null;
  private kopia = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, toneMapped: false, uniforms: { o: { value: null } },
      vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: 'uniform sampler2D o; varying vec2 vU; void main(){ gl_FragColor = texture2D(o, vU); }',
    }),
  );
  /** snímka aj s novými dekormi a jej hĺbka; počíta sa raz pre každý uhol a zmenu */
  private naPohyb(k: Kocka): Pohyb {
    const podoba = this.podoba();
    let p = this.pohyby.get(k.cesta);
    if (p?.verzia === podoba) return p;
    if (!p) {
      const kamera = new THREE.PerspectiveCamera(DOMCEK.uhol, DOMCEK.pomer, 2, 80);
      kamera.position.copy(k.oko);
      kamera.quaternion.copy(k.natocenie!);
      kamera.updateMatrixWorld(true);
      const cielObrazu = new THREE.WebGLRenderTarget(...OBRAZ, { depthBuffer: false, minFilter: THREE.LinearFilter, generateMipmaps: false });
      cielObrazu.texture.anisotropy = 4;
      const cielHlbky = new THREE.WebGLRenderTarget(...HLBKA, { format: THREE.RedFormat, depthTexture: new THREE.DepthTexture(...HLBKA, THREE.UnsignedIntType) });
      this.pohyby.set(k.cesta, (p = { kamera, cielObrazu, cielHlbky, obraz: cielObrazu.texture, hlbka: cielHlbky.depthTexture!, verzia: '', tvary: '-' }));
    }
    if (p.tvary !== this.tvary) {
      this.premietanie.hlbka(this.r, p.kamera, p.cielHlbky);
      p.tvary = this.tvary!;
    }
    const oko = new THREE.PerspectiveCamera(DOMCEK.uhol, DOMCEK.pomer, 0.01, 100);
    oko.quaternion.copy(k.natocenie!);
    k.skupina.quaternion.copy(k.natocenie!);
    p.verzia = podoba;
    if (this.vstup) {
      // skladá sa zo skutočných tvarov: bez hĺbky by veci presvitali cez steny; hĺbku má spoločný obraz, hotový ju nepotrebuje
      this.spolocny ??= new THREE.WebGLRenderTarget(...OBRAZ, { minFilter: THREE.LinearFilter, generateMipmaps: false });
      this.kresliVeci(k, ...OBRAZ, oko, this.spolocny);
      this.kopia.material.uniforms.o.value = this.spolocny.texture;
      this.r.setRenderTarget(p.cielObrazu);
      this.r.render(this.kopia, oko);
      this.r.setRenderTarget(null);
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
    return p;
  }

  private nastavTvary(byt: THREE.Scene) {
    const kluc = this.vstup ? `${this.nabytok.verzia}` : '';
    if (this.tvary === kluc) return;
    this.tvary = kluc;
    this.premietanie.nastav(byt, this.vstup?.zmeny.stare ?? NIC);
  }
  private maPohyb = (cesta: string) => this.pohyby.get(cesta)?.verzia === this.podoba();
  /** pripraví ďalší chýbajúci pohľad; `cesty` v poradí, v akom ich bude otáčanie potrebovať */
  private doplnPohyb(cesty: string[], kocka: (i: number) => Kocka) {
    let caka = 0;
    for (const [i, cesta] of cesty.entries()) {
      if (this.maPohyb(cesta)) continue;
      const k = kocka(i);
      k.pouzita = performance.now();
      if (this.pomer?.zmenene) this.pripravVymenu(k);
      if (this.hotova(k)) {
        this.naPohyb(k);
        return;
      }
      if (!caka++ && !this.prednost.caka) this.prednost = { cesta: k.cesta, caka: false };
      if (caka >= NARAZ) return;
    }
  }
  /** kým domček stojí: po jednom pripraví všetky pohľady, aby sa pri otáčaní už nič nenačítavalo */
  chystajPohyb(cesty: string[], kocka: (i: number) => Kocka, byt: THREE.Scene) {
    // počas ťahania nábytku nie: až keď chvíľu stojí
    const v = this.podoba(), t = performance.now();
    if (this.ustalene.podoba !== v) this.ustalene = { podoba: v, od: t };
    if (this.vstup && (t - this.ustalene.od < 500 || !this.pripravene)) return;
    this.nastavTvary(byt);
    this.doplnPohyb(cesty, kocka);
    if (this.zahriate || !this.maPohyb(cesty[0])) return;
    // výpočet na otáčanie sa pripraví vopred, inak by sa zasekol hneď prvý ťah
    this.zahriate = true;
    const p = this.pohyby.get(cesty[0])!, maly = new THREE.WebGLRenderTarget(8, 8);
    this.r.setRenderTarget(maly);
    this.premietanie.kresli(this.r, p.kamera, [p, p, p, p], 0);
    this.r.setRenderTarget(null);
    // čaká sa, kým ho grafika naozaj dokončí
    this.r.readRenderTargetPixels(maly, 0, 0, 1, 1, new Uint8Array(4));
    maly.dispose();
  }
  private zahriate = false;
  /**
   * Domček medzi snímkami: kreslí z najbližších pripravených pohľadov po oboch stranách. `cesta(n)` a `kocka(n)`
   * = snímka s poradím `n` (môže byť aj záporné). false = ešte nie je z čoho kresliť.
   */
  kresliPohyb(uhol: number, pocet: number, cesta: (n: number) => string, kocka: (n: number) => Kocka, byt: THREE.Scene, ziva: THREE.PerspectiveCamera, w: number, h: number, dpr: number): boolean {
    if (this.vstup && !(this.pripravene ??= this.nabytok.aktualizuj(this.vstup))) return false;
    this.nastavTvary(byt);
    const od = Math.floor(uhol);
    const najdi = (zac: number, krok: number) => {
      for (let i = 0; i < pocet / 2; i++) if (this.maPohyb(cesta(zac + i * krok))) return zac + i * krok;
      return null;
    };
    const chyba = [od, od + 1, od - 1, od + 2, od - 2, od + 3].sort((x, y) => Math.abs(x - uhol) - Math.abs(y - uhol));
    let [a, b] = [najdi(od, -1), najdi(od + 1, 1)];
    this.prednost = { cesta: chyba.map(cesta).find((c) => !this.maPohyb(c)) ?? '-', caka: a === null && b === null };
    this.doplnPohyb(chyba.map(cesta), (i) => kocka(chyba[i]));
    [a, b] = [najdi(od, -1), najdi(od + 1, 1)];
    if (a === null && b === null) return false;
    this.caka = null;
    const [cw, ch] = [Math.round(w * dpr), Math.round(h * dpr)];
    if (this.platno.width !== cw || this.platno.height !== ch) this.r.setSize(cw, ch, false);
    ziva.updateMatrixWorld();
    this.kameraPomeru.copy(ziva);
    this.kameraPomeru.near = 2;
    this.kameraPomeru.far = 80;
    this.kameraPomeru.updateProjectionMatrix();
    this.kameraPomeru.updateMatrixWorld(true);
    const [l, p] = [a ?? b!, b ?? a!];
    // miesta za stenou a pod oknom vidno z protiľahlej strany
    const pohlady = [l, p, najdi(l + pocet / 2, 1) ?? l, najdi(l + pocet / 4, 1) ?? p].map((n) => this.pohyby.get(cesta(n))!) as [Pohyb, Pohyb, Pohyb, Pohyb];
    this.premietanie.kresli(this.r, this.kameraPomeru, pohlady, a !== null && b !== null ? (uhol - a) / (b - a) : 0);
    this.naPlatne.kluc = '';
    this.zPohybu = true;
    this.stara = null;
    this.platno.classList.add('je-vidno');
    return true;
  }
  /** úvodné okno ešte zakrýva obraz: možno pracovať naplno */
  uvod = false;
  /** koľko pohľadov domčeka z daných je pripravených na otáčanie */
  pripravenych = (cesty: string[]) => cesty.filter(this.maPohyb).length;
  /** nábytok, dekory a výpočty na prvú zmenu sú pripravené */
  jePohriaty = (k: Kocka) => this.nabytok.pohriate && !!k.vymena && this.vymenaHotova(k);
  /** ostrá fotka tohto uhla je pripravená (aj s novými dekormi a nábytkom) */
  jeOstra = (k: Kocka) => this.hotova(k);

  skry() {
    this.zPohybu = false;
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
    }
    for (const q of this.pohyby.values()) {
      q.cielObrazu.dispose();
      q.cielHlbky.dispose();
    }
    for (const c of this.cielePomeru) c.dispose();
    this.spolocny?.dispose();
    this.kopia.material.dispose();
    this.kopia.geometry.dispose();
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
