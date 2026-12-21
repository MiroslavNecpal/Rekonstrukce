import { create } from 'zustand';
import type { DrawingRef } from '../../data/building/vykresy';

/** otvorený výkres v prehliadači (null = zavretý) */
type DrawingsState = {
  open: DrawingRef | null;
  /** ďalšie výkresy k vybranému prvku (prepínanie v okne) */
  related: DrawingRef[];
  show: (ref: DrawingRef, related?: DrawingRef[]) => void;
  close: () => void;
};

export const useDrawings = create<DrawingsState>((set) => ({
  open: null,
  related: [],
  show: (open, related = []) => set({ open, related }),
  close: () => set({ open: null, related: [] }),
}));
