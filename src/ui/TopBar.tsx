import { useEffect } from 'react';
import { SelectButton } from 'primereact/selectbutton';
import { FitDropdown as Dropdown } from './FitDropdown';
import { Button } from 'primereact/button';
import { Tooltip } from 'primereact/tooltip';
import type { ViewState } from '../types/model';
import { SCENY_FOTIEK, useApp, type ViewMode } from '../store/useApp';
import { scenes } from '../scene/sun';
import { Logo } from './Logo';
import { ModeIcon } from './ModeIcons';
import type { ThemeMode } from '../themeMode';
import { KOMENTARE, useComments } from '../store/comments';
import { useDrawings } from '../store/drawings';
import { useRealisticky } from '../store/realisticky';
import { drawingFiles } from './drawingFiles';
import { pageTitle } from '../../data/building/vykresy';

/** projektová dokumentácia: celý projekt interiéru (iba lokálne – PDF sú v podklady/vykresy/) */
function DocsButton() {
  const show = useDrawings((s) => s.show);
  if (!Object.keys(drawingFiles).length) return null;
  return (
    <Button
      icon="pi pi-file-pdf"
      tooltip="Projektová dokumentácia"
      tooltipOptions={{ position: 'bottom' }}
      className="topbar__photo"
      outlined
      onClick={() => show({ doc: 'interier', page: 6, label: pageTitle({ doc: 'interier', page: 6 }) })}
      aria-label="Otvoriť projektovú dokumentáciu"
    />
  );
}

/** režim komentárov (ako „C“ vo Figme): klik do 3D položí špendlík */
function CommentToggle({ disabled }: { disabled: boolean }) {
  const mode = useComments((s) => s.mode);
  const setMode = useComments((s) => s.setMode);
  const open = useComments((s) => s.comments.filter((c) => !c.resolved).length);
  // kurzor „komentár“ nad 3D, kým je režim zapnutý
  useEffect(() => {
    document.body.classList.toggle('is-commenting', mode);
  }, [mode]);
  return (
    <span className="topbar__comment">
      <Button
        disabled={disabled}
        icon="pi pi-comment"
        tooltip={mode ? 'Ukončiť komentovanie (Esc)' : 'Pridať komentár (C)'}
        tooltipOptions={{ position: 'bottom' }}
        className={`topbar__photo${mode ? ' is-active' : ''}`}
        outlined={!mode}
        onClick={() => {
          setMode(!mode);
          if (!mode) useApp.getState().setLeftPanel('comments');
        }}
        aria-label={mode ? 'Ukončiť komentovanie' : 'Pridať komentár'}
        aria-pressed={mode}
      />
      {open > 0 && <span className="topbar__badge">{open}</span>}
    </span>
  );
}

const stateOptions: { label: string; value: ViewState }[] = [
  { label: 'Súčasný', value: 'current' },
  { label: 'Búranie', value: 'demolition' },
  { label: 'Nový', value: 'new' },
];

const modeOptions: { label: string; value: ViewMode }[] = [
  { label: 'Domček', value: 'dollhouse' },
  { label: 'Prechádzka', value: 'walk' },
  { label: 'Pôdorys', value: '2d' },
  // Fotky súčasného stavu sú skryté (na želanie); režim ostáva v kóde
];

const themeOptions: { label: string; value: ThemeMode; icon: string }[] = [
  { label: 'Svetlý režim', value: 'light', icon: 'pi-sun' },
  { label: 'Tmavý režim', value: 'dark', icon: 'pi-moon' },
  { label: 'Podľa systému', value: 'system', icon: 'pi-desktop' },
];

const sceneOptions = SCENY_FOTIEK.map((value) => ({ label: scenes[value].label, value }));

/** Uloží zobrazený realistický obraz ako PNG do počítača. */
async function savePhoto(name: string) {
  const blob = await useRealisticky.getState().uloz?.();
  if (!blob) return;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}

/** Horná lišta: stav bytu · 2D / 3D · scéna (variant povrchov pribudne v etape 5). */
export function TopBar() {
  const { viewState, viewMode, scene, setViewState, setViewMode, setScene, themeMode, setThemeMode } = useApp();

  return (
    <header className="topbar">
      <Logo />
      <Tooltip target=".mode-btn" position="bottom" showDelay={150} />
      <div className="topbar__controls">
        <SelectButton
          disabled={viewMode === 'photos'}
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
          className="topbar__modes"
          // iba ikony; názov ukáže bublina pri ukázaní myšou a čítačka obrazovky
          itemTemplate={(o: (typeof modeOptions)[number]) => (
            <span className="mode-btn" data-pr-tooltip={o.label}>
              <ModeIcon mode={o.value} />
              <span className="sr-only">{o.label}</span>
            </span>
          )}
          aria-label="Pohľad"
        />
        {/* výber svetla iba ak sú fotky pre viac scén */}
        {sceneOptions.length > 1 && (
        <Dropdown
          disabled={viewMode === '2d' || viewMode === 'photos'}
          value={scene}
          options={sceneOptions}
          onChange={(e) => setScene(e.value)}
          aria-label="Scéna"
          className="topbar__scene"
          panelClassName="scene-panel"
        />
        )}
        {/* tlačidlo je vždy na mieste (v 2D a fotkách neaktívne) – hlavička neposkakuje */}
        <Button
            disabled={viewMode !== 'dollhouse' && viewMode !== 'walk'}
            icon="pi pi-download"
            tooltip="Stiahnuť obrázok pohľadu"
            tooltipOptions={{ position: 'bottom' }}
            className="topbar__photo"
            onClick={() => void savePhoto(`rekonstrukcia-${viewState}-${scene}.png`)}
            aria-label="Uložiť obrázok aktuálneho 3D pohľadu"
          />
        <DocsButton />
        {KOMENTARE && <CommentToggle disabled={viewMode !== 'dollhouse' && viewMode !== 'walk'} />}
        <SelectButton
          value={themeMode}
          options={themeOptions}
          onChange={(e) => e.value && setThemeMode(e.value)}
          allowEmpty={false}
          className="topbar__theme"
          itemTemplate={(o: (typeof themeOptions)[number]) => (
            <span className="mode-btn" data-pr-tooltip={o.label}>
              <span className={`pi ${o.icon}`} aria-hidden="true" />
              <span className="sr-only">{o.label}</span>
            </span>
          )}
          aria-label="Vzhľad"
        />
      </div>
    </header>
  );
}
