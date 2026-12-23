import { HANDLE_FIXTURES } from '../../data/catalog/uchytky';
import type { Building, Fixture } from '../types/model';
import { moverKey } from './fronts';

const kluce = new WeakMap<Fixture, { tvar: string; x: number; y: number; z: number }>();
const mm = (v: number) => Math.round(v * 100) / 100 + 0;
/** tvar kusu bez polohy a poloha jeho prvého dielu (mm): posunutý kus má rovnaký tvar */
export function tvarKusu(f: Fixture) {
  let k = kluce.get(f);
  if (!k) {
    const { x, y, z } = f.parts[0] ?? { x: 0, y: 0, z: 0 };
    const rel = { ...f, note: undefined, parts: f.parts.map((p) => ({ ...p, x: p.x - x, y: p.y - y, z: p.z - z })), yaw: f.yaw && { ...f.yaw, x: f.yaw.x - x, y: f.yaw.y - y } };
    kluce.set(f, (k = { tvar: JSON.stringify(rel, (_, v: unknown) => (typeof v === 'number' ? mm(v) : v)), x, y, z }));
  }
  return k;
}
export const rovnakyKus = (a: Fixture, b: Fixture) => {
  const [p, q] = [tvarKusu(a), tvarKusu(b)];
  return p === q || (p.tvar === q.tvar && Math.abs(p.x - q.x) < 0.5 && Math.abs(p.y - q.y) < 0.5 && Math.abs(p.z - q.z) < 0.5);
};

/** id dverí medzi kusmi bytu */
export const DVERE = 'dvere/';
export type Zmeny = {
  /** kusy, ktoré na fotke stoja inak alebo tam nemajú byť; aj zatvorené dvere (`DVERE` + id otvoru) */
  stare: Set<string>;
  /** kusy v terajšej podobe, ktoré na fotke nie sú */
  nove: Fixture[];
};
/** čím sa byt líši od bytu na fotkách; `otvorene` = kľúče otvorených dvierok, `uchytky` = iné úchytky než na fotke */
export function zmenyBytu(foteny: Building, moj: Building, otvorene: ReadonlySet<string>, uchytky: boolean, /** otvory s dverami, ktoré nie sú otvorené ako na fotke */ dvere: Iterable<string> = []): Zmeny {
  const kusy = (b: Building) => new Map((b.fixtures ?? []).filter((f) => f.states.includes('new')).map((f) => [f.id, f]));
  const [a, b] = [kusy(foteny), kusy(moj)];
  const nove = [...b.values()].filter((f) => {
    const p = a.get(f.id);
    if (!p || !rovnakyKus(p, f)) return true;
    if (uchytky && (HANDLE_FIXTURES as readonly string[]).includes(f.id)) return true;
    return otvorene.size > 0 && f.parts.some((d) => otvorene.has(moverKey(f.id, d) ?? ''));
  });
  const ine = new Set(nove.map((f) => f.id));
  return { stare: new Set([...[...a.keys()].filter((id) => ine.has(id) || !b.has(id)), ...[...dvere].map((id) => DVERE + id)]), nove };
}

/** nezmenené kusy ostanú tým istým objektom ako v predošlom byte – pri ťahaní sa nemusia kresliť odznova */
export function ustalKusy(predtym: Building | null, teraz: Building): Building {
  if (!predtym) return teraz;
  const m = new Map((predtym.fixtures ?? []).map((f) => [f.id, f]));
  return {
    ...teraz,
    fixtures: teraz.fixtures?.map((f) => {
      const p = m.get(f.id);
      return p && p !== f && p.note === f.note && rovnakyKus(p, f) ? p : f;
    }),
  };
}
export function ustalovac() {
  let predtym: Building | null = null;
  return (b: Building) => (predtym = ustalKusy(predtym, b));
}
