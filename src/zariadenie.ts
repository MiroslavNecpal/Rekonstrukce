/** Čo o sebe prezradí prehliadač (oddelené kvôli testom). */
export type Zariadenie = { ua: string; mobil?: boolean; dotykov: number; ibaDotyk: boolean };

const zisti = (): Zariadenie => ({
  ua: navigator.userAgent,
  mobil: (navigator as Navigator & { userAgentData?: { mobile?: boolean } }).userAgentData?.mobile,
  dotykov: navigator.maxTouchPoints ?? 0,
  ibaDotyk: matchMedia('(pointer: coarse) and (hover: none)').matches,
});

/**
 * Telefón alebo tablet. iPad (a iPhone s „verziou pre počítač“) sa hlási ako Mac, prezradí ho dotyk;
 * Android s „verziou pre počítač“ to, že nemá myš. Notebook s dotykovým displejom a malé okno sú počítač.
 */
export function jeMobil(z: Zariadenie = zisti()): boolean {
  return z.mobil === true || /Android|iPhone|iPad|iPod|Mobile|Tablet/i.test(z.ua) || (/Macintosh/.test(z.ua) && z.dotykov > 1) || z.ibaDotyk;
}

/** oznam namiesto aplikácie; aplikácia sa na mobile vôbec nenačíta */
export function ukazIbaPocitac(kam: HTMLElement) {
  const box = document.createElement('main');
  box.className = 'iba-pocitac';
  const h = document.createElement('h1');
  h.textContent = 'Otvorte na počítači';
  const p = document.createElement('p');
  p.textContent = 'Vizualizácia bytu funguje iba na počítači. Na telefóne ani tablete sa použiť nedá.';
  box.append(h, p);
  kam.replaceChildren(box);
}
