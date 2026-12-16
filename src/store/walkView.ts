import { create } from 'zustand';

const STORAGE = 'rekonstrukce.walkAvatar';

/** prechádzka: false = pohľad očami, true = panáčik a kamera za ním (ukladá sa v prehliadači) */
export const useWalkView = create<{ avatar: boolean; setAvatar: (on: boolean) => void }>((set) => ({
  avatar: (() => {
    try {
      return localStorage.getItem(STORAGE) === '1';
    } catch {
      return false;
    }
  })(),
  setAvatar: (avatar) => {
    try {
      localStorage.setItem(STORAGE, avatar ? '1' : '0');
    } catch {
      /* súkromný režim – ignorovať */
    }
    set({ avatar });
  },
}));
