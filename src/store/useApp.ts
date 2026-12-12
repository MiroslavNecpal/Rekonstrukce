import { create } from 'zustand';
import type { ViewState } from '../types/model';

export type ViewMode = '3d' | '2d';
export type SceneId = 'morning' | 'summer' | 'winter' | 'evening';

type AppState = {
  viewState: ViewState;
  viewMode: ViewMode;
  scene: SceneId;
  setViewState: (s: ViewState) => void;
  setViewMode: (m: ViewMode) => void;
  setScene: (s: SceneId) => void;
};

export const useApp = create<AppState>((set) => ({
  viewState: 'new',
  viewMode: '3d',
  scene: 'summer',
  setViewState: (viewState) => set({ viewState }),
  setViewMode: (viewMode) => set({ viewMode }),
  setScene: (scene) => set({ scene }),
}));
