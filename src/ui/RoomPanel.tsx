import { memo } from 'react';
import type { Building } from '../types/model';
import { polygonAreaM2 } from '../geometry/area';
import { pointInPolygon } from '../geometry/walk';
import { useRealisticky } from '../store/realisticky';
import { useApp } from '../store/useApp';

/** miestnosť, ktorú projekt nerieši, a vonkajšie priestory idú na koniec zoznamu */
const rank = (r: Building['rooms'][number]) => (r.outdoor ? 2 : r.note?.includes('nerieši') ? 1 : 0);

/** Zoznam miestností (zbaliteľný ako akordeón): klik = presun do miestnosti v režime prechádzky. */
export const RoomPanel = memo(function RoomPanel({ building }: { building: Building }) {
  const viewState = useApp((s) => s.viewState);
  const viewMode = useApp((s) => s.viewMode);
  const currentRoomId = useApp((s) => s.currentRoomId);
  const walkTo = useApp((s) => s.walkTo);
  const open = useApp((s) => s.leftPanel === 'rooms');
  const setLeftPanel = useApp((s) => s.setLeftPanel);

  // vojsť sa dá iba tam, odkiaľ sú realistické fotky
  const index = useRealisticky((s) => s.index);
  const maFotku = (r: Building['rooms'][number]) => Object.values(index ?? {}).some((s) => s.miesta.some((m) => pointInPolygon(m, r.outline)));

  const rooms = building.rooms
    .filter((r) => r.states.includes(viewState))
    // poradie podľa výkresu; miestnosti mimo projektu (izba) a balkón na koniec – v paneli sa čísluje priebežne
    .sort((a, b) => rank(a) - rank(b) || a.number.localeCompare(b.number) || a.name.localeCompare(b.name));

  return (
    <nav className={`rooms${open ? '' : ' rooms--closed'}`} aria-label="Miestnosti">
      <button type="button" className="rooms__title" onClick={() => setLeftPanel(open ? null : 'rooms')} aria-expanded={open}>
        <span className="pi pi-home" aria-hidden="true" />
        <span>Miestnosti</span>
        {!open && viewMode === 'walk' && <span className="rooms__current">{rooms.find((r) => r.id === currentRoomId)?.name}</span>}
        <span className={`rooms__chev pi ${open ? 'pi-chevron-up' : 'pi-chevron-down'}`} aria-hidden="true" />
      </button>
      {open && rooms.map((r, i) => {
        const active = viewMode === 'walk' && r.id === currentRoomId;
        return (
          <button
            key={r.id}
            type="button"
            className={`rooms__item${active ? ' rooms__item--active' : ''}`}
            aria-current={active ? 'location' : undefined}
            disabled={!!index && !maFotku(r)}
            title={index && !maFotku(r) ? 'Z tohto miesta nie je realistický obraz' : undefined}
            onClick={() => walkTo(r.id)}
          >
            <span className="rooms__num">{String(i + 1).padStart(2, '0')}</span>
            <span className="rooms__name">{r.name}</span>
            <span className="rooms__area">{polygonAreaM2(r.outline).toFixed(1).replace('.', ',')} m²</span>
          </button>
        );
      })}
    </nav>
  );
});
