import { create } from 'zustand';
import { clampShelf, SHELF_DEFAULT, type ShelfOptions } from '../../data/building/regal';
import type { ViewState } from '../types/model';
import type { Selection } from '../geometry/selection';
import { loadThemeMode, saveThemeMode, type ThemeMode } from '../themeMode';
import type { SceneId } from '../scene/sun';
import { clampCurtains, CURTAINS_DEFAULT, type CurtainOptions } from '../../data/building/zaclony';
import { byt3kk } from '../../data/building/byt-3kk';
import { clampKitchenTile, KITCHEN_TILE_DEFAULT, type KitchenTile } from '../../data/building/dlazba-kuchyna';
import { clampDining, clampSofa, DINING_DEFAULT, SOFA_DEFAULT, type DiningOptions, type SofaOptions } from '../../data/building/zariadenie-nove';
import { decorById } from '../../data/catalog/povrchy';
import { jungById } from '../../data/catalog/jung';
import { isAllowed, isPaint, PAINT_ROOMS, presetVariants, type RoomPaint, type SurfaceId, type Variant } from '../../data/variants/varianty';

export type { SceneId };

/** Domček = 3D bez stropu zhora, Prechádzka = pohľad očami, 2D = pôdorys, Fotky = súčasný stav. */
export type ViewMode = 'dollhouse' | 'walk' | '2d' | 'photos';

/** pohľady, ktoré sa ukazujú iba ako realistické fotky */
export const jePohlad3D = (m: ViewMode) => m === 'dollhouse' || m === 'walk';
/** fotky sú iba pre nový stav bytu a tieto scény; iné nastavenie sa v 3D nedá zvoliť */
export const SCENY_FOTIEK: SceneId[] = ['summer'];
const prepni = (s: { scene: SceneId }, viewMode: ViewMode) =>
  jePohlad3D(viewMode)
    ? { viewMode, viewState: 'new' as const, scene: SCENY_FOTIEK.includes(s.scene) ? s.scene : SCENY_FOTIEK[0] }
    : { viewMode, picking: false, picked: [] as string[] };

export type LeftPanel = 'rooms' | 'surfaces' | 'sofa' | 'dining' | 'kitTile' | 'curtains' | 'shelf' | 'paint' | 'decor' | 'selected' | 'comments' | null;

type AppState = {
  viewState: ViewState;
  viewMode: ViewMode;
  scene: SceneId;
  /** miestnosť, do ktorej sa má prechádzka presunúť; `nonce` vynúti skok aj do tej istej */
  walkTarget: { roomId: string; nonce: number } | null;
  /** miestnosť, v ktorej práve stojím (pre zvýraznenie v paneli) */
  currentRoomId: string | null;
  /** ľavý stĺpec ako akordeón: otvorený je vždy najviac jeden panel */
  leftPanel: LeftPanel;
  setLeftPanel: (p: LeftPanel) => void;
  /** prvok vybraný klikom v 3D – vľavo sa otvorí jeho panel s voľbami */
  selected: Selection | null;
  select: (s: Selection | null) => void;
  /** tvar a veľkosť gauča – ukladá sa v prehliadači */
  sofa: SofaOptions;
  setSofa: (o: Partial<SofaOptions>) => void;
  resetSofa: () => void;
  /** jedálenský stôl a stoličky: poloha, priemer, počet – ukladá sa v prehliadači */
  dining: DiningOptions;
  /** regál na kvety na konci linky: variant a rastliny */
  shelf: ShelfOptions;
  setShelf: (o: Partial<ShelfOptions>) => void;
  setDining: (o: Partial<DiningOptions>) => void;
  resetDining: () => void;
  curtains: CurtainOptions;
  setCurtains: (o: Partial<CurtainOptions>) => void;
  resetCurtains: () => void;
  kitTile: KitchenTile;
  setKitTile: (o: Partial<KitchenTile>) => void;
  resetKitTile: () => void;
  setViewState: (s: ViewState) => void;
  setViewMode: (m: ViewMode) => void;
  setScene: (s: SceneId) => void;
  walkTo: (roomId: string) => void;
  setCurrentRoom: (roomId: string | null) => void;
  /** varianty povrchov (etapa 5) – ukladajú sa v prehliadači */
  variants: Variant[];
  variantId: string;
  /** druhý variant pre porovnanie vedľa seba; null = bez porovnania */
  compareId: string | null;
  /** zatvorené dvere (id otvoru); ostatné sú otvorené */
  doorsClosed: Record<string, boolean>;
  /** rozmery nábytku v prechádzke */
  showDims: boolean;
  setShowDims: (on: boolean) => void;
  toggleDoor: (id: string) => void;
  setAllDoors: (closed: boolean, ids: string[]) => void;
  /** otvorené dvierka skríň (kľúč z frontKey); ostatné sú zatvorené */
  frontsOpen: Record<string, boolean>;
  toggleFront: (key: string) => void;
  setAllFronts: (open: boolean, keys: string[]) => void;
  setVariant: (id: string) => void;
  setCompare: (id: string | null) => void;
  setSurface: (variantId: string, surface: SurfaceId, item: string) => void;
  /** farba stien alebo stropu miestnosti vo variante */
  setRoomPaint: (variantId: string, roomId: string, part: keyof RoomPaint, paint: string) => void;
  /** dekor vybraných dielov (kľúče `kus#index`); null = späť na spoločný povrch */
  setPartDecor: (variantId: string, keys: string[], decor: string | null) => void;
  /** farba rámčeka iba pre dané vypínače / zásuvky; null = späť na spoločnú farbu */
  setElectroColor: (variantId: string, ids: string[], color: string | null) => void;
  /** výber viacerých častí klikom (pred potvrdením zmeny dekoru); id štítkov častí */
  /** vzhľad aplikácie: svetlý / tmavý / podľa systému – ukladá sa v prehliadači */
  themeMode: ThemeMode;
  setThemeMode: (m: ThemeMode) => void;
  picking: boolean;
  picked: string[];
  setPicking: (on: boolean) => void;
  togglePicked: (labelId: string) => void;
  addVariant: () => void;
  resetVariant: (id: string) => void;
};

