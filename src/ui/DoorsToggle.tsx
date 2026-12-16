import { useApp } from '../store/useApp';
import { isVisibleIn, type Building } from '../types/model';
import { cabinetFronts } from '../geometry/fronts';
import { usePanelCorner } from '../store/panelCorner';
import { useWalkView } from '../store/walkView';

/**
 * Otvorí alebo zatvorí všetky dvere / dvierka skríň naraz (tlačidlá pod sebou).
 * Jednotlivo sa otvárajú kliknutím na krídlo v 3D (dvere aj v pôdoryse).
 */
export function DoorsToggle({ building }: { building: Building }) {
  const viewState = useApp((s) => s.viewState);
  const viewMode = useApp((s) => s.viewMode);
  const doorsClosed = useApp((s) => s.doorsClosed);
  const setAllDoors = useApp((s) => s.setAllDoors);
  const frontsOpen = useApp((s) => s.frontsOpen);
  const setAllFronts = useApp((s) => s.setAllFronts);
  const showDims = useApp((s) => s.showDims);
  const corner = usePanelCorner((s) => s.corner);
  const avatar = useWalkView((s) => s.avatar);
  const setAvatar = useWalkView((s) => s.setAvatar);
  const setShowDims = useApp((s) => s.setShowDims);

  const doors = building.openings.filter((o) => o.swing && isVisibleIn(o.status, viewState));
  const ids = doors.map((o) => o.id);
  const closedCount = ids.filter((id) => doorsClosed[id]).length;
  const allClosed = closedCount === ids.length;
  const fronts = viewMode === '2d' ? [] : cabinetFronts(building, viewState);
  const keys = fronts.map((f) => f.key);
  const openFronts = keys.filter((k) => frontsOpen[k]).length;

  return (
    <div className={`doors-toggle__bar${corner === 'bl' ? ' doors-toggle__bar--top' : ''}`}>
      <button type="button" className="doors-toggle" onClick={() => setAllDoors(!allClosed, ids)}
              title={`${allClosed ? 'Otvoriť' : 'Zavrieť'} všetky dvere – otvorené ${ids.length - closedCount} z ${ids.length}`}>
        {allClosed ? 'Otvoriť dvere' : 'Zavrieť dvere'}
        <span className="doors-toggle__count">{ids.length - closedCount}/{ids.length}</span>
      </button>
      {fronts.length > 0 && (
        <button type="button" className="doors-toggle" onClick={() => setAllFronts(openFronts === 0, keys)}
                title={`${openFronts === 0 ? 'Otvoriť' : 'Zavrieť'} skrinky a šuplíky – otvorené ${openFronts} z ${keys.length}`}>
          {openFronts === 0 ? 'Otvoriť skrinky' : 'Zavrieť skrinky'}
          <span className="doors-toggle__count">{openFronts}/{keys.length}</span>
        </button>
      )}
      {viewMode === 'walk' && (
        <button type="button" className={`doors-toggle${showDims ? ' is-active' : ''}`} aria-pressed={showDims} onClick={() => setShowDims(!showDims)}
                title="Rozmery nábytku v miestnosti">
          Rozmery {showDims ? 'zap.' : 'vyp.'}
        </button>
      )}
      {viewMode === 'walk' && (
        <button type="button" className={`doors-toggle${avatar ? ' is-active' : ''}`} aria-pressed={avatar} onClick={() => setAvatar(!avatar)}
                title="Prechádzka s panáčikom – kamera ide za ním">
          <span className="pi pi-user" aria-hidden="true" /> Panáčik {avatar ? 'zap.' : 'vyp.'}
        </button>
      )}
    </div>
  );
}
