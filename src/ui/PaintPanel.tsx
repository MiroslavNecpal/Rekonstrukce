import { memo, useState } from 'react';
import { Button } from 'primereact/button';
import { PAINT_ROOMS, roomPaint } from '../../data/variants/varianty';
import type { Building } from '../types/model';
import { useApp } from '../store/useApp';
import { FarbyMiestnosti } from './FarbyMiestnosti';
import { FitDropdown as Dropdown } from './FitDropdown';

/** Farba stien a stropov po miestnostiach; v prechádzke sa ponúkne miestnosť, v ktorej práve si. */
export const PaintPanel = memo(function PaintPanel({ building }: { building: Building }) {
  const open = useApp((s) => s.leftPanel === 'paint');
  const setLeftPanel = useApp((s) => s.setLeftPanel);
  const setRoomPaint = useApp((s) => s.setRoomPaint);
  const variant = useApp((s) => s.variants.find((v) => v.id === s.variantId) ?? s.variants[0]);
  const tu = useApp((s) => (s.viewMode === 'walk' ? s.currentRoomId : null));
  /** vybraná miestnosť platí, kým sa neprejde do inej */
  const [vyber, setVyber] = useState<{ tu: string | null; id: string } | null>(null);
  const maluje = (id: string | null): id is string => !!id && (PAINT_ROOMS as readonly string[]).includes(id);
  const roomId = vyber && vyber.tu === tu ? vyber.id : maluje(tu) ? tu : (vyber?.id ?? PAINT_ROOMS[0]);
  const izby = PAINT_ROOMS.map((id) => ({ value: id as string, label: building.rooms.find((r) => r.id === id)?.name ?? id }));
  const { wall, ceiling } = roomPaint(variant, roomId);
  return (
    <aside className={`surf sofa${open ? '' : ' surf--closed'}`} aria-label="Farba stien">
      <button type="button" className="surf__toggle" onClick={() => setLeftPanel(open ? null : 'paint')} aria-expanded={open}>
        <span className="pi pi-palette" aria-hidden="true" /> Farba stien
        <span className={`surf__chev pi ${open ? 'pi-chevron-up' : 'pi-chevron-down'}`} aria-hidden="true" />
      </button>
      {open && (
        <div className="sofa__body">
          <label className="sofa__row">
            <span className="sofa__label">Miestnosť</span>
            <Dropdown value={roomId} options={izby} onChange={(e) => setVyber({ tu, id: e.value as string })} className="surf__dd" panelClassName="scene-panel" aria-label="Miestnosť na maľovanie" />
          </label>
          <FarbyMiestnosti roomId={roomId} />
          <Button
            className="sofa__reset" label="Rovnako vo všetkých miestnostiach" icon="pi pi-clone" size="small" text
            onClick={() => PAINT_ROOMS.forEach((id) => { setRoomPaint(variant.id, id, 'wall', wall); setRoomPaint(variant.id, id, 'ceiling', ceiling); })}
          />
        </div>
      )}
    </aside>
  );
});