const STORAGE = 'rekonstrukcia.varianty.v1';
const SOFA_STORAGE = 'rekonstrukcia.gauc.v1';
const CURTAINS_STORAGE = 'rekonstrukcia.zaclony.v1';
const CEILING = byt3kk.ceilingHeight;

function loadCurtains(): CurtainOptions {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(CURTAINS_STORAGE) : null;
    return raw ? clampCurtains(JSON.parse(raw) as Partial<CurtainOptions>, CEILING) : CURTAINS_DEFAULT;
  } catch {
    return CURTAINS_DEFAULT;
  }
}

function saveCurtains(o: CurtainOptions) {
  try {
    localStorage.setItem(CURTAINS_STORAGE, JSON.stringify(o));
  } catch {
    /* súkromný režim – ignorovať */
  }
}

const KIT_TILE_STORAGE = 'rekonstrukcia.dlazba-kuchyna.v1';

function loadKitTile(): KitchenTile {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(KIT_TILE_STORAGE) : null;
    return raw ? clampKitchenTile(JSON.parse(raw) as Partial<KitchenTile>) : KITCHEN_TILE_DEFAULT;
  } catch {
    return KITCHEN_TILE_DEFAULT;
  }
}

function saveKitTile(o: KitchenTile) {
  try {
    localStorage.setItem(KIT_TILE_STORAGE, JSON.stringify(o));
  } catch {
    /* súkromný režim – ignorovať */
  }
}

const SHELF_STORAGE = 'rekonstrukcia.regal.v1';

function loadShelf(): ShelfOptions {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(SHELF_STORAGE) : null;
    return raw ? clampShelf(JSON.parse(raw) as Partial<ShelfOptions>) : SHELF_DEFAULT;
  } catch {
    return SHELF_DEFAULT;
  }
}

const DINING_STORAGE = 'rekonstrukcia.jedalen.v1';

function loadDining(): DiningOptions {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(DINING_STORAGE) : null;
    return raw ? clampDining(JSON.parse(raw) as Partial<DiningOptions>) : DINING_DEFAULT;
  } catch {
    return DINING_DEFAULT;
  }
}

function saveDining(o: DiningOptions) {
  try {
    localStorage.setItem(DINING_STORAGE, JSON.stringify(o));
  } catch {
    /* súkromný režim – ignorovať */
  }
}

function loadSofa(): SofaOptions {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(SOFA_STORAGE) : null;
    return raw ? clampSofa(JSON.parse(raw) as Partial<SofaOptions>) : SOFA_DEFAULT;
  } catch {
    return SOFA_DEFAULT;
  }
}

