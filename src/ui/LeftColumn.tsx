import { useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { useApp } from '../store/useApp';
import { usePanelCorner, type Corner } from '../store/panelCorner';

const LABEL: Record<Corner, string> = { tl: 'vľavo hore', tr: 'vpravo hore', bl: 'vľavo dole', br: 'vpravo dole' };

/** o koľko px sa musí myš pohnúť, kým sa z kliku stane ťahanie */
const THRESHOLD = 5;
/** ovládacie prvky v paneloch, za ktoré sa stĺpec neťahá (výber, posuvník, text…) */
const NO_DRAG = 'input, textarea, select, [contenteditable], .p-dropdown, .p-slider, .p-inputnumber, .p-selectbutton, [role="slider"], [role="listbox"]';

/**
 * Stĺpec panelov (Miestnosti, Povrchy, …), ktorý sa dá chytiť kdekoľvek a potiahnuť do ktoréhokoľvek
 * rohu plochy; po pustení sa prichytí k najbližšiemu rohu. Krátky klik ostáva klikom (otvorí panel).
 * Klávesnicou: šípky na úchyte presunú stĺpec o roh.
 */
export function LeftColumn({ children }: { children: ReactNode }) {
  const corner = usePanelCorner((s) => s.corner);
  const setCorner = usePanelCorner((s) => s.setCorner);
  const open = useApp((s) => s.leftPanel !== null);
  const ref = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);
  const suppressClick = useRef(false);

  // po stlačení sa pohyb sleduje na celom okne – rýchly ťah myšou opustí stĺpec skôr, než sa ťahanie začne
  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || (e.target as Element).closest(NO_DRAG)) return;
    const col = ref.current;
    if (!col) return;
    const start = { x: e.clientX, y: e.clientY };
    let active = false;
    const move = (ev: globalThis.PointerEvent) => {
      if (ev.pointerId !== e.pointerId) return;
      const dx = ev.clientX - start.x;
      const dy = ev.clientY - start.y;
      if (!active) {
        if (Math.hypot(dx, dy) < THRESHOLD) return;
        active = true;
        setDragging(true);
      }
      ev.preventDefault();
      col.style.transform = `translate(${dx}px, ${dy}px)`;
    };
    const up = (ev: globalThis.PointerEvent) => {
      if (ev.pointerId !== e.pointerId) return;
      window.removeEventListener('pointermove', move, true);
      window.removeEventListener('pointerup', up, true);
      window.removeEventListener('pointercancel', up, true);
      if (!active) return;
      // ťahanie nesmie dôjsť ani do 3D scény (otočenie pohľadu), ani otvoriť panel klikom
      ev.stopPropagation();
      setDragging(false);
      col.style.transform = '';
      suppressClick.current = true;
      setTimeout(() => { suppressClick.current = false; }, 0);
      const stage = col.parentElement?.getBoundingClientRect();
      if (!stage || ev.type === 'pointercancel') return;
      // roh podľa toho, kde na ploche skončila myš (štvrtina plochy = roh)
      const cx = ev.clientX - stage.left;
      const cy = ev.clientY - stage.top;
      setCorner(`${cy < stage.height / 2 ? 't' : 'b'}${cx < stage.width / 2 ? 'l' : 'r'}` as Corner);
    };
    window.addEventListener('pointermove', move, true);
    window.addEventListener('pointerup', up, true);
    window.addEventListener('pointercancel', up, true);
  };
  const onKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    const v = { ArrowUp: 't', ArrowDown: 'b' }[e.key];
    const h = { ArrowLeft: 'l', ArrowRight: 'r' }[e.key];
    if (!v && !h) return;
    e.preventDefault();
    setCorner(`${v ?? corner[0]}${h ?? corner[1]}` as Corner);
  };

  return (
    <div
      ref={ref}
      className={`left-col left-col--${corner}${open ? ' left-col--open' : ''}${dragging ? ' left-col--dragging' : ''}`}
      onPointerDown={onDown}
      onClickCapture={(e) => {
        if (!suppressClick.current) return;
        e.stopPropagation();
        e.preventDefault();
      }}
    >
      <button
        type="button"
        className="left-col__grip"
        aria-label={`Presunúť panely (teraz ${LABEL[corner]}); šípkami do iného rohu`}
        title="Potiahni panely do iného rohu"
        onKeyDown={onKey}
      >
        <span className="pi pi-ellipsis-h" aria-hidden="true" />
      </button>
      {children}
    </div>
  );
}
