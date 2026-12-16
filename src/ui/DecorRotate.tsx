import { Button } from 'primereact/button';
import { Slider } from 'primereact/slider';
import { decorType } from '../../data/catalog/doplnky';
import { useDecor } from '../store/decor';

/**
 * Otočenie položeného doplnku okolo zvislej osi (stred doplnku): ±15°, posuvník 0–345° a „späť“.
 * Obraz na stene sa neotáča – smer mu dáva stena (pri presune na inú stenu sa otočí sám).
 */
export function DecorRotate({ uid, compact = false }: { uid: string; compact?: boolean }) {
  const d = useDecor((s) => s.items.find((x) => x.uid === uid));
  const update = useDecor((s) => s.update);
  if (!d) return null;
  if (decorType(d.type)?.mount === 'wall') return compact ? null : <span className="sofa__hint">Obraz sa natáča podľa steny – ťahaním ho presuniete aj na inú stenu.</span>;
  const set = (rot: number) => update(uid, { rot });
  return (
    <div className={`decor__rot${compact ? ' decor__rot--compact' : ''}`}>
      {!compact && <span className="sofa__label">Otočenie {d.rot}°</span>}
      <Button icon="pi pi-replay" text rounded size="small" aria-label="Otočiť doľava o 15°" title="Doľava o 15° (Shift+R)" onClick={() => set(d.rot + 15)} />
      <Slider value={d.rot} min={0} max={345} step={15} onChange={(e) => set(e.value as number)} aria-label="Otočenie doplnku" className="decor__slider" />
      <Button icon="pi pi-refresh" text rounded size="small" aria-label="Otočiť doprava o 15°" title="Doprava o 15° (R)" onClick={() => set(d.rot - 15)} />
      {compact && <small className="decor__deg">{d.rot}°</small>}
    </div>
  );
}
