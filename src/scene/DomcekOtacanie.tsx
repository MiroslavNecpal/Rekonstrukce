import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import type * as THREE from 'three';
import { domcekUhol, UHLY } from './domcekKamera';

const KROK = (2 * Math.PI) / UHLY;
/** otočenie na bod ťahania (rad/px) */
const CITLIVOST = 0.005;
const NAJVIAC = 4;
/** ako rýchlo sa po pustení dotočí na najbližšiu snímku (1/s) */
const DOTOCENIE = 9;
/** v užšom okne sa zorný uhol rozšíri, aby sa byt zmestil do šírky */
const NAJMENSI_POMER = 1.35;

/**
 * Ovládanie domčeka nad realistickými snímkami: ťahanie otáča po snímkach, koliesko približuje
 * k miestu pod kurzorom, pravé tlačidlo alebo Shift posúva priblížený výrez. Kamera stojí vždy
 * presne tam, odkiaľ sa fotilo, takže klikanie na veci sedí.
 */
export function DomcekOtacanie({ center }: { center: [number, number, number] }) {
  const get = useThree((s) => s.get);
  const uhly = useMemo(() => Array.from({ length: UHLY }, (_, i) => domcekUhol(center, i)), [center]);
  const uhol = useRef(0);
  /** priblíženie a ľavý horný roh výrezu (podiel šírky a výšky) */
  const vyrez = useRef({ z: 1, x: 0, y: 0 });
  const ovladac = useRef({ enabled: true });
  const taha = useRef(false);

  useEffect(() => {
    const { gl, set, controls, setEvents } = get();
    const el = gl.domElement;
    const v = vyrez.current;
    const o = ovladac.current;
    // presúvanie nábytku si otáčanie vypína cez `controls`
    set({ controls: o as unknown as THREE.EventDispatcher });
    const drz = (n: number) => Math.max(0, Math.min(1 - 1 / v.z, n));
    let last: { x: number; y: number; posun: boolean } | null = null;
    let od = { x: 0, y: 0 };
    const down = (e: PointerEvent) => {
      if (e.button > 2) return;
      last = { x: e.clientX, y: e.clientY, posun: e.button !== 0 || e.shiftKey };
      taha.current = true;
      od = { x: e.clientX, y: e.clientY };
    };
    const move = (e: PointerEvent) => {
      if (!last || !o.enabled) return;
      const [dx, dy] = [e.clientX - last.x, e.clientY - last.y];
      // pri otáčaní sa nehľadá, na čo ukazuje myš (hľadanie v celom byte brzdí obraz)
      if (Math.hypot(e.clientX - od.x, e.clientY - od.y) > 6) setEvents({ enabled: false });
      last = { ...last, x: e.clientX, y: e.clientY };
      if (last.posun) {
        v.x = drz(v.x - dx / el.clientWidth / v.z);
        v.y = drz(v.y - dy / el.clientHeight / v.z);
      } else uhol.current -= dx * CITLIVOST;
    };
    const up = () => {
      last = null;
      taha.current = false;
      setTimeout(() => setEvents({ enabled: true }));
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      const [mx, my] = [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
      const z = Math.max(1, Math.min(NAJVIAC, v.z * Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * 0.006)));
      const [px, py] = [v.x + mx / v.z, v.y + my / v.z];
      v.z = z;
      v.x = drz(px - mx / z);
      v.y = drz(py - my / z);
    };
    const menu = (e: Event) => e.preventDefault();
    const klaves = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest?.('input, textarea, button, [role="combobox"]')) return;
      if (e.key === 'ArrowLeft') uhol.current -= KROK;
      if (e.key === 'ArrowRight') uhol.current += KROK;
    };
    el.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    el.addEventListener('wheel', wheel, { passive: false });
    el.addEventListener('contextmenu', menu);
    window.addEventListener('keydown', klaves);
    return () => {
      el.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      el.removeEventListener('wheel', wheel);
      el.removeEventListener('contextmenu', menu);
      window.removeEventListener('keydown', klaves);
      (get().camera as THREE.PerspectiveCamera).clearViewOffset();
      set({ controls: controls ?? null });
      setEvents({ enabled: true });
    };
  }, [get]);

  useFrame((_, dt) => {
    const { camera, size } = get();
    const cam = camera as THREE.PerspectiveCamera;
    const ciel = Math.round(uhol.current / KROK) * KROK;
    if (!taha.current) uhol.current = Math.abs(ciel - uhol.current) < 0.0004 ? ciel : uhol.current + (ciel - uhol.current) * Math.min(1, dt * DOTOCENIE);
    const poradie = uhol.current / KROK;
    // na snímke presne jej kamera, medzi snímkami plynulo okolo bytu
    const u = uhol.current === ciel ? uhly[((Math.round(poradie) % UHLY) + UHLY) % UHLY] : domcekUhol(center, poradie);
    cam.userData.uhol = uhol.current === ciel ? Math.round(poradie) : poradie;
    const { z, x, y } = vyrez.current;
    cam.position.copy(u.position);
    cam.quaternion.copy(u.quaternion);
    const pomer = size.width / size.height;
    cam.fov = pomer >= NAJMENSI_POMER ? u.fov : (360 / Math.PI) * Math.atan((Math.tan((u.fov * Math.PI) / 360) * NAJMENSI_POMER) / pomer);
    cam.setViewOffset(size.width, size.height, x * size.width, y * size.height, size.width / z, size.height / z);
  });
  return null;
}
