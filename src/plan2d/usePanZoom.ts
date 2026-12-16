import { useCallback, useEffect, useRef, useState } from 'react';

export type ViewBox = { x: number; y: number; w: number; h: number };

/** najväčšie priblíženie voči celému pôdorysu */
const MAX_ZOOM = 8;
/** od koľkých px pohybu sa ťuknutie berie ako posun (inak ostáva klik na dvere) */
const DRAG_THRESHOLD = 5;

/**
 * Priblíženie a posun SVG pôdorysu: koliesko, ťahanie myšou, dvoma prstami štipnutie a posun.
 * Pracuje priamo s viewBoxom, takže čiary a texty ostávajú ostré.
 */
export function usePanZoom(full: ViewBox) {
  const [vb, setVb] = useState<ViewBox>(full);
  const svgRef = useRef<SVGSVGElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const dragging = useRef(false);
  const start = useRef<{ x: number; y: number } | null>(null);

  const clamp = useCallback(
    (v: ViewBox): ViewBox => {
      const w = Math.min(full.w, Math.max(full.w / MAX_ZOOM, v.w));
      const h = (w / v.w) * v.h;
      // stred zobrazenia nesmie odísť mimo pôdorysu
      const cx = Math.min(full.x + full.w, Math.max(full.x, v.x + v.w / 2));
      const cy = Math.min(full.y + full.h, Math.max(full.y, v.y + v.h / 2));
      return { x: cx - w / 2, y: cy - h / 2, w, h };
    },
    [full],
  );

  /** prepočet bodu obrazovky na súradnice SVG */
  const toSvg = (cx: number, cy: number) => {
    const svg = svgRef.current;
    const m = svg?.getScreenCTM();
    if (!svg || !m) return { x: 0, y: 0 };
    const p = new DOMPoint(cx, cy).matrixTransform(m.inverse());
    return { x: p.x, y: p.y };
  };
  /** koľko jednotiek SVG pripadá na 1 px */
  const unitsPerPx = () => 1 / (svgRef.current?.getScreenCTM()?.a ?? 1);

  const zoomAt = useCallback(
    (f: number, at?: { x: number; y: number }) =>
      setVb((v) => {
        const p = at ?? { x: v.x + v.w / 2, y: v.y + v.h / 2 };
        return clamp({ x: p.x - (p.x - v.x) / f, y: p.y - (p.y - v.y) / f, w: v.w / f, h: v.h / f });
      }),
    [clamp],
  );

  // koliesko musí byť pasívne false, aby sa nescrollovala stránka
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      zoomAt(Math.exp(-e.deltaY * 0.0015), toSvg(e.clientX, e.clientY));
    };
    svg.addEventListener('wheel', onWheel, { passive: false });
    return () => svg.removeEventListener('wheel', onWheel);
  }, [zoomAt]);

  const onPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 1) {
      start.current = { x: e.clientX, y: e.clientY };
      dragging.current = false;
    }
  };

  const onPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    const all = [...pointers.current.entries()];
    if (all.length === 2) {
      // štipnutie: pomer vzdialeností prstov + posun ich stredu
      const other = all.find(([id]) => id !== e.pointerId)![1];
      const d0 = Math.hypot(prev.x - other.x, prev.y - other.y);
      const d1 = Math.hypot(e.clientX - other.x, e.clientY - other.y);
      const mid = toSvg((e.clientX + other.x) / 2, (e.clientY + other.y) / 2);
      const u = unitsPerPx();
      const dx = ((e.clientX - prev.x) / 2) * u;
      const dy = ((e.clientY - prev.y) / 2) * u;
      dragging.current = true;
      if (d0 > 0) {
        const f = d1 / d0;
        setVb((v) =>
          clamp({ x: mid.x - (mid.x - v.x) / f - dx, y: mid.y - (mid.y - v.y) / f - dy, w: v.w / f, h: v.h / f }),
        );
      }
    } else if (all.length === 1 && start.current) {
      if (!dragging.current && Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) < DRAG_THRESHOLD) return;
      if (!dragging.current) {
        dragging.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
      }
      const u = unitsPerPx();
      const dx = (e.clientX - prev.x) * u;
      const dy = (e.clientY - prev.y) * u;
      setVb((v) => clamp({ ...v, x: v.x - dx, y: v.y - dy }));
    }
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };

  const onPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size === 0) start.current = null;
  };

  /** po posune nespustiť klik (napr. na dvere) */
  const onClickCapture = (e: React.MouseEvent) => {
    if (dragging.current) {
      e.stopPropagation();
      dragging.current = false;
    }
  };

  return {
    svgRef,
    viewBox: `${vb.x} ${vb.y} ${vb.w} ${vb.h}`,
    zoom: full.w / vb.w,
    zoomIn: () => zoomAt(1.5),
    zoomOut: () => zoomAt(1 / 1.5),
    reset: () => setVb(full),
    handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp, onClickCapture },
  };
}
