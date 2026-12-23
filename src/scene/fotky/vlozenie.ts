/**
 * Presunutý nábytok v hotovej fotke. Čo sa nepohlo, ostáva z fotky a iba sa prepočíta tieň; miesto, ktoré
 * po presunutej veci ostalo, sa vezme z fotky prázdneho bytu; presunutá vec sa osvetlí svetlom, ktoré na
 * to miesto podľa fotky dopadá zo všetkých smerov, a slnkom cez skutočné okná.
 */
import * as THREE from 'three';
import { samostatny } from '../../geometry/posun';
import { DVERE } from '../../geometry/zmeny';
import { TON } from './vymena';

/** koľko polôh presunutých vecí (stará a nová) vrhá tieň na okolie */
const KVADROV = 32;
/** mriežka vyrovnania medzi prázdnou a bežnou fotkou (osemsten rozložený do štvorca) */
export const ODRAZ = 24;
/** najviac dverí, pri ktorých sa stena zladí zvlášť */
const DVERI = 12;
/** mriežka pre steny: zvlášť pre každý zo šiestich smerov, ktorým je plocha otočená */
const STENA = 16;
/** koľko smerov svetla a ako sú ich tiene uložené v jednom obrázku */
const RAD = 8, SMEROV = RAD * RAD, BUNKA = 512;
const JEDNA = new THREE.Vector3(1, 1, 1);
/** polia spoločné pre všetky materiály, v poradí ako v bloku `Spolu` */
const POLIA = ['mS', 'mN', 'smer', 'L', 'kvadre', 'priDverach', 'stenaZisk'] as const;
/** na koľko snímok sa pri pohybe rozložia tiene zo všetkých smerov */
const DAVOK = 4;
/** kus nábytku alebo jeho pohyblivá časť, pripravený na kreslenie */
export type Kus = {
  /** kus nábytku, ku ktorému diel patrí */
  id: string;
  diely: { mesh: THREE.Mesh; matica: THREE.Matrix4 }[];
  /** celý kus ako jeden tvar */
  tvar: THREE.BufferGeometry;
  kvader: THREE.Box3;
};
/** kus na mieste: `posun` od polohy, v ktorej bol pripravený; `pohnute` = nie je tam, kde na fotke */
export type Vec = { kus: Kus; posun: THREE.Matrix4; pohnute: boolean };
type Tiene = { /** pre ktoré veci sú nakreslené */ co: string; ciel: THREE.WebGLRenderTarget; matice: THREE.Matrix4[]; slnko: THREE.WebGLRenderTarget; slnkoM: THREE.Matrix4 };

export const smery = Array.from({ length: SMEROV }, (_, i) => {
  const y = 1 - (2 * i + 1) / SMEROV, r = Math.sqrt(1 - y * y), a = i * Math.PI * (3 - Math.sqrt(5));
  return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
});

const VRCHOL = /* glsl */ `
  varying vec3 vS, vN, vF; varying vec2 vUv2;
  void main(){
    vF = vec3(1.0);
    #ifdef USE_COLOR
      vF *= color.rgb;
    #endif
    #ifdef USE_INSTANCING_COLOR
      vF *= instanceColor;
    #endif
    vec4 p = vec4(position, 1.0); vec3 n = normal;
    #ifdef USE_INSTANCING
      p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
    #endif
    p = modelMatrix * p; vS = p.xyz; vN = mat3(modelMatrix) * n; vUv2 = uv;
    gl_Position = projectionMatrix * viewMatrix * p;
  }`;

/** svetlo z fotky prázdneho bytu: koľko ho prichádza z okolia každého smeru (v jednotkách jasu fotky) */
export function svetloZKocky(steny: { obraz: CanvasImageSource; kam: THREE.Quaternion }[]): THREE.Vector3[] {
  const N = 32;
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  const out = smery.map(() => new THREE.Vector3());
  const lin = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const spat = (x: number[]) => {
    const q = Math.max(...x);
    let y = x;
    if (q > 0.76) {
      const qq = Math.min(q, 0.985), p = 0.0576 / (1 - qq) - 0.24 + 0.76;
      y = x.map((v) => (Math.max((v - q) * (0.15 * (p - qq) + 1) + qq, 0) * p) / qq);
    }
    const m = Math.max(Math.min(...y), 0);
    return y.map((v) => v + (m < 0.04 ? 0.4 * Math.sqrt(m) - m : 0.04));
  };
  const v = new THREE.Vector3();
  for (const s of steny) {
    g.imageSmoothingQuality = 'high';
    g.drawImage(s.obraz, 0, 0, N, N);
    const d = g.getImageData(0, 0, N, N).data;
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const [x, y] = [((i + 0.5) / N) * 2 - 1, 1 - ((j + 0.5) / N) * 2];
        const uhol = (4 / (N * N)) / (1 + x * x + y * y) ** 1.5;
        v.set(x, y, -1).applyQuaternion(s.kam).normalize();
        // rozdeliť medzi najbližšie smery, aby svetlo nebolo hranaté
        const vahy = smery.map((q) => Math.exp(28 * (q.dot(v) - 1)));
        const sucet = vahy.reduce((a, b) => a + b, 0);
        const k = (j * N + i) * 4;
        const f = spat([lin(d[k] / 255), lin(d[k + 1] / 255), lin(d[k + 2] / 255)]);
        vahy.forEach((w, q) => {
          const u = (w / sucet) * uhol;
          if (u > 1e-7) out[q].add(new THREE.Vector3(f[0] * u, f[1] * u, f[2] * u));
        });
      }
  }
  return out;
}

/** vyrovnanie, ktoré nič nemení */
function rovne(hodnoty?: number[], sirka = ODRAZ, vyska = ODRAZ) {
  const d = new Float32Array(sirka * vyska * 4).fill(1);
  // tri čísla = všade rovnako
  if (hodnoty?.length === 3) for (let i = 0; i < d.length; i++) d[i] = i % 4 < 3 ? hodnoty[i % 4] : 1;
  else hodnoty?.forEach((v, i) => (d[Math.floor(i / 3) * 4 + (i % 3)] = v));
  // okraj osemstena je prehnutý: dva zrkadlové body sú ten istý smer, musia mať rovnakú hodnotu
  if (sirka === vyska)
    for (let i = 0; i < sirka / 2; i++)
      for (const [x, y, x2, y2] of [[i, 0, sirka - 1 - i, 0], [i, sirka - 1, sirka - 1 - i, sirka - 1], [0, i, 0, sirka - 1 - i], [sirka - 1, i, sirka - 1, sirka - 1 - i]])
        for (let c = 0; c < 3; c++) {
          const [p, q] = [(y * sirka + x) * 4 + c, (y2 * sirka + x2) * 4 + c];
          d[p] = d[q] = (d[p] + d[q]) / 2;
        }
  const t = new THREE.DataTexture(d.map((v) => v), sirka, vyska, THREE.RGBAFormat, THREE.FloatType);
  // 32-bitové obrázky sa nedajú všade vyhladiť: polovičná presnosť áno
  const h = new Uint16Array(d.length);
  d.forEach((v, i) => (h[i] = THREE.DataUtils.toHalfFloat(v)));
  t.image.data = h;
  t.type = THREE.HalfFloatType;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}
/** smer bodu mriežky vyrovnania */
function smerOdrazu(i: number) {
  const x = (((i % ODRAZ) + 0.5) / ODRAZ) * 2 - 1, y = ((Math.floor(i / ODRAZ) + 0.5) / ODRAZ) * 2 - 1;
  const z = 1 - Math.abs(x) - Math.abs(y);
  return (z >= 0 ? new THREE.Vector3(x, y, z) : new THREE.Vector3((1 - Math.abs(y)) * (x < 0 ? -1 : 1), (1 - Math.abs(x)) * (y < 0 ? -1 : 1), z)).normalize();
}

/** smer pohľadu na plochu otočenú smerom `strana` (x+, x−, y+, y−, z+, z−) v bode jej mriežky */
function smerKStene(i: number, strana: number): THREE.Vector3 {
  const u = (((i % STENA) + 0.5) / STENA) * 2 - 1, v = ((Math.floor(i / STENA) + 0.5) / STENA) * 2 - 1;
  const r = u * u + v * v, os = strana >> 1;
  // na plochu sa pozerá proti jej smeru
  const w = ((1 - r) / (1 + r)) * (strana % 2 ? 1 : -1), [a, b] = [(2 * u) / (1 + r), (2 * v) / (1 + r)];
  return os === 0 ? new THREE.Vector3(w, a, b) : os === 1 ? new THREE.Vector3(a, w, b) : new THREE.Vector3(a, b, w);
}

