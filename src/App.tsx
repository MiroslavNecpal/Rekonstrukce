import { useDecorTexLoaded } from './scene/decorTex';
import { TopBar } from './ui/TopBar';
import { RoomPanel } from './ui/RoomPanel';
import { Scene3D } from './scene/Scene3D';
import { Plan2D } from './plan2d/Plan2D';
import { PhotoGallery } from './ui/PhotoGallery';
import { SurfacePanel } from './ui/SurfacePanel';
import { DoorsToggle } from './ui/DoorsToggle';
import { WalkPad } from './ui/WalkPad';
import { jePohlad3D, useApp } from './store/useApp';
import { lazy, Suspense, useEffect, useMemo } from 'react';
import { applyTheme, resolveTheme, watchSystemTheme } from './themeMode';
import { decorUid, isDecorId } from './geometry/decor';
import { zlozByt } from './geometry/zlozenie';
import { ustalovac } from './geometry/zmeny';
import { povodnyByt } from './store/fotka';
import { decorType } from '../data/catalog/doplnky';
import { useDecor } from './store/decor';
import { DecorPanel } from './ui/DecorPanel';
import { PaintPanel } from './ui/PaintPanel';
import { ShelfPanel } from './ui/ShelfPanel';
import { SofaPanel } from './ui/SofaPanel';
import { SelectionPanel } from './ui/SelectionPanel';
import { CommentsPanel } from './ui/CommentsPanel';
import { LeftColumn } from './ui/LeftColumn';
import { DiningPanel } from './ui/DiningPanel';
import { CurtainsPanel } from './ui/CurtainsPanel';
import { KitchenTilePanel } from './ui/KitchenTilePanel';
import { KOMENTARE, useComments } from './store/comments';
import { useDrawings } from './store/drawings';
import { StahovanieNavrhu } from './ui/StahovanieNavrhu';
import { nacitajIndex } from './store/realisticky';
import { RealistickyStav } from './ui/RealistickyStav';

// prehliadač výkresov (pdf.js) sa načíta až pri prvom otvorení
const DrawingViewer = lazy(() => import('./ui/DrawingViewer'));

// spodný pruh s nápovedou ostáva iba pri fotkách (ovládanie prehliadača fotiek)
const hints = {
  photos: 'Klik na fotku = zväčšiť a priradiť miestnosť · šípky = ďalšia · Esc = zavrieť',
} as const;

const ustal = ustalovac();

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
  // návrh sa začne sťahovať hneď po otvorení stránky
  useEffect(() => void nacitajIndex(), []);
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
      if (KOMENTARE && (e.key === 'c' || e.key === 'C') && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const app = useApp.getState();
        if (app.viewMode !== 'dollhouse' && app.viewMode !== 'walk') return;
        c.setMode(!c.mode);
      } else if ((e.key === 'r' || e.key === 'R') && !e.metaKey && !e.ctrlKey && !e.altKey) {
        // R = otočiť vybraný doplnok o 15° doprava, Shift+R doľava (obraz na stene sa neotáča)
        if (useApp.getState().viewMode === 'photos') return;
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
  const building = useMemo(() => zlozByt({ sofa, dining, shelf, curtains, decor: decorItems }), [sofa, dining, shelf, curtains, decorItems]);
  // Domček a prechádzka = realistické fotky; čo má používateľ inak, sa do nich vloží
  const foteny = povodnyByt();
  const vObraze = useMemo(() => ustal(zlozByt({ sofa, dining, shelf, curtains, decor: decorItems })), [sofa, dining, shelf, curtains, decorItems]);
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
        {viewMode === '2d' && viewState === 'new' && (
          <LeftColumn>
            <SelectionPanel building={building} />
            <SurfacePanel />
            <SofaPanel building={building} />
            <DiningPanel />
            <CurtainsPanel />
            <ShelfPanel />
            <PaintPanel building={building} />
            <KitchenTilePanel />
            <DecorPanel />
          </LeftColumn>
        )}
        {viewMode === 'photos' && <PhotoGallery building={building} />}
        {jePohlad3D(viewMode) && !import.meta.env.VITE_FOTKY && <StahovanieNavrhu />}
        {jePohlad3D(viewMode) && (
          <>
            {compare ? (
              <div className="compare">
                <div className="compare__pane">
                  <Scene3D building={foteny} moj={vObraze} variantId={variantId} />
                  <span className="compare__label">{nameOf(variantId)}</span>
                </div>
                <div className="compare__pane">
                  <Scene3D building={foteny} moj={vObraze} variantId={compareId} />
                  <span className="compare__label">{nameOf(compareId)}</span>
                </div>
              </div>
            ) : (
              <Scene3D building={foteny} moj={vObraze} />
            )}
            {/* stĺpec panelov: miestnosti a pod nimi povrchy; dá sa potiahnuť do iného rohu */}
            <LeftColumn>
              <SelectionPanel building={vObraze} fotka />
              {!compare && <RoomPanel building={foteny} />}
              <SurfacePanel fotka />
              {!compare && (
                <>
                  <SofaPanel building={building} />
                  <DiningPanel />
                  <CurtainsPanel />
                  <ShelfPanel />
                  <PaintPanel building={foteny} />
                  <KitchenTilePanel />
                  <DecorPanel />
                </>
              )}
              {KOMENTARE && !compare && <CommentsPanel />}
            </LeftColumn>
          </>
        )}
        {viewMode !== 'photos' && <DoorsToggle building={building} />}
        {import.meta.env.VITE_FOTKY && <RealistickyStav />}
        {viewMode === 'walk' && <WalkPad />}
        {viewMode === 'photos' && <div className="stage__hint">{hints.photos}</div>}
      </main>
    </div>
  );
}
