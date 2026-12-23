/**
 * Nábytok, ktorý používateľ presunul, zmenil alebo otvoril: porovná byt na fotkách s terajším, pripraví
 * z neho diely na kreslenie a pri ťahaní už iba posúva hotové.
 */
import * as THREE from 'three';
import type { Building } from '../../types/model';
import { samostatny } from '../../geometry/posun';
import { DVERE, rovnakyKus, tvarKusu, type Zmeny } from '../../geometry/zmeny';
import { roomAt } from '../../geometry/walk';
import { nacitajTextury, pripravScenu, stromyZaOknami, Zasoby } from '../realisticky/scena';
import { SVETLA_FOTIEK } from '../realisticky/volby';
import { scenes, sunDirection, sunPosition } from '../sun';
import { Vlozenie, type Kus, type Vec } from './vlozenie';
import { zlej } from './zlej';

/** svetlo na jednom mieste fotenia, spočítané pri príprave fotiek */
export type SvetloMiesta = {
  /** 64 smerov × RGB */
  L: number[];
  /** jas, s akým sa fotilo */
  jas: number;
  /** sila slnka, ak nie je ako pri fotkách v byte */
  slnko?: number;
  /** o koľko je kus na fotke svetlejší, než vyjde výpočtom */
  zisky: Record<string, number[]>;
  /** vyrovnanie prázdnej fotky s bežnou podľa smeru */
  odraz?: number[];
  /** o koľko sú steny a podlaha na fotke svetlejšie než výpočet, podľa smeru */
  odrazBytu?: number[];
  /** to isté pre biele plochy, zvlášť podľa toho, kam sú otočené */
  odrazStien?: number[];
  /** steny, ku ktorým je aj fotka prázdneho bytu */
  prazdne: number[];
};
export type SvetlaMiest = Record<string, SvetloMiesta>;

const DLAZBA = 'n-dlazba';
const IDENTITA = new THREE.Matrix4();
/** id kusu, ku ktorému patrí 3D objekt */
export function kusObjektu(o: THREE.Object3D | null): string | null {
  for (; o; o = o.parent) {
    if (o.userData.dlazba) return DLAZBA;
    const t = o.userData.target as { kind: string; id: string } | undefined;
    if (t?.kind === 'fixture') return t.id;
    if (t?.kind === 'door') return DVERE + t.id;
  }
  return null;
}
const pohyb = (o: THREE.Object3D | null): THREE.Object3D | null => {
  for (; o && !o.userData.target; o = o.parent) if (o.userData.mover) return o;
  return null;
};
/** pohyblivé časti kusu, vždy v rovnakom poradí */
function pohyby(koren: THREE.Object3D): THREE.Object3D[] {
  const v: THREE.Object3D[] = [];
  koren.traverse((o) => {
    if (o.userData.mover) v.push(o);
  });
  return v;
}
type Std = THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
const jeDiel = (o: THREE.Object3D): o is Std => (o as Std).isMesh && !Array.isArray((o as Std).material) && (o as Std).material instanceof THREE.MeshStandardMaterial && (o as Std).material.visible;

type Hotovy = { koren: THREE.Object3D; pohyby: THREE.Object3D[]; podpis: string; tvar: string; zaklad: THREE.Matrix4; casti: { kus: Kus; /** otáčaná alebo vysúvaná časť */ pohyb: THREE.Object3D | null; matica: THREE.Matrix4 }[]; uprac: () => void };

/** Po zatvorení a ďalšom otvorení je kus v scéne nový objekt: hotové diely musia sledovať jeho dvierka, nie tie zrušené. */
function prepoj(h: Hotovy, koren: THREE.Object3D): boolean {
  if (h.koren === koren) return true;
  const nove = pohyby(koren);
  if (nove.length !== h.pohyby.length || nove.some((o, i) => o.userData.mover !== h.pohyby[i].userData.mover)) return false;
  koren.updateWorldMatrix(true, true);
  for (const c of h.casti) if (c.pohyb) c.pohyb = nove[h.pohyby.indexOf(c.pohyb)];
  [h.koren, h.pohyby] = [koren, nove];
  return true;
}

