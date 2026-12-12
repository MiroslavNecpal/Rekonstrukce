import { SelectButton } from 'primereact/selectbutton';
import { Dropdown } from 'primereact/dropdown';
import type { ViewState } from '../types/model';
import { useApp, type SceneId, type ViewMode } from '../store/useApp';

const stateOptions: { label: string; value: ViewState }[] = [
  { label: 'Súčasný', value: 'current' },
  { label: 'Búranie', value: 'demolition' },
  { label: 'Nový', value: 'new' },
];

const modeOptions: { label: string; value: ViewMode }[] = [
  { label: '3D', value: '3d' },
  { label: '2D', value: '2d' },
];

const sceneOptions: { label: string; value: SceneId }[] = [
  { label: 'Ráno', value: 'morning' },
  { label: 'Leto, slnečno', value: 'summer' },
  { label: 'Zima, zamračené', value: 'winter' },
  { label: 'Večer', value: 'evening' },
];

/** Horná lišta: stav bytu · 2D / 3D · scéna (variant povrchov pribudne v etape 5). */
export function TopBar() {
  const { viewState, viewMode, scene, setViewState, setViewMode, setScene } = useApp();

  return (
    <header className="topbar">
      <div className="topbar__brand">
        <span className="topbar__dot" aria-hidden />
        <span>Rekonštrukcia</span>
      </div>
      <div className="topbar__controls">
        <SelectButton
          value={viewState}
          options={stateOptions}
          onChange={(e) => e.value && setViewState(e.value)}
          allowEmpty={false}
          aria-label="Stav bytu"
        />
        <SelectButton
          value={viewMode}
          options={modeOptions}
          onChange={(e) => e.value && setViewMode(e.value)}
          allowEmpty={false}
          aria-label="Pohľad"
        />
        <Dropdown
          value={scene}
          options={sceneOptions}
          onChange={(e) => setScene(e.value)}
          aria-label="Scéna"
          className="topbar__scene"
        />
      </div>
    </header>
  );
}
