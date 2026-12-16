import type { ReactNode } from 'react';
import type { ThreeEvent } from '@react-three/fiber';
import { useDecor } from '../store/decor';
import { decorSpot } from './decorPlace';

/**
 * Obal stavby: v režime pridávania doplnkov klik položí vybraný doplnok na miesto, ktoré trafil –
 * vec na podlahu, linku, policu či stôl; obraz na stenu.
 */
export function DecorCatcher({ children, enabled = true }: { children: ReactNode; enabled?: boolean }) {
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    const d = useDecor.getState();
    if (!enabled || !d.placing || e.delta > 6) return;
    e.stopPropagation();
    const spot = decorSpot(d.placing, e.intersections);
    if (spot) d.add({ type: d.placing, ...spot });
  };
  return <group onClick={onClick}>{children}</group>;
}
