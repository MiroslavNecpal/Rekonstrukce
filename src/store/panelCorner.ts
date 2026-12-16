import { create } from 'zustand';

/** roh plochy, v ktorom stojí stĺpec panelov: tl = vľavo hore, br = vpravo dole */
export type Corner = 'tl' | 'tr' | 'bl' | 'br';

const STORAGE = 'rekonstrukce.panelCorner';
const CORNERS: Corner[] = ['tl', 'tr', 'bl', 'br'];

function loadCorner(): Corner {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE) : null;
    return CORNERS.includes(raw as Corner) ? (raw as Corner) : 'tl';
  } catch {
    return 'tl';
  }
}

/** roh panelov – ukladá sa v prehliadači; podľa neho sa uhýbajú aj tlačidlá dverí */
export const usePanelCorner = create<{ corner: Corner; setCorner: (c: Corner) => void }>((set) => ({
  corner: loadCorner(),
  setCorner: (corner) => {
    try {
      localStorage.setItem(STORAGE, corner);
    } catch {
      /* súkromný režim – ignorovať */
    }
    set({ corner });
  },
}));
