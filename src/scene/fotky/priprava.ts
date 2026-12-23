/**
 * Príprava 360° fotiek (iba pri vývoji, `npm run fotky`): fyzikálny výpočet svetla (path tracing, WebGPU)
 * z tej istej scény, ktorú kreslí aplikácia. Okno musí byť vidno, skrytú stránku systém uspí a výpočet stojí. Hotové obrázky uloží vývojový server do `public/fotky360/`.
 */
import { initUNetFromURL } from 'oidn-webgpu';
import * as THREE from 'three';
import { NeutralToneMapping, WebGPURenderer } from 'three/webgpu';
import { OIDNDenoiser, WebGPUPathTracer } from 'three-gpu-pathtracer/webgpu';
import type { Building } from '../../types/model';
import { EYE_HEIGHT, roomAt } from '../../geometry/walk';
import { nacitajIndex, useRealisticky } from '../../store/realisticky';
import { useApp } from '../../store/useApp';
import { scenes, sunDirection, sunPosition } from '../sun';
import { pripravScenu, Zasoby } from '../realisticky/scena';
import { JAS_FOTIEK as JAS, JAS_DOMCEKA, opravaExpozicie, SVETLA_FOTIEK, SVETLO_DOMCEKA } from '../realisticky/volby';
import { neutralizuj, STLMENIE, zapisPlochy } from './vymena';
import { domcekUhol, UHLY } from '../domcekKamera';
import { DOMCEK, snimka, FOTKY, klucTvaru, navrhniMiesta, STENY, type Miesto, type Sada } from './miesta';

/** strana steny kocky, presah do susedných stien (kvôli švom po odšumení) a lúčov na bod */
const PLNA = 3072;
/** obrázky na výmenu dekoru držia iba svetlo a tiene (kresbu dáva vzorka), stačí im menej */
const PLNA_VYMENA = 2048;
const PRESAH = 1.06;
const VZORKY = 64;
const VZORKY_VYMENA = 24;
const NAHLAD = 256;
/** stlmenie jasu proti automatike */
const STLM = 0.9;

type GpuBackend = { device: { queue: { onSubmittedWorkDone(): Promise<void> } } };
const cakaj = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
/** pustí k slovu prehliadač (časovače, odšumovač); bez toho by stránka zamrzla */
const dalej = () =>
  new Promise<void>((r) => {
    const c = new MessageChannel();
    c.port1.onmessage = () => {
      c.port1.close();
      r();
    };
    c.port2.postMessage(0);
  });
/** fotka je už uložená z prerušenej prípravy (vývojový server na chýbajúci súbor vráti stránku) */
const jeUlozena = async (cesta: string) => !!(await fetch(`${FOTKY}${cesta}`, { method: 'HEAD', cache: 'no-store' })).headers.get('content-type')?.startsWith('image/');
const zPlatna = (c: HTMLCanvasElement, q: number) => new Promise<Blob>((ok, zle) => c.toBlob((b) => (b ? ok(b) : zle(new Error('obrázok'))), 'image/webp', q));
async function posli(cesta: string, telo: BodyInit) {
  const r = await fetch(`/api/fotky360/${cesta}`, { method: 'POST', body: telo, headers: { 'X-Fotky': '1' } });
  if (!r.ok) throw new Error(`uloženie ${cesta}: ${r.status}`);
}
const platno = (w: number, h: number) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d', { willReadFrequently: true })!] as const;
};

export type Vyber = { /** postupne tieto varianty; inak iba práve zobrazený */ varianty?: string[]; /** iba tieto miesta (skúška) */ iba?: string[]; vzorky?: number; /** k hotovým fotkám doplní obrázky na výmenu dekoru */ vymena?: boolean; /** skúška: iba tieto steny, bez zápisu do zoznamu */ steny?: number[]; /** skúšobný priečinok, hotové fotky ostanú nedotknuté */ skuska?: boolean; /** skúška v plnej kvalite */ plna?: boolean; /** snímky domčeka dookola (aj s obrázkami na výmenu dekoru); zoznam = skúška */ uhly?: number[] | true };