function saveSofa(o: SofaOptions) {
  try {
    localStorage.setItem(SOFA_STORAGE, JSON.stringify(o));
  } catch {
    /* súkromný režim – ignorovať */
  }
}

function loadVariants(): Variant[] {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE) : null;
    if (!raw) return presetVariants;
    const saved = JSON.parse(raw) as Variant[];
    // neplatné hodnoty (napr. nie protišmyk v sprche) nahradiť predvolenou
    return saved.map((v) => {
      const base = presetVariants.find((p) => p.id === v.id) ?? presetVariants[0];
      const surfaces = { ...base.surfaces };
      for (const k of Object.keys(surfaces) as SurfaceId[]) {
        if (v.surfaces?.[k] && isAllowed(k, v.surfaces[k])) surfaces[k] = v.surfaces[k];
      }
      const rooms = Object.fromEntries(
        PAINT_ROOMS.map((r) => {
          const saved = v.rooms?.[r];
          const def = base.rooms[r];
          return [r, { wall: saved && isPaint(saved.wall) ? saved.wall : def.wall, ceiling: saved && isPaint(saved.ceiling) ? saved.ceiling : def.ceiling }];
        }),
      );
      const parts = Object.fromEntries(Object.entries(v.parts ?? {}).filter(([, d]) => typeof d === 'string' && !!decorById(d)));
      const electro = Object.fromEntries(Object.entries(v.electro ?? {}).filter(([, c]) => typeof c === 'string' && !!jungById(c)));
      return { id: v.id, name: v.name, surfaces, rooms, ...(Object.keys(parts).length ? { parts } : {}), ...(Object.keys(electro).length ? { electro } : {}) };
    });
  } catch {
    return presetVariants;
  }
}

function save(variants: Variant[]) {
  try {
    localStorage.setItem(STORAGE, JSON.stringify(variants));
  } catch {
    /* súkromný režim – ignorovať */
  }
}

