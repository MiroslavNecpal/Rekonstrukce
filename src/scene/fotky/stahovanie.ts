/** Sťahovanie celého návrhu (realistické obrazy) s priebehom počítaným zo skutočne prijatých bajtov. */
import { create } from 'zustand';
import { FOTKY, type IndexFotiek } from './miesta';

export type Priebeh = {
  /** veľkosť celého návrhu v bajtoch (zmeraná zo súborov pri zostavení webu); 0 = ešte sa nevie */
  celkom: number;
  stiahnute: number;
  /** bajty za sekundu za posledné sekundy; 0 = ešte sa nedá určiť alebo sa nič nesťahuje */
  rychlost: number;
  hotovo: boolean;
  /** koľko pohľadov je pripravených na plynulé otáčanie; všetko sa pripraví ešte pod úvodným oknom, potom sa už nič nezasekne */
  pohlady: number;
  /** úvodná príprava sa skončila a návrh sa môže ukázať */
  pripravene: boolean;
};
export const useStahovanie = create<Priebeh>(() => ({ celkom: 0, stiahnute: 0, rychlost: 0, hotovo: false, pohlady: 0, pripravene: false }));

/** koľko percent a sekúnd ostáva; sekundy null = rýchlosť ešte nie je známa */
export function zostava({ celkom, stiahnute, rychlost, hotovo }: Pick<Priebeh, 'celkom' | 'stiahnute' | 'rychlost' | 'hotovo'>): { percent: number; sekundy: number | null } {
  if (hotovo) return { percent: 100, sekundy: 0 };
  // 100 % až keď je naozaj všetko stiahnuté
  const percent = celkom ? Math.min(99, Math.floor((100 * stiahnute) / celkom)) : 0;
  return { percent, sekundy: celkom && rychlost > 0 ? Math.max(1, Math.ceil((celkom - stiahnute) / rychlost)) : null };
}
/** veľkosť pre človeka: 86,4 MB alebo 1,2 GB (1 MB = milión bajtov) */
export function velkostText(b: number): string {
  const [n, j] = b >= 1e9 ? [b / 1e9, 'GB'] : [b / 1e6, 'MB'];
  return `${n.toLocaleString('sk-SK', { maximumFractionDigits: 1 })} ${j}`;
}
/** rýchlosť z meraní [čas ms, prijaté bajty] za posledných `okno` ms */
export function rychlostZ(merania: [number, number][], teraz: number, okno = 4000): number {
  const v = merania.filter(([t]) => t >= teraz - okno);
  if (v.length < 2) return 0;
  const [t0, b0] = v[0], b1 = v[v.length - 1][1];
  return teraz - t0 < 250 ? 0 : ((b1 - b0) * 1000) / (teraz - t0);
}

const cakaj = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** prijaté bajty jednotlivých súborov (prerušený pokus sa počíta odznova) */
const prijate = new Map<string, number>();
const subory = new Map<string, Promise<string>>();

async function stiahni(cesta: string): Promise<string> {
  // pri výpadku siete skúša, kým sa nepodarí
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(`${FOTKY}${cesta}`);
      if (!r.ok || !r.body) throw new Error(`${cesta}: ${r.status}`);
      const casti: Uint8Array<ArrayBuffer>[] = [];
      let n = 0;
      const citac = r.body.getReader();
      for (let k = await citac.read(); !k.done; k = await citac.read()) {
        casti.push(k.value as Uint8Array<ArrayBuffer>);
        prijate.set(cesta, (n += k.value.length));
      }
      return URL.createObjectURL(new Blob(casti, { type: r.headers.get('content-type') ?? '' }));
    } catch {
      prijate.delete(cesta);
      await cakaj(Math.min(8000, 700 * 2 ** i));
    }
  }
}
/** adresa stiahnutého obrázka; každý sa sťahuje najviac raz za návštevu */
export function subor(cesta: string): Promise<string> {
  let s = subory.get(cesta);
  if (!s) subory.set(cesta, (s = stiahni(cesta)));
  return s;
}

let bezi = false;
/** stiahne všetky obrazy návrhu; poradie je dané zoznamom veľkostí */
export async function stiahniNavrh(index: IndexFotiek): Promise<void> {
  const velkosti = Object.entries(index).flatMap(([k, s]) => Object.entries(s.velkosti ?? {}).map(([f, b]): [string, number] => [`${k}/${f}`, b]));
  if (bezi || !velkosti.length) return;
  bezi = true;
  const celkom = velkosti.reduce((a, [, b]) => a + b, 0);
  const merania: [number, number][] = [];
  const zmeraj = () => {
    const teraz = performance.now();
    const stiahnute = velkosti.reduce((a, [f, b]) => a + Math.min(b, prijate.get(f) ?? 0), 0);
    merania.push([teraz, stiahnute]);
    while (merania[0][0] < teraz - 5000) merania.shift();
    useStahovanie.setState({ celkom, stiahnute, rychlost: rychlostZ(merania, teraz) });
  };
  zmeraj();
  const hodiny = setInterval(zmeraj, 250);
  const rad = velkosti.map(([f]) => f);
  const dalsi = async () => {
    for (let c = rad.shift(); c; c = rad.shift()) await subor(c);
  };
  await Promise.all(Array.from({ length: 8 }, dalsi));
  clearInterval(hodiny);
  useStahovanie.setState({ celkom, stiahnute: celkom, rychlost: 0, hotovo: true });
  // poistka: na veľmi pomalom počítači sa zvyšok pripraví až popri prezeraní
  setTimeout(() => useStahovanie.setState({ pripravene: true }), 12000);
}