export type Vstup = { scena: THREE.Object3D; foteny: Building; moj: Building; zmeny: Zmeny; miesto: string; svetla: SvetlaMiest; /** ďalšie kusy, ktoré sa majú kresliť samostatne (zladenie s fotkou) */ navyse?: string[] };

export class Nabytok {
  /** mení sa pri každej zmene, ktorú treba prekresliť */
  verzia = 0;
  /** číslo podoby bez pohybu: iný byt, iné kusy */
  private v: Vlozenie | null = null;
  private zasoby = new Zasoby();
  private hotove = new Map<string, Hotovy>();
  private pracuje = false;
  private textury = false;
  private pevne: { koren: THREE.Object3D; kluc: string; podla: Map<string, { diely: { mesh: THREE.Mesh; matica: THREE.Matrix4; tvar: THREE.BufferGeometry }[]; tvar?: THREE.BufferGeometry }>; stromy: ReturnType<typeof stromyZaOknami> } | null = null;
  private stav = { svetlo: '', byt: '', veci: '', posun: '' };
  private stare: Vec[] = [];
  private nove: Vec[] = [];
  private r: THREE.WebGLRenderer;
  constructor(r: THREE.WebGLRenderer) {
    this.r = r;
  }
  get vlozenie() {
    return (this.v ??= new Vlozenie(this.r));
  }

  static zmeneny = (z: Zmeny, scena: THREE.Object3D) => z.nove.length > 0 || z.stare.size > 0 || !!scena.getObjectByName('terajsie')?.children.some((o) => o.userData.dlazba);

  private odkedy = new WeakMap<THREE.Texture, number>();
  /** vzorka, ktorá sa nestiahla ani za 4 s, nesmie zablokovať celý obraz: kus sa ukáže bez nej */
  private esteCakat(t: THREE.Texture): boolean {
    if (!this.odkedy.has(t)) this.odkedy.set(t, performance.now());
    return performance.now() - this.odkedy.get(t)! < 4000;
  }
  /** na čo sa práve čaká (do hlásenia, keď sa zmeny nestihnú ukázať) */
  dovod = '';

  /** farby a textúry kusu; null = niektorá vzorka sa ešte sťahuje */
  private podpis(koren: THREE.Object3D): string | null {
    let h = 7, n = 0, caka = false;
    koren.traverse((o) => {
      if (!jeDiel(o)) return;
      const m = o.material, img = m.map?.image as { width?: number; complete?: boolean } | undefined;
      if (m.map && (!img?.width || img.complete === false) && this.esteCakat(m.map)) caka = true;
      for (const x of [m.color.getHex(), m.map?.id ?? 0, m.map?.version ?? 0, Math.round(m.opacity * 100)]) h = (Math.imul(h, 31) + x) | 0;
      n++;
    });
    return caka ? null : `${n}|${h}`;
  }
  private koren(skupina: THREE.Object3D | undefined, id: string): THREE.Object3D | null {
    let k: THREE.Object3D | null = null;
    skupina?.traverse((o) => {
      if (!k && (id === DLAZBA ? o.userData.dlazba : o.userData.target && kusObjektu(o) === id)) k = o;
    });
    return k;
  }

