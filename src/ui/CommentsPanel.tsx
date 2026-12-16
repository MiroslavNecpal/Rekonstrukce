import { Button } from 'primereact/button';
import { InputSwitch } from 'primereact/inputswitch';
import { useApp } from '../store/useApp';
import { commentNumbers, timeAgo, useComments, type Comment } from '../store/comments';
import { openComment } from './openThread';

const STATE_NAME = { current: 'Súčasný', demolition: 'Búranie', new: 'Nový' } as const;

export function CommentRow({ c, n }: { c: Comment; n: number }) {
  const openId = useComments((s) => s.openId);
  return (
    <button type="button" className={`clist__item${openId === c.id ? ' is-open' : ''}${c.resolved ? ' is-resolved' : ''}`} onClick={() => openComment(c)}>
      <span className="clist__num" aria-hidden="true">
        {c.resolved ? <i className="pi pi-check" /> : n}
      </span>
      <span className="clist__body">
        <span className="clist__text">{c.text}</span>
        <span className="clist__sub">
          {c.target ? c.target.label : 'bod v byte'} · {STATE_NAME[c.viewState]} · {timeAgo(c.at)}
          {c.resolved && ' · vyriešené'}
        </span>
      </span>
    </button>
  );
}

/** Panel komentárov: zoznam, pridanie, zobrazenie vyriešených a skrytie špendlíkov. */
export function CommentsPanel() {
  const open = useApp((s) => s.leftPanel === 'comments');
  const setLeftPanel = useApp((s) => s.setLeftPanel);
  const comments = useComments((s) => s.comments);
  const showResolved = useComments((s) => s.showResolved);
  const setShowResolved = useComments((s) => s.setShowResolved);
  const hidden = useComments((s) => s.hidden);
  const setHidden = useComments((s) => s.setHidden);
  const mode = useComments((s) => s.mode);
  const setMode = useComments((s) => s.setMode);
  const nums = commentNumbers(comments);
  const list = comments.filter((c) => showResolved || !c.resolved).sort((a, b) => (nums.get(b.id) ?? 0) - (nums.get(a.id) ?? 0));
  const openCount = comments.filter((c) => !c.resolved).length;

  return (
    <aside className={`surf comments${open ? '' : ' surf--closed'}`} aria-label="Komentáre">
      <button type="button" className="surf__toggle" onClick={() => setLeftPanel(open ? null : 'comments')} aria-expanded={open}>
        <span className="pi pi-comments" aria-hidden="true" /> Komentáre
        {openCount > 0 && <span className="surf__section-count">{openCount}</span>}
        <span className={`surf__chev pi ${open ? 'pi-chevron-up' : 'pi-chevron-down'}`} aria-hidden="true" />
      </button>
      {open && (
        <div className="sofa__body">
          <Button
            label={mode ? 'Klikni do 3D na miesto komentára…' : 'Pridať komentár (C)'}
            icon={mode ? 'pi pi-times' : 'pi pi-plus'}
            size="small"
            outlined={mode}
            onClick={() => {
              const app = useApp.getState();
              if (app.viewMode !== 'dollhouse' && app.viewMode !== 'walk') app.setViewMode('dollhouse');
              setMode(!mode);
            }}
          />
          <div className="clist__switches">
            <label className="clist__switch">
              <InputSwitch checked={showResolved} onChange={(e) => setShowResolved(!!e.value)} /> Zobraziť vyriešené
            </label>
            <label className="clist__switch">
              <InputSwitch checked={hidden} onChange={(e) => setHidden(!!e.value)} /> Skryť špendlíky
            </label>
          </div>
          {list.length ? (
            <div className="clist">
              {list.map((c) => (
                <CommentRow key={c.id} c={c} n={nums.get(c.id) ?? 0} />
              ))}
            </div>
          ) : (
            <p className="sofa__hint">{comments.length ? 'Všetky komentáre sú vyriešené.' : 'Zatiaľ žiadne komentáre. Klikni na „Pridať komentár“ a potom na miesto v 3D – stenu, nábytok, vypínač…'}</p>
          )}
        </div>
      )}
    </aside>
  );
}