/** viac vecí, než sa zmestí: spájajú sa tie, ktoré sú pri sebe. Vráti číslo skupiny každého kvádra. */
export function spojBlizke(boxy: THREE.Box3[], najviac: number): number[] {
  const k = boxy.map((b) => [...b.min.toArray(), ...b.max.toArray()]), kam = boxy.map((_, i) => i);
  const objem = (a: number[], b: number[]) => {
    let o = 1;
    for (let i = 0; i < 3; i++) o *= Math.max(a[i + 3], b[i + 3]) - Math.min(a[i], b[i]) + 0.1;
    return o;
  };
  const zive = boxy.map((_, i) => i), sam = k.map((b) => objem(b, b));
  while (zive.length > najviac) {
    let [x, y, naj] = [0, 1, Infinity];
    for (let i = 0; i < zive.length; i++)
      for (let j = i + 1; j < zive.length; j++) {
        const n = objem(k[zive[i]], k[zive[j]]) - sam[zive[i]] - sam[zive[j]];
        if (n < naj) [x, y, naj] = [i, j, n];
      }
    const [a, b] = [zive[x], zive[y]];
    k[a] = k[a].map((v, i) => (i < 3 ? Math.min : Math.max)(v, k[b][i]));
    sam[a] = objem(k[a], k[a]);
    kam.forEach((q, i) => q === b && (kam[i] = a));
    zive.splice(y, 1);
  }
  return kam.map((q) => zive.indexOf(q));
}

