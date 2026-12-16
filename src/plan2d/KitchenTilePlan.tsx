import { useRef } from 'react';
import { kitchenTileHandles, kitchenTileOutline } from '../../data/building/dlazba-kuchyna';
import { tileById } from '../../data/catalog/povrchy';
import { useApp } from '../store/useApp';

/**
 * Dlažba v kuchyni v pôdoryse (súradnice mm, vo vnútri skupiny scale(1,-1)).
 * `fill` sa kreslí pod nábytok, `handles` nad všetko. Pri otvorenom paneli „Dlažba v kuchyni“ úchyty, ktoré sa dajú ťahať – rovnaké dáta ako v 3D.
 */
export function KitchenTilePlan({ part }: { part: 'fill' | 'handles' }) {
  const kitTile = useApp((s) => s.kitTile);
  const editing = useApp((s) => s.leftPanel === 'kitTile');
  const variants = useApp((s) => s.variants);
  const variantId = useApp((s) => s.variantId);
  const variant = variants.find((v) => v.id === variantId) ?? variants[0];
  const ref = useRef<SVGGElement>(null);
  const outline = kitchenTileOutline(kitTile);
  if (!outline || (part === 'handles' && !editing)) return null;
  const tile = tileById(variant.surfaces.kitFloor) ?? tileById(variant.surfaces.bathFloor)!;
  const [tw, th] = tile.format;

  /** bod myši → mm v súradniciach pôdorysu */
  const toPlan = (ev: { clientX: number; clientY: number }) => {
    const g = ref.current!;
    const m = g.getScreenCTM()!.inverse();
    const p = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(m);
    return { x: p.x, y: p.y };
  };

  return (
    <g ref={ref} className="plan2d__kit-tile">
      {part === 'fill' && (<>
      <defs>
        <pattern id="kit-tile-grid" patternUnits="userSpaceOnUse" width={tw} height={th}>
          <rect width={tw} height={th} fill={tile.farba} />
          <path d={`M ${tw} 0 L 0 0 0 ${th}`} fill="none" stroke="#9C9488" strokeWidth={8} />
        </pattern>
      </defs>
      <polygon points={outline.map((q) => `${q.x},${q.y}`).join(' ')} fill="url(#kit-tile-grid)" opacity={0.85}>
        <title>{`Dlažba v kuchyni – ${tile.nazov}`}</title>
      </polygon>
      </>)}
      {part === 'handles' &&
        kitchenTileHandles(kitTile).map((h) => (
          <circle
            key={h.id}
            className={`plan2d__handle plan2d__handle--${h.axis}`}
            cx={h.at.x}
            cy={h.at.y}
            r={110}
            role="slider"
            aria-label={h.label}
            onPointerDown={(e) => {
              if (e.button !== 0) return;
              e.stopPropagation();
              e.preventDefault();
              const move = (ev: PointerEvent) => {
                const st = useApp.getState();
                const cur = kitchenTileHandles(st.kitTile).find((x) => x.id === h.id);
                if (cur) st.setKitTile(cur.apply(st.kitTile, toPlan(ev)));
              };
              const up = () => {
                window.removeEventListener('pointermove', move, true);
                window.removeEventListener('pointerup', up, true);
                window.removeEventListener('pointercancel', up, true);
              };
              // na okne: úchyt sa pri ťahaní posúva a myš z neho rýchlo odbehne
              window.addEventListener('pointermove', move, true);
              window.addEventListener('pointerup', up, true);
              window.addEventListener('pointercancel', up, true);
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <title>{h.label} – ťahaj</title>
          </circle>
        ))}
    </g>
  );
}
