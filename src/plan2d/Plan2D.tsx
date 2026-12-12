import { useMemo } from 'react';
import type { Building } from '../types/model';
import { isVisibleIn } from '../types/model';
import { wallTone } from '../geometry/walls';
import { polygonAreaM2 } from '../geometry/area';
import { useApp } from '../store/useApp';
import { palette, wallColors } from '../theme';

type Props = { building: Building };

/** 2D pôdorys generovaný z rovnakých dát ako 3D. Jednotky SVG = mm, os Y sa otáča. */
export function Plan2D({ building }: Props) {
  const viewState = useApp((s) => s.viewState);

  const bounds = useMemo(() => {
    const xs = building.walls.flatMap((w) => [w.start.x, w.end.x]);
    const ys = building.walls.flatMap((w) => [w.start.y, w.end.y]);
    const pad = 800;
    return {
      minX: Math.min(...xs) - pad,
      maxY: Math.max(...ys) + pad,
      w: Math.max(...xs) - Math.min(...xs) + 2 * pad,
      h: Math.max(...ys) - Math.min(...ys) + 2 * pad,
    };
  }, [building]);

  const rooms = building.rooms.filter((r) => r.states.includes(viewState));
  const walls = building.walls.filter((w) => isVisibleIn(w.status, viewState));

  return (
    <svg
      className="plan2d"
      viewBox={`${bounds.minX} ${-bounds.maxY} ${bounds.w} ${bounds.h}`}
      role="img"
      aria-label="Pôdorys bytu"
    >
      <g transform="scale(1,-1)">
        {rooms.map((r) => (
          <polygon
            key={r.id}
            points={r.outline.map((p) => `${p.x},${p.y}`).join(' ')}
            fill={palette.cloudDancer}
          />
        ))}
        {walls.map((w) => {
          const tone = wallTone(w.status, viewState);
          return (
            <line
              key={w.id}
              x1={w.start.x}
              y1={w.start.y}
              x2={w.end.x}
              y2={w.end.y}
              stroke={wallColors[tone] === wallColors.neutral ? palette.ink : wallColors[tone]}
              strokeWidth={w.thickness}
              strokeLinecap="square"
              strokeDasharray={tone === 'demolished' ? '200 120' : undefined}
            />
          );
        })}
      </g>
      {rooms.map((r) => {
        const cx = r.outline.reduce((s, p) => s + p.x, 0) / r.outline.length;
        const cy = r.outline.reduce((s, p) => s + p.y, 0) / r.outline.length;
        return (
          <g key={r.id} className="plan2d__label">
            <text x={cx} y={-cy} textAnchor="middle" fontSize={260} fill={palette.ink} fontWeight={600}>
              {r.number} {r.name}
            </text>
            <text x={cx} y={-cy + 380} textAnchor="middle" fontSize={220} fill={palette.inkSoft}>
              {polygonAreaM2(r.outline).toFixed(1).replace('.', ',')} m²
            </text>
          </g>
        );
      })}
    </svg>
  );
}
