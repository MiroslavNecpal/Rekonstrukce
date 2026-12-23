import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import type * as THREE from 'three';
import type { Building, Point, Room } from '../types/model';
import { EYE_HEIGHT, obstacles, pointInPolygon, roomAt, roomViewpoint } from '../geometry/walk';
import { useApp } from '../store/useApp';
import { useRealisticky } from '../store/realisticky';
import { tahanie } from './tahanie';
import { dalsieMiesto, najblizsie } from './fotky/miesta';

const MM = 1 / 1000;
const TURN_SPEED = 1.6; // rad/s pre šípky doľava/doprava
const DRAG_SENSITIVITY = 0.0045; // rad/px
const MAX_PITCH = 1.2;

const KEYS = {
  forward: ['KeyW', 'ArrowUp'],
  back: ['KeyS', 'ArrowDown'],
  left: ['KeyA'],
  right: ['KeyD'],
  turnLeft: ['ArrowLeft', 'KeyQ'],
  turnRight: ['ArrowRight', 'KeyE'],
};

/**
 * Prechádzka očami: ťahanie myšou/prstom = rozhliadanie, WASD alebo šípky = chôdza,
 * kráča sa po miestach, z ktorých sú realistické fotky.
 */
export function WalkControls({ building }: { building: Building }) {
  // kamera a plátno cez get(): sú to three.js objekty, ktoré sa menia mimo Reactu
  const get = useThree((s) => s.get);
  const viewState = useApp((s) => s.viewState);
  const walkTarget = useApp((s) => s.walkTarget);
  const setCurrentRoom = useApp((s) => s.setCurrentRoom);

  const obs = useMemo(() => obstacles(building, viewState), [building, viewState]);
  // miestnosti sa so zmenou nábytku (napr. gauča) nemenia – skok do miestnosti sa nesmie opakovať
  const roomList = building.rooms;
  const rooms = useMemo(() => roomList.filter((r) => r.states.includes(viewState)), [roomList, viewState]);
  const obsRef = useRef(obs);
  useEffect(() => {
    obsRef.current = obs;
  }, [obs]);

  const pos = useRef<Point>({ x: 0, y: 0 });
  const heading = useRef(0);
  const pitch = useRef(-0.05);
  /** krok kolieskom medzi miestami s fotkou: 1 dopredu, −1 dozadu */
  const koliesko = useRef(0);
  const poslednyKrok = useRef(0);
  const pressed = useRef(new Set<string>());
  const tapped = useRef(new Set<string>());

  // skok do miestnosti (pri vstupe do režimu aj pri výbere v paneli)
  useEffect(() => {
    const room = rooms.find((r) => r.id === walkTarget?.roomId) ?? rooms.find((r) => r.id === 'r-obyvacka') ?? rooms[0];
    if (!room) return;
    const vp = roomViewpoint(room, obsRef.current);
    pos.current = vp.position;
    heading.current = vp.heading;
    pitch.current = -0.05;
  }, [walkTarget, rooms]);

  useEffect(() => {
    const camera = get().camera as THREE.PerspectiveCamera;
    camera.fov = 68;
    camera.near = 0.05;
    camera.updateProjectionMatrix();
  }, [get]);

  // klávesnica
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest?.('input, textarea, [role="combobox"]')) return;
      const all = Object.values(KEYS).flat();
      if (all.includes(e.code)) e.preventDefault();
      pressed.current.add(e.code);
      if (!e.repeat) tapped.current.add(e.code); // krátke ťuknutie = aspoň malý krok
      if (e.shiftKey) pressed.current.add('Shift');
    };
    const up = (e: KeyboardEvent) => {
      pressed.current.delete(e.code);
      if (!e.shiftKey) pressed.current.delete('Shift');
    };
    const blur = () => pressed.current.clear();
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
    };
  }, []);

  // ťahanie = rozhliadanie (funguje aj na touchpade a dotykom)
  useEffect(() => {
    const el = get().gl.domElement;
    let last: { x: number; y: number } | null = null;
    const onDown = (e: PointerEvent) => {
      last = { x: e.clientX, y: e.clientY };
      el.setPointerCapture(e.pointerId);
      el.style.cursor = 'grabbing';
    };
    const onMove = (e: PointerEvent) => {
      if (!last) return;
      if (tahanie.bezi) {
        last = { x: e.clientX, y: e.clientY };
        return;
      }
      heading.current += (e.clientX - last.x) * DRAG_SENSITIVITY;
      pitch.current = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, pitch.current + (e.clientY - last.y) * DRAG_SENSITIVITY));
      last = { x: e.clientX, y: e.clientY };
    };
    const onUp = (e: PointerEvent) => {
      last = null;
      if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
      el.style.cursor = 'grab';
    };
    // koliesko = krok dopredu/dozadu
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (Math.abs(e.deltaY) > 8) koliesko.current = -Math.sign(e.deltaY);
    };
    el.style.cursor = 'grab';
    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onUp);
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      el.style.cursor = '';
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerup', onUp);
      el.removeEventListener('pointercancel', onUp);
      el.removeEventListener('wheel', onWheel);
    };
  }, [get, obs]);

  useFrame(({ camera }, dt) => {
    // stlačené klávesy + tie, ktoré boli od minulého snímku len ťuknuté (pustené skôr, než sa vykreslil)
    const k = new Set([...pressed.current, ...tapped.current]);
    const onlyTap = [...tapped.current].some((c) => !pressed.current.has(c));
    tapped.current.clear();
    const has = (list: string[]) => list.some((c) => k.has(c));
    const step = onlyTap ? 0.12 : Math.min(dt, 0.05);

    if (has(KEYS.turnLeft)) heading.current += TURN_SPEED * step;
    if (has(KEYS.turnRight)) heading.current -= TURN_SPEED * step;

    let fwd = 0;
    let side = 0;
    if (has(KEYS.forward)) fwd += 1;
    if (has(KEYS.back)) fwd -= 1;
    if (has(KEYS.left)) side += 1;
    if (has(KEYS.right)) side -= 1;
    const moving = !!(fwd || side);
    const { miesta, chod } = useRealisticky.getState();
    const maFotky = (r: Room) => !!miesta?.some((m) => pointInPolygon(m, r.outline));
    const tuIzba = miesta?.length ? roomAt(pos.current, rooms) : undefined;
    if (miesta?.length) {
      // kráča sa iba po miestach, z ktorých je fotka (klik na značku, klávesy, koliesko)
      const vIzbe = tuIzba && maFotky(tuIzba) ? miesta.filter((m) => pointInPolygon(m, tuIzba.outline)) : miesta;
      let tu = najblizsie(vIzbe, pos.current);
      const teraz = performance.now();
      if (chod) {
        tu = miesta.find((m) => m.id === chod) ?? tu;
        useRealisticky.setState({ chod: null });
      } else if ((moving || koliesko.current) && teraz - poslednyKrok.current > 420) {
        const smer = heading.current + (moving ? Math.atan2(side, fwd) : koliesko.current < 0 ? Math.PI : 0);
        tu = dalsieMiesto(miesta, tu, smer) ?? tu;
        poslednyKrok.current = teraz;
      }
      koliesko.current = 0;
      pos.current = { x: tu.x, y: tu.y };
    }

    const p = pos.current;
    const h = heading.current;
    const pt = pitch.current;
    const floor = roomAt(p, rooms)?.floorLevel ?? 0; // balkón +170
      camera.position.set(p.x * MM, (EYE_HEIGHT + floor) * MM, -p.y * MM);
      camera.lookAt(
        camera.position.x + Math.cos(h) * Math.cos(pt),
        camera.position.y + Math.sin(pt),
        camera.position.z - Math.sin(h) * Math.cos(pt),
      );
    setCurrentRoom(roomAt(p, rooms)?.id ?? null);
  });

  return null;
}
