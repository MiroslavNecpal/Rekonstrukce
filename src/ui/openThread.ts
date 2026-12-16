import { useApp } from '../store/useApp';
import { useComments, type Comment } from '../store/comments';

/** otvorí komentár: prepne stav bytu a 3D pohľad, ak treba */
export function openComment(c: Comment) {
  const app = useApp.getState();
  if (app.viewState !== c.viewState) app.setViewState(c.viewState);
  if (app.viewMode !== 'dollhouse' && app.viewMode !== 'walk') app.setViewMode('dollhouse');
  if (app.compareId) app.setCompare(null);
  useComments.getState().setHidden(false);
  useComments.getState().setOpen(c.id);
}
