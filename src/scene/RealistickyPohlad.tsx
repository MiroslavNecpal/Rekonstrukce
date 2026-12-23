import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { Building, Point } from '../types/model';
import { EYE_HEIGHT } from '../geometry/walk';
import { POVODNE, variantFotky } from '../store/fotka';
import { useRealisticky } from '../store/realisticky';
import { useApp } from '../store/useApp';
import { movable } from '../geometry/posun';
import type { Zmeny } from '../geometry/zmeny';
import { kusObjektu, Nabytok, type SvetlaMiest } from './fotky/nabytok';
import { klucNastavenia, klucTvaru, type Miesto } from './fotky/miesta';
import { scenaPomeru, type Plochy } from './fotky/vymena';
import { useDecorTexIndex } from './decorTex';
import { Prehliadac } from './fotky/prehliadac';
import { subor } from './fotky/stahovanie';
import { domcekUhol, UHLY } from './domcekKamera';

const ZIADNE: Miesto[] = [];
const ZIADNE_CASTI: string[] = [];

/** medzi dvoma miestami sú zatvorené dvere */
function zaDverami(b: Building, m: Point, n: Point): boolean {
  const { doorsClosed } = useApp.getState();
  return b.openings.some((o) => {
    const w = doorsClosed[o.id] && b.walls.find((x) => x.id === o.wallId);
    if (!w) return false;
    const d = Math.hypot(w.end.x - w.start.x, w.end.y - w.start.y), [ux, uy] = [(w.end.x - w.start.x) / d, (w.end.y - w.start.y) / d];
    // poloha voči stene: pozdĺž nej a naprieč
    const [a, c] = [m, n].map((p) => ({ s: (p.x - w.start.x) * ux + (p.y - w.start.y) * uy, t: (p.y - w.start.y) * ux - (p.x - w.start.x) * uy }));
    if (a.t * c.t >= 0) return false;
    const s = a.s + ((c.s - a.s) * a.t) / (a.t - c.t);
    return s > o.offset && s < o.offset + o.width;
  });
}