  private async priprav(kluc: string, koren: THREE.Object3D, tvar: string, zaklad: THREE.Matrix4, podpis: string) {
    const skryte: THREE.Object3D[] = [];
    for (let o: THREE.Object3D | null = koren; o; o = o.parent) if (!o.visible) {
      skryte.push(o);
      o.visible = true;
    }
    const s = SVETLA_FOTIEK.summer;
    const praca = pripravScenu(koren, { ...s, slnkoSmer: [0, 1, 0], lampyAuto: false, ibaVeci: true }, () => 0, new THREE.Vector3(), this.zasoby);
    const { scene, uprac } = await praca.finally(() => skryte.forEach((o) => (o.visible = false)));
    const casti = new Map<THREE.Object3D | null, { mesh: THREE.Mesh; matica: THREE.Matrix4 }[]>();
    for (const o of scene.children as Std[]) {
      const p = pohyb(o.userData.ziva as THREE.Object3D);
      casti.set(p, [...(casti.get(p) ?? []), { mesh: o, matica: o.matrixWorld.clone() }]);
    }
    const id = kusObjektu(koren)!;
    this.zahod(kluc);
    this.hotove.set(kluc, {
      koren, pohyby: pohyby(koren), podpis, tvar, zaklad, uprac,
      casti: [...casti].map(([p, diely]) => {
        const kvader = new THREE.Box3();
        for (const d of diely) {
          const im = d.mesh as THREE.InstancedMesh;
          if (im.isInstancedMesh) kvader.expandByObject(d.mesh);
          else {
            if (!d.mesh.geometry.boundingBox) d.mesh.geometry.computeBoundingBox();
            kvader.union(d.mesh.geometry.boundingBox!.clone().applyMatrix4(d.matica));
          }
        }
        return { pohyb: p, matica: p ? p.matrixWorld.clone() : IDENTITA, kus: { id, diely, kvader, tvar: zlej(diely.filter((d) => !(d.mesh.material as THREE.Material).transparent)) } };
      }),
    });
  }
  private zahod(kluc: string) {
    const h = this.hotove.get(kluc);
    if (!h) return;
    h.casti.forEach((c) => c.kus.tvar.dispose());
    h.uprac();
    this.hotove.delete(kluc);
  }

  private pevnyByt(scena: THREE.Object3D, kluc: string, miestnost: (x: number, z: number) => number, slnko: THREE.Vector3) {
    const koren = scena.getObjectByName('povodny')!;
    if (this.pevne?.koren === koren && this.pevne.kluc === kluc) return this.pevne;
    const predosle = this.pevne;
    const podla: NonNullable<Nabytok['pevne']>['podla'] = new Map();
    koren.updateMatrixWorld(true);
    koren.traverse((o) => {
      if (!jeDiel(o) || o.material.transparent) return;
      const id = kusObjektu(o) ?? '';
      const matica = o.matrixWorld.clone();
      if (o.material.polygonOffset) matica.elements[13] += 0.0006;
      if (!podla.has(id)) podla.set(id, { diely: [] });
      podla.get(id)!.diely.push({ mesh: o, matica, tvar: o.geometry });
    });
    // Domček a prechádzka sa líšia iba stropmi: zlúčené tvary ostatných kusov platia ďalej
    for (const [id, p] of podla) {
      const q = predosle?.podla.get(id);
      if (q?.tvar && q.diely.length === p.diely.length && q.diely.every((d, i) => d.mesh === p.diely[i].mesh && d.mesh.geometry === d.tvar)) {
        p.tvar = q.tvar;
        q.tvar = undefined;
      }
    }
    predosle?.podla.forEach((p) => p.tvar?.dispose());
    this.stav = { svetlo: '', byt: '', veci: '', posun: '' };
    // stromy za oknami stoja stále rovnako, ich príprava trvá pol sekundy
    const stromy = predosle?.koren === koren ? predosle.stromy : stromyZaOknami(koren, slnko, miestnost);
    if (predosle && predosle.stromy !== stromy) predosle.stromy.uprac();
    stromy.siete.forEach((m) => m.updateMatrixWorld(true));
    return (this.pevne = { koren, kluc, podla, stromy });
  }

