import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Html } from '@react-three/drei';
import type { ThreeEvent } from '@react-three/fiber';
import type { Object3D } from 'three';
import { useApp } from '../store/useApp';
import { commentNumbers, timeAgo, useComments, type Comment, type CommentTarget } from '../store/comments';

const MM = 1 / 1000;
const at = (p: Comment['pos']): [number, number, number] => [p.x * MM, p.z * MM, -p.y * MM];

/** prvok (nábytok, dvere, vypínač), na ktorý klik trafil – podľa userData skupiny */
function targetOf(o: Object3D | null): CommentTarget | undefined {
  for (let x = o; x; x = x.parent) {
    const t = x.userData?.target as CommentTarget | undefined;
    if (t) return t;
  }
  return undefined;
}

/**
 * Obal stavby: v režime komentárov prvý zásah kliku položí špendlík (bod v mm + prvok pod ním).
 * Ostatné obsluhy kliku (výber, otváranie dvierok) v tomto režime nič nerobia a klik prepustia sem.
 */
export function CommentCatcher({ children, enabled = true }: { children: ReactNode; enabled?: boolean }) {
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    const c = useComments.getState();
    if (!enabled || !c.mode || e.delta > 6) return;
    e.stopPropagation();
    const hit = e.intersections[0] ?? e;
    const p = hit.point;
    c.setDraft({ pos: { x: p.x / MM, y: -p.z / MM, z: p.y / MM }, viewState: useApp.getState().viewState, target: targetOf(hit.object) });
  };
  return <group onClick={onClick}>{children}</group>;
}

/** udalosti z kariet komentárov nesmú prepadnúť do 3D (výber, nový špendlík, otáčanie pohľadu) */
const stop = {
  onPointerDown: (e: React.SyntheticEvent) => e.stopPropagation(),
  onPointerUp: (e: React.SyntheticEvent) => e.stopPropagation(),
  onClick: (e: React.SyntheticEvent) => e.stopPropagation(),
  onWheel: (e: React.SyntheticEvent) => e.stopPropagation(),
  onDoubleClick: (e: React.SyntheticEvent) => e.stopPropagation(),
};

/** karta vedľa špendlíka – otvorí sa tam, kde je na obrazovke miesto (dole/hore, vpravo/vľavo) */
function Card({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [side, setSide] = useState({ down: true, right: true });
  useLayoutEffect(() => {
    const el = ref.current;
    const anchor = el?.parentElement?.getBoundingClientRect();
    if (!el || !anchor) return;
    const h = el.offsetHeight;
    const w = el.offsetWidth;
    const down = anchor.top + h + 16 < window.innerHeight || anchor.top < window.innerHeight / 2;
    const right = anchor.left + 44 + w + 8 < window.innerWidth;
    setSide((s) => (s.down === down && s.right === right ? s : { down, right }));
  }, []); // pri otvorení karty
  return (
    <div ref={ref} className={`cthread${side.down ? ' cthread--down' : ''}${side.right ? '' : ' cthread--left'}`} {...stop}>
      {children}
    </div>
  );
}

/** Špendlíky komentárov v 3D, otvorený komentár a rozpísaný nový. */
export function CommentPins() {
  const comments = useComments((s) => s.comments);
  const showResolved = useComments((s) => s.showResolved);
  const openId = useComments((s) => s.openId);
  const draft = useComments((s) => s.draft);
  const hidden = useComments((s) => s.hidden);
  const viewState = useApp((s) => s.viewState);
  const nums = commentNumbers(comments);
  if (hidden) return null;
  const visible = comments.filter((c) => c.id === openId || (c.viewState === viewState && (showResolved || !c.resolved)));
  return (
    <>
      {visible.map((c) => (
        <Html key={c.id} position={at(c.pos)} zIndexRange={[20, 10]} style={{ pointerEvents: 'none' }}>
          <Pin comment={c} n={nums.get(c.id) ?? 0} open={c.id === openId} />
        </Html>
      ))}
      {draft && draft.viewState === viewState && (
        <Html position={at(draft.pos)} zIndexRange={[30, 20]} style={{ pointerEvents: 'none' }}>
          <div className="cpin cpin--draft" aria-hidden="true">
            <span className="cpin__bubble">+</span>
          </div>
          <Card>
            <NewComment target={draft.target} />
          </Card>
        </Html>
      )}
    </>
  );
}

function Pin({ comment, n, open }: { comment: Comment; n: number; open: boolean }) {
  const setOpen = useComments((s) => s.setOpen);
  return (
    <>
      <button
        type="button"
        className={`cpin${open ? ' cpin--open' : ''}${comment.resolved ? ' cpin--resolved' : ''}`}
        title={`${n}. ${comment.text}`}
        aria-label={`Komentár ${n}`}
        {...stop}
        onClick={(e) => {
          e.stopPropagation();
          setOpen(open ? null : comment.id);
        }}
      >
        <span className="cpin__bubble">{comment.resolved ? <i className="pi pi-check" /> : n}</span>
      </button>
      {open && (
        <Card>
          <CommentCard comment={comment} n={n} />
        </Card>
      )}
    </>
  );
}

/** textové pole: Enter uloží, Shift+Enter nový riadok, Esc zruší */
function TextBox({ value, onChange, onSave, onCancel, placeholder }: { value: string; onChange: (v: string) => void; onSave: () => void; onCancel: () => void; placeholder: string }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
  }, []);
  return (
    <textarea
      ref={ref}
      className="ccompose__text"
      rows={2}
      placeholder={placeholder}
      aria-label={placeholder}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={(e) => {
        e.stopPropagation(); // písanie nesmie spúšťať skratky (C, šípky v prechádzke)
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          onSave();
        } else if (e.key === 'Escape') onCancel();
      }}
    />
  );
}