/** Realistické fotky nad neviditeľnou 3D scénou. */
export function RealistickyPohlad({ building, moj, zmeny, center, variantId, onVidno }: { /** byt na fotkách */ building: Building; /** byt so zmenami používateľa */ moj: Building; zmeny: Zmeny; center: [number, number, number]; /** variant pri porovnaní; inak aktívny */ variantId?: string; /** či je fotka práve na obraze */ onVidno: (ano: boolean) => void }) {
  const get = useThree((s) => s.get);
  const viewState = useApp((s) => s.viewState);
  const viewMode = useApp((s) => s.viewMode);
  const scene = useApp((s) => s.scene);
  const activeId = useApp((s) => s.variantId);
  /** pri porovnaní sú dva pohľady; ukladá sa a po miestach chodí ten s aktívnym variantom */
  const hlavny = !variantId || variantId === activeId;
  const mojVariant = useApp((s) => s.variants.find((v) => v.id === (variantId ?? s.variantId)) ?? s.variants[0]);
  const variant = variantFotky(mojVariant);
  /** vybrané časti sa vo fotke zafarbia rovnako ako nový dekor */
  const picked = useApp((s) => (s.picking ? s.picked : ZIADNE_CASTI));
  const index = useRealisticky((s) => s.index);
  const priprava = useRealisticky((s) => s.priprava !== null);
  const kluc = useMemo(
    () => klucNastavenia(building, { viewState, scene, variant, ...POVODNE }),
    [building, viewState, scene, variant],
  );
  const tvar = useMemo(
    () => klucTvaru(building, { viewState, scene, variant, ...POVODNE }),
    [building, viewState, scene, variant],
  );
  // presne táto fotka, inak fotka rovnakého bytu s inými dekormi (tie sa v nej vymenia)
  const presna = !!index?.[kluc] && !picked.length;
  const klucSady = presna ? kluc : (index?.[kluc]?.tvar ? kluc : (Object.entries(index ?? {}).find(([, s]) => s.tvar === tvar)?.[0] ?? kluc));
  const sada = priprava ? undefined : index?.[klucSady];
  const miesta = viewMode === 'walk' ? (sada?.miesta ?? null) : null;
  const uhly = useMemo(() => Array.from({ length: UHLY }, (_, i) => domcekUhol(center, i)), [center]);
  const domcek = viewMode === 'dollhouse' && !!sada?.uhly;

  const p = useRef<Prehliadac | null>(null);
  useEffect(() => {
    const x = new Prehliadac(get().gl.domElement);
    p.current = x;
    // príprava svetla pre presúvaný nábytok (scripts/svetla.mjs)
    if (import.meta.env.DEV) Object.assign(window, { PREHLIADAC: { x, get, stred: center } });
    return () => {
      p.current = null;
      x.zrus();
      useRealisticky.setState({ miesta: null, uloz: null });
    };
  }, [get, center]);
  useEffect(() => {
    if (hlavny) useRealisticky.setState({ kluc, miesta });
  }, [kluc, miesta, hlavny]);

  // výmena dekoru: povrchy, ktoré boli na fotke, a čo sa odvtedy zmenilo
  const vzorky = useDecorTexIndex((s) => s.loaded);
  const [plochy, setPlochy] = useState<{ kluc: string; domcek: boolean; plochy: Plochy } | null>(null);
  const menitelna = !!sada?.tvar;
  useEffect(() => {
    if (!menitelna) return;
    let plati = true;
    p.current?.plochy(klucSady, domcek).then((x) => plati && setPlochy({ kluc: klucSady, domcek, plochy: x }), (e) => console.error(e));
    return () => {
      plati = false;
    };
  }, [klucSady, menitelna, domcek]);
  const [svetla, setSvetla] = useState<SvetlaMiest | null>(null);
  useEffect(() => {
    if (!menitelna) return;
    let plati = true;
    subor(`${klucSady}/nabytok.json`).then((u) => fetch(u)).then((r) => r.json() as Promise<SvetlaMiest>).then((x) => plati && setSvetla(x), (e) => console.error(e));
    return () => {
      plati = false;
    };
  }, [klucSady, menitelna]);
  /** pre ktorý variant sú vo fotke vložené povrchy */
  const vlozene = useRef<{ variant: unknown; picked: unknown; kluc: string; domcek: boolean } | null>(null);
  const pokus = useRef(0);

  const naObraze = useRef(false);
  // vlastné kreslenie vypne automatické: scéna sa nikdy neukáže, stačia aktuálne polohy na klikanie
  useFrame(({ gl, scene: s, camera }) => {
    s.updateMatrixWorld();
    camera.updateMatrixWorld();
    if (import.meta.env.DEV && import.meta.env.VITE_FOTKY) gl.render(s, camera);
  }, 1);

  // po chôdzi (useFrame v ovládaní kamery), aby fotka sedela s kamerou v tom istom snímku
  useFrame(() => {
    const x = p.current;
    if (!x) return;
    const { camera, size, viewport } = get();
    const cam = camera as THREE.PerspectiveCamera;
    const ukaz = (k: Parameters<Prehliadac['kresli']>[0], susedia: Miesto[]) => x.kresli(k, cam, size.width, size.height, viewport.dpr, susedia);
    let vidno = false;
    if (sada && (miesta || domcek) && (vlozene.current?.variant !== variant || vlozene.current.picked !== picked || vlozene.current.kluc !== klucSady || vlozene.current.domcek !== domcek)) {
      if (presna) {
        x.nastavPomer(null);
        x.nastavPomerPrazdnej(null);
        vlozene.current = { variant, picked, kluc: klucSady, domcek };
      } else if (vzorky && plochy?.kluc === klucSady && plochy.domcek === domcek && performance.now() - pokus.current > 60) {
        // kým sa načíta vzorka nového dekoru, ostáva predošlý obraz
        pokus.current = performance.now();
        const n = scenaPomeru(get().scene, plochy.plochy);
        if (n) {
          x.nastavPomer(n);
          x.nastavPomerPrazdnej(n.zmenene ? scenaPomeru(get().scene, plochy.plochy, (o) => !!movable(kusObjektu(o) ?? '')) : null);
          vlozene.current = { variant, picked, kluc: klucSady, domcek };
        }
      }
    }
    const prestavane = Nabytok.zmeneny(zmeny, get().scene);
    const nabytok = (miesto: string) => x.nastavNabytok({ scena: get().scene, foteny: building, moj, zmeny, miesto, svetla: svetla ?? {} }, prestavane);
    if (sada && miesta && vlozene.current) {
      const m = miesta.find((q) => Math.hypot(q.x / 1000 - cam.position.x, -q.y / 1000 - cam.position.z, (EYE_HEIGHT + q.podlaha) / 1000 - cam.position.y) < 0.003);
      if (m) {
        nabytok(m.id);
        const susedia = miesta.filter((q) => m.susedia.includes(q.id) && !zaDverami(building, m, q));
        const k = x.priprav(klucSady, m.id, sada.pripona);
        vidno = ukaz(k, susedia);
        // najbližší susedia dopredu, aby ďalší krok bol okamžitý
        if (vidno) for (const s of susedia.slice(0, x.dopredu(k))) x.priprav(klucSady, s.id, sada.pripona);
      }
    } else if (sada && domcek && vlozene.current) {
      nabytok('domcek');
      const uhol = (cam.userData.uhol as number | undefined) ?? 0;
      const kruh = (n: number) => ((n % UHLY) + UHLY) % UHLY;
      const i = kruh(Math.round(uhol));
      if (uhol !== Math.round(uhol)) {
        // najbližšie snímky z oboch strán; ďalšie sa chystajú dopredu
        const od = Math.floor(uhol);
        const oporna = Math.floor(uhol / 6) * 6;
        const poradie = [...new Set([od, od + 1, od - 1, od + 2, od - 2, od + 3, oporna, oporna + 6])].sort((a, b) => Math.abs(a - uhol) - Math.abs(b - uhol));
        const snimky = poradie.map((n) => ({ uhol: n, k: x.pripravDomcek(klucSady, sada.pripona, kruh(n), uhly[kruh(n)]) }));
        vidno = x.kresliPohyb(snimky, uhol, get().scene, cam, size.width, size.height, viewport.dpr);
      }
      if (!vidno) {
        const k = x.pripravDomcek(klucSady, sada.pripona, i, uhly[i]);
        vidno = ukaz(k, ZIADNE);
        // najbližšie uhly dopredu, aby otáčanie nezaseklo
        if (vidno) {
          const priprav = (n: number) => x.pripravDomcek(klucSady, sada.pripona, kruh(n), uhly[kruh(n)]);
          const blizke = [0, 1, -1, 2, -2, 3, -3].map((o) => priprav(i + o));
          // až keď sú blízke hotové, oporné snímky okolo dokola
          const oporne = blizke.every((k) => k.ukaz) ? Array.from({ length: UHLY / 6 }, (_, n) => priprav(n * 6)) : [];
          x.chystajPohyb([...blizke, ...oporne], get().scene);
        }
      }
    }
    if (!vidno) x.skry();
    if (naObraze.current !== vidno) onVidno((naObraze.current = vidno));
    const uloz = vidno ? x.uloz : null;
    if (hlavny && useRealisticky.getState().uloz !== uloz) useRealisticky.setState({ uloz });
  });

  if (!miesta) return null;
  // klikacie plochy značiek (kreslí ich fotka)
  return (
    <>
      {miesta.map((m) => (
        <mesh
          key={m.id}
          position={[m.x / 1000, m.podlaha / 1000 + 0.02, -m.y / 1000]}
          rotation-x={-Math.PI / 2}
          onClick={(e) => {
            if (e.delta > 6 || e.intersections[0]?.object !== e.object) return;
            e.stopPropagation();
            useRealisticky.setState({ chod: m.id });
          }}
          onPointerOver={() => (document.body.style.cursor = 'pointer')}
          onPointerOut={() => (document.body.style.cursor = '')}
        >
          <circleGeometry args={[0.24, 24]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      ))}
    </>
  );
}
