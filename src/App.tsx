import { useDecorTexLoaded } from './scene/decorTex';
import { TopBar } from './ui/TopBar';
import { RoomPanel } from './ui/RoomPanel';
import { Scene3D } from './scene/Scene3D';
import { Plan2D } from './plan2d/Plan2D';
import { PhotoGallery } from './ui/PhotoGallery';
import { SurfacePanel } from './ui/SurfacePanel';
import { DoorsToggle } from './ui/DoorsToggle';
import { WalkPad } from './ui/WalkPad';
import { useApp } from './store/useApp';
import { lazy, Suspense, useEffect, useMemo } from 'react';
import { applyTheme, resolveTheme, watchSystemTheme } from './themeMode';
import { byt3kk } from '../data/building/byt-3kk';
import { withSofa } from './geometry/sofa';
import { withDining } from './geometry/dining';
import { withShelf } from './geometry/shelf';
import { decorUid, isDecorId, withDecor } from './geometry/decor';
import { decorType } from '../data/catalog/doplnky';
import { useDecor } from './store/decor';
import { DecorPanel } from './ui/DecorPanel';
import { SofaPanel } from './ui/SofaPanel';
import { SelectionPanel } from './ui/SelectionPanel';
import { CommentsPanel } from './ui/CommentsPanel';
import { LeftColumn } from './ui/LeftColumn';
import { DiningPanel } from './ui/DiningPanel';
import { CurtainsPanel } from './ui/CurtainsPanel';
import { CURTAIN_ID, curtainFixtures } from '../data/building/zaclony';
import { KitchenTilePanel } from './ui/KitchenTilePanel';
import { useComments } from './store/comments';
import { useDrawings } from './store/drawings';

// prehliadač výkresov (pdf.js) sa načíta až pri prvom otvorení
const DrawingViewer = lazy(() => import('./ui/DrawingViewer'));

// spodný pruh s nápovedou ostáva iba pri fotkách (ovládanie prehliadača fotiek)
const hints = {
  photos: 'Klik na fotku = zväčšiť a priradiť miestnosť · šípky = ďalšia · Esc = zavrieť',
} as const;

export default function App() {
  // index stiahnutých vzoriek dekorov – po načítaní sa náhľady v ponukách prekreslia fotkou
  useDecorTexLoaded();
  const viewMode = useApp((s) => s.viewMode);
  const viewState = useApp((s) => s.viewState);
  const variantId = useApp((s) => s.variantId);
  const compareId = useApp((s) => s.compareId);
  const variants = useApp((s) => s.variants);
  const sofa = useApp((s) => s.sofa);
  const dining = useApp((s) => s.dining);
  const themeMode = useApp((s) => s.themeMode);
  const drawingOpen = useDrawings((s) => s.open !== null);
  // vzhľad: pri „podľa systému“ sleduje aj zmenu v systéme počas behu
  useEffect(() => {
    applyTheme(resolveTheme(themeMode));
    return themeMode === 'system' ? watchSystemTheme(() => applyTheme(resolveTheme('system'))) : undefined;
  }, [themeMode]);
  // klávesy ako vo Figme: C = komentovať, Esc = zrušiť
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
      const c = useComments.getState();
      if ((e.key === 'c' || e.key === 'C') && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const app = useApp.getState();
        if (app.viewMode !== 'dollhouse' && app.viewMode !== 'walk') return;
        c.setMode(!c.mode);
      } else if ((e.key === 'r' || e.key === 'R') && !e.metaKey && !e.ctrlKey && !e.altKey) {
        // R = otočiť vybraný doplnok o 15° doprava, Shift+R doľava (obraz na stene sa neotáča)
        const sel = useApp.getState().selected;
        if (sel?.kind !== 'fixture' || !isDecorId(sel.id)) return;
        const d = useDecor.getState().items.find((x) => x.uid === decorUid(sel.id));
        if (!d || decorType(d.type)?.mount === 'wall') return;
        e.preventDefault();
        useDecor.getState().update(d.uid, { rot: d.rot + (e.shiftKey ? 15 : -15) });
      } else if (e.key === 'Escape') {
        if (c.draft) c.setDraft(null);
        else if (c.openId) c.setOpen(null);
        else if (c.mode) c.setMode(false);
        else if (useDecor.getState().placing) useDecor.getState().setPlacing(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  // gauč a jedálenský kút podľa voľby používateľa – 2D aj 3D dostanú rovnaké dáta
  const curtains = useApp((s) => s.curtains);
  const shelf = useApp((s) => s.shelf);
  const decorItems = useDecor((s) => s.items);
  const building = useMemo(() => {
    const b = withShelf(withDining(withSofa(byt3kk, sofa), dining), shelf);
    // záclony v obývačke (voliteľné) – rovnaké dáta pre 2D aj 3D
    const withCurtains = { ...b, fixtures: [...(b.fixtures ?? []).filter((f) => f.id !== CURTAIN_ID), ...curtainFixtures(curtains, b.ceilingHeight)] };
    // doplnky pridané používateľom (rastliny, stromček, veci na linke)
    return withDecor(withCurtains, decorItems);
  }, [sofa, dining, shelf, curtains, decorItems]);
  const nameOf = (id: string) => variants.find((v) => v.id === id)?.name ?? id;
  const compare = viewState === 'new' && compareId && viewMode === 'dollhouse';

  return (
    <div className="app">
      <TopBar />
      {drawingOpen && (
        <Suspense fallback={null}>
          <DrawingViewer />
        </Suspense>
      )}
      <main className="stage">
        {viewMode === '2d' && <Plan2D building={building} />}
        {viewMode === 'photos' && <PhotoGallery building={building} />}
        {(viewMode === 'dollhouse' || viewMode === 'walk') && (
          <>
            {compare ? (
              <div className="compare">
                <div className="compare__pane">
                  <Scene3D building={building} variantId={variantId} />
                  <span className="compare__label">{nameOf(variantId)}</span>
                </div>
                <div className="compare__pane">
                  <Scene3D building={building} variantId={compareId} />
                  <span className="compare__label">{nameOf(compareId)}</span>
                </div>
              </div>
            ) : (
              <Scene3D building={building} />
            )}
            {/* stĺpec panelov: miestnosti a pod nimi povrchy; dá sa potiahnuť do iného rohu */}
            <LeftColumn>
              {viewState === 'new' && <SelectionPanel building={building} />}
              {!compare && <RoomPanel building={building} />}
              {viewState === 'new' && <SurfacePanel />}
              {viewState === 'new' && <SofaPanel building={building} />}
              {viewState === 'new' && <DiningPanel />}
              {viewState === 'new' && <CurtainsPanel />}
              {viewState === 'new' && <KitchenTilePanel />}
              {viewState === 'new' && <DecorPanel />}
              {!compare && <CommentsPanel />}
            </LeftColumn>
          </>
        )}
        {viewMode !== 'photos' && <DoorsToggle building={building} />}
        {viewMode === 'walk' && <WalkPad />}
        {viewMode === 'photos' && <div className="stage__hint">{hints.photos}</div>}
      </main>
    </div>
  );
}