/** pripraví fotky vybraných variantov; hotové sady preskočí */
export async function pripravFotky(byt: Building, zivaScena: () => THREE.Scene, zmraz: (ano: boolean) => void, domcek: THREE.PerspectiveCamera, v: Vyber = {}): Promise<void> {
  for (const id of v.varianty ?? [useApp.getState().variantId]) {
    useApp.getState().setVariant(id);
    await cakaj(3000);
    await nacitajIndex(true);
    const { index, kluc } = useRealisticky.getState();
    if (v.varianty && kluc && index?.[kluc]) continue;
    await vyfot(byt, zivaScena, zmraz, domcek, v);
  }
}

/** vyfotí práve nastavený byt; `zivaScena` = scéna aplikácie, `domcek` = východisková kamera domčeka */
async function vyfot(byt: Building, zivaScena: () => THREE.Scene, /** zastaví živé 3D, aby nebralo výkon grafike */ zmraz: (ano: boolean) => void, domcek: THREE.PerspectiveCamera, { iba, vymena, steny, skuska, plna, uhly, vzorky = vymena || (skuska && !plna) ? VZORKY_VYMENA : VZORKY }: Vyber): Promise<void> {
  const stav = (priprava: string | null) => useRealisticky.setState({ priprava });
  if (useRealisticky.getState().priprava !== null) return;
  const app = useApp.getState();
  const kluc = skuska ? '0000000000000000' : useRealisticky.getState().kluc;
  if (!kluc) return;
  const povodne = { viewMode: app.viewMode };
  // skúška stačí v tretinovom rozlíšení, je deväťkrát rýchlejšia
  const STRANA = vymena ? PLNA_VYMENA : skuska && !plna ? PLNA / 3 : PLNA;
  const nazov = `Pripravujem fotky, variant ${app.variantId}`;
  stav(`${nazov}…`);
  const zasoby = new Zasoby();
  const [platnoGpu] = [document.createElement('canvas')];
  let uprac = () => {};
  let renderer: WebGPURenderer | null = null;
  let pt: WebGPUPathTracer | null = null;
  let odsum: OIDNDenoiser | null = null;
  try {
    // predvolených 128 MB na jeden blok dát nestačí na zeleň za oknami ani na veľké fotky
    const gpu = (navigator as unknown as { gpu?: { requestAdapter(o: object): Promise<{ limits: Record<string, number> } | null> } }).gpu;
    const limity = (await gpu?.requestAdapter({ powerPreference: 'high-performance' }))?.limits;
    const requiredLimits = limity ? { maxStorageBufferBindingSize: limity.maxStorageBufferBindingSize, maxBufferSize: limity.maxBufferSize } : {};
    console.info(`limity grafiky: ${JSON.stringify(requiredLimits)}`);
    renderer = new WebGPURenderer({ canvas: platnoGpu, antialias: false, requiredLimits } as ConstructorParameters<typeof WebGPURenderer>[0]);
    const rend = renderer;
    rend.setPixelRatio(1);
    rend.toneMapping = NeutralToneMapping;
    await rend.init();
    const { queue } = (rend.backend as unknown as GpuBackend).device;
    pt = new WebGPUPathTracer(rend);
    const p = pt;
    p.maxBounces = 7;
    // pevná dávka: automatická sa po malých skúšobných obrázkoch zmenší a veľké fotky potom takmer stoja
    p.adaptiveFrameBudget = false;
    p.frameBudget = 2_000_000;
    p.dynamicLowRes = false;
    odsum = new OIDNDenoiser({ initUNetFromURL, auxWeightsUrl: `${import.meta.env.BASE_URL}odsumovac/rt_hdr_alb_nrm.tza` });
    let chyba: unknown = null;
    odsum.addEventListener('error', (e: unknown) => (chyba = e));
    p.setDenoiser(odsum);

    const { dayOfYear, hour, utcOffset } = scenes[app.scene];
    const svetlo = { ...SVETLA_FOTIEK[app.scene], slnkoSmer: sunDirection(sunPosition(dayOfYear, hour, utcOffset), byt.northAngle), lampyAuto: true, bezVyhladu: true };
    const izby = byt.rooms.filter((r) => r.states.includes(app.viewState) && !r.outdoor);
    const izba = (x: number, z: number) => izby.indexOf(roomAt({ x: x * 1000, y: -z * 1000 }, izby)!);
    const kamera = new THREE.PerspectiveCamera(90, 1, 0.02, 200);
    const scena = async (poz: THREE.Vector3) => {
      // prázdna izba je celá od slnka na dubovej podlahe oranžová: vyváženie bielej do studena ako vo fotoaparáte
      const studene = izby[izba(poz.x, poz.z)]?.id === 'r-izba' && app.scene === 'summer';
      const s = await pripravScenu(zivaScena(), studene ? { ...svetlo, farba: [0.78, 0.96, 1.26], slnkoFarba: [0.82, 0.93, 1.1] } : svetlo, izba, poz, zasoby);
      kamera.position.copy(poz);
      kamera.updateMatrixWorld(true);
      await p.setScene(s.scene, kamera);
      uprac();
      uprac = s.uprac;
      return s.scene;
    };
    let najKrok = 0;
    const obraz = async (w: number, h: number, n: number) => {
      rend.setSize(w, h, false);
      p.updateCamera();
      p.renderScale = 1;
      p.maxSamples = n;
      p.renderToCanvas = false;
      p.reset();
      najKrok = 0;
      while (!p.complete) {
        if (chyba) throw chyba;
        const krok = performance.now();
        p.renderSample();
        await queue.onSubmittedWorkDone();
        najKrok = Math.max(najKrok, performance.now() - krok);
        await dalej();
      }
      p.renderToCanvas = true;
      p.renderSample();
    };
    const naStenu = (i: number, uhol: number) => {
      kamera.fov = uhol;
      kamera.aspect = 1;
      kamera.up.set(...STENY[i].hore);
      const s = STENY[i].smer;
      kamera.lookAt(kamera.position.x + s[0], kamera.position.y + s[1], kamera.position.z + s[2]);
      kamera.updateProjectionMatrix();
      kamera.updateMatrixWorld(true);
    };
    /** jeden jas pre všetky zábery z miesta, inak by boli medzi stenami kocky prechody */
    let zakladna = rend.toneMappingExposure;
    /** jas prvého miesta izby: ostatné sa k nemu približujú, inak by pri okne bola miestnosť tmavá */
    let prvy: number | null = null;
    const expozicia = async (zabery: (() => void)[]) => {
      rend.toneMappingExposure = zakladna;
      const S = 160;
      const [, g] = platno(48 * zabery.length, 48);
      for (let q = 0; q < 7; q++) {
        for (const [i, z] of zabery.entries()) {
          z();
          await obraz(S, S, 12);
          g.drawImage(platnoGpu, i * 48, 0, 48, 48);
        }
        const k = opravaExpozicie(g.getImageData(0, 0, 48 * zabery.length, 48).data, JAS[app.scene]);
        if (k === 1) break;
        rend.toneMappingExposure = Math.min(4, Math.max(0.15, rend.toneMappingExposure * k));
      }
      zakladna = rend.toneMappingExposure;
      prvy ??= zakladna;
      // tmavé kúty za chrbtom dvíhajú priemer celého okolia; bez zníženia sú okná a strop vypálené
      rend.toneMappingExposure = Math.sqrt(zakladna * prvy) * STLM;
    };

    useApp.getState().setViewMode('walk');
    await cakaj(2500);
    zmraz(true);
    if (uhly) {
      useApp.getState().setViewMode('dollhouse');
      zmraz(false);
      await cakaj(3000);
      zmraz(true);
      const m = skuska ? 0.5 : 1;
      // denné svetlo zhora; svetlá v oknách a lampy netreba
      const nahor = { ...svetlo, ...SVETLO_DOMCEKA, domcek: true, lampyAuto: false };
      const vpred = new THREE.Vector3(0, 0, -1).applyQuaternion(domcek.quaternion);
      const stred = domcek.position.clone().addScaledVector(vpred, -domcek.position.y / vpred.y).toArray() as [number, number, number];
      const oci = Array.from({ length: UHLY }, (_, i) => domcekUhol(stred, i));
      const postav = (i: number) => {
        kamera.fov = DOMCEK.uhol;
        kamera.aspect = DOMCEK.pomer;
        kamera.position.copy(oci[i].position);
        kamera.quaternion.copy(oci[i].quaternion);
        kamera.updateProjectionMatrix();
        kamera.updateMatrixWorld(true);
      };
      const s = await pripravScenu(zivaScena(), nahor, izba, oci[0].position, zasoby);
      postav(0);
      await p.setScene(s.scene, kamera);
      uprac = s.uprac;
      // jeden jas dookola, inak by obraz pri otáčaní blikal
      const stvrte = [0, 9, 18, 27];
      const [, gj] = platno(48 * 4, 48);
      rend.toneMappingExposure = 1;
      for (let q = 0; q < 7; q++) {
        for (const [k, i] of stvrte.entries()) {
          postav(i);
          await obraz(384, 160, 12);
          // iba stred snímky, kde je byt
          gj.drawImage(platnoGpu, 112, 0, 160, 160, k * 48, 0, 48, 48);
        }
        const k = opravaExpozicie(gj.getImageData(0, 0, 48 * 4, 48).data, JAS_DOMCEKA);
        if (k === 1) break;
        rend.toneMappingExposure = Math.min(4, Math.max(0.1, rend.toneMappingExposure * k));
      }
      const jas = rend.toneMappingExposure;
      console.info(`jas domčeka ${jas}`);
      const robene = uhly === true ? oci.map((_, i) => i) : uhly;
      const odfot = async (druh: string, vyska: number, n: number, kvalita: number) => {
        const h = Math.round(vyska * m), w = Math.round(h * DOMCEK.pomer);
        for (const i of robene) {
          const subor = `${kluc}/${snimka(i)}${druh ? `-${druh}-0` : ''}.webp`;
          if (!skuska && (await jeUlozena(subor))) continue;
          stav(`${nazov}: domček ${druh} ${i + 1}/${UHLY}…`);
          postav(i);
          const od = performance.now();
          await obraz(w, h, n);
          const [cn, g] = platno(w, h);
          g.drawImage(platnoGpu, 0, 0);
          await posli(subor, await zPlatna(cn, kvalita));
          console.info(`fotka ${subor}: ${Math.round((performance.now() - od) / 1000)} s`);
        }
      };
      await odfot('', 1600, 48, 0.88);
      await posli(`${kluc}/plochy-domcek.json`, JSON.stringify(zapisPlochy(zivaScena())));
      for (const druh of ['n', 'd'] as const) {
        const uvolni = neutralizuj(s.scene, druh === 'n');
        postav(0);
        await p.setScene(s.scene, kamera);
        rend.toneMappingExposure = jas * STLMENIE;
        await odfot(druh, 1200, 24, 0.9);
        uvolni();
      }
      const doteraz = useRealisticky.getState().index?.[kluc];
      if (!skuska && doteraz) await posli(`index/${kluc}`, JSON.stringify({ ...doteraz, uhly: UHLY }));
      console.info('domček hotový');
      return;
    }
    const navrh = navrhniMiesta(byt);
    const vsetky: Miesto[] = [];
    const uhol = (Math.atan(PRESAH) * 360) / Math.PI;
    const R = Math.round(STRANA * PRESAH);
    let poslednaIzba = -2;
    let hotova: THREE.Scene | null = null;
    const luc = new THREE.Raycaster();
    const robim = navrh.filter((m) => !iba || iba.includes(m.id));
    if (vymena) {
      const oci = robim.map((m) => new THREE.Vector3(m.x / 1000, (EYE_HEIGHT + m.podlaha) / 1000, -m.y / 1000));
      if (new Set(oci.map((o) => izba(o.x, o.z))).size !== 1) throw new Error('výmena dekoru: naraz iba miesta jednej miestnosti');
      const zaklad = await scena(oci[0]);
      const jasy: number[] = [];
      for (const [i, m] of robim.entries()) {
        kamera.position.copy(oci[i]);
        // výpočet jasu je opakovateľný → rovnaký jas ako na fotke
        await expozicia(STENY.map((_, k) => () => naStenu(k, 90)));
        jasy.push(rend.toneMappingExposure);
        console.info(`jas ${m.id}: ${rend.toneMappingExposure}`);
      }
      if (!steny) await posli(`${kluc}/plochy.json`, JSON.stringify(zapisPlochy(zivaScena())));
      for (const druh of ['n', 'd'] as const) {
        const uvolni = neutralizuj(zaklad, druh === 'n');
        await p.setScene(zaklad, kamera);
        for (const [i, m] of robim.entries()) {
          kamera.position.copy(oci[i]);
          rend.toneMappingExposure = jasy[i] * STLMENIE;
          for (const k of steny ?? [0, 1, 2, 3, 4, 5]) {
            const subor = `${kluc}/${m.id}-${druh}-${k}.webp`;
            if (await jeUlozena(subor)) continue;
            stav(`${nazov}: výmena dekoru ${druh}, ${i + 1}/${robim.length}…`);
            naStenu(k, uhol);
            await obraz(R, R, vzorky);
            const [c, g] = platno(STRANA, STRANA);
            g.drawImage(platnoGpu, -(R - STRANA) / 2, -(R - STRANA) / 2);
            await posli(subor, await zPlatna(c, 0.92));
            console.info(`fotka ${subor}`);
          }
        }
        uvolni();
      }
      // výmena sa zapne, až keď ju majú všetky miesta sady
      const povodna = useRealisticky.getState().index?.[kluc];
      const maju = povodna && (await Promise.all(povodna.miesta.map((m) => jeUlozena(`${kluc}/${m.id}-d-5.webp`)))).every(Boolean);
      if (!steny && povodna && maju) await posli(`index/${kluc}`, JSON.stringify({ ...povodna, tvar: klucTvaru(byt, { ...app, variant: app.variants.find((v) => v.id === app.variantId)! }) }));
      console.info('výmena hotová');
      return;
    }
    for (const [n, m] of robim.entries()) {
      stav(`${nazov}: ${n + 1}/${robim.length}…`);
      const oko = new THREE.Vector3(m.x / 1000, (EYE_HEIGHT + m.podlaha) / 1000, -m.y / 1000);
      const tu = izba(oko.x, oko.z);
      if (tu !== poslednaIzba) prvy = null;
      if (tu !== poslednaIzba) hotova = await scena(oko);
      poslednaIzba = tu;
      kamera.position.copy(oko);
      // kam odtiaľto vidno na podlahu (značka sa nesmie kresliť cez nábytok ani stenu)
      const susedia = robim.filter((q) => {
        const d = Math.hypot(q.x - m.x, q.y - m.y);
        if (q === m || d > 3600) return false;
        const ciel = new THREE.Vector3(q.x / 1000, q.podlaha / 1000 + 0.02, -q.y / 1000);
        const dl = ciel.distanceTo(oko);
        luc.set(oko, ciel.sub(oko).normalize());
        luc.far = dl - 0.03;
        return !luc.intersectObjects(hotova!.children, false).length;
      });
      susedia.sort((a, b) => Math.hypot(a.x - m.x, a.y - m.y) - Math.hypot(b.x - m.x, b.y - m.y));
      vsetky.push({ ...m, susedia: susedia.map((s) => s.id) });

      // nadviazanie na prerušenú prípravu: jas prvého miesta treba, aj keď je už odfotené
      if (prvy === null && !steny && (await jeUlozena(`${kluc}/${m.id}-nahlad.webp`))) await expozicia(STENY.map((_, i) => () => naStenu(i, 90)));
      // náhľad sa ukladá posledný → miesto je celé hotové
      if (await jeUlozena(`${kluc}/${m.id}-nahlad.webp`)) continue;
      // jas miesta sa pamätá, aby steny odfotené po novom načítaní sedeli s predošlými
      const jas = `fotky-jas-${kluc}-${m.id}`;
      const znamy = Number(sessionStorage.getItem(jas));
      if (znamy && !skuska) {
        rend.toneMappingExposure = znamy;
        prvy ??= znamy / STLM;
      }
      else {
        await expozicia(STENY.map((_, i) => () => naStenu(i, 90)));
        sessionStorage.setItem(jas, String(rend.toneMappingExposure));
      }
      const [pas, gp] = platno(NAHLAD * 6, NAHLAD);
      for (const i of steny ?? [0, 1, 2, 3, 4, 5]) {
        const subor = `${kluc}/${m.id}-${i}.webp`;
        if (znamy && (await jeUlozena(subor))) {
          const img = new Image();
          img.src = `${FOTKY}${subor}`;
          await img.decode();
          gp.imageSmoothingQuality = 'high';
          gp.drawImage(img, i * NAHLAD, 0, NAHLAD, NAHLAD);
          continue;
        }
        naStenu(i, uhol);
        const od = performance.now();
        await obraz(R, R, vzorky);
        console.info(`fotka ${m.id}-${i}: ${Math.round((performance.now() - od) / 100) / 10} s, najdlhší krok ${Math.round(najKrok)} ms`);
        const [c, g] = platno(STRANA, STRANA);
        const o = (R - STRANA) / 2;
        g.drawImage(platnoGpu, -o, -o);
        gp.imageSmoothingQuality = 'high';
        gp.drawImage(c, i * NAHLAD, 0, NAHLAD, NAHLAD);
        await posli(subor, await zPlatna(c, 0.88));
      }
      if (steny) continue;
      await posli(`${kluc}/${m.id}-nahlad.webp`, await zPlatna(pas, 0.7));
    }
    // miesto, ktorého značku zakrýva nábytok (pódium pri posteli), sa spojí aspoň s najbližším v tej istej izbe
    const izbaMiesta = (m: Miesto) => izba(m.x / 1000, -m.y / 1000);
    const blizko = (a: Miesto) => (p: Miesto, q: Miesto) => Math.hypot(p.x - a.x, p.y - a.y) - Math.hypot(q.x - a.x, q.y - a.y);
    for (const a of vsetky) {
      const doma = vsetky.filter((b) => b !== a && izbaMiesta(b) === izbaMiesta(a)).sort(blizko(a));
      if (doma.length && !doma.some((b) => a.susedia.includes(b.id) || b.susedia.includes(a.id))) a.susedia.push(doma[0].id);
    }
    // cesta tam platí aj späť
    for (const a of vsetky) for (const b of vsetky) if (a.susedia.includes(b.id) && !b.susedia.includes(a.id)) b.susedia.push(a.id);
    if (steny) {
      console.info(`susedia ${JSON.stringify(vsetky.map((m) => [m.id, m.x, m.y, ...m.susedia]))}`);
      console.info(`skúška hotová ${kluc}`);
      return;
    }

    const sada: Sada = { pripona: 'webp', miesta: vsetky };
    if (!robim.length) sada.miesta = useRealisticky.getState().index?.[kluc]?.miesta ?? [];
    await posli(`index/${kluc}`, JSON.stringify(sada));
    await nacitajIndex(true);
  } finally {
    zmraz(false);
    odsum?.dispose();
    pt?.dispose();
    uprac();
    zasoby.uprac();
    renderer?.dispose();
    useApp.getState().setViewMode(povodne.viewMode);
    stav(null);
  }
}