  /** pripraví, čo treba pre terajší stav; false = ešte nie je hotové (ukáže sa až hotový obraz) */
  aktualizuj({ scena, foteny, moj, zmeny, miesto, svetla, navyse }: Vstup, /** iba pripraviť diely, nič nekresliť */ ibaDiely = false): boolean {
    const svetlo = svetla[miesto];
    this.dovod = `svetlo miesta ${miesto}`;
    if (!svetlo) return false;
    this.dovod = this.textury ? 'prebieha príprava' : 'textúry';
    if (!this.textury) {
      if (!this.pracuje) {
        this.pracuje = true;
        void nacitajTextury().then(() => (this.textury = true)).finally(() => (this.pracuje = false));
      }
      return false;
    }
    if (this.pracuje) return false;
    const [povodny, terajsie] = [scena.getObjectByName('povodny'), scena.getObjectByName('terajsie')];
    if (!povodny || !terajsie) return false;
    const sc = scenes.summer;
    const smer = new THREE.Vector3(...sunDirection(sunPosition(sc.dayOfYear, sc.hour, sc.utcOffset), foteny.northAngle)).normalize();
    const izby = foteny.rooms.filter((q) => q.states.includes('new') && !q.outdoor);
    const predtym = this.pevne;
    const pevne = this.pevnyByt(scena, miesto === 'domcek' ? 'd' : 'p', (x, z) => izby.indexOf(roomAt({ x: x * 1000, y: -z * 1000 }, izby)!), smer);
    // príprava trvá, ďalšia práca až v ďalšom snímku
    const nove_ = predtym !== pevne;

    if (nove_) return false;

    // čo sa kreslí samostatne: všetko, čo sa dá presúvať, a čo je iné než na fotke
    const naFotke = new Map((foteny.fixtures ?? []).filter((f) => f.states.includes('new')).map((f) => [f.id, f]));
    const teraz = new Map(zmeny.nove.map((f) => [f.id, f]));
    const mojeIds = new Set((moj.fixtures ?? []).map((f) => f.id));
    const dlazba = terajsie.children.some((o) => o.userData.dlazba);
    const praca: (() => Promise<void>)[] = [];
    let caka = false;
    const hotovy = (skupina: 'povodny' | 'terajsie', id: string): Hotovy | null => {
      const koren = this.koren(skupina === 'povodny' ? povodny : terajsie, id);
      if (!koren) {
        this.dovod = `v scéne chýba ${skupina}/${id}`;
        caka = true;
        return null;
      }
      const f = skupina === 'povodny' ? naFotke.get(id) : teraz.get(id);
      const { tvar, x, y, z } = f ? tvarKusu(f) : { tvar: JSON.stringify(koren.children.map((c) => (c as THREE.Mesh).geometry?.id)), x: 0, y: 0, z: 0 };
      const podpis = this.podpis(koren), kluc = `${skupina}/${id}`, h = this.hotove.get(kluc);
      if (h && h.podpis === podpis && h.tvar === tvar && prepoj(h, koren)) return h;
      this.dovod = `${podpis === null ? 'vzorka' : 'diely'} ${kluc}`;
      caka = true;
      if (podpis !== null)
        praca.push(() => {
          koren.updateWorldMatrix(true, true);
          return this.priprav(kluc, koren, tvar, new THREE.Matrix4().makeTranslation(x / 1000, z / 1000, -y / 1000), podpis);
        });
      return null;
    };
    const stare: Vec[] = [], nove: Vec[] = [];
    const samostatne = new Set<string>();
    for (const id of pevne.podla.keys()) if (id && (samostatny(id) || zmeny.stare.has(id) || (id === DLAZBA && dlazba) || navyse?.includes(id))) samostatne.add(id);
    for (const id of samostatne) {
      const h = hotovy('povodny', id);
      if (!h) continue;
      const [a, b] = [naFotke.get(id), teraz.get(id)];
      // otvorené dvierka alebo iné úchytky: skrinka stojí, hýbu sa iba jej časti
      const stoji = (id.startsWith(DVERE) && zmeny.stare.has(id)) || (!!a && !!b && rovnakyKus(a, b));
      const prec = id === DLAZBA ? dlazba : zmeny.stare.has(id) && !stoji;
      const n = stoji ? hotovy('terajsie', id) : null;
      h.casti.forEach((c, i) => {
        const nc = n?.casti.length === h.casti.length ? n.casti[i] : undefined;
        const otvorena = stoji && !!c.pohyb && (!nc?.pohyb || nc.pohyb.matrixWorld.elements.some((x, k) => Math.abs(x - c.matica.elements[k]) > 1e-4));
        stare.push({ kus: c.kus, posun: IDENTITA, pohnute: prec || otvorena });
        if (!prec && !stoji) nove.push({ kus: c.kus, posun: IDENTITA, pohnute: false });
      });
      if (n)
        n.casti.forEach((c, i) => {
          const p = h.casti[i];
          const ine = !!c.pohyb && (!p || n.casti.length !== h.casti.length || c.pohyb.matrixWorld.elements.some((x, k) => Math.abs(x - p.matica.elements[k]) > 1e-4));
          nove.push({ kus: c.kus, posun: c.pohyb ? c.pohyb.matrixWorld.clone().multiply(c.matica.clone().invert()) : IDENTITA, pohnute: ine });
        });
    }
    for (const f of zmeny.nove) {
      const a = naFotke.get(f.id);
      if ((a && rovnakyKus(a, f)) || !mojeIds.has(f.id)) continue;
      const h = hotovy('terajsie', f.id);
      if (!h) continue;
      const { x, y, z } = tvarKusu(f);
      const posun = new THREE.Matrix4().makeTranslation(x / 1000, z / 1000, -y / 1000).multiply(h.zaklad.clone().invert());
      for (const c of h.casti) nove.push({ kus: c.kus, posun, pohnute: true });
    }
    if (dlazba) {
      const h = hotovy('terajsie', DLAZBA);
      h?.casti.forEach((c) => nove.push({ kus: c.kus, posun: IDENTITA, pohnute: true }));
    }
    if (praca.length) {
      this.pracuje = true;
      void (async () => {
        // najviac ~12 ms naraz, aby sa obraz nezasekol
        const od = performance.now();
        for (const p of praca) {
          await p();
          if (performance.now() - od > 12) break;
        }
      })().catch((e) => console.error(e)).finally(() => (this.pracuje = false));
    }
    if (caka) return false;
    if (ibaDiely) return true;

    const v = this.vlozenie;
    const sSvetlom = `${miesto}`;
    if (this.stav.svetlo !== sSvetlom) {
      const s = SVETLA_FOTIEK.summer;
      const f = new THREE.Color().setHSL(0.09, 0.75, 0.72 + 0.2 * Math.max(smer.y, 0));
      v.cezDvere = miesto !== 'domcek' && !miesto.startsWith('obyvacka');
      const L = Array.from({ length: svetlo.L.length / 3 }, (_, i) => new THREE.Vector3().fromArray(svetlo.L, i * 3));
      v.nastavSvetlo(L, smer, new THREE.Vector3(f.r, f.g, f.b).multiplyScalar((svetlo.slnko ?? s.slnko) * svetlo.jas), new Map(Object.entries(svetlo.zisky).map(([k, x]) => [k, new THREE.Vector3().fromArray(x)])), svetlo.odraz, svetlo.odrazBytu, svetlo.odrazStien);
      this.stav = { ...this.stav, svetlo: sSvetlom, veci: '' };
    }
    const sBytom = [...samostatne].sort().join();
    if (this.stav.byt !== sBytom || !this.stav.byt) {
      const od = performance.now(), tvary: THREE.BufferGeometry[] = [], povrchy: Kus['diely'] = [];
      for (const [id, p] of pevne.podla) {
        if (samostatne.has(id)) continue;
        if (!p.tvar && performance.now() - od > 12) return false;
        tvary.push((p.tvar ??= zlej(p.diely, true)));
        povrchy.push(...p.diely);
      }
      v.nastavByt(tvary, miesto === 'domcek' ? [] : pevne.stromy.siete, povrchy);
      this.stav = { ...this.stav, byt: sBytom, veci: '' };
    }
    const popis = (q: Vec[]) => q.map((x) => `${x.kus.tvar.id}${x.pohnute ? '!' : ''}`).join();
    const sVecami = `${popis(stare)}/${popis(nove)}`, sPosunom = nove.map((x) => x.posun.elements.map((e) => e.toFixed(4)).join()).join(';');
    if (this.stav.veci !== sVecami) {
      [this.stare, this.nove] = [stare, nove];
      v.nastavVeci(stare, nove, true);
      this.stav = { ...this.stav, veci: sVecami, posun: sPosunom };
      this.verzia++;
    } else if (this.stav.posun !== sPosunom) {
      this.nove.forEach((x, i) => (x.posun = nove[i].posun));
      v.posun(this.stare, this.nove);
      this.stav.posun = sPosunom;
      this.verzia++;
    } else if (v.dokonciTiene(this.nove)) this.verzia++;
    return true;
  }
  /** kým sa nič nehýbe, pripraví všetko na prvý presun (diely, tiene aj výpočty v grafike); po krokoch */
  predohrej(vstup: Vstup) {
    // iný pohľad (Domček, prechádzka) má iný pevný byt: pripraví sa hneď, nie až pri prvej zmene
    const pohlad = vstup.miesto === 'domcek' ? 'd' : 'p';
    if (this.predohriate === '*' && this.pohriaty !== pohlad) this.predohriate = 'hotove';
    if (this.predohriate === '*') return;
    const v = this.vlozenie, k = new THREE.PerspectiveCamera(90, 1, 0.05, 60);
    const maly = (this.maly ??= new THREE.WebGLRenderTarget(8, 8));
    const nic = { ...vstup, zmeny: { stare: new Set<string>(), nove: [] } };
    if (this.predohriate === 'caka' || (this.predohriate === 'vypocty' && !this.dielyHotove)) {
      // kým grafika chystá výpočty, pripravia sa diely všetkých skriniek a dverí
      this.dielyHotove ||= this.aktualizuj({ ...nic, navyse: [...(this.pevne?.podla.keys() ?? [])].filter(Boolean) }, true);
      return;
    }
    // dvere majú vlastné výpočty, preto sú medzi vecami aj jedny dvere
    const dvere = [...(this.pevne?.podla.keys() ?? [])].filter((id) => id.startsWith(DVERE)).slice(0, 1);
    if (this.predohriate === 'hotove') {
      // nakoniec byt bez dverí: s tým sa začína ťahať nábytok
      if (!this.aktualizuj(nic)) return;
      this.predohriate = '*';
      this.pohriaty = pohlad;
      return;
    }
    if (!this.aktualizuj({ ...nic, navyse: dvere }) || !dvere.length) return;
    const pohnute = this.stare.map((x, i) => ({ ...x, pohnute: i % 2 > 0 || x.kus.id.startsWith(DVERE) }));
    v.nastavVeci(pohnute, pohnute);
    this.stav.veci = '';
    if (this.predohriate === 'vypocty') {
      v.zahrej(k, maly);
      this.predohriate = 'hotove';
      return;
    }
    this.predohriate = 'caka';
    void v.pripravVypocty(k, maly).catch((e) => console.error(e)).finally(() => (this.predohriate = 'vypocty'));
  }
  /** všetko na prvú zmenu je pripravené */
  get pohriate() {
    return this.predohriate === '*';
  }
  private dielyHotove = false;
  private predohriate = '';
  /** pre ktorý pohľad je pripravený pevný byt */
  private pohriaty = '';
  private maly: THREE.WebGLRenderTarget | null = null;
  /** po zladení treba všetko nastaviť odznova */
  zabudni() {
    this.stav = { svetlo: '', byt: '', veci: '', posun: '' };
  }
  /** veci tak, ako stoja na fotke (zladenie s fotkou pri príprave) */
  get naFotke() {
    return this.stare;
  }

  zrus() {
    for (const k of [...this.hotove.keys()]) this.zahod(k);
    this.pevne?.podla.forEach((p) => p.tvar?.dispose());
    this.pevne?.stromy.uprac();
    this.zasoby.uprac();
    this.maly?.dispose();
    this.v?.zrus();
  }
}