export class Vlozenie {
  private hlbkaMat = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
  /** čo bolo na fotke: r = ako ďaleko, g = 1 pri veci, ktorá tam už nestojí */
  private dialkaMat = this.dialka(0);
  private dialkaPrecMat = this.dialka(1);
  private dialka(prec: number) {
    return new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { oko: { value: new THREE.Vector3() }, prec: { value: prec } }, vertexShader: VRCHOL, fragmentShader: 'uniform vec3 oko; uniform float prec; varying vec3 vS; void main(){ gl_FragColor = vec4(distance(vS, oko), prec, 0.0, 1.0); }' });
  }
  private spolocne = {
    foto: { value: null as THREE.Texture | null }, prazdna: { value: null as THREE.Texture | null }, stara: { value: null as THREE.Texture | null },
    oko: { value: new THREE.Vector3() }, L: { value: smery.map(() => new THREE.Vector3()) }, smer: { value: smery },
    aS: { value: null as THREE.Texture | null }, aN: { value: null as THREE.Texture | null }, mS: { value: [] as THREE.Matrix4[] }, mN: { value: [] as THREE.Matrix4[] },
    sS: { value: null as THREE.Texture | null }, sN: { value: null as THREE.Texture | null }, sB: { value: null as THREE.Texture | null },
    kS: { value: new THREE.Matrix4() }, kN: { value: new THREE.Matrix4() }, kB: { value: new THREE.Matrix4() },
    slnkoSmer: { value: new THREE.Vector3() }, surovo: { value: 0 }, slnko: { value: new THREE.Vector3() }, kvadre: { value: Array.from({ length: 2 * KVADROV }, () => new THREE.Vector3(1e3, 1e3, 1e3)) }, kalibruj: { value: 0 }, odraz: { value: rovne() as THREE.DataTexture },
    odrazBytu: { value: rovne() as THREE.DataTexture }, odrazStien: { value: rovne(undefined, STENA, 6 * STENA) as THREE.DataTexture }, zaDverami: { value: null as THREE.Texture | null }, suDvere: { value: 0 }, cezDvere: { value: 0 }, naSvet: { value: new THREE.Matrix4() }, zoSteny: { value: 0 },
    priDverach: { value: Array.from({ length: DVERI }, () => new THREE.Vector3(1e3, 1e3, 1e3)) }, stenaZisk: { value: Array.from({ length: DVERI }, () => new THREE.Vector3(1, 1, 1)) },
  };
  /** koľko bodov presúvateľných vecí je na jednotlivých stenách fotky (z posledného zladenia) */
  vidno: number[] = [];
  /** o koľko je kus na fotke svetlejší a akej farby je svetlo na jeho mieste */
  zisky = new Map<string, THREE.Vector3>();
  private tieneS: Tiene;
  private tieneN: Tiene;
  private bytSlnko = this.mapa(8192);
  private ciele: { foto: THREE.WebGLRenderTarget; prazdna: THREE.WebGLRenderTarget; stara: THREE.WebGLRenderTarget; za: THREE.WebGLRenderTarget };
  /** hotové materiály; pri ďalšom kroku pohybu sa použijú znova, aby grafika nič nepripravovala odznova */
  private mats = new Map<string, THREE.ShaderMaterial>();
  private pouzite = new Set<string>();
  private bytVzor = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide });
  /** veľké polia sa do grafiky pošlú raz za snímku, nie s každým materiálom */
  private skupina = this.novaSkupina();
  private novaSkupina() {
    const g = new THREE.UniformsGroup();
    g.setName('Spolu');
    for (const k of POLIA) g.add(this.spolocne[k] as unknown as THREE.Uniform);
    return g;
  }
  private byt: THREE.BufferGeometry[] = [];
  private bytMat: THREE.Material | null = null;
  private kresba = new THREE.Scene();
  private plocha = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private pozadieMat = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, toneMapped: false, uniforms: { foto: this.spolocne.prazdna, surovo: this.spolocne.surovo },
    vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform sampler2D foto; uniform float surovo; ${TON} void main(){ vec3 c = texelFetch(foto, ivec2(gl_FragCoord.xy), 0).rgb; gl_FragColor = sRGBTransferOETF(vec4(surovo > 0.5 ? clamp(c, 0.0, 1.0) : fotograficky(c), 1.0)); }`,
  });
  private pozadie = new THREE.Scene().add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.pozadieMat));
  private staraScena = new THREE.Scene();
  /** čo je na fotke prázdneho bytu, keď sú niektoré dvere inak než na fotke */
  private zaScena: THREE.Scene | null = null;
  /** steny, podlahy a pevný nábytok aj s materiálmi */
  private povrchy: Kus['diely'] = [];

  private r: THREE.WebGLRenderer;

  constructor(r: THREE.WebGLRenderer) {
    this.r = r;
    this.tieneS = this.noveTiene();
    this.tieneN = this.noveTiene();
    const c = (o: object) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, ...o });
    this.ciele = { foto: c({}), prazdna: c({}), stara: c({ type: THREE.FloatType }), za: c({ type: THREE.FloatType }) };
  }
  private mapa(n: number) {
    const depthTexture = new THREE.DepthTexture(n, n, THREE.UnsignedIntType);
    depthTexture.compareFunction = THREE.LessEqualCompare;
    depthTexture.minFilter = depthTexture.magFilter = THREE.LinearFilter;
    return new THREE.WebGLRenderTarget(n, n, { depthTexture });
  }
  private noveTiene = (): Tiene => ({ co: '', ciel: this.mapa(RAD * BUNKA), matice: smery.map(() => new THREE.Matrix4()), slnko: this.mapa(2048), slnkoM: new THREE.Matrix4() });

  private kamera(smer: THREE.Vector3, box: THREE.Box3): THREE.OrthographicCamera {
    const stred = box.getCenter(new THREE.Vector3()), r = box.getSize(new THREE.Vector3()).length() / 2 + 0.05;
    const k = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 2 * r);
    k.up.set(0, Math.abs(smer.y) > 0.95 ? 0 : 1, Math.abs(smer.y) > 0.95 ? 1 : 0);
    k.position.copy(stred).addScaledVector(smer, r);
    k.lookAt(stred);
    k.updateMatrixWorld(true);
    // tesne okolo vecí, aby mal tieň čo najviac bodov
    const b = new THREE.Box3();
    for (let i = 0; i < 8; i++) b.expandByPoint(new THREE.Vector3(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).applyMatrix4(k.matrixWorldInverse));
    [k.left, k.right, k.bottom, k.top] = [b.min.x - 0.08, b.max.x + 0.08, b.min.y - 0.08, b.max.y + 0.08];
    k.updateProjectionMatrix();
    return k;
  }
  private static naMapu = (k: THREE.Camera, i: number, n: number) =>
    new THREE.Matrix4().makeScale(0.5 / n, 0.5 / n, 0.5).setPosition(((i % n) + 0.5) / n, (Math.floor(i / n) + 0.5) / n, 0.5).multiply(k.projectionMatrix).multiply(k.matrixWorldInverse);

  private scenaZ(tvary: { tvar: THREE.BufferGeometry; matica?: THREE.Matrix4 }[], mat: THREE.Material) {
    const s = new THREE.Scene();
    for (const { tvar, matica } of tvary) {
      const m = new THREE.Mesh(tvar, mat);
      m.matrixAutoUpdate = false;
      m.frustumCulled = false;
      if (matica) m.matrix.copy(matica);
      s.add(m);
    }
    s.updateMatrixWorld(true);
    return s;
  }
  private kopia(m: THREE.Mesh, matica: THREE.Matrix4, mat: THREE.Material): THREE.Mesh {
    const im = m as THREE.InstancedMesh;
    const n = im.isInstancedMesh ? new THREE.InstancedMesh(m.geometry, mat, im.count) : new THREE.Mesh(m.geometry, mat);
    if (im.isInstancedMesh) (n as THREE.InstancedMesh).instanceMatrix = im.instanceMatrix;
    if (im.isInstancedMesh) (n as THREE.InstancedMesh).instanceColor = im.instanceColor;
    n.matrixAutoUpdate = false;
    n.matrix.copy(matica);
    n.frustumCulled = false;
    return n;
  }
  /** priestor všetkých vecí, starých aj nových: oboje tiene majú rovnakú mriežku, inak by sa v ich pomere ukázalo zrno */
  private priestor = new THREE.Box3();
  /** true = priestor sa musel zväčšiť a treba prekresliť aj staré tiene */
  private zmesti(veci: Vec[], odznova: boolean): boolean {
    const b = veci.reduce((x, v) => x.union(v.kus.kvader.clone().applyMatrix4(v.posun)), new THREE.Box3());
    if (b.isEmpty()) b.set(new THREE.Vector3(), new THREE.Vector3(1, 1, 1));
    if (!odznova && this.priestor.containsBox(b)) return false;
    // rezerva, aby sa pri ťahaní nezväčšoval stále
    this.priestor = (odznova ? b : b.union(this.priestor)).expandByScalar(0.5);
    return true;
  }
  private zatien(veci: Vec[], t: Tiene, slnko: THREE.Vector3, /** iba štvrtina smerov (pri pohybe) */ davka = -1) {
    const s = this.scenaZ(veci.map((v) => ({ tvar: v.kus.tvar, matica: v.posun })), this.hlbkaMat);
    const box = this.priestor;
    t.ciel.scissorTest = true;
    smery.forEach((q, i) => {
      if (davka >= 0 && i % DAVOK !== davka) return;
      const k = this.kamera(q, box);
      t.ciel.viewport.set((i % RAD) * BUNKA, Math.floor(i / RAD) * BUNKA, BUNKA, BUNKA);
      t.ciel.scissor.copy(t.ciel.viewport);
      this.r.setRenderTarget(t.ciel);
      this.r.clear();
      this.r.render(s, k);
      t.matice[i].copy(Vlozenie.naMapu(k, i, RAD));
    });
    const k = this.kamera(slnko, box);
    this.r.setRenderTarget(t.slnko);
    this.r.clear();
    this.r.render(s, k);
    t.slnkoM.copy(Vlozenie.naMapu(k, 0, 1));
    this.r.setRenderTarget(null);
  }

  /** svetlo na mieste, z ktorého sa pozerá: zo všetkých smerov a slnko */
  nastavSvetlo(L: THREE.Vector3[], slnkoSmer: THREE.Vector3, slnko: THREE.Vector3, zisky: Map<string, THREE.Vector3>, /** o koľko je prázdny byt inak svetlý, podľa smeru */ odraz?: number[], /** to isté pre dvere */ odrazBytu?: number[], /** a pre dopočítané steny */ odrazStien?: number[]) {
    this.spolocne.odrazStien.value.dispose();
    this.spolocne.odrazStien.value = rovne(odrazStien, STENA, 6 * STENA);
    this.spolocne.odrazBytu.value.dispose();
    this.spolocne.odrazBytu.value = rovne(odrazBytu);
    this.spolocne.odraz.value.dispose();
    this.spolocne.odraz.value = rovne(odraz);
    this.spolocne.L.value = L;
    this.spolocne.slnkoSmer.value.copy(slnkoSmer);
    this.spolocne.slnko.value.copy(slnko);
    this.zisky = zisky;
  }
  /** pevný byt (na fotke aj teraz rovnaký) a stromy, ktoré tienia slnko */
  nastavByt(byt: THREE.BufferGeometry[], stromy: THREE.Mesh[], povrchy: Kus['diely']) {
    this.byt = byt;
    this.povrchy = povrchy;
    const slnkoSmer = this.spolocne.slnkoSmer.value;
    const s = this.scenaZ(byt.map((tvar) => ({ tvar })), this.hlbkaMat);
    // stromy pred oknami iba tienia slnko (na veciach sú rovnaké škvrny svetla ako na fotke)
    const box = new THREE.Box3().setFromObject(s);
    const k = this.kamera(slnkoSmer, box);
    for (const m of stromy) s.add(this.kopia(m, m.matrixWorld, this.hlbkaMat));
    s.updateMatrixWorld(true);
    // stromy sú pred rovinou mapy: posunúť ju ďalej k slnku
    const dalej = 30;
    k.position.addScaledVector(slnkoSmer, dalej);
    k.far += dalej;
    k.updateMatrixWorld(true);
    k.updateProjectionMatrix();
    this.r.setRenderTarget(this.bytSlnko);
    this.r.clear();
    this.r.render(s, k);
    this.r.setRenderTarget(null);
    this.spolocne.kB.value.copy(Vlozenie.naMapu(k, 0, 1));
  }

  /** ako veci stáli na fotke a ako stoja teraz */
  nastavVeci(stare: Vec[], nove: Vec[], /** tiene rozložiť na viac snímok */ postupne = false) {
    const slnko = this.spolocne.slnkoSmer.value;
    const co = `${slnko.toArray().join()}|${stare.map((v) => v.kus.tvar.id).join()}`, ine = this.tieneS.co !== co;
    // veci z fotky sa nehýbu: ich tiene platia, kým sa zmestia do toho istého priestoru
    if (this.zmesti([...stare, ...nove], ine || !postupne) || ine || !postupne) {
      this.zatien(stare, this.tieneS, slnko);
      this.zatien(nove, this.tieneN, slnko);
      this.zostava = 0;
    } else this.dalsiaDavka(nove, DAVOK);
    this.tieneS.co = co;
    const u = this.spolocne;
    [u.aS.value, u.aN.value, u.sS.value, u.sN.value, u.sB.value] = [this.tieneS.ciel.depthTexture, this.tieneN.ciel.depthTexture, this.tieneS.slnko.depthTexture, this.tieneN.slnko.depthTexture, this.bytSlnko.depthTexture];
    u.mS.value = this.tieneS.matice;
    u.mN.value = this.tieneN.matice;
    u.kS.value.copy(this.tieneS.slnkoM);
    u.kN.value.copy(this.tieneN.slnkoM);
    this.pouzite.clear();
    this.kresba.clear();
    const naFotke = (pohnute: boolean) => stare.filter((v) => v.pohnute === pohnute).map((v) => ({ tvar: v.kus.tvar, matica: v.posun }));
    this.staraScena = this.scenaZ([...this.byt.map((tvar) => ({ tvar })), ...naFotke(false)], this.dialkaMat);
    for (const m of this.scenaZ(naFotke(true), this.dialkaPrecMat).children.slice()) this.staraScena.add(m);
    this.staraScena.updateMatrixWorld(true);
    const podla = new Map<string, THREE.Material>();
    const mat = (m: THREE.MeshStandardMaterial, druh: 0 | 1 | 2 | 3, kus = '') => {
      const k = `${m.uuid}${druh}${kus}`;
      let n = podla.get(k);
      if (!n) podla.set(k, (n = kus.startsWith(DVERE) ? this.material(m, druh, JEDNA, { POLE: 1 }) : this.material(m, druh, this.zisky.get(kus) ?? this.zisky.get('') ?? JEDNA)));
      return n;
    };
    // čo zakrývalo krídlo dverí, nie je ani na fotke prázdneho bytu: dopočíta sa zo skutočných povrchov
    const dvere = stare.filter((v) => v.pohnute && v.kus.id.startsWith(DVERE));
    this.spolocne.suDvere.value = dvere.length ? 1 : 0;
    this.zaScena = null;
    this.spolocne.priDverach.value.forEach((p, i) => (dvere[i] ? dvere[i].kus.kvader.getCenter(p) : p.set(1e3, 1e3, 1e3)));
    this.spolocne.stenaZisk.value.forEach((p, i) => p.copy(this.zisky.get(dvere[i]?.kus.id ?? '-') ?? JEDNA));
    // z Domčeka je vidno aj kus tej istej steny vedľa krídla
    this.spolocne.zoSteny.value = dvere.some((v) => this.zisky.has(v.kus.id)) ? 1 : 0;
    if (dvere.length) {
      const pevne = stare.filter((v) => !dvere.includes(v) && !samostatny(v.kus.id));
      this.zaScena = this.scenaZ([...this.byt.map((tvar) => ({ tvar })), ...pevne.map((v) => ({ tvar: v.kus.tvar, matica: v.posun }))], this.dialkaMat);
      for (const m of this.scenaZ(dvere.map((v) => ({ tvar: v.kus.tvar, matica: v.posun })), this.dialkaPrecMat).children.slice()) this.zaScena.add(m);
      this.zaScena.updateMatrixWorld(true);
      for (const m of this.zivePovrchy({ POLE: 1, ODKRYTE: 1 })) this.kresba.add(m);
    }
    // pevnému bytu stačí jeden materiál: berie sa z fotky a mení sa na ňom iba tieň
    this.bytMat = this.material(this.bytVzor, 0, JEDNA);
    this.bytMat.colorWrite = true;
    for (const m of this.scenaZ(this.byt.map((tvar) => ({ tvar })), this.bytMat).children.slice()) this.kresba.add(m);
    for (const v of nove)
      for (const d of v.kus.diely) {
        const priesvitny = (d.mesh.material as THREE.Material).transparent;
        // sklo, ktoré sa nepohlo, je na fotke
        if (priesvitny && !v.pohnute) continue;
        const m = this.kopia(d.mesh, v.posun.clone().multiply(d.matica), mat(d.mesh.material as THREE.MeshStandardMaterial, priesvitny ? 3 : v.pohnute ? 2 : 1, v.kus.id));
        m.userData.diel = d;
        m.userData.vec = v;
        this.kresba.add(m);
      }
    this.okolie(stare, nove);
    this.kresba.updateMatrixWorld(true);
    if (this.mats.size > 700)
      for (const [k, m] of this.mats)
        if (!this.pouzite.has(k)) {
          m.dispose();
          this.mats.delete(k);
        }
  }
  private faza = 0;
  private zostava = 0;
  private dalsiaDavka(nove: Vec[], zostava: number) {
    this.zatien(nove, this.tieneN, this.spolocne.slnkoSmer.value, (this.faza = (this.faza + 1) % DAVOK));
    this.zostava = zostava - 1;
  }
  /** po pohybe dokreslí zvyšné tiene; true = obraz sa zmenil */
  dokonciTiene(nove: Vec[]): boolean {
    if (this.zostava <= 0) return false;
    this.dalsiaDavka(nove, this.zostava);
    return true;
  }
  /** steny, podlahy a pevný nábytok nakreslené naživo */
  private zivePovrchy(defines: Record<string, number>): THREE.Mesh[] {
    const podla = new Map<string, THREE.Material>();
    return this.povrchy.map((d) => {
      const m = d.mesh.material as THREE.MeshStandardMaterial;
      if (!podla.has(m.uuid)) podla.set(m.uuid, this.material(m, 2, JEDNA, defines));
      const n = this.kopia(d.mesh, d.matica, podla.get(m.uuid)!);
      n.frustumCulled = !(n as THREE.InstancedMesh).isInstancedMesh;
      return n;
    });
  }
  /** kvádre okolo presunutých vecí na starom aj novom mieste */
  /** ktoré veci majú spoločný kváder; pri pohybe sa nemení */
  private skupiny: number[] = [];
  private okolie(stare: Vec[], nove: Vec[], odznova = true) {
    const boxy = [...stare, ...nove].filter((v) => v.pohnute).map((v) => v.kus.kvader.clone().applyMatrix4(v.posun));
    if (odznova || this.skupiny.length !== boxy.length) this.skupiny = spojBlizke(boxy, KVADROV);
    const spolu = Array.from({ length: KVADROV }, () => new THREE.Box3());
    boxy.forEach((b, i) => spolu[this.skupiny[i]].union(b));
    this.spolocne.kvadre.value.forEach((v, i) => (spolu[i >> 1].isEmpty() ? v.set(1e3, 1e3, 1e3) : v.copy(spolu[i >> 1][i & 1 ? 'max' : 'min'])));
  }

  /** druh: 0 = pevný byt, 1 = nábytok, ktorý sa nepohol, 2 = presunutý, 3 = presunuté sklo alebo záclona */
  private material(m: THREE.MeshStandardMaterial, druh: 0 | 1 | 2 | 3, zisk: THREE.Vector3, navyse: Record<string, number> = {}): THREE.Material {
    const kluc = [m.uuid, m.map?.uuid, m.color.getHex(), m.opacity, druh, zisk.toArray(), Object.keys(navyse)].join('|');
    this.pouzite.add(kluc);
    const hotovy = this.mats.get(kluc);
    if (hotovy) return hotovy;
    const f = m as THREE.MeshPhysicalMaterial;
    const uvM = new THREE.Matrix3();
    if (m.map) {
      m.map.updateMatrix();
      uvM.copy(m.map.matrix);
    }
    const x = new THREE.ShaderMaterial({
      side: m.side, toneMapped: false, vertexColors: m.vertexColors, transparent: druh === 3, depthWrite: druh !== 3,
      defines: { DRUH: druh, SMEROV, ...(m.map ? { MAPA: 1 } : {}), ...(m.normalMap ? { RELIEF: 1 } : {}), ...navyse },
      uniformsGroups: [this.skupina],
      uniforms: {
        ...Object.fromEntries(Object.entries(this.spolocne).filter(([k]) => !(POLIA as readonly string[]).includes(k))), farba: { value: m.color }, mapa: { value: m.map }, uvM: { value: uvM }, relief: { value: m.normalMap }, reliefSila: { value: m.normalScale },
        drsnost: { value: Math.max(0.3, m.roughness) }, kov: { value: m.metalness }, sheen: { value: f.sheen ? f.sheenColor.clone().multiplyScalar(f.sheen) : new THREE.Color(0, 0, 0) },
        zisk: { value: zisk }, kryje: { value: m.opacity }, ziari: { value: m.emissive.clone().multiplyScalar(m.emissiveIntensity) },
      },
      vertexShader: VRCHOL,
      fragmentShader: /* glsl */ `
        precision highp sampler2DShadow;
        uniform sampler2D foto, prazdna, stara, mapa, relief, odraz, odrazBytu, odrazStien, zaDverami; uniform float suDvere, zoSteny, cezDvere; uniform mat4 naSvet; uniform sampler2DShadow aS, aN, sS, sN, sB;
        layout(std140) uniform Spolu { mat4 mS[SMEROV]; mat4 mN[SMEROV]; vec3 smer[SMEROV]; vec3 L[SMEROV]; vec3 kvadre[${2 * KVADROV}]; vec3 priDverach[${DVERI}]; vec3 stenaZisk[${DVERI}]; };
        uniform mat4 kS, kN, kB; uniform vec3 oko, slnkoSmer, slnko, farba, sheen, ziari; uniform mat3 uvM; uniform vec2 reliefSila; uniform float drsnost, kov, kalibruj, surovo, kryje; uniform vec3 zisk;
        varying vec3 vS, vN, vF; varying vec2 vUv2;
        ${TON}
        vec3 vyrovnaj(sampler2D pole, vec3 d){
          d /= abs(d.x) + abs(d.y) + abs(d.z);
          vec2 q = d.z >= 0.0 ? d.xy : (1.0 - abs(d.yx)) * vec2(d.x < 0.0 ? -1.0 : 1.0, d.y < 0.0 ? -1.0 : 1.0);
          return texture2D(pole, q * 0.5 + 0.5).rgb;
        }
        // svetlo steny: podľa toho, kam je otočená, a kde je
        vec3 naStene(vec3 n, vec3 d){
          vec3 a = abs(n);
          int o = a.x > a.y && a.x > a.z ? 0 : a.y > a.z ? 1 : 2;
          float s = float(o) * 2.0 + (n[o] > 0.0 ? 0.0 : 1.0);
          // plochu vidno iba z jednej strany: polguľa smerov rozložená do kruhu, bez prehybov
          d = normalize(d);
          vec2 q = (o == 0 ? d.yz : o == 1 ? d.xz : d.xy) / (1.0 + abs(d[o]));
          q = clamp(q * 0.5 + 0.5, 0.5 / ${STENA}.0, 1.0 - 0.5 / ${STENA}.0);
          vec3 z = vec3(1.0);
          float naj = 1e2;
          for (int i = 0; i < ${DVERI}; i++) { float r = distance(vS, priDverach[i]); if (r < naj) { naj = r; z = stenaZisk[i]; } }
          return texture2D(odrazStien, vec2(q.x, (q.y + s) / 6.0)).rgb * z;
        }
        // 1 tam (aj tesne vedľa), kde na fotke stála vec, ktorá sa pohla
        float prec(sampler2D t, ivec2 px){
          return texelFetch(t, px, 0).g + texelFetch(t, px + ivec2(1, 0), 0).g + texelFetch(t, px - ivec2(1, 0), 0).g + texelFetch(t, px + ivec2(0, 1), 0).g + texelFetch(t, px - ivec2(0, 1), 0).g
            + texelFetch(t, px + ivec2(2, 0), 0).g + texelFetch(t, px - ivec2(2, 0), 0).g + texelFetch(t, px + ivec2(0, 2), 0).g + texelFetch(t, px - ivec2(0, 2), 0).g;
        }
        float vidi(sampler2DShadow t, mat4 m, vec3 p, float rad, float od, float krok){
          vec3 q = (m * vec4(p, 1.0)).xyz;
          if (q.z < 0.0 || q.z > 1.0) return 1.0;
          float s = 0.0;
          for (int y = 0; y < 2; y++) for (int x = 0; x < 2; x++) s += texture(t, vec3(q.xy + (vec2(x, y) - 0.5) * krok, q.z - od));
          return s * 0.25;
        }
        // svetlo z kusa oblohy či izby: okraj tieňa je mäkký a vec ďalej než 0,7 m zatieni už iba málo
        float vidiMakko(sampler2DShadow t, mat4 m, vec3 p, int i){
          vec3 q = (m * vec4(p, 1.0)).xyz;
          if (q.z < 0.0 || q.z > 1.0) return 1.0;
          vec3 naMeter = vec3(length(vec3(m[0][0], m[1][0], m[2][0])), length(vec3(m[0][1], m[1][1], m[2][1])), length(vec3(m[0][2], m[1][2], m[2][2])));
          float a = 6.2832 * fract(52.9829189 * fract(dot(gl_FragCoord.xy + float(i) * 5.588238, vec2(0.06711056, 0.00583715)))), o = 0.0, d = 0.0;
          for (int k = 0; k < 3; k++) {
            vec2 s = vec2(cos(a + float(k) * 2.0944), sin(a + float(k) * 2.0944)) * naMeter.xy;
            o += 1.0 - texture(t, vec3(q.xy + s * 0.012 * float(k + 1), q.z - 0.0015 - 0.006 * float(k) * naMeter.z));
            if (k > 0) d += 1.0 - texture(t, vec3(q.xy + s * 0.05, q.z - 0.7 * naMeter.z));
          }
          return 1.0 - max(o / 3.0 - 0.42 * d, 0.0);
        }
        float slnkoCez(vec3 p){
          vec3 q = (kB * vec4(p, 1.0)).xyz;
          float s = 0.0, o = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2832;
          for (int i = 0; i < 24; i++) {
            float a = float(i) * 2.39996 + o, d = sqrt((float(i) + 0.5) / 24.0) * 0.0017;
            s += texture(sB, vec3(q.xy + vec2(cos(a), sin(a)) * d, q.z - 0.0003));
          }
          return s / 24.0;
        }
        bool vBunke(mat4 m, vec3 p, int i, float rad){
          vec2 q = (m * vec4(p, 1.0)).xy * rad - vec2(mod(float(i), rad), floor(float(i) / rad));
          return q.x > 0.004 && q.x < 0.996 && q.y > 0.004 && q.y < 0.996;
        }
        // 1 pri presunutej veci, 0 ďalej než 1,3 m
        float blizko(){
          float d = 1e3;
          for (int i = 0; i < ${KVADROV}; i++) d = min(d, distance(vS, clamp(vS, kvadre[2 * i], kvadre[2 * i + 1])));
          return 1.0 - smoothstep(0.25, 1.3, d);
        }
        // farba steny, ktorú zakrývalo krídlo: z viditeľných bodov tej istej steny okolo; a = koľko sa ich našlo (0 až 1)
        vec4 zOkolia(vec3 n, vec3 cakana){
          ivec2 vel = textureSize(foto, 0);
          vec4 sucet = vec4(0.0);
          float lucov = 0.0;
          for (int i = 0; i < 32; i++) {
            float a = (float(i) + 0.5) * 0.19635;
            vec2 smerom = vec2(cos(a), sin(a)) * float(vel.y);
            int najdene = 0;
            for (int k = 1; k <= 34; k++) {
              float dlzka = 0.0025 * float(k) + 0.00022 * float(k * k);
              ivec2 q = ivec2(gl_FragCoord.xy + smerom * dlzka);
              if (q.x < 1 || q.y < 1 || q.x >= vel.x - 1 || q.y >= vel.y - 1) break;
              // nie tesne pri krídle: tam je na stene jeho tieň
              if (prec(stara, q) + prec(stara, q + ivec2(5, 0)) + prec(stara, q - ivec2(5, 0)) + prec(stara, q + ivec2(0, 5)) + prec(stara, q - ivec2(0, 5)) > 0.5) continue;
              vec4 w = naSvet * vec4((vec2(q) + 0.5) / vec2(vel) * 2.0 - 1.0, 1.0, 1.0);
              vec3 bod = oko + normalize(w.xyz / w.w - oko) * texelFetch(stara, q, 0).r;
              if (abs(dot(bod - vS, n)) > 0.012) continue;
              // zárubňa alebo iná farba v tej istej rovine nie je táto stena
              vec3 f = spat(texelFetch(foto, q, 0).rgb);
              if (distance(f / (f.r + f.g + f.b), cakana / (cakana.r + cakana.g + cakana.b)) > 0.09) continue;
              float r = distance(bod, vS) + 0.1;
              sucet += vec4(f, 1.0) / (r * r);
              if (++najdene == 6) break;
            }
            lucov += min(float(najdene), 3.0) / 3.0;
          }
          return vec4(sucet.rgb / max(sucet.a, 1e-6), smoothstep(2.0, 9.0, lucov));
        }
        // o koľko (v logaritme) je bežná fotka tmavšia než prázdna na tej istej ploche tesne okolo; a = ako isto to je
        vec4 rozdielOkolo(vec3 n){
          ivec2 vel = textureSize(foto, 0);
          vec4 sucet = vec4(0.0);
          float lucov = 0.0;
          for (int i = 0; i < 20; i++) {
            float u = (float(i) + 0.5) * 0.314159;
            int najdene = 0;
            for (int k = 1; k <= 24; k++) {
              ivec2 q = ivec2(gl_FragCoord.xy + vec2(cos(u), sin(u)) * float(vel.y) * (0.003 * float(k) + 0.0003 * float(k * k)));
              if (q.x < 1 || q.y < 1 || q.x >= vel.x - 1 || q.y >= vel.y - 1) break;
              if (prec(stara, q) > 0.5) continue;
              vec4 w = naSvet * vec4((vec2(q) + 0.5) / vec2(vel) * 2.0 - 1.0, 1.0, 1.0);
              vec3 bod = oko + normalize(w.xyz / w.w - oko) * texelFetch(stara, q, 0).r;
              if (abs(dot(bod - vS, n)) > 0.015) continue;
              vec3 f = max(spat(texelFetch(foto, q, 0).rgb), vec3(0.003)), p = max(spat(texelFetch(prazdna, q, 0).rgb), vec3(0.003));
              float r = distance(gl_FragCoord.xy, vec2(q)) + 2.0;
              sucet += vec4(log(f / p), 1.0) / (r * r);
              if (++najdene == 4) break;
            }
            lucov += min(float(najdene), 2.0) / 2.0;
          }
          return vec4(sucet.rgb / max(sucet.a, 1e-9), smoothstep(1.0, 6.0, lucov));
        }
        vec4 von(vec3 c){ return sRGBTransferOETF(vec4(surovo > 0.5 ? clamp(c, 0.0, 1.0) : fotograficky(c), 1.0)); }
        void main(){
          vec3 V = normalize(oko - vS), N = normalize(vN), Ng;
          if (dot(N, V) < 0.0) N = -N;
          Ng = N;
          vec4 zFotky = texelFetch(foto, ivec2(gl_FragCoord.xy), 0);
          ivec2 px = ivec2(gl_FragCoord.xy);
          vec4 st = texelFetch(stara, px, 0);
          float dial = distance(oko, vS);
          // zladenie s fotkou: presne ten istý bod; inak stačí, že tu na fotke nestála vec, ktorá sa pohla
          bool videne = abs(dial - st.r) < 0.012 + 0.012 * dial / max(dot(Ng, V), 0.15) * 0.2;
          #if DRUH < 2
            if (kalibruj < 0.5) {
              // tesne pri obryse pohnutej veci je vo fotke ešte primiešaná jej farba
              videne = prec(stara, px) < 0.5;
              #if DRUH == 0
                if (!videne && suDvere > 0.5 && prec(zaDverami, px) > 0.5) discard;
              #endif
            }
          #endif
          #ifdef ODKRYTE
            if (prec(stara, px) < 0.5 || prec(zaDverami, px) < 0.5) discard;
          #endif
          float blizo = blizko(), ns = max(dot(Ng, slnkoSmer), 0.0);
          vec3 Pp = vS + Ng * 0.022;
          float sn = vBunke(kN, Pp, 0, 1.0) ? vidi(sN, kN, Pp, 1.0, 0.001, 0.0007) : 1.0, ss = vBunke(kS, Pp, 0, 1.0) ? vidi(sS, kS, Pp, 1.0, 0.001, 0.0007) : 1.0;
          #if DRUH < 2
            // ďaleko od zmien, kde sa nezmenil ani tieň slnka, je to presne fotka
            if (videne && blizo <= 0.0 && kalibruj < 0.5 && abs(sn - ss) * ns < 0.004) { gl_FragColor = von(zFotky.rgb); return; }
          #endif
          vec2 uvm = (uvM * vec3(vUv2, 1.0)).xy;
          #ifdef RELIEF
            vec3 dp1 = dFdx(vS), dp2 = dFdy(vS); vec2 du1 = dFdx(uvm), du2 = dFdy(uvm);
            vec3 T = cross(dp2, N) * du1.x + cross(N, dp1) * du2.x, B = cross(dp2, N) * du1.y + cross(N, dp1) * du2.y;
            float inv = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-20));
            vec3 rel = texture2D(relief, uvm).xyz * 2.0 - 1.0; rel.xy *= reliefSila;
            N = normalize(T * inv * rel.x + B * inv * rel.y + N * rel.z);
          #endif
          vec3 al = farba * vF;
          #ifdef MAPA
            al *= texture2D(mapa, uvm).rgb;
          #endif
          vec3 F0 = mix(vec3(0.04), al, kov), dif = al * (1.0 - kov);
          vec3 En = vec3(0.0), Es = vec3(0.0), E0 = vec3(0.0), lesk = vec3(0.0), sh = vec3(0.0);
          float a2 = drsnost * drsnost; a2 *= a2; float nv = max(dot(N, V), 0.02), kk = (drsnost + 1.0) * (drsnost + 1.0) / 8.0;
          for (int i = 0; i < SMEROV; i++) {
            float ng = dot(Ng, smer[i]), nl = dot(N, smer[i]);
            if (ng <= 0.0) continue;
            float vn = vBunke(mN[i], Pp, i, ${RAD}.0) ? vidiMakko(aN, mN[i], Pp, i) : 1.0;
            float vs = 1.0;
            #if DRUH < 2
              vs = vBunke(mS[i], Pp, i, ${RAD}.0) ? vidiMakko(aS, mS[i], Pp, i) : 1.0;
            #endif
            vec3 e = L[i] * ng;
            E0 += e; Es += e * vs;
            #if DRUH == 0
              En += e * vn;
            #else
              e = L[i] * max(nl, 0.0); En += e * vn;
              vec3 H = normalize(V + smer[i]); float nh = max(dot(N, H), 0.0), vh = max(dot(V, H), 0.0);
              float D = a2 / (3.14159 * pow(nh * nh * (a2 - 1.0) + 1.0, 2.0));
              // smer zastupuje kus oblohy, nie bod: lesk sa rozmaže
              D = min(D, 5.0);
              float G = 1.0 / ((nv * (1.0 - kk) + kk) * (max(nl, 0.0) * (1.0 - kk) + kk) * 4.0);
              lesk += e * vn * D * G * (F0 + (1.0 - F0) * pow(1.0 - vh, 5.0));
              sh += e * vn * pow(1.0 - nh, 3.0);
            #endif
          }
          float vb = ns <= 0.0 ? 1.0 : vBunke(kB, Pp, 0, 1.0) ? slnkoCez(Pp + Ng * 0.01) : 1.0;
          vec3 S = slnko * vb;
          vec3 zive;
          {
            // svetlo odrazené medzi samotnými vecami: v zákrytoch nie je úplná tma
            vec3 Ed = En + (E0 - En) * al * 0.45;
            // zladenie s fotkou patrí iba svetlu z izby, slnko je presné
            zive = (dif * Ed / 3.14159 + lesk + sheen * sh * 0.25 + ziari) * zisk
              #ifdef ODKRYTE
                * naStene(Ng, vS - oko)
              #elif defined(POLE)
                * vyrovnaj(odrazBytu, vS - oko)
              #endif
              + dif * S * sn * max(dot(N, slnkoSmer), 0.0) / 3.14159;
          }
          #if DRUH < 2
            // aj vec, ktorá svetlo zakryje, časť odrazí
            En = mix(En, E0, 0.3); Es = mix(Es, E0, 0.3);
          #endif
          vec3 pred = Es + S * ss * ns, prazdno = E0 + S * ns, stopa = E0 * 0.06;
          #if DRUH == 0
            if (kalibruj > 2.5) {
              vec3 q = spat(zFotky.rgb), p = spat(texelFetch(prazdna, ivec2(gl_FragCoord.xy), 0).rgb);
              // v slnku a v tesnom tieni vecí je rozdiel iný než v odrazenom svetle izby
              bool ok = videne && min(q.r, min(q.g, q.b)) > 0.01 && min(p.r, min(p.g, p.b)) > 0.01 && max(p.r, max(p.g, p.b)) < 1.0 && vb * ns < 0.02 && dot(Es, vec3(1.0)) > 0.6 * dot(E0, vec3(1.0));
              gl_FragColor = ok ? vec4(log(q / (p * (pred + stopa) / (prazdno + stopa))), dial + 1.0) : vec4(0.0);
              return;
            }
          #endif
          #if DRUH == 2
            if (kalibruj > 3.5) {
              // smer plochy a či je takmer bezfarebná
              if (kalibruj > 4.5) { gl_FragColor = vec4(Ng, min(al.r, min(al.g, al.b)) > 0.62 * max(al.r, max(al.g, al.b)) ? 1.0 : 0.1); return; }
              vec3 q = spat(zFotky.rgb);
              bool ok = videne && min(q.r, min(q.g, q.b)) > 0.004 && max(q.r, max(q.g, q.b)) < 1.1 && vb * ns < 0.02 && min(al.r, min(al.g, al.b)) > 0.03;
              gl_FragColor = ok ? vec4(log(q / max(zive, vec3(1e-4))), dial) : vec4(0.0);
              return;
            }
          #endif
          if (kalibruj > 0.5) {
            vec3 q = spat(zFotky.rgb);
            bool ok = videne && min(q.r, min(q.g, q.b)) > 0.004 && max(q.r, max(q.g, q.b)) < 1.2 && vb * ns < 0.02;
            gl_FragColor = ok ? vec4(q, 1.0) : vec4(0.0);
            if (kalibruj > 1.5) gl_FragColor = ok ? vec4(zive, 1.0) : vec4(0.0);
            return;
          }
          vec3 c;
          En = mix(Es, En, blizo);
          vec3 po = En + S * sn * ns;
          #if DRUH >= 2
            c = zive;
            #ifdef ODKRYTE
              if (zoSteny > 0.5 && abs(Ng.y) < 0.5) { vec4 z = zOkolia(Ng, zive); c = mix(c, z.rgb, z.a); }
            #endif
          #else
            if (videne) {
              c = spat(zFotky.rgb) * (po + stopa) / (pred + stopa);
              #if DRUH == 0
                // stena tesne pri odstránenej veci má na fotke ešte jej tieň: plynule sa prejde na prázdnu fotku
                float w = abs(Ng.y) < 0.5 ? smoothstep(0.35, 0.9, blizo) : 0.0;
                if (w > 0.0) c = mix(c, spat(texelFetch(prazdna, px, 0).rgb) * vyrovnaj(odraz, vS - oko) * (po + stopa) / (prazdno + stopa), w);
              #endif
            }
            #if DRUH == 0
              else {
                vec3 p = spat(texelFetch(prazdna, ivec2(gl_FragCoord.xy), 0).rgb);
                c = p * vyrovnaj(odraz, vS - oko) * (po + stopa) / (prazdno + stopa);
                // cez dvere sa na podlahu pozerá tak plocho, že sa v nej leskne okno: rozhoduje, ako vyzerá hneď vedľa
                if (cezDvere > 0.5) { vec4 o = rozdielOkolo(Ng); c = mix(c, p * exp(o.rgb) * min((po + stopa) / (pred + stopa), vec3(1.4)), o.a); }
              }
            #else
              else c = zive;
            #endif
          #endif
          gl_FragColor = von(tam(c));
          #if DRUH == 3
            gl_FragColor.a = kryje;
          #endif
        }`,
    });
    this.mats.set(kluc, x);
    return x;
  }

  /** pozerá sa na nábytok z vedľajšej miestnosti */
  set cezDvere(x: boolean) {
    this.spolocne.cezDvere.value = x ? 1 : 0;
  }
  /** posunie veci (vektory sú tie isté ako v `nastavVeci`), nič iné sa nemení */
  posun(stare: Vec[], nove: Vec[]) {
    this.okolie(stare, nove, false);
    const slnko = this.spolocne.slnkoSmer.value;
    if (this.zmesti(nove, false)) {
      this.zatien(stare, this.tieneS, slnko);
      this.spolocne.kS.value.copy(this.tieneS.slnkoM);
      this.zatien(nove, this.tieneN, slnko);
      this.zostava = 0;
    } else this.dalsiaDavka(nove, DAVOK);
    this.spolocne.kN.value.copy(this.tieneN.slnkoM);
    for (const o of this.kresba.children) {
      const v = o.userData.vec as Vec | undefined;
      if (v) o.matrix.multiplyMatrices(v.posun, (o.userData.diel as Kus['diely'][number]).matica);
    }
    this.kresba.updateMatrixWorld(true);
  }

  /**
   * Zladenie vecí s fotkou (iba pri príprave fotiek): na pôvodnom mieste porovná ich živý vzhľad s fotkou,
   * zo všetkých šiestich strán. Rozdiel je odrazené svetlo, ktoré výpočet nepozná.
   */
  kalibruj(stare: Vec[], pohlady: THREE.PerspectiveCamera[], kresliFotku: (prazdna: boolean, ciel: THREE.WebGLRenderTarget, kamera: THREE.PerspectiveCamera) => void, iba?: string) {
    const zisky = new Map<string, THREE.Vector3>();
    this.vidno = pohlady.map(() => 0);
    const w = pohlady.length > 1 ? 200 : 800, u = this.spolocne;
    const c = new THREE.WebGLRenderTarget(w, w, { type: THREE.FloatType });
    const buf = new Float32Array(w * w * 4);
    this.zisky = zisky;
    this.nastavVeci(stare, stare.map((v) => ({ ...v, pohnute: true })));
    const vsetky = this.kresba.children.slice(this.byt.length);
    this.bytMat!.colorWrite = false;
    const sucty = new Map<string, number[]>();
    const autoClear = this.r.autoClear;
    this.r.autoClear = true;
    for (const [poradie, k] of pohlady.entries()) {
      this.kresliDo(k, w, w, (p, ciel) => kresliFotku(p, ciel, k), null);
      for (const kus of iba ? [iba] : new Set(stare.map((v) => v.kus.id))) {
        vsetky.forEach((o) => o.layers.set((o.userData.vec as Vec).kus.id === kus ? 0 : 1));
        const s = sucty.get(kus) ?? Array.from({ length: 8 }, () => 0);
        for (const druh of [0, 1]) {
          u.kalibruj.value = druh + 1;
          this.r.setRenderTarget(c);
          this.r.setClearColor(0, 0);
          this.r.clear();
          this.r.render(this.kresba, k);
          this.r.readRenderTargetPixels(c, 0, 0, w, w, buf);
          for (let i = 0; i < buf.length; i++) s[4 * druh + (i % 4)] += buf[i];
        }
        sucty.set(kus, s);
      }
      this.vidno[poradie] = [...sucty.values()].reduce((a, q) => a + q[3], 0) - this.vidno.reduce((a, b) => a + b, 0);
    }
    // sýta farba (červená skrinka) má v niektorej zložke takmer nulu: jej pomer by zafarbil aj biele vnútro
    const zisk = (s: number[]) => {
      const g = Math.min(4, (s[0] + s[1] + s[2]) / Math.max(1e-6, s[4] + s[5] + s[6]));
      return new THREE.Vector3(...[0, 1, 2].map((i) => Math.min(1.5 * g, Math.max(0.7 * g, 0.3, s[i] / Math.max(1e-6, s[4 + i])))));
    };
    const spolu = Array.from({ length: 8 }, (_, i) => [...sucty.values()].reduce((a, q) => a + q[i], 0));
    if (spolu[3] > 60) zisky.set('', zisk(spolu));
    for (const [kus, q] of sucty) if (q[3] > 60) zisky.set(kus, zisk(q));
    u.kalibruj.value = 0;
    this.r.autoClear = autoClear;
    this.r.setRenderTarget(null);
    c.dispose();
    return zisky;
  }

  /** hodnota vyrovnania v danom smere (iba pri príprave fotiek) */
  vSmere = (pole: number[], s: THREE.Vector3) => {
    let naj = 0;
    for (let i = 1; i < ODRAZ * ODRAZ; i++) if (smerOdrazu(i).dot(s) > smerOdrazu(naj).dot(s)) naj = i;
    return pole.slice(naj * 3, naj * 3 + 3);
  };

  /** vyrovnanie prázdnej fotky s bežnou (iba pri príprave fotiek): plynulé pole podľa smeru pohľadu */
  zladPrazdnu(stare: Vec[], pohlady: THREE.PerspectiveCamera[], kresliFotku: (prazdna: boolean, ciel: THREE.WebGLRenderTarget, kamera: THREE.PerspectiveCamera) => void, /** namiesto prázdnej fotky vyrovná dopočítané steny; berie iba body, ktoré prejdú (miestnosť, z ktorej sa pozerá) */ steny?: (bod: THREE.Vector3) => boolean, /** prázdna fotka sa použije iba v inej miestnosti (vidno ju cez dvere): vyrovná sa podľa bodov v nej */ vedla?: (p: THREE.Vector3) => boolean): { smer: number[]; stien: number[]; /** stena pri každých dverách */ dvere: Record<string, number[]> } {
    const w = vedla ? 320 : !steny ? 64 : pohlady.length > 1 ? 96 : 480, u = this.spolocne;
    const c = new THREE.WebGLRenderTarget(w, w, { type: THREE.FloatType }), buf = new Float32Array(w * w * 4);
    this.nastavVeci(stare, stare);
    this.kresba.children.slice(steny ? 0 : this.byt.length).forEach((o) => (o.visible = false));
    if (steny) for (const m of this.zivePovrchy({})) this.kresba.add(m);
    this.kresba.updateMatrixWorld(true);
    const body: { p: THREE.Vector3; s: THREE.Vector3; f: THREE.Vector3; n: THREE.Vector3; vaha: number }[] = [], smerovo = new Float32Array(w * w * 4);
    for (const k of pohlady) {
      this.kresliDo(k, w, w, (p, ciel) => kresliFotku(p, ciel, k), null);
      u.kalibruj.value = steny ? 4 : 3;
      this.r.setRenderTarget(c);
      this.r.setClearColor(0, 0);
      this.r.clear();
      this.r.render(this.kresba, k);
      this.r.readRenderTargetPixels(c, 0, 0, w, w, buf);
      if (steny) {
        u.kalibruj.value = 5;
        this.r.clear();
        this.r.render(this.kresba, k);
        this.r.readRenderTargetPixels(c, 0, 0, w, w, smerovo);
      }
      for (let i = 0; i < w * w; i++) {
        const a = buf[i * 4 + 3];
        if (a < 0.5) continue;
        const f = new THREE.Vector3(buf[i * 4], buf[i * 4 + 1], buf[i * 4 + 2]);
        if (Math.max(...f.toArray().map(Math.abs)) > (steny ? 1.8 : 1)) continue;
        const s = new THREE.Vector3((((i % w) + 0.5) / w) * 2 - 1, ((Math.floor(i / w) + 0.5) / w) * 2 - 1, 0.5).unproject(k).sub(k.position).normalize();
        const p = k.position.clone().addScaledVector(s, a - (steny ? 0.08 : 1.08));
        if (!(steny ?? vedla ?? (() => true))(p)) continue;
        body.push({ p, f, s, n: new THREE.Vector3().fromArray(smerovo, i * 4), vaha: smerovo[i * 4 + 3] });
      }
    }
    u.kalibruj.value = 0;
    this.r.setRenderTarget(null);
    c.dispose();
    // z Domčeka stačí celkový rozdiel, body sa berú redšie
    const redsie = pohlady.length > 1 ? body : body.filter((_, i) => i % 25 === 0);
    const zaokruhli = (x: THREE.Vector3) => x.toArray().map((y) => Math.round(Math.exp(y) * 1000) / 1000);
    // plocha otočená rovnako a najbližšie k smeru rozhoduje, ostatné iba doplnia prázdne miesta
    const osi = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map((o) => new THREE.Vector3().fromArray(o));
    const stien = !steny ? [] : osi.flatMap((os, strana) => {
      const vahy = redsie.map((b) => b.vaha * (b.n.dot(os) > 0.8 ? 1 : 1e-4));
      return Array.from({ length: STENA * STENA }, (_, i) => {
        const smer = smerKStene(i, strana), x = new THREE.Vector3();
        let v = 1e-9;
        redsie.forEach((b, j) => {
          const d = b.s.dot(smer) - 1, q = (Math.exp(160 * d) + 1e-3 * Math.exp(12 * d)) * vahy[j];
          x.addScaledVector(b.f, q);
          v += q;
        });
        return zaokruhli(x.multiplyScalar(1 / v));
      }).flat();
    });
    const smer = Array.from({ length: ODRAZ * ODRAZ }, (_, i) => {
      const smer = smerOdrazu(i), x = new THREE.Vector3();
      let v = 1e-6;
      for (const b of redsie) {
        const d = b.s.dot(smer) - 1, q = Math.exp((vedla ? 400 : 90) * d) + 1e-3 * Math.exp(8 * d);
        x.addScaledVector(b.f, q);
        v += q;
      }
      return zaokruhli(x.multiplyScalar(1 / v));
    }).flat();
    const dvere: Record<string, number[]> = {};
    for (const v of stare) {
      if (!v.kus.id.startsWith(DVERE)) continue;
      const b = body.filter((q) => q.vaha > 0.5 && Math.abs(q.n.y) < 0.5 && v.kus.kvader.distanceToPoint(q.p) < 0.6);
      if (b.length > 8) dvere[v.kus.id] = zaokruhli(b.reduce((x, q) => x.add(q.f), new THREE.Vector3()).divideScalar(b.length));
    }
    return { smer, stien, dvere };
  }

  /** `kresliFotku` nakreslí fotku (a prázdnu fotku) z rovnakého pohľadu bez úpravy farieb do daného cieľa */
  kresli(kamera: THREE.PerspectiveCamera, w: number, h: number, kresliFotku: (prazdna: boolean, ciel: THREE.WebGLRenderTarget) => void, /** inak na plátno; do cieľa bez ladenia farieb */ ciel: THREE.WebGLRenderTarget | null = null) {
    this.spolocne.surovo.value = ciel ? 1 : 0;
    this.kresliDo(kamera, w, h, kresliFotku, this.kresba, ciel);
  }
  /**
   * Nakreslí všetko raz do rohu 8 × 8 bodov, aby si grafika pripravila výpočty vopred – do obrázka aj na plátno, každé
   * má vlastné. Plátno sa hneď v tom istom snímku prekreslí, takže to nevidno.
   */
  async pripravVypocty(kamera: THREE.PerspectiveCamera, maly: THREE.WebGLRenderTarget) {
    this.r.setRenderTarget(maly);
    const a = this.r.compileAsync(this.kresba, kamera);
    this.r.setRenderTarget(null);
    await Promise.all([a, this.r.compileAsync(this.kresba, kamera)]);
  }
  zahrej(kamera: THREE.PerspectiveCamera, maly: THREE.WebGLRenderTarget) {
    const orezane = [...this.kresba.children, ...this.staraScena.children].map((o) => [o, o.frustumCulled] as const);
    for (const [o] of orezane) o.frustumCulled = false;
    this.kresli(kamera, 8, 8, () => {}, maly);
    const okno = this.r.getViewport(new THREE.Vector4());
    this.r.setViewport(0, 0, 8, 8);
    this.kresli(kamera, 8, 8, () => {});
    this.r.setViewport(okno);
    for (const [o, x] of orezane) o.frustumCulled = x;
  }
  private kresliDo(kamera: THREE.PerspectiveCamera, w: number, h: number, kresliFotku: (prazdna: boolean, ciel: THREE.WebGLRenderTarget) => void, co: THREE.Scene | null, ciel: THREE.WebGLRenderTarget | null = null) {
    for (const c of Object.values(this.ciele)) if (c.width !== w || c.height !== h) c.setSize(w, h);
    kresliFotku(false, this.ciele.foto);
    kresliFotku(true, this.ciele.prazdna);
    for (const m of [this.dialkaMat, this.dialkaPrecMat]) m.uniforms.oko.value.setFromMatrixPosition(kamera.matrixWorld);
    this.spolocne.oko.value.setFromMatrixPosition(kamera.matrixWorld);
    this.spolocne.naSvet.value.multiplyMatrices(kamera.matrixWorld, kamera.projectionMatrixInverse);
    this.r.setRenderTarget(this.ciele.stara);
    this.r.setClearColor(0, 0);
    this.r.clear();
    this.r.render(this.staraScena, kamera);
    if (this.zaScena) {
      this.r.setRenderTarget(this.ciele.za);
      this.r.clear();
      this.r.render(this.zaScena, kamera);
    }
    this.spolocne.zaDverami.value = this.ciele.za.texture;
    this.r.setRenderTarget(null);
    [this.spolocne.foto.value, this.spolocne.prazdna.value, this.spolocne.stara.value] = [this.ciele.foto.texture, this.ciele.prazdna.texture, this.ciele.stara.texture];
    if (!co) return;
    // za oknami, kde nie je žiadna plocha, ostáva fotka
    this.r.setRenderTarget(ciel);
    this.r.render(this.pozadie, this.plocha);
    this.r.autoClear = false;
    this.r.clearDepth();
    this.r.render(co, kamera);
    this.r.autoClear = true;
    this.r.setRenderTarget(null);
  }

  zrus() {
    for (const c of [...Object.values(this.ciele), this.bytSlnko, this.tieneS.ciel, this.tieneS.slnko, this.tieneN.ciel, this.tieneN.slnko, this.spolocne.odraz.value]) c.dispose();
    this.mats.forEach((m) => m.dispose());
    this.skupina.dispose();
    this.pozadieMat.dispose();
    this.hlbkaMat.dispose();
    this.dialkaMat.dispose();
    this.dialkaPrecMat.dispose();
  }
}