export const useApp = create<AppState>((set) => ({
  viewState: 'new',
  viewMode: 'dollhouse',
  scene: 'summer',
  walkTarget: null,
  currentRoomId: null,
  leftPanel: null,
  setLeftPanel: (leftPanel) => set({ leftPanel }),
  selected: null,
  select: (selected) => set(selected ? { selected, leftPanel: 'selected', picking: false, picked: [] } : { selected: null, picking: false, picked: [] }),
  sofa: loadSofa(),
  setSofa: (o) =>
    set((s) => {
      const sofa = clampSofa({ ...s.sofa, ...o });
      saveSofa(sofa);
      return { sofa };
    }),
  resetSofa: () => {
    saveSofa(SOFA_DEFAULT);
    set({ sofa: SOFA_DEFAULT });
  },
  curtains: loadCurtains(),
  setCurtains: (o) =>
    set((s) => {
      const curtains = clampCurtains({ ...s.curtains, ...o }, CEILING);
      saveCurtains(curtains);
      return { curtains };
    }),
  resetCurtains: () => {
    saveCurtains(CURTAINS_DEFAULT);
    set({ curtains: CURTAINS_DEFAULT });
  },
  kitTile: loadKitTile(),
  setKitTile: (o) =>
    set((s) => {
      const kitTile = clampKitchenTile({ ...s.kitTile, ...o });
      saveKitTile(kitTile);
      return { kitTile };
    }),
  resetKitTile: () => {
    saveKitTile(KITCHEN_TILE_DEFAULT);
    set({ kitTile: KITCHEN_TILE_DEFAULT });
  },
  shelf: loadShelf(),
  setShelf: (o) =>
    set((s) => {
      const shelf = clampShelf({ ...s.shelf, ...o });
      try {
        localStorage.setItem(SHELF_STORAGE, JSON.stringify(shelf));
      } catch {
        /* súkromný režim – ignorovať */
      }
      return { shelf };
    }),
  dining: loadDining(),
  setDining: (o) =>
    set((s) => {
      const dining = clampDining({ ...s.dining, ...o });
      saveDining(dining);
      return { dining };
    }),
  resetDining: () => {
    saveDining(DINING_DEFAULT);
    set({ dining: DINING_DEFAULT });
  },
  // súčasný stav a búranie nemajú fotky → ukážu sa v pôdoryse
  setViewState: (viewState) => set((s) => (viewState !== 'new' && jePohlad3D(s.viewMode) ? { ...prepni(s, '2d'), viewState } : { viewState })),
  setViewMode: (viewMode) => set((s) => prepni(s, viewMode)),
  setScene: (scene) => set(SCENY_FOTIEK.includes(scene) ? { scene } : {}),
  walkTo: (roomId) => set((s) => ({ ...prepni(s, 'walk'), walkTarget: { roomId, nonce: Date.now() } })),
  setCurrentRoom: (currentRoomId) => set((s) => (s.currentRoomId === currentRoomId ? s : { currentRoomId })),
  variants: loadVariants(),
  variantId: 'A',
  compareId: null,
  doorsClosed: {},
  showDims: false,
  setShowDims: (showDims) => set({ showDims }),
  toggleDoor: (id) => set((s) => ({ doorsClosed: { ...s.doorsClosed, [id]: !s.doorsClosed[id] } })),
  setAllDoors: (closed, ids) => set({ doorsClosed: Object.fromEntries(ids.map((id) => [id, closed])) }),
  frontsOpen: {},
  // pri výbere častí klik dvierka neotvára
  toggleFront: (key) => set((s) => (s.picking ? {} : { frontsOpen: { ...s.frontsOpen, [key]: !s.frontsOpen[key] } })),
  setAllFronts: (open, keys) => set({ frontsOpen: Object.fromEntries(keys.map((k) => [k, open])) }),
  setVariant: (variantId) => set({ variantId }),
  setCompare: (compareId) => set({ compareId }),
  setSurface: (variantId, surface, item) =>
    set((s) => {
      if (!isAllowed(surface, item)) return s;
      const variants = s.variants.map((v) =>
        v.id === variantId ? { ...v, surfaces: { ...v.surfaces, [surface]: item } } : v,
      );
      save(variants);
      return { variants };
    }),
  setPartDecor: (variantId, keys, decor) =>
    set((s) => {
      if (decor !== null && !decorById(decor)) return {};
      const variants = s.variants.map((v) => {
        if (v.id !== variantId) return v;
        const parts = { ...(v.parts ?? {}) };
        for (const k of keys) {
          if (decor === null) delete parts[k];
          else parts[k] = decor;
        }
        return { ...v, parts };
      });
      save(variants);
      return { variants };
    }),
  themeMode: loadThemeMode(),
  setThemeMode: (themeMode) => {
    saveThemeMode(themeMode);
    set({ themeMode });
  },
  setElectroColor: (variantId, ids, color) =>
    set((s) => {
      if (color !== null && !jungById(color)) return {};
      const variants = s.variants.map((v) => {
        if (v.id !== variantId) return v;
        const electro = { ...(v.electro ?? {}) };
        for (const id of ids) {
          if (color === null) delete electro[id];
          else electro[id] = color;
        }
        return { ...v, electro };
      });
      save(variants);
      return { variants };
    }),
  picking: false,
  picked: [],
  setPicking: (picking) => set({ picking, picked: [] }),
  togglePicked: (id) => set((s) => ({ picked: s.picked.includes(id) ? s.picked.filter((x) => x !== id) : [...s.picked, id] })),
  setRoomPaint: (variantId, roomId, part, paint) =>
    set((s) => {
      if (!isPaint(paint)) return {};
      const variants = s.variants.map((v) =>
        v.id === variantId ? { ...v, rooms: { ...v.rooms, [roomId]: { ...v.rooms[roomId], [part]: paint } } } : v,
      );
      save(variants);
      return { variants };
    }),
  addVariant: () =>
    set((s) => {
      const base = s.variants.find((v) => v.id === s.variantId) ?? s.variants[0];
      const letters = 'ABCDEFGHIJ'.split('');
      const id = letters.find((l) => !s.variants.some((v) => v.id === l)) ?? `V${s.variants.length + 1}`;
      const variants = [...s.variants, { id, name: `${id} – vlastný`, surfaces: { ...base.surfaces }, rooms: structuredClone(base.rooms) }];
      save(variants);
      return { variants, variantId: id };
    }),
  resetVariant: (id) =>
    set((s) => {
      const preset = presetVariants.find((p) => p.id === id);
      const variants = preset
        ? s.variants.map((v) => (v.id === id ? preset : v))
        : s.variants.filter((v) => v.id !== id);
      save(variants);
      return { variants, variantId: preset ? id : 'A', compareId: s.compareId === id && !preset ? null : s.compareId };
    }),
}));
