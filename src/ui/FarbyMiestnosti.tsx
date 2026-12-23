import { paints } from '../../data/catalog/povrchy';
import { roomPaint } from '../../data/variants/varianty';
import { useApp } from '../store/useApp';
import { FitDropdown as Dropdown } from './FitDropdown';
import { swatch, type Option } from './surfaceOptions';

const FARBY: Option[] = paints.map((p) => ({ value: p.id, label: p.nazov, color: p.farba, sub: '' }));

/** maľba stien a stropu jednej miestnosti */
export function FarbyMiestnosti({ roomId }: { roomId: string }) {
  const variant = useApp((s) => s.variants.find((v) => v.id === s.variantId) ?? s.variants[0]);
  const setRoomPaint = useApp((s) => s.setRoomPaint);
  const rp = roomPaint(variant, roomId);
  return (
    <div className="sofa__section">
      {(['wall', 'ceiling'] as const).map((part) => (
        <label key={part} className="sofa__row">
          <span className="sofa__label">{part === 'wall' ? 'Farba stien' : 'Farba stropu'}</span>
          <Dropdown value={rp[part]} options={FARBY} onChange={(e) => setRoomPaint(variant.id, roomId, part, e.value)} itemTemplate={swatch} valueTemplate={(o: Option | undefined) => swatch(o)} className="surf__dd" panelClassName="scene-panel" aria-label={part === 'wall' ? 'Farba stien miestnosti' : 'Farba stropu miestnosti'} />
        </label>
      ))}
      <span className="sofa__hint">Platí pre celú miestnosť. Farbu zmeníš aj kliknutím na stenu v obraze.</span>
    </div>
  );
}
