import type { CSSProperties } from 'react';
import type { Option } from './surfaceOptions';
import { decorImageUrl } from '../scene/decorTex';

/**
 * Náhľad povrchu: stiahnutá vzorka dekoru od výrobcu (`npm run dekory`), inak vzor kreslený z farby
 * podľa typu (drevo, kameň, dlažba…). Obrázky sa nikdy nenačítavajú z internetu za behu.
 */
export function previewStyle(o: Pick<Option, 'color' | 'look' | 'format'> & { value?: string }): CSSProperties {
  const c = o.color;
  const img = decorImageUrl(o.value);
  if (img) return { backgroundColor: c, backgroundImage: `url("${img}")`, backgroundSize: 'cover', backgroundPosition: 'center' };
  switch (o.look) {
    case 'drevo':
      return {
        backgroundColor: c,
        backgroundImage: `repeating-linear-gradient(92deg, rgba(0,0,0,0.07) 0 2px, transparent 2px 9px, rgba(255,255,255,0.08) 9px 11px, transparent 11px 23px), repeating-linear-gradient(88deg, rgba(0,0,0,0.05) 0 1px, transparent 1px 37px)`,
      };
    case 'kamen':
      return {
        backgroundColor: c,
        backgroundImage: `radial-gradient(circle at 20% 30%, rgba(255,255,255,0.18) 0 8%, transparent 9%), radial-gradient(circle at 70% 60%, rgba(0,0,0,0.12) 0 6%, transparent 7%), radial-gradient(circle at 45% 80%, rgba(0,0,0,0.08) 0 10%, transparent 11%), linear-gradient(120deg, rgba(255,255,255,0.1), rgba(0,0,0,0.06))`,
      };
    case 'dlazba': {
      // mierka náhľadu: 1 px = 10 mm, najmenej 14 px na dlaždicu
      const [w, h] = o.format ?? [300, 300];
      const sx = Math.max(14, w / 10);
      const sy = Math.max(14, h / 10);
      return {
        backgroundColor: c,
        backgroundImage: 'linear-gradient(90deg, #9C9488 1px, transparent 1px), linear-gradient(#9C9488 1px, transparent 1px)',
        backgroundSize: `${sx}px ${sy}px`,
      };
    }
    case 'latka':
      return {
        backgroundColor: c,
        backgroundImage: 'repeating-linear-gradient(45deg, rgba(255,255,255,0.08) 0 2px, transparent 2px 4px), repeating-linear-gradient(-45deg, rgba(0,0,0,0.07) 0 2px, transparent 2px 4px)',
      };
    case 'kov':
      return { backgroundColor: c, backgroundImage: 'linear-gradient(100deg, rgba(255,255,255,0.35), transparent 40%, rgba(0,0,0,0.15) 70%, rgba(255,255,255,0.25))' };
    default:
      return { backgroundColor: c };
  }
}
