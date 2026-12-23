import * as THREE from 'three';
import type { RootState, ThreeEvent } from '@react-three/fiber';
import { decorUid, isDecorId } from '../geometry/decor';
import { movable, posunKusu } from '../geometry/posun';
import { useApp } from '../store/useApp';
import { useDecor } from '../store/decor';
import type { Building } from '../types/model';
import { decorSpot } from './decorPlace';

/** o koľko px sa musí myš pohnúť, kým sa z kliku stane presun */
const PRAH = 6;
/** práve sa ťahá nábytok: pohľad sa neotáča */
export const tahanie: { bezi: boolean; /** terajší byt */ byt: Building | null } = { bezi: false, byt: null };

/** dá sa kus chytiť myšou v obraze; koberec až po vybratí, inak by sa posúval pri rozhliadaní */
export const chytitelny = (id: string) => !!movable(id) && (id !== 'n-koberec' || useApp.getState().selected?.id === id);

/** Začne presun kusu pod myšou; bez posunu ostáva obyčajným klikom. */
export function zacniTahat(e: ThreeEvent<PointerEvent>, id: string, get: () => RootState): void {
  if (e.nativeEvent.button !== 0 || e.nativeEvent.shiftKey || !chytitelny(id)) return;
  const posun = tahanie.byt && posunKusu(id, tahanie.byt);
  if (!posun) return;
  const { camera, gl, controls, scene } = get();
  const doplnok = isDecorId(id) ? useDecor.getState().items.find((d) => d.uid === decorUid(id)) : undefined;
  // vec ide po vodorovnej rovine v tej výške, v akej ju myš chytila
  const rovina = new THREE.Plane(new THREE.Vector3(0, 1, 0), -e.point.y);
  const start = e.point.clone();
  const otacanie = controls as unknown as { enabled: boolean } | null;
  if (otacanie) otacanie.enabled = false;
  tahanie.bezi = true;
  const el = gl.domElement, luc = new THREE.Raycaster(), ndc = new THREE.Vector2(), p = new THREE.Vector3();
  const { clientX: sx, clientY: sy } = e.nativeEvent;
  let aktivne = false, cakajuca: PointerEvent | null = null, snimok = 0;
  const posunut = () => {
    snimok = 0;
    const ev = cakajuca;
    if (!ev) return;
    cakajuca = null;
    const r = el.getBoundingClientRect();
    ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    luc.setFromCamera(ndc, camera);
    if (doplnok) {
      // doplnok ide po plochách pod myšou: z podlahy na stôl, linku či policu, obraz po stene
      const zasahy = luc.intersectObjects(scene.children, true).filter((h) => (h.object as THREE.Mesh).isMesh && h.object.visible);
      const miesto = decorSpot(doplnok.type, zasahy, id);
      if (miesto) useDecor.getState().update(doplnok.uid, miesto);
      return;
    }
    // k obzoru lúč rovinu nepretne alebo ju pretne ďaleko za bytom
    if (luc.ray.intersectPlane(rovina, p) && p.distanceTo(camera.position) < 25) posun((p.x - start.x) * 1000, -(p.z - start.z) * 1000);
  };
  const move = (ev: PointerEvent) => {
    if (!aktivne) {
      if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < PRAH) return;
      aktivne = true;
      el.style.cursor = 'grabbing';
    }
    cakajuca = ev;
    snimok ||= requestAnimationFrame(posunut);
  };
  const up = () => {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    window.removeEventListener('pointercancel', up);
    if (snimok) cancelAnimationFrame(snimok);
    if (aktivne) posunut();
    if (otacanie) otacanie.enabled = true;
    tahanie.bezi = false;
    el.style.cursor = '';
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);
}
