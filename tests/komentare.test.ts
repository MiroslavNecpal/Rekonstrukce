import { beforeEach, describe, expect, it } from 'vitest';
import { commentNumbers, isComment, useComments, type Comment } from '../src/store/comments';

const draft = { pos: { x: 3000.4, y: 8000, z: 1200 }, viewState: 'new' as const, target: { kind: 'fixture' as const, id: 'n-kuchyna', label: 'Kuchynská linka' } };

beforeEach(() => {
  useComments.setState({ comments: [], draft: null, openId: null, mode: false });
});

describe('komentáre', () => {
  it('pridanie: text na bode a prvku, karta sa zavrie, špendlík ostane', () => {
    useComments.getState().setDraft(draft);
    const id = useComments.getState().add(draft, '  posunúť zásuvku vyššie ')!;
    const c = useComments.getState().comments[0];
    expect(c).toMatchObject({ id, text: 'posunúť zásuvku vyššie', pos: { x: 3000, y: 8000, z: 1200 }, resolved: false });
    expect(c.target?.id).toBe('n-kuchyna');
    expect(useComments.getState().draft).toBeNull();
    expect(useComments.getState().openId).toBeNull();
  });

  it('prázdny text sa neuloží', () => {
    expect(useComments.getState().add(draft, '   ')).toBeNull();
    expect(useComments.getState().comments).toEqual([]);
  });

  it('úprava textu (prázdna sa ignoruje), vyriešenie a zmazanie', () => {
    const s = useComments.getState();
    const id = s.add(draft, 'prvý')!;
    s.edit(id, '  opravený text ');
    let c = useComments.getState().comments[0];
    expect(c.text).toBe('opravený text');
    expect(c.edited).toBeTruthy();
    s.edit(id, '   ');
    expect(useComments.getState().comments[0].text).toBe('opravený text');
    s.setResolved(id, true);
    c = useComments.getState().comments[0];
    expect(c.resolved).toBe(true);
    s.setResolved(id, false);
    expect(useComments.getState().comments[0].resolved).toBe(false);
    s.setOpen(id);
    s.remove(id);
    expect(useComments.getState().comments).toEqual([]);
    expect(useComments.getState().openId).toBeNull();
  });

  it('kontrola uložených dát', () => {
    expect(isComment({ id: 'x', pos: { x: 1, y: 2, z: 'a' }, viewState: 'new', text: 't', at: 'a', resolved: false })).toBe(false);
    expect(isComment({ id: 'x', pos: { x: 1, y: 2, z: 3 }, viewState: 'new', text: 't', at: 'a', resolved: false })).toBe(true);
  });

  it('čísla špendlíkov podľa času vzniku', () => {
    const c = (id: string, at: string): Comment => ({ id, pos: { x: 0, y: 0, z: 0 }, viewState: 'new', text: 'b', at, resolved: false });
    const n = commentNumbers([c('b', '2026-02-01'), c('a', '2026-01-01')]);
    expect([n.get('a'), n.get('b')]).toEqual([1, 2]);
  });
});
