import { useMemo, useRef, useState } from 'react';
import type { Building, Opening, Point, Wall } from '../types/model';
import { isVisibleIn } from '../types/model';
import { doorLeaf, openingsOf, pointOnWall, solidIntervals, wallPieceOutline, wallTone } from '../geometry/walls';
import { polygonAreaM2, polygonCentroid } from '../geometry/area';
import { useApp } from '../store/useApp';
import { isRounded, roundedPath } from '../geometry/rounded';
import { palette, wallColors } from '../theme';
import { ElectroPlan } from './ElectroPlan';
import { usePanZoom } from './usePanZoom';
import { KitchenTilePlan } from './KitchenTilePlan';
import { isDecorId } from '../geometry/decor';
import { miestoVPodoryse, movable, posunKusu } from '../geometry/posun';
import { useDecor } from '../store/decor';

type Props = { building: Building };

const pts = (p: Point[]) => p.map((q) => `${q.x},${q.y}`).join(' ');

/** 2D pôdorys generovaný z rovnakých dát ako 3D. Jednotky SVG = mm, os Y sa otáča. */
export function Plan2D({ building }: Props) {
  const viewState = useApp((s) => s.viewState);
  const doorsClosed = useApp((s) => s.doorsClosed);
  const toggleDoor = useApp((s) => s.toggleDoor);
  const [showDims, setShowDims] = useState(true);

  const bounds = useMemo(() => {
    const all = building.walls.flatMap((w) => wallPieceOutline(w, 0, Math.hypot(w.end.x - w.start.x, w.end.y - w.start.y)));
    const xs = all.map((p) => p.x);
    const ys = all.map((p) => p.y);
    const pad = 600;
    return {
      minX: Math.min(...xs) - pad,
      maxY: Math.max(...ys) + pad,
      w: Math.max(...xs) - Math.min(...xs) + 2 * pad,
      h: Math.max(...ys) - Math.min(...ys) + 2 * pad,
    };
  }, [building]);

  const full = useMemo(() => ({ x: bounds.minX, y: -bounds.maxY, w: bounds.w, h: bounds.h }), [bounds]);
  const pz = usePanZoom(full);
  // stôl, gauč, koberec a doplnky sa dajú ťahať; v režime pridávania klik položí vec na podlahu, stôl či linku a obraz na najbližšiu stenu
  const planRef = useRef<SVGGElement>(null);
  const placing = useDecor((s) => s.placing);
  const toPlan = (ev: { clientX: number; clientY: number }) => {
    const p = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(planRef.current!.getScreenCTM()!.inverse());
    return { x: p.x, y: p.y };
  };
  const potiahnute = useRef(false);
  const dragFixture = (e: React.PointerEvent, fixtureId: string) => {
    const posun = posunKusu(fixtureId, building);
    potiahnute.current = false;
    if (!posun || e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    const start = toPlan(e);
    const move = (ev: PointerEvent) => {
      if (!potiahnute.current && Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 4) return;
      potiahnute.current = true;
      const p = toPlan(ev);
      posun(p.x - start.x, p.y - start.y);
    };
    const up = () => {
      window.removeEventListener('pointermove', move, true);
      window.removeEventListener('pointerup', up, true);
      window.removeEventListener('pointercancel', up, true);
    };
    window.addEventListener('pointermove', move, true);
    window.addEventListener('pointerup', up, true);
    window.addEventListener('pointercancel', up, true);
  };
  const poloz = (e: React.MouseEvent) => {
    const d = useDecor.getState();
    if (!d.placing || viewState !== 'new') return;
    const miesto = miestoVPodoryse(d.placing, toPlan(e), building);
    if (miesto) d.add({ type: d.placing, ...miesto });
  };

  const rooms = building.rooms.filter((r) => r.states.includes(viewState));
  const walls = building.walls.filter((w) => isVisibleIn(w.status, viewState));

  const fillOf = (w: Wall) => {
    const tone = wallTone(w.status, viewState);
    if (tone !== 'neutral') return wallColors[tone];
    // predsteny (nižšie ako strop) svetlejšie, ako na výkrese
    return w.height ? palette.inkSoft : palette.ink;
  };

  /** nika v predstene je nad rovinou rezu pôdorysu – stena ostáva plná */
  const inPlan = (o: { kind: string }) => o.kind !== 'niche';
  const ops = walls.flatMap((w) => openingsOf(w, building.openings, viewState).filter(inPlan).map((o) => ({ w, o })));
  const fixtures = (building.fixtures ?? []).filter(
    (f) => f.states.includes(viewState) && f.kind !== 'light' && f.kind !== 'textile',
  );

  return (
    <div className="plan2d-wrap">
      <label className="plan2d__toggle">
        <input type="checkbox" checked={showDims} onChange={(e) => setShowDims(e.target.checked)} /> Rozmery a výšky
      </label>
      <div className="plan2d__zoom" role="group" aria-label="Priblíženie pôdorysu">
        <button type="button" onClick={pz.zoomIn} aria-label="Priblížiť" title="Priblížiť">
          <span className="pi pi-plus" aria-hidden="true" />
        </button>
        <button type="button" onClick={pz.zoomOut} aria-label="Oddialiť" title="Oddialiť" disabled={pz.zoom <= 1.001}>
          <span className="pi pi-minus" aria-hidden="true" />
        </button>
        <button type="button" onClick={pz.reset} aria-label="Celý pôdorys" title="Celý pôdorys" disabled={pz.zoom <= 1.001}>
          <span className="pi pi-expand" aria-hidden="true" />
        </button>
      </div>
    <svg
      ref={pz.svgRef}
      {...pz.handlers}
      className={`plan2d${pz.zoom > 1.001 ? ' plan2d--zoomed' : ''}${placing ? ' plan2d--placing' : ''}`}
      onClick={poloz}
      viewBox={pz.viewBox}
      role="img"
      aria-label="Pôdorys bytu"
    >
      <g transform="scale(1,-1)" ref={planRef}>
        {rooms.map((r) => (
          <polygon key={r.id} points={pts(r.outline)} fill={palette.floor} />
        ))}
        {viewState === 'new' && <KitchenTilePlan part="fill" />}
        {/* zariadenie: obrysy dielov pod 1,8 m (koberec a závesy bez výplne);
            klimatizácia a horné kuchynské skrinky nad hlavou čiarkovane */}
        {(building.fixtures ?? [])
          .filter((f) => f.states.includes(viewState) && f.kind !== 'light')
          .map((f) => (
            <g
              key={f.id}
              className={`plan2d__fixture${movable(f.id) && viewState === 'new' ? ' plan2d__fixture--drag' : ''}`}
              transform={f.yaw ? `rotate(${f.yaw.deg} ${f.yaw.x} ${f.yaw.y})` : undefined}
              data-kus={f.id}
              onPointerDown={movable(f.id) && viewState === 'new' ? (e) => dragFixture(e, f.id) : undefined}
              onClick={viewState === 'new' ? () => { if (!potiahnute.current && !useDecor.getState().placing) useApp.getState().select({ kind: 'fixture', id: f.id }); } : undefined}
            >
              <title>{movable(f.id) ? `${f.label} – ťahaním presunieš` : f.label}</title>
              {isDecorId(f.id) && (() => {
                // väčšia (neviditeľná) plocha na uchopenie – obraz je v pôdoryse len tenká čiara
                const x0 = Math.min(...f.parts.map((p) => p.x)) - 120, y0 = Math.min(...f.parts.map((p) => p.y)) - 120;
                const x1 = Math.max(...f.parts.map((p) => p.x + p.w)) + 120, y1 = Math.max(...f.parts.map((p) => p.y + p.d)) + 120;
                return <rect x={x0} y={y0} width={x1 - x0} height={y1 - y0} fill="transparent" />;
              })()}
              {f.parts
                // klimatizácia: v pôdoryse iba obálka jednotky (detaily sú v 3D)
                // doplnky (aj obrazy na stene) vždy – aby sa dali chytiť a ťahať
                .filter((p, i) => isDecorId(f.id) || ((f.kind !== 'hvac' || i === 0) && (isOverhead(f, p) || p.z < 1800) && p.w > 30 && p.d > 30))
                .map((p, i) => {
                  const over = isOverhead(f, p);
                  const style = {
                    fill: f.kind === 'textile' || over ? 'none' : f.kind === 'radiator' ? '#e9e2f2' : '#ffffff',
                    stroke: f.kind === 'hvac' ? '#5e2787' : palette.inkSoft,
                    strokeWidth: f.kind === 'textile' ? 12 : 18,
                    strokeDasharray: f.kind === 'textile' ? '60 50' : over ? '80 50' : undefined,
                    'data-fixture': f.id,
                  };
                  // oblé rohy z rovnakých dát ako v 3D
                  return isRounded(p) ? (
                    <path key={i} d={roundedPath(p)} {...style} />
                  ) : (
                    <rect key={i} x={p.x} y={p.y} width={p.w} height={p.d} {...style} />
                  );
                })}
            </g>
          ))}
        {/* dverné krídla a oblúky otvárania – klik dvere otvorí / zatvorí (rovnaký stav ako v 3D) */}
        {walls.flatMap((w) =>
          openingsOf(w, building.openings, viewState).filter(inPlan).flatMap((o) => {
            const l = doorLeaf(w, o);
            if (!l) return [];
            const closed = !!doorsClosed[o.id];
            const delta = Math.atan2(Math.sin(l.open - l.closed), Math.cos(l.open - l.closed));
            const tip = (a: number) => ({ x: l.hinge.x + l.width * Math.cos(a), y: l.hinge.y + l.width * Math.sin(a) });
            const c = tip(l.closed);
            const op = tip(l.closed + delta);
            const now = closed ? c : op;
            return [
              <g key={l.id} className="plan2d__door" onClick={() => toggleDoor(o.id)}>
                <title>{closed ? 'Otvoriť dvere' : 'Zavrieť dvere'}</title>
                <path
                  d={`M ${c.x} ${c.y} A ${l.width} ${l.width} 0 0 ${delta > 0 ? 1 : 0} ${op.x} ${op.y}`}
                  fill="none"
                  stroke={palette.inkSoft}
                  strokeWidth={10}
                  strokeDasharray="40 40"
                />
                <line x1={l.hinge.x} y1={l.hinge.y} x2={now.x} y2={now.y} stroke={palette.ink} strokeWidth={40} strokeLinecap="round" />
                {/* väčšia neviditeľná plocha na klik */}
                <path d={`M ${l.hinge.x} ${l.hinge.y} L ${c.x} ${c.y} A ${l.width} ${l.width} 0 0 ${delta > 0 ? 1 : 0} ${op.x} ${op.y} Z`} fill="transparent" />
              </g>,
            ];
          }),
        )}
        {walls.map((w) => {
          const ops = openingsOf(w, building.openings, viewState).filter(inPlan);
          const tone = wallTone(w.status, viewState);
          return (
            <g key={w.id}>
              {solidIntervals(w, ops).map(([a, b], i) => (
                <polygon
                  key={i}
                  points={pts(wallPieceOutline(w, a, b))}
                  fill={fillOf(w)}
                  fillOpacity={tone === 'demolished' ? 0.55 : 1}
                  stroke={tone === 'demolished' ? wallColors.demolishedEdge : 'none'}
                  strokeWidth={20}
                  strokeDasharray={tone === 'demolished' ? '120 80' : undefined}
                />
              ))}
              {ops.map((o) => (
                <OpeningSymbol key={o.id} wall={w} opening={o} />
              ))}
            </g>
          );
        })}
      </g>
      {rooms.map((r) => {
        const c = r.labelAt ?? polygonCentroid(r.outline);
        return (
          <g key={r.id} className="plan2d__label">
            <text x={c.x} y={-c.y} textAnchor="middle" fontSize={220} fill={palette.ink} fontWeight={600}>
              {r.number} {r.name}
            </text>
            <text x={c.x} y={-c.y + 320} textAnchor="middle" fontSize={190} fill={palette.inkSoft}>
              {polygonAreaM2(r.outline).toFixed(1).replace('.', ',')} m²
            </text>
          </g>
        );
      })}
      {showDims && (
        <g className="plan2d__dims">
          {rooms.map((r) => {
            const xs = r.outline.map((q) => q.x);
            const ys = r.outline.map((q) => q.y);
            const c = r.labelAt ?? polygonCentroid(r.outline);
            const h = r.ceilingHeight ?? building.ceilingHeight;
            return (
              <text key={r.id} x={c.x} y={-c.y + 600} textAnchor="middle" fontSize={150} fill={palette.inkSoft}>
                {Math.max(...xs) - Math.min(...xs)} × {Math.max(...ys) - Math.min(...ys)} · výška {h}
              </text>
            );
          })}
          {ops.map(({ w, o }) => {
            const m = pointOnWall(w, o.offset + o.width / 2);
            const vertical = Math.abs(w.end.x - w.start.x) < 1;
            const text = o.kind === 'door' ? `${o.width}/${o.height}` : `${o.width}/${o.height} P${o.sill}`;
            const off = w.thickness / 2 + 120;
            return (
              <text
                key={o.id}
                x={m.x}
                y={-m.y}
                transform={vertical ? `rotate(-90 ${m.x} ${-m.y}) translate(0 ${-off})` : `translate(0 ${-off})`}
                textAnchor="middle"
                fontSize={130}
                fill={OPENING_INK}
              >
                <title>{o.note ?? ''}</title>
                {text}
              </text>
            );
          })}
          {viewState === 'new' && building.electro && <ElectroPlan points={building.electro} />}
          {fixtures
            .filter((f) => f.kind === 'hvac')
            .map((f) => {
              // klimatizácia: rozmery jednotky a výška osadenia – rovnaké dáta ako 3D
              const p = f.parts[0];
              const alongY = p.d > p.w;
              const c = { x: p.x + p.w / 2, y: p.y + p.d / 2 };
              const off = alongY ? (p.x < 4190 ? -260 : 260) : -260;
              return (
                <text
                  key={f.id}
                  className="plan2d__ac"
                  x={alongY ? c.x + off : c.x}
                  y={-(alongY ? c.y : c.y + off)}
                  transform={alongY ? `rotate(-90 ${c.x + off} ${-c.y})` : undefined}
                  textAnchor="middle"
                  fontSize={110}
                  fill="#5e2787"
                >
                  <title>{`${f.label}${f.note ? ' – ' + f.note : ''}`}</title>
                  {`KL ${Math.max(p.w, p.d)}×${Math.min(p.w, p.d)}×${p.h} · +${p.z}`}
                </text>
              );
            })}
          {fixtures.map((f) => {
            if (f.kind === 'hvac') return null;
            const top = Math.max(...f.parts.filter((q) => !q.mat.startsWith('glass')).map((q) => q.z + q.h));
            const big = f.parts.reduce((a, b) => (b.w * b.d > a.w * a.d ? b : a));
            if (big.w < 350 || big.d < 350) return null;
            return (
              <text
                key={f.id}
                x={big.x + big.w / 2}
                y={-(big.y + big.d / 2) + 45}
                textAnchor="middle"
                fontSize={120}
                fill={palette.ink}
              >
                <title>{`${f.label}${f.note ? ' – ' + f.note : ''}`}</title>
                v. {top}
              </text>
            );
          })}
        </g>
      )}
      {/* úchyty dlažby v kuchyni navrchu, aby ich neprekryl nábytok ani kóty */}
      {viewState === 'new' && (
        <g transform="scale(1,-1)">
          <KitchenTilePlan part="handles" />
        </g>
      )}
    </svg>
    </div>
  );
}

/** farba kót otvorov (značková fialová) */
const OPENING_INK = '#5E2787';

/** Okno: rám s dvojitou čiarou skla. Dvere: prah. */
function OpeningSymbol({ wall, opening }: { wall: Wall; opening: Opening }) {
  const from = opening.offset;
  const to = opening.offset + opening.width;
  if (opening.kind === 'window' || opening.kind === 'balcony-door') {
    const frame = wallPieceOutline({ ...wall, thickness: Math.min(wall.thickness, 140) }, from, to);
    const glass = wallPieceOutline({ ...wall, thickness: 24 }, from, to);
    return (
      <g>
        <polygon points={pts(frame)} fill={palette.paper} stroke={palette.ink} strokeWidth={14} />
        <polygon points={pts(glass)} fill="#cfe0e8" stroke={palette.ink} strokeWidth={8} />
      </g>
    );
  }
  const sill = wallPieceOutline(wall, from, to);
  return <polygon points={pts(sill)} fill={palette.paper} stroke={palette.line} strokeWidth={10} />;
}

/** Prvok nad hlavou (kreslí sa čiarkovane): klimatizácia a horné kuchynské skrinky. */
function isOverhead(f: { kind: string; id: string }, p: { z: number }): boolean {
  return f.kind === 'hvac' || (f.kind === 'kitchen' && p.z >= 1400);
}

