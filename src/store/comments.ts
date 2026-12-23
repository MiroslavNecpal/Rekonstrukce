import { create } from 'zustand';
import type { ViewState } from '../types/model';

/**
 * Komentáre: špendlík na bode v 3D (prípadne na prvku) s textom. Text sa dá upraviť, zmazať
 * alebo označiť ako vyriešený. Ukladajú sa v prehliadači.
 */
/** komentáre sú dočasne skryté v celej aplikácii; uložené ostávajú v prehliadači */
export const KOMENTARE: boolean = false;
export type CommentTarget = { kind: 'fixture' | 'door' | 'electro' | 'room'; id: string; label: string };
export type Comment = {
  id: string;
  /** bod v byte (mm; x na východ, y na sever, z nad podlahou) */
  pos: { x: number; y: number; z: number };
  viewState: ViewState;
  target?: CommentTarget;
  text: string;
  /** čas vytvorenia a poslednej úpravy (ISO) */
  at: string;
  edited?: string;
  resolved: boolean;
};
/** špendlík je položený, text sa ešte píše */
export type CommentDraft = { pos: Comment['pos']; viewState: ViewState; target?: CommentTarget };

const KEY = 'rekonstrukcia.komentare.v2';
const OLD_KEY = 'rekonstrukcia.komentare.v1';

const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

export function isComment(c: unknown): c is Comment {
  const o = c as Comment;
  const num = (n: unknown) => typeof n === 'number' && Number.isFinite(n);
  return (
    !!o &&
    typeof o.id === 'string' &&
    !!o.pos && num(o.pos.x) && num(o.pos.y) && num(o.pos.z) &&
    (o.viewState === 'current' || o.viewState === 'demolition' || o.viewState === 'new') &&
    typeof o.text === 'string' &&
    typeof o.at === 'string' &&
    typeof o.resolved === 'boolean'
  );
}

function load(): Comment[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (Array.isArray(raw)) return raw.filter(isComment);
    // staršia verzia (vlákna so správami) → komentár = prvá správa
    const old = JSON.parse(localStorage.getItem(OLD_KEY) ?? '[]');
    if (!Array.isArray(old)) return [];
    const migrated: unknown[] = old.map((t) => (t?.msgs?.[0] ? { id: t.id, pos: t.pos, viewState: t.viewState, target: t.target, text: t.msgs[0].text, at: t.msgs[0].at, resolved: !!t.resolved } : null));
    return migrated.filter(isComment);
  } catch {
    return [];
  }
}
function save(list: Comment[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    /* plné úložisko – komentáre ostanú aspoň do zatvorenia stránky */
  }
}

type CommentsState = {
  comments: Comment[];
  /** režim komentovania: klik v 3D položí špendlík (kláves C) */
  mode: boolean;
  setMode: (on: boolean) => void;
  draft: CommentDraft | null;
  setDraft: (d: CommentDraft | null) => void;
  /** otvorený komentár */
  openId: string | null;
  setOpen: (id: string | null) => void;
  showResolved: boolean;
  setShowResolved: (on: boolean) => void;
  /** skryť všetky špendlíky (napr. na čistý obrázok) */
  hidden: boolean;
  setHidden: (on: boolean) => void;
  add: (draft: CommentDraft, text: string) => string | null;
  edit: (id: string, text: string) => void;
  remove: (id: string) => void;
  setResolved: (id: string, resolved: boolean) => void;
};

export const useComments = create<CommentsState>((set, get) => {
  const commit = (comments: Comment[]) => {
    save(comments);
    return { comments };
  };
  return {
    comments: load(),
    mode: false,
    setMode: (on) => set({ mode: on, draft: on ? get().draft : null, ...(on ? { hidden: false } : {}) }),
    draft: null,
    setDraft: (d) => set({ draft: d, openId: d ? null : get().openId }),
    openId: null,
    setOpen: (id) => set({ openId: id, draft: id ? null : get().draft }),
    showResolved: false,
    setShowResolved: (on) => set({ showResolved: on }),
    hidden: false,
    setHidden: (on) => set({ hidden: on, ...(on ? { mode: false, draft: null, openId: null } : {}) }),
    add: (draft, text) => {
      const t = text.trim();
      if (!t) return null;
      const c: Comment = {
        id: uid(),
        pos: { x: Math.round(draft.pos.x), y: Math.round(draft.pos.y), z: Math.round(draft.pos.z) },
        viewState: draft.viewState,
        ...(draft.target ? { target: draft.target } : {}),
        text: t,
        at: new Date().toISOString(),
        resolved: false,
      };
      // po pridaní sa karta zavrie – komentár ostane na mieste ako špendlík
      set({ ...commit([...get().comments, c]), draft: null, openId: null });
      return c.id;
    },
    edit: (id, text) => {
      const t = text.trim();
      if (!t) return;
      set(commit(get().comments.map((c) => (c.id === id && c.text !== t ? { ...c, text: t, edited: new Date().toISOString() } : c))));
    },
    remove: (id) => set({ ...commit(get().comments.filter((c) => c.id !== id)), openId: get().openId === id ? null : get().openId }),
    setResolved: (id, resolved) => set(commit(get().comments.map((c) => (c.id === id ? { ...c, resolved } : c)))),
  };
});

/** poradové číslo komentára (podľa času vzniku) – na špendlíku a v zozname */
export function commentNumbers(list: Comment[]): Map<string, number> {
  const sorted = [...list].sort((a, b) => a.at.localeCompare(b.at));
  return new Map(sorted.map((c, i) => [c.id, i + 1]));
}

export function timeAgo(iso: string, now = Date.now()): string {
  const s = Math.round((new Date(iso).getTime() - now) / 1000);
  const rtf = new Intl.RelativeTimeFormat('sk', { numeric: 'auto' });
  const a = Math.abs(s);
  if (a < 60) return 'práve teraz';
  if (a < 3600) return rtf.format(Math.round(s / 60), 'minute');
  if (a < 86400) return rtf.format(Math.round(s / 3600), 'hour');
  if (a < 86400 * 7) return rtf.format(Math.round(s / 86400), 'day');
  return new Date(iso).toLocaleDateString('sk', { day: 'numeric', month: 'numeric', year: 'numeric' });
}
