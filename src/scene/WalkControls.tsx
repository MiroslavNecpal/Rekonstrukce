import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import type * as THREE from 'three';
import { useWalkView } from '../store/walkView';
import type { Building, Point } from '../types/model';
import { EYE_HEIGHT, moveWithCollision, obstacles, roomAt, roomViewpoint } from '../geometry/walk';
import { useApp } from '../store/useApp';

const MM = 1 / 1000;
/** rýchlosť chôdze mm/s (Shift = rýchlejšie) */
const SPEED = 1400;
const TURN_SPEED = 1.6; // rad/s pre šípky doľava/doprava
const DRAG_SENSITIVITY = 0.0045; // rad/px
const MAX_PITCH = 1.2;
/** panáčik: kamera ide za ním (mm) – vzdialenosť a výška; pri stene sa priblíži */
const FOLLOW_DIST = 2300;
const FOLLOW_HEIGHT = 2000;
const AVATAR_HEIGHT = 1750;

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
 * steny zastavia pohyb (dvere sú priechodné).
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
  const pressed = useRef(new Set<string>());
  const tapped = useRef(new Set<string>());
  const avatar = useWalkView((s) => s.avatar);
  const figure = useRef<THREE.Group>(null);
  const stride = useRef(0);
  const camDist = useRef(FOLLOW_DIST);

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
      const step = Math.max(-400, Math.min(400, -e.deltaY * 2));
      const h = heading.current;
      pos.current = moveWithCollision(pos.current, Math.cos(h) * step, Math.sin(h) * step, obs);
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
    if (moving) {
      const len = Math.hypot(fwd, side);
      const dist = SPEED * (k.has('Shift') ? 2.2 : 1) * step;
      const h = heading.current;
      // heading: 0 = +X v pôdoryse; vľavo = +90°
      const dx = ((Math.cos(h) * fwd + Math.cos(h + Math.PI / 2) * side) / len) * dist;
      const dy = ((Math.sin(h) * fwd + Math.sin(h + Math.PI / 2) * side) / len) * dist;
      pos.current = moveWithCollision(pos.current, dx, dy, obs);
    }

    const p = pos.current;
    const h = heading.current;
    const pt = pitch.current;
    const floor = roomAt(p, rooms)?.floorLevel ?? 0; // balkón +170
    if (avatar && figure.current) {
      // panáčik stojí na mieste chodca a hľadí smerom chôdze; pri chôdzi sa jemne hojdá
      stride.current = moving ? stride.current + dt * 9 : stride.current * 0.85;
      const g = figure.current;
      g.position.set(p.x * MM, floor * MM + Math.abs(Math.sin(stride.current)) * 0.025, -p.y * MM);
      g.rotation.set(0, h, 0);
      const legs = g.children.filter((c) => c.userData.leg);
      legs.forEach((leg, i) => (leg.rotation.z = Math.sin(stride.current) * 0.45 * (i ? -1 : 1)));
      // kamera za chrbtom; stena medzi nimi ju pritiahne bližšie (kolízia ako pri chôdzi)
      const back = moveWithCollision(p, -Math.cos(h) * FOLLOW_DIST, -Math.sin(h) * FOLLOW_DIST, obs);
      // v úzkom priestore (chodba) sa kamera nesmie dostať za stenu: ostane pred ňou, bližšie a vyššie,
      // takže pohľad ide cez rameno; úplne pri stene panáčik zmizne a pohľad je skoro očami
      const want = Math.max(250, Math.hypot(back.x - p.x, back.y - p.y));
      camDist.current = want < camDist.current ? want : camDist.current + (want - camDist.current) * Math.min(1, dt * 4);
      const d = camDist.current;
      const t = Math.min(1, d / FOLLOW_DIST);
      // blízko (chodba) je panáčik priesvitný, aby nezakrýval výhľad
      const opacity = Math.max(0.2, Math.min(1, (d - 300) / 1100));
      g.visible = d > 300;
      g.traverse((o) => {
        const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
        if (!m) return;
        m.transparent = opacity < 1;
        m.opacity = opacity;
        m.depthWrite = opacity === 1;
      });
      const lift = 1850 + (FOLLOW_HEIGHT - 1850) * t - pt * 900; // ťahanie hore/dole = kamera vyššie/nižšie
      camera.position.set((p.x - Math.cos(h) * d) * MM, (lift + floor) * MM, -(p.y - Math.sin(h) * d) * MM);
      // pohľad mieri pred panáčika; čím bližšie kamera, tým viac dopredu (ako očami)
      const ahead = 1500 + (1 - t) * 1500;
      const aimZ = AVATAR_HEIGHT * (0.7 + (1 - t) * 0.25) + Math.sin(pt) * 1500;
      camera.lookAt((p.x + Math.cos(h) * ahead) * MM, (aimZ + floor) * MM, -(p.y + Math.sin(h) * ahead) * MM);
    } else {
      camera.position.set(p.x * MM, (EYE_HEIGHT + floor) * MM, -p.y * MM);
      camera.lookAt(
        camera.position.x + Math.cos(h) * Math.cos(pt),
        camera.position.y + Math.sin(pt),
        camera.position.z - Math.sin(h) * Math.cos(pt),
      );
    }
    setCurrentRoom(roomAt(p, rooms)?.id ?? null);
  });

  if (!avatar) return null;
  // jednoduchá postavička v metroch: nohy, telo, hlava a nos, ktorý ukazuje smer (+X = dopredu)
  const H = AVATAR_HEIGHT * MM;
  return (
    <group ref={figure}>
      {[-0.09, 0.09].map((z) => (
        <group key={z} position={[0, H * 0.5, z]} userData={{ leg: true }}>
          <mesh position={[0, -H * 0.25, 0]} castShadow>
            <capsuleGeometry args={[0.065, H * 0.4, 4, 12]} />
            <meshStandardMaterial color="#3d3f2a" />
          </mesh>
        </group>
      ))}
      <mesh position={[0, H * 0.68, 0]} castShadow>
        <capsuleGeometry args={[0.17, H * 0.22, 6, 16]} />
        <meshStandardMaterial color="#7b3fa8" />
      </mesh>
      <mesh position={[0, H * 0.92, 0]} castShadow>
        <sphereGeometry args={[0.12, 20, 16]} />
        <meshStandardMaterial color="#e9c9a8" />
      </mesh>
      <mesh position={[0.12, H * 0.92, 0]}>
        <sphereGeometry args={[0.03, 10, 8]} />
        <meshStandardMaterial color="#d9a882" />
      </mesh>
    </group>
  );
}