/** otvorený komentár: text + upraviť / vyriešiť / zmazať */
export function CommentCard({ comment, n }: { comment: Comment; n: number }) {
  const setOpen = useComments((s) => s.setOpen);
  const setResolved = useComments((s) => s.setResolved);
  const edit = useComments((s) => s.edit);
  const remove = useComments((s) => s.remove);
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(comment.text);
  const save = () => {
    if (!text.trim()) return;
    edit(comment.id, text);
    setEditing(false);
  };
  return (
    <div className="cthread__card" role="dialog" aria-label={`Komentár ${n}`}>
      <div className="cthread__head">
        <span className="cthread__title">
          Komentár {n}
          <small>
            {comment.target ? `${comment.target.label} · ` : ''}
            {timeAgo(comment.at)}
            {comment.edited ? ' · upravené' : ''}
          </small>
        </span>
        <button type="button" className="cthread__icon" title="Zavrieť" aria-label="Zavrieť" onClick={() => setOpen(null)}>
          <i className="pi pi-times" />
        </button>
      </div>
      {comment.resolved && (
        <div className="cthread__resolved">
          <i className="pi pi-check" /> Vyriešené
        </div>
      )}
      {editing ? (
        <div className="ccompose">
          <TextBox value={text} onChange={setText} onSave={save} onCancel={() => { setText(comment.text); setEditing(false); }} placeholder="Text komentára" />
          <div className="cthread__actions">
            <button type="button" className="cbtn cbtn--primary" disabled={!text.trim()} onClick={save}>Uložiť</button>
            <button type="button" className="cbtn" onClick={() => { setText(comment.text); setEditing(false); }}>Zrušiť</button>
          </div>
        </div>
      ) : (
        <>
          <p className="cthread__text">{comment.text}</p>
          <div className="cthread__actions">
            <button type="button" className="cbtn" onClick={() => { setText(comment.text); setEditing(true); }}>
              <i className="pi pi-pencil" /> Upraviť
            </button>
            <button type="button" className="cbtn" onClick={() => setResolved(comment.id, !comment.resolved)}>
              <i className={comment.resolved ? 'pi pi-replay' : 'pi pi-check'} /> {comment.resolved ? 'Znovu otvoriť' : 'Vyriešiť'}
            </button>
            <button
              type="button"
              className="cbtn cbtn--danger"
              onClick={() => {
                if (window.confirm(`Zmazať komentár ${n}?`)) remove(comment.id);
              }}
            >
              <i className="pi pi-trash" /> Zmazať
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function NewComment({ target }: { target?: CommentTarget }) {
  const add = useComments((s) => s.add);
  const setDraft = useComments((s) => s.setDraft);
  const draft = useComments((s) => s.draft);
  const [text, setText] = useState('');
  const save = () => {
    if (draft) add(draft, text);
  };
  return (
    <div className="cthread__card" role="dialog" aria-label="Nový komentár">
      <div className="cthread__head">
        <span className="cthread__title">
          Nový komentár
          {target && <small>{target.label}</small>}
        </span>
        <button type="button" className="cthread__icon" title="Zrušiť" aria-label="Zrušiť" onClick={() => setDraft(null)}>
          <i className="pi pi-times" />
        </button>
      </div>
      <div className="ccompose">
        <TextBox value={text} onChange={setText} onSave={save} onCancel={() => setDraft(null)} placeholder="Napíšte komentár…" />
        <div className="cthread__actions">
          <button type="button" className="cbtn cbtn--primary" disabled={!text.trim()} onClick={save}>Pridať</button>
          <button type="button" className="cbtn" onClick={() => setDraft(null)}>Zrušiť</button>
        </div>
      </div>
    </div>
  );
}
