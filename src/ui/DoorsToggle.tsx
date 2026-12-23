import { useApp } from '../store/useApp';
import { isVisibleIn, type Building } from '../types/model';
import { cabinetFronts } from '../geometry/fronts';
import { pointInPolygon } from '../geometry/walk';
import { usePanelCorner } from '../store/panelCorner';

/** Tlačidlá pri obraze: všetky dvere naraz, skrinky v miestnosti (v Domčeku v celom byte) a v prechádzke rozmery. */
export function DoorsToggle({ building }: { building: Building }) {
  const viewState = useApp((s) => s.viewState);
  const viewMode = useApp((s) => s.viewMode);
  const doorsClosed = useApp((s) => s.doorsClosed);
  const setAllDoors = useApp((s) => s.setAllDoors);
  const showDims = useApp((s) => s.showDims);
  const corner = usePanelCorner((s) => s.corner);
  const frontsOpen = useApp((s) => s.frontsOpen);
  const roomId = useApp((s) => s.currentRoomId);
  const setShowDims = useApp((s) => s.setShowDims);

  const doors = building.openings.filter((o) => o.swing && isVisibleIn(o.status, viewState));
  const ids = doors.map((o) => o.id);
  const closedCount = ids.filter((id) => doorsClosed[id]).length;
  const allClosed = closedCount === ids.length;

  // skrinky v miestnosti, kde práve stojím
  const izba = viewMode === 'walk' ? building.rooms.find((r) => r.id === roomId) : undefined;
  const domcek = viewMode === 'dollhouse';
  const kluce = izba || domcek
    ? cabinetFronts(izba ? { ...building, fixtures: building.fixtures?.filter((f) => f.parts.some((p) => pointInPolygon({ x: p.x + p.w / 2, y: p.y + p.d / 2 }, izba.outline))) } : building, viewState).map((f) => f.key)
    : [];
  const otvorene = kluce.filter((k) => frontsOpen[k]).length;
  const prepniSkrinky = () => useApp.setState((s) => ({ frontsOpen: { ...s.frontsOpen, ...Object.fromEntries(kluce.map((k) => [k, otvorene === 0])) } }));

  return (
    <div className={`doors-toggle__bar${corner === 'bl' ? ' doors-toggle__bar--top' : ''}`}>
      {kluce.length > 0 && (
        <button type="button" className="doors-toggle" onClick={prepniSkrinky}
                title={`${otvorene ? 'Zatvoriť' : 'Otvoriť'} skrinky a zásuvky v ${domcek ? 'byte' : 'miestnosti'} – otvorené ${otvorene} z ${kluce.length}. Jednotlivo sa otvárajú kliknutím.`}>
          {otvorene ? 'Zatvoriť skrinky' : 'Otvoriť skrinky'}
          <span className="doors-toggle__count">{otvorene}/{kluce.length}</span>
        </button>
      )}
      {ids.length > 0 && (
      <button type="button" className="doors-toggle" onClick={() => setAllDoors(!allClosed, ids)}
              title={`${allClosed ? 'Otvoriť' : 'Zavrieť'} všetky dvere – otvorené ${ids.length - closedCount} z ${ids.length}. Jednotlivo sa otvárajú kliknutím.`}>
        {allClosed ? 'Otvoriť dvere' : 'Zavrieť dvere'}
        <span className="doors-toggle__count">{ids.length - closedCount}/{ids.length}</span>
      </button>
      )}
      {viewMode === 'walk' && (
        <button type="button" className={`doors-toggle${showDims ? ' is-active' : ''}`} aria-pressed={showDims} onClick={() => setShowDims(!showDims)}
                title="Rozmery nábytku v miestnosti">
          Rozmery {showDims ? 'zap.' : 'vyp.'}
        </button>
      )}
    </div>
  );
}
