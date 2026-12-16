import * as THREE from 'three';
import type { RootState, ThreeEvent } from '@react-three/fiber';
import { useApp } from '../store/useApp';
import { isDiningId } from '../../data/building/zariadenie-nove';
import { tableFits } from '../geometry/dining';
import { rugInRoom, sofaClashes } from '../geometry/sofa';
import { pointInPolygon } from '../geometry/walk';
import { decorUid, isDecorId } from '../geometry/decor';
import { useDecor } from '../store/decor';
import { decorSpot } from './decorPlace';
import type { Building } from '../types/model';

const MM = 1 / 1000;
/** o koľko px sa musí myš pohnúť, kým sa z kliku stane presun */
const THRESHOLD = 6;
/** krok presunu (mm) */
const STEP = 10;

/** Ktoré kusy sa dajú v 3D presúvať ťahaním: jedálenský stôl so stoličkami, gauč (s kobercom a stolíkom), konferenčný stolík a podsedák. */
export function movable(id: string): 'dining' | 'sofa' | 'rug' | 'coffee' | 'ottoman' | 'decor' | null {
  if (isDiningId(id)) return 'dining';
  if (isDecorId(id)) return 'decor';
  if (id === 'n-sedacka') return 'sofa';
  if (id === 'n-koberec') return 'rug';
  if (id === 'n-konferencny-stolik') return 'coffee';
  if (id === 'n-podsedak') return 'ottoman';
  return null;
}

/**
 * Presun kusu ťahaním po podlahe (pohľad domček). Stlačenie na kuse vypne otáčanie pohľadu,
 * po posune o pár px kus ide za myšou (krok 10 mm); poloha, ktorá by vyšla do steny, sa preskočí.
 * Vráti, či sa presun spustil (inak je to obyčajný klik).
 */
/**
 * Ťahanie po podlahe: stlačenie vypne otáčanie pohľadu, po posune o pár px volá `onMove`
 * s bodom pod myšou v mm (a so začiatočným bodom). Vráti false, ak stlačenie nemieri na podlahu.
 */
export function dragOnFloor(
  e: ThreeEvent<PointerEvent>,
  get: () => RootState,
  onMove: (p: { x: number; y: number }, start: { x: number; y: number }) => void,
  threshold = THRESHOLD,
  /** výška roviny ťahania (mm) – predvolene podlaha; doplnok na linke sa ťahá v jej výške */
  planeZ = 0,
): boolean {
  if (e.nativeEvent.button !== 0) return false;
  const floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), -planeZ * MM);
  const hit = e.ray.intersectPlane(floor, new THREE.Vector3());
  if (!hit) return false;
  const start = { x: hit.x / MM, y: -hit.z / MM };
  const { camera, gl, controls } = get();
  const orbit = controls as unknown as { enabled: boolean } | null;
  if (orbit) orbit.enabled = false;
  const el = gl.domElement;
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const pt = new THREE.Vector3();
  const sx = e.nativeEvent.clientX;
  const sy = e.nativeEvent.clientY;
  let active = false;
  const move = (ev: PointerEvent) => {
    if (!active) {
      if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < threshold) return;
      active = true;
      el.style.cursor = 'grabbing';
    }
    const r = el.getBoundingClientRect();
    ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    if (ray.ray.intersectPlane(floor, pt)) onMove({ x: pt.x / MM, y: -pt.z / MM }, start);
  };
  const up = () => {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    window.removeEventListener('pointercancel', up);
    if (orbit) orbit.enabled = true;
    el.style.cursor = '';
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);
  return true;
}

/**
 * Presun kusu ťahaním po podlahe (pohľad domček): kus ide za myšou (krok 10 mm);
 * poloha, ktorá by vyšla do steny, sa preskočí. Vráti, či sa presun spustil (inak je to obyčajný klik).
 */
export function startMove(e: ThreeEvent<PointerEvent>, id: string, get: () => RootState, building: Building): boolean {
  const kind = movable(id);
  if (!kind) return false;
  if (kind === 'decor') return dragDecor(e, id, get);
  const app = useApp.getState();
  const base =
    kind === 'dining' ? { x: app.dining.cx, y: app.dining.cy } : kind === 'sofa' ? { x: app.sofa.sofaDX, y: app.sofa.sofaDY } : kind === 'rug' ? { x: app.sofa.rugDX, y: app.sofa.rugDY } : kind === 'coffee' ? { x: app.sofa.coffeeDX, y: app.sofa.coffeeDY } : { x: app.sofa.ottomanDX, y: app.sofa.ottomanDY };
  // miestnosť, v ktorej stôl stojí na začiatku – z nej nesmie vyjsť
  const diningRoom = building.rooms.find((r) => r.states.includes('new') && pointInPolygon({ x: app.dining.cx, y: app.dining.cy }, r.outline))?.id;
  return dragOnFloor(e, get, (p, start) => {
    const x = base.x + Math.round((p.x - start.x) / STEP) * STEP;
    const y = base.y + Math.round((p.y - start.y) / STEP) * STEP;
    const s = useApp.getState();
    if (kind === 'dining') {
      if (!diningRoom || tableFits(building, { ...s.dining, cx: x, cy: y }, diningRoom)) s.setDining({ cx: x, cy: y });
      return;
    }
    if (kind === 'rug') {
      if (rugInRoom(building, { ...s.sofa, rugDX: x, rugDY: y })) s.setSofa({ rugDX: x, rugDY: y });
      return;
    }
    const patch = kind === 'sofa' ? { sofaDX: x, sofaDY: y } : kind === 'coffee' ? { coffeeDX: x, coffeeDY: y } : { ottomanDX: x, ottomanDY: y };
    if (!sofaClashes(building, { ...s.sofa, ...patch }).includes('stena')) s.setSofa(patch);
  });
}

/**
 * Ťahanie doplnku: ide po plochách pod myšou – vec z podlahy na linku, stôl či policu,
 * obraz po stene (aj na inú stenu). Lúč prechádza samotným ťahaným doplnkom.
 */
function dragDecor(e: ThreeEvent<PointerEvent>, id: string, get: () => RootState): boolean {
  if (e.nativeEvent.button !== 0) return false;
  const d = useDecor.getState().items.find((x) => x.uid === decorUid(id));
  if (!d) return false;
  const { camera, gl, controls, scene } = get();
  const orbit = controls as unknown as { enabled: boolean } | null;
  if (orbit) orbit.enabled = false;
  const el = gl.domElement;
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const sx = e.nativeEvent.clientX;
  const sy = e.nativeEvent.clientY;
  let active = false;
  const move = (ev: PointerEvent) => {
    if (!active) {
      if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < THRESHOLD) return;
      active = true;
      el.style.cursor = 'grabbing';
    }
    const r = el.getBoundingClientRect();
    ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObjects(scene.children, true).filter((h) => (h.object as THREE.Mesh).isMesh && h.object.visible);
    const spot = decorSpot(d.type, hits, id);
    if (spot) useDecor.getState().update(d.uid, spot);
  };
  const up = () => {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    window.removeEventListener('pointercancel', up);
    if (orbit) orbit.enabled = true;
    el.style.cursor = '';
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);
  return true;
}
