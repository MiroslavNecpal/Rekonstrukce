/* Skúška celej appky v prehliadači (Chrome aj jadro Safari). Beží v stránke; vráti zoznam výsledkov.
   Stráž pri každom snímku obrazovky overuje, že v Domčeku a prechádzke nie je vidieť obyčajné 3D. */
const vysledky = (window.__vysledky = []);
const cast = (n) => !window.__CAST || window.__CAST === n;
const cakaj = (ms) => new Promise((r) => setTimeout(r, ms));
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const over = (nazov, ok, info = '') => vysledky.push({ nazov, ok: !!ok, info: String(info) });
const kym = async (f, ms = 15000) => {
  for (const od = performance.now(); performance.now() - od < ms; await cakaj(50)) if (f()) return true;
  return false;
};
const straz = { snimky: 0, zle: [], cakanie: 0, najdlhsie: 0, od: null, predtym: undefined, bliknutia: [] };
const straziaci = () => {
  for (const c of $$('.scena3d')) {
    straz.snimky++;
    const plochy = [...c.querySelectorAll('canvas:not(.realisticky)')];
    if (plochy.some((p) => getComputedStyle(p).opacity !== '0')) straz.zle.push('viditeľné 3D');
  }
  const caka = !!$('.scene-loading') || (!!$('.scena3d') && !$('canvas.realisticky.je-vidno'));
  if (caka && straz.predtym === false) straz.bliknutia.push(`${vysledky.at(-1)?.nazov} (${Math.round(performance.now())} ms)`);
  straz.predtym = $('.scena3d') ? caka : undefined;
  if (caka) { straz.cakanie++; straz.od ??= performance.now(); straz.najdlhsie = Math.max(straz.najdlhsie, performance.now() - straz.od); } else straz.od = null;
  requestAnimationFrame(straziaci);
};
requestAnimationFrame(straziaci);

const pocetFotiek = () => $$('canvas.realisticky.je-vidno').length;
const fotka = (ms) => kym(() => pocetFotiek() > 0 && !$('.scene-loading'), ms);
const tlacidlo = (text, kde = 'button') => $$(kde).find((b) => b.innerText.trim() === text || b.innerText.trim().startsWith(text));
const pohlad = (i) => $$('.topbar__modes .p-button, .topbar__modes [role=button]')[i].click();
const stav = (text) => $$('[aria-label="Stav bytu"] .p-button, [aria-label="Stav bytu"] [role=button]').find((b) => b.innerText.trim() === text).click();
const plocha = () => $('.scena3d canvas:not(.realisticky)');
const udalost = (typ, x, y, el = plocha(), druh = PointerEvent, este = {}) => el.dispatchEvent(new druh(typ, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0, buttons: typ.endsWith('up') ? 0 : 1, pointerId: 1, isPrimary: true, ...este }));
const klik = async (x, y) => { udalost('pointermove', x, y); await cakaj(60); udalost('pointerdown', x, y); udalost('pointerup', x, y); udalost('click', x, y, plocha(), MouseEvent); await cakaj(250); };
const tah = async (dx) => { udalost('pointerdown', 700, 400); for (let i = 1; i <= 4; i++) { udalost('pointermove', 700 + (dx * i) / 4, 400); await cakaj(30); } udalost('pointerup', 700 + dx, 400); await cakaj(350); };
const klaves = async (code) => { window.dispatchEvent(new KeyboardEvent('keydown', { code, key: code, bubbles: true })); await cakaj(60); window.dispatchEvent(new KeyboardEvent('keyup', { code, key: code, bubbles: true })); await cakaj(500); };
/** odtlačok zobrazeného obrazu: priemerná farba v mriežke */
const odtlacok = (W = 24, H = 14) => {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true });
  return new Promise((ok) => requestAnimationFrame(function skus() { const f = $('canvas.realisticky.je-vidno'); if (!f) return requestAnimationFrame(skus); g.clearRect(0, 0, W, H); g.drawImage(f, 0, 0, W, H); const d = [...g.getImageData(0, 0, W, H).data]; if (d.every((x) => !x) || f.width < f.clientWidth * devicePixelRatio - 2) { f.dispatchEvent(new Event('prekresli')); return setTimeout(() => requestAnimationFrame(skus)); } ok(d); }));
};
const rozdiel = (a, b) => a.reduce((s, x, i) => s + Math.abs(x - b[i]), 0) / a.length;

const vzdy = async (nazov, ms) => over(`${nazov}: realistický obraz`, await fotka(ms));

// skrytú stránku (zamknutá obrazovka, zakryté okno) prehliadač nekreslí a skúška by nič nepovedala o webe
if (document.visibilityState !== 'visible') { over('skúšobné okno je viditeľné (odomkni obrazovku)', false, document.visibilityState); window.__hotovo = true; return; }
// sťahovanie: skutočné čísla, percentá iba rastú, 3D ani fotka sa neukáže skôr
over('upozornenie na sťahovanie', await kym(() => $('.stahovanie__velkost') || $('canvas.realisticky.je-vidno')));
const priebeh = [];
const velkost = $('.stahovanie__velkost')?.innerText;
await kym(() => { const k = $('.stahovanie__kruh'); if (k) priebeh.push([parseInt(k.innerText, 10), $('.stahovanie__stav')?.innerText.replace(/\s+/g, ' ')]); return !k; }, 90000);
if (priebeh.length > 3) {
  over('veľkosť sedí so súbormi', await fetch('fotky360/index.json').then((x) => x.json()).then((i) => { const b = Object.values(i).flatMap((q) => Object.values(q.velkosti)).reduce((x, y) => x + y, 0); return velkost === `${(b / 1e6).toLocaleString('sk-SK', { maximumFractionDigits: 1 })} MB`; }), velkost);
  over('percentá iba rastú', priebeh.every(([x], i) => !i || x >= priebeh[i - 1][0]), priebeh.map(([x]) => x).filter((x, i, q) => x !== q[i - 1]).join(' '));
  if (window.__POMALY) over('ukazuje zostávajúce sekundy', priebeh.some(([, t]) => /zobrazí sa o \d+/.test(t)), priebeh[Math.floor(priebeh.length / 2)][1]);
}
over('po stiahnutí upozornenie zmizne', !$('.stahovanie'));
over('otvorí sa Domček', await kym(() => $('.scena3d')));
await vzdy('Domček po otvorení', 25000);
await cakaj(400);
let a = await odtlacok();
if (cast(1)) {
over('obraz nie je prázdny', new Set(a).size > 20, new Set(a).size);
await tah(-36);
let b = await odtlacok();
{
  // počas ťahania: realistický obraz, plynulo a bez zaseknutia
  await fotka(); await cakaj(600);
  udalost('pointerdown', 700, 400);
  const casy = []; let l = performance.now(), vzdyFotka = true;
  for (let i = 1; i <= 90; i++) {
    udalost('pointermove', 700 - i * 1.5, 400);
    await new Promise(requestAnimationFrame);
    const t = performance.now(); casy.push(t - l); l = t;
    vzdyFotka &&= pocetFotiek() > 0;
  }
  over('pri otáčaní stále realistický obraz', vzdyFotka);
  udalost('pointerup', 565, 400); await cakaj(900);
  casy.sort((x, y) => x - y);
  over('otáčanie je plynulé', casy[45] < 60, `stredný čas snímky ${casy[45].toFixed(0)} ms, najdlhší ${casy[89].toFixed(0)} ms`);
}
over('Domček sa otáča', rozdiel(a, b) > 1.5, rozdiel(a, b));
await vzdy('Domček po otočení');
for (let i = 0; i < 40; i++) { udalost('pointerdown', 700, 400); udalost('pointermove', 664, 400); udalost('pointerup', 664, 400); await cakaj(40); }
await vzdy('Domček po rýchlom otočení dookola');
for (let i = 0; i < 4; i++) udalost('wheel', 800, 300, plocha(), WheelEvent, { deltaY: -60 });
await cakaj(400);
over('Domček sa približuje', rozdiel(b, await odtlacok()) > 1.5);
await vzdy('Domček po priblížení');
for (let i = 0; i < 8; i++) udalost('wheel', 800, 300, plocha(), WheelEvent, { deltaY: 60 });

for (const s of ['Súčasný', 'Búranie']) {
  stav(s); await cakaj(300);
  over(`${s} sa ukáže v pôdoryse, nie v 3D`, $('.plan2d') && !$('.scena3d'));
  pohlad(s === 'Súčasný' ? 0 : 1); await cakaj(300);
  await vzdy(`${s} → späť do 3D`);
}
over('výber svetla bez fotiek neexistuje', !$('.topbar__scene') || $('.topbar__scene').offsetParent === null);
over('v 3D sú tlačidlá na dvere aj skrinky', ['dvere', 'skrinky'].every((t) => $$('button.doors-toggle').some((b) => b.innerText.includes(t))));
for (const t of ['Panáčik', 'Ukázať moje zmeny', 'Moje rozmiestnenie']) over(`v 3D nie je „${t}“`, !tlacidlo(t));

}
if (cast(2)) {
// prechádzka: všetky miestnosti v zozname a všetky kroky
pohlad(1); await vzdy('prechádzka');
if (!$('.rooms__item')) $('.rooms__title').click();
await cakaj(200);
const izby = $$('.rooms__item').filter((r) => !r.disabled).map((r) => r.querySelector('.rooms__name').innerText);
over('v zozname sú miestnosti s fotkou', izby.length >= (window.__MIN_IZIEB ?? 6), izby.join(', '));
for (const m of izby) {
  $$('.rooms__item').find((r) => r.querySelector('.rooms__name').innerText === m).click();
  await cakaj(300); await vzdy(`miestnosť ${m}`);
  over(`som v miestnosti ${m}`, $('.rooms__item--active .rooms__name')?.innerText === m, $('.rooms__item--active .rooms__name')?.innerText);
  for (const k of ['KeyW', 'KeyD', 'KeyS', 'KeyA']) await klaves(k);
  await vzdy(`kroky z miestnosti ${m}`);
}
$$('.rooms__item').find((r) => r.innerText.includes('Obývac')).click(); await cakaj(500); await fotka();
$('.rooms__title').click();
tlacidlo('Rozmery').click(); await cakaj(300);
over('rozmery sa ukážu nad fotkou', $$('.dim-label').length > 3 && pocetFotiek(), $$('.dim-label').length);
tlacidlo('Rozmery').click();

}
if (cast(3)) {
// dekory: všetky varianty v oboch pohľadoch
for (const p of [1, 0]) {
  pohlad(p); await fotka();
  if (!$('.surf__chip')) tlacidlo('Povrchy').click();
  await cakaj(200);
  let pred = await odtlacok();
  const prah = p ? 1.2 : 0.4; // v Domčeku je väčšina obrazu zem
  for (const v of ['B', 'C', 'A']) {
    $$('.surf__chip').find((x) => x.innerText.trim() === v).click();
    let r = 0;
    await cakaj(300);
    for (let i = 0; i < 60 && r < prah; i++) { await cakaj(150); if (pocetFotiek()) r = rozdiel(pred, await odtlacok()); }
    await vzdy(`${p ? 'prechádzka' : 'Domček'} variant ${v}`);
    over(`${p ? 'prechádzka' : 'Domček'}: variant ${v} zmenil obraz`, r >= prah, r.toFixed(2));
    await cakaj(500); pred = await odtlacok();
  }
}
}
if (cast(4)) {
// výber prvku klikom a zvýraznenie časti vo fotke
pohlad(1); await fotka(); await cakaj(500);
if ($('.surf__chip')) tlacidlo('Povrchy').click();
let trafene = false;
for (const [x, y] of [[1180, 420], [1150, 300], [900, 420], [640, 560], [760, 430], [1200, 560]]) { await klik(x, y); if (tlacidlo('Vybrať časti')) { trafene = true; break; } }
over('klik vyberie prvok na fotke', trafene);
over('po kliku ostala fotka', pocetFotiek());
if (trafene) {
  tlacidlo('Vybrať časti').click(); await cakaj(300);
  await vzdy('výber častí');
  tlacidlo('Zrušiť')?.click();
}
// komentáre sú skryté
over('komentáre nikde nevidno', !$$('button, aside, a').some((b) => /koment/i.test(`${b.innerText} ${b.getAttribute('aria-label') ?? ''}`)));
window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await cakaj(100);
window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await cakaj(100);

// zmeny v pôdoryse: v 3D ostáva fotka
pohlad(2); await cakaj(500);
over('pôdorys má panely tvaru', ['Gauč a stolík', 'Stôl a stoličky', 'Záclony', 'Doplnky'].every((t) => tlacidlo(t)));
tlacidlo('Zavrieť dvere').click(); await cakaj(300);
for (const p of [0, 1]) { pohlad(p); await cakaj(300); await vzdy(`po zmene tvaru, pohľad ${p}`); }
// porovnanie: oba obrazy realistické
pohlad(0); await fotka();
tlacidlo('Povrchy').click(); await cakaj(300);
$('.surf__compare .p-dropdown').click(); await cakaj(500);
$$('.p-dropdown-item').find((x) => x.innerText.startsWith('C')).click();
over('porovnanie: dva realistické obrazy', await kym(() => $$('.compare .scena3d').length === 2 && pocetFotiek() === 2 && !$('.scene-loading'), 25000), pocetFotiek());
await cakaj(1500);
over('porovnanie zostalo realistické', pocetFotiek() === 2);

}
if (cast(5)) {
// nábytok: panely, presúvanie myšou a otváranie skriniek priamo v obraze
const PANELY = ['Gauč a stolík', 'Stôl a stoličky', 'Záclony', 'Predel kuchyne', 'Farba stien', 'Dlažba v kuchyni', 'Doplnky'];
const ulozene = () => JSON.stringify(Object.keys(localStorage).filter((k) => k.startsWith('rekonstrukcia.')).sort().map((k) => localStorage[k]));
/** miesto na obraze, kde sa dá vec chytiť */
const chytit = async () => {
  for (let y = 700; y > 260; y -= 45) for (let x = 330; x < 1150; x += 60) { udalost('pointermove', x, y, plocha(), PointerEvent, { buttons: 0 }); await cakaj(12); if (plocha().style.cursor === 'move') return [x, y]; }
  return null;
};
const potiahni = async ([x, y], dx, dy) => { udalost('pointerdown', x, y); let vzdyFotka = true; for (let i = 1; i <= 24; i++) { udalost('pointermove', x + (dx * i) / 24, y + (dy * i) / 24); await new Promise(requestAnimationFrame); vzdyFotka &&= pocetFotiek() > 0; } udalost('pointerup', x + dx, y + dy); await cakaj(700); return vzdyFotka; };
/** koľko % bodov Domčeka sa výrazne zmení pri celkom malom otočení: obraz zložený na pohyb musí sedieť s tým, čo je vidno, keď stojí */
const otocenie = async () => {
  await cakaj(2500);
  const stoji = await odtlacok(320, 180);
  udalost('pointerdown', 1100, 600);
  for (const dx of [-1, -2, -1, -2]) { udalost('pointermove', 1100 + dx, 600); await cakaj(90); }
  const hybe = await odtlacok(320, 180);
  udalost('pointerup', 1098, 600); await cakaj(800);
  let n = 0;
  for (let i = 0; i < stoji.length; i += 4) if (Math.max(...[0, 1, 2].map((c) => Math.abs(stoji[i + c] - hybe[i + c]))) > 36) n++;
  const r = (400 * n) / stoji.length;
  return r;
};
pohlad(0); await fotka();
const sPovodnym = await otocenie();
for (const [i, nazov] of [[1, 'prechádzka'], [0, 'Domček']]) {
  pohlad(i); await fotka(); await cakaj(1200);
  for (const t of PANELY) {
    over(`${nazov}: panel „${t}“`, tlacidlo(t));
    if (!tlacidlo(t)) continue;
    tlacidlo(t).click(); await cakaj(200);
    over(`${nazov}: panel „${t}“ sa otvorí`, $$('.surf').some((p) => p.innerText.trim().startsWith(t) && !p.classList.contains('surf--closed')));
    tlacidlo(t).click(); await cakaj(100);
  }
  const pred = await odtlacok(), udaje = ulozene();
  let presunute = false, stale = true, b = null;
  for (const [dx, dy] of [[-70, 30], [60, -40], [80, 30], [-60, -40]]) {
    b = await chytit(); if (!b) break;
    stale &&= await potiahni(b, dx, dy);
    if ((presunute = ulozene() !== udaje)) break;
  }
  over(`${nazov}: vec sa dá chytiť`, b, b);
  over(`${nazov}: vec sa presunula`, presunute);
  over(`${nazov}: pri ťahaní stále realistický obraz`, stale);
  await cakaj(1500); await vzdy(`${nazov} po presune`);
  const r = rozdiel(pred, await odtlacok());
  over(`${nazov}: presun vidno na obraze`, r > 0.15, r.toFixed(2));
}
// otočenie Domčeka s presunutým nábytkom: obraz zložený zo snímok sedí rovnako dobre ako s pôvodným
const sPresunutym = await otocenie();
over('pri otáčaní nič nepresvitá', sPresunutym - sPovodnym < 0.25, `${sPresunutym.toFixed(2)} %, pôvodný nábytok ${sPovodnym.toFixed(2)} %`);
await tah(-60); await vzdy('Domček otočený s presunutým nábytkom');
pohlad(1); await fotka(); await cakaj(800);
const zatvorene = await odtlacok();
await cakaj(1500);
over('po príchode do izby je hneď vlastné rozmiestnenie', rozdiel(zatvorene, await odtlacok()) < 0.3);
over('tlačidlo na skrinky', tlacidlo('Otvoriť skrinky'));
tlacidlo('Otvoriť skrinky')?.click(); await cakaj(2500); await vzdy('otvorené skrinky');
over('skrinky sa otvorili', tlacidlo('Zatvoriť skrinky') && rozdiel(zatvorene, await odtlacok()) > 0.5, rozdiel(zatvorene, await odtlacok()).toFixed(2));
tlacidlo('Zatvoriť skrinky')?.click();
{
  const od = performance.now(); let r = 9;
  while (performance.now() - od < 9000 && r >= 0.3) { await cakaj(200); r = rozdiel(zatvorene, await odtlacok()); }
  await vzdy('zatvorené skrinky');
  over('skrinky sa zatvorili', r < 0.3, `rozdiel ${r.toFixed(2)}, ${Math.round(performance.now() - od)} ms`);
}
// iný tvar z panela
tlacidlo('Stôl a stoličky').click(); await cakaj(300);
const predStolom = ulozene();
tlacidlo('150', '.surf [role=button], .surf .p-button')?.click(); await cakaj(2500); await vzdy('iný stôl');
over('iný stôl sa uložil', ulozene() !== predStolom);
}
if (cast(6)) {
// dvere a skrinky: jednotlivo kliknutím aj všetky naraz; dlažba z panela – pri panáčikovi aj v Domčeku
const prepinac = (co) => $$('button.doors-toggle').find((x) => x.innerText.includes(co));
const pocet = (co) => { const m = /(\d+)\/(\d+)/.exec(prepinac(co)?.innerText ?? ''); return m ? [+m[1], +m[2]] : null; };
const naraz = async (co) => { prepinac(co).click(); await cakaj(300); };
/** podrobný obraz: aj malá zmena v jednom mieste sa ukáže */
const obraz = () => odtlacok(320, 180);
/** koľko percent bodov sa zreteľne zmenilo */
const zmena = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) > 14) n++; return (400 * n) / a.length; };
/** klikne na prvé miesto, kde sa zmení počet otvorených; vráti ho */
const najdi = async (co) => {
  const pred = pocet(co)?.[0];
  for (let y = 180; y < 720; y += 60) for (let x = 330; x < 1200; x += 55) {
    document.body.style.cursor = '';
    udalost('pointermove', x, y, plocha(), PointerEvent, { buttons: 0 }); await cakaj(14);
    if (document.body.style.cursor !== 'pointer') continue;
    await klik(x, y);
    if (pocet(co)?.[0] !== pred) return [x, y];
  }
  return null;
};
/** počká, kým sa obraz ustáli, a vráti ho */
const ustaleny = async () => { let a = await obraz(); for (let i = 0; i < 30; i++) { await cakaj(300); const b = await obraz(); if (zmena(a, b) < 0.01 && i > 4) return b; a = b; } return a; };
const vybrane = () => $$('.surf').find((x) => x.innerText.trim().startsWith('Vybraný prvok'))?.innerText ?? '';
for (const [i, nazov] of window.__POHLAD === undefined ? [[1, 'prechádzka'], [0, 'Domček']] : [[[0, 'Domček'], [1, 'prechádzka']][window.__POHLAD]]) {
  pohlad(i); await fotka(); await cakaj(1200);
  for (const co of ['dvere', 'skrinky']) {
    const v = `${nazov}, ${co}`;
    // na začiatku sú všetky dvere otvorené a všetky skrinky zatvorené (hľadanie dverí mohlo cestou otvoriť skrinku)
    if (co === 'skrinky' && pocet(co)[0] > 0) await naraz(co);
    const zaciatok = pocet(co);
    let miesto = null;
    for (let o = 0; o < 6 && !miesto; o++) { if (o) { await tah(-260); await fotka(); } miesto = await najdi(co); }
    over(`${v}: dá sa prepnúť kliknutím`, miesto, miesto);
    if (!miesto) continue;
    const panel = vybrane().replace(/\s+/g, ' ').slice(14, 70);
    over(`${v}: vľavo je panel toho, na čo sa kliklo`, panel && !/Steny –/.test(panel), panel);
    await vzdy(`${v}: po kliknutí`);
    const jeden = await ustaleny(), n = pocet(co);
    over(`${v}: prepol sa práve jeden kus`, Math.abs(n[0] - zaciatok[0]) === 1 && n[1] === zaciatok[1], n.join('/'));
    // tlačidlom všetky do opačného stavu a späť na začiatok
    if (co === 'skrinky') await naraz(co);
    await naraz(co);
    over(`${v}: všetky naraz`, pocet(co)[0] === (co === 'dvere' ? 0 : n[1]), pocet(co).join('/'));
    await vzdy(`${v}: všetky naraz`);
    const vsetky = await ustaleny();
    await naraz(co);
    over(`${v}: všetky naraz späť`, pocet(co)[0] === zaciatok[0], pocet(co).join('/'));
    await vzdy(`${v}: späť`);
    const povodne = await ustaleny();
    over(`${v}: jeden kus vidno na obraze`, zmena(povodne, jeden) > 0.05, `${zmena(povodne, jeden).toFixed(2)} %`);
    over(`${v}: všetky vidno na obraze`, zmena(povodne, vsetky) > 0.1, `${zmena(povodne, vsetky).toFixed(2)} %`);
    // po zatvorení a ďalšom otvorení je kus v scéne nový: obraz musí sledovať ten
    await klik(...miesto); await cakaj(1500);
    const druhy = await ustaleny();
    over(`${v}: aj druhé otvorenie vidno rovnako`, zmena(jeden, druhy) < 0.05 && zmena(povodne, druhy) > 0.05, `${zmena(jeden, druhy).toFixed(2)} % / ${zmena(povodne, druhy).toFixed(2)} %`);
    if (co === 'dvere') { await naraz(co); if (pocet(co)[0] !== zaciatok[0]) await naraz(co); } else await naraz(co);
    await cakaj(1500);
    over(`${v}: po zatvorení je obraz presne ako predtým`, zmena(povodne, await ustaleny()) < 0.05);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await cakaj(100);
  }
  // dlažba v kuchyni z panela
  const volba = (t) => $$('.surf [role=button], .surf .p-button').find((b) => b.innerText.trim() === t);
  const otvor = async () => { if (!volba('Pás pred linkou')) { tlacidlo('Dlažba v kuchyni').click(); await cakaj(300); } };
  let najviac = 0, spat = 0;
  for (let o = 0; o < 5 && najviac < 0.3; o++) {
    if (o) { await tah(-260); await fotka(); }
    await otvor();
    const bez = await ustaleny();
    volba('Pás pred linkou').click(); await cakaj(1500); await vzdy(`${nazov}: dlažba ${o + 1}. pohľad`);
    najviac = zmena(bez, await ustaleny());
    volba('Žiadna').click(); await cakaj(1500);
    spat = zmena(bez, await ustaleny());
  }
  over(`${nazov}: dlažbu z panela vidno na obraze`, najviac >= 0.3, `${najviac.toFixed(2)} %`);
  over(`${nazov}: po vypnutí dlažby je obraz presne ako predtým`, spat < 0.05, `${spat.toFixed(2)} %`);
  tlacidlo('Dlažba v kuchyni').click(); await cakaj(100);
}
}
if (cast(7)) {
// uložená zmena musí byť na obraze hneď po ďalšom otvorení stránky (druhé otvorenie = rámček s tou istou stránkou)
const obrazZ = (d) => new Promise((ok) => d.defaultView.requestAnimationFrame(function skus() {
  const f = d.querySelector('canvas.realisticky.je-vidno'); if (!f) return d.defaultView.requestAnimationFrame(skus);
  const c = document.createElement('canvas'); c.width = 320; c.height = 180; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(f, 0, 0, 320, 180);
  const o = [...g.getImageData(0, 0, 320, 180).data];
  if (o.every((x) => !x) || f.width < f.clientWidth * devicePixelRatio - 2) { f.dispatchEvent(new Event('prekresli')); return d.defaultView.setTimeout(() => d.defaultView.requestAnimationFrame(skus)); }
  ok(o);
}));
const ineho = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) > 14) n++; return (400 * n) / a.length; };
const pokojny = async (d) => { let a = await obrazZ(d); for (let i = 0; i < 30; i++) { await cakaj(300); const b = await obrazZ(d); if (ineho(a, b) < 0.01 && i > 4) return b; a = b; } return a; };
const bez = [await pokojny(document)];
pohlad(1); await fotka(); await cakaj(1200); bez.push(await pokojny(document));
tlacidlo('Dlažba v kuchyni').click(); await cakaj(400);
$$('.surf [role=button], .surf .p-button').find((b) => b.innerText.trim() === 'Pás pred linkou').click(); await cakaj(400);
tlacidlo('Dlažba v kuchyni').click(); await cakaj(1500);
tlacidlo('Gauč a stolík').click(); await cakaj(400);
$$('.sofa [role=button], .sofa .p-button').find((b) => b.innerText.trim() === 'Rovný').click(); await cakaj(400);
tlacidlo('Gauč a stolík').click(); await cakaj(1500);
const so = []; so[1] = await pokojny(document);
pohlad(0); await fotka(); await cakaj(1500); so[0] = await pokojny(document);
for (const i of [0, 1]) over(`dlažbu a iný gauč vidno pred obnovením (${i ? 'prechádzka' : 'Domček'})`, ineho(bez[i], so[i]) > 0.1, `${ineho(bez[i], so[i]).toFixed(2)} %`);
for (let n = 1; n <= 3; n++) {
  const r = document.createElement('iframe');
  r.style.cssText = `position:fixed;left:0;top:0;width:${innerWidth}px;height:${innerHeight}px;border:0;z-index:99999`;
  const od = performance.now(); r.src = location.href; document.body.append(r);
  const d = () => r.contentDocument;
  // sťahovanie závisí od internetu; meria sa, ako rýchlo po ňom je obraz
  await kym(() => d()?.querySelector('.topbar__modes'), 30000);
  await kym(() => !d().querySelector('.stahovanie'), 90000);
  const stiahnute = performance.now();
  const hotove = await kym(() => d().querySelector('canvas.realisticky.je-vidno') && !d().querySelector('.stahovanie'), 30000);
  const ms = Math.round(performance.now() - stiahnute);
  over(`${n}. otvorenie s uloženou zmenou: obraz je do 5 s po stiahnutí`, hotove && ms < 5000, `${ms} ms, sťahovanie ${Math.round(stiahnute - od)} ms`);
  if (!hotove) { r.remove(); continue; }
  const prvy = await obrazZ(d());
  over(`${n}. otvorenie: Domček má zmenu hneď na prvom obraze`, ineho(prvy, so[0]) < 0.1, `${ineho(prvy, so[0]).toFixed(2)} %`);
  d().querySelectorAll('.topbar__modes .p-button, .topbar__modes [role=button]')[1].click(); await cakaj(2500);
  const vIzbe = await pokojny(d());
  over(`${n}. otvorenie: zmenu vidno aj v prechádzke`, ineho(vIzbe, so[1]) < 0.1, `${ineho(vIzbe, so[1]).toFixed(2)} %`);
  over(`${n}. otvorenie: bez chýb`, !(r.contentWindow.__chyby ?? []).length, (r.contentWindow.__chyby ?? []).join(' | ').slice(0, 200));
  r.remove(); await cakaj(300);
}
}
if (cast(8)) {
// plynulosť otvárania: po kliknutí sa obraz musí prekresľovať súvisle celý pohyb, nie poskočiť
let kreslenie = 0;
for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
  const povodne = WebGL2RenderingContext.prototype[k];
  WebGL2RenderingContext.prototype[k] = function (...x) { if (this.canvas.classList?.contains('realisticky')) kreslenie++; return povodne.apply(this, x); };
}
/** najdlhší súvislý pohyb po akcii: kroky, trvanie, medzery */
const pohyb = async (akcia) => {
  const casy = []; let bezi = true; const od = performance.now();
  // iba snímky, v ktorých sa nanovo skladal nábytok (samotná fotka je pár kreslení)
  const f = () => { if (kreslenie > 40) casy.push(performance.now() - od); kreslenie = 0; if (bezi) requestAnimationFrame(f); };
  kreslenie = 0; requestAnimationFrame(f); akcia(); await cakaj(2300); bezi = false;
  let naj = [], q = [];
  for (const t of casy) { if (q.length && t - q.at(-1) > 120) q = []; q.push(t); if (q.length > naj.length) naj = [...q]; }
  const medzery = naj.slice(1).map((t, i) => t - naj[i]).sort((a, b) => a - b);
  return { kroky: naj.length, trva: (naj.at(-1) ?? 0) - (naj[0] ?? 0), zaciatok: naj[0] ?? 9999, medzera: medzery[Math.floor(medzery.length * 0.9)] ?? 9999 };
};
const prepinac = (co) => $$('button.doors-toggle').find((x) => x.innerText.includes(co));
const pocet = (co) => +(/(\d+)\//.exec(prepinac(co).innerText)?.[1] ?? -1);
const naZaklad = async (co) => { for (let i = 0; i < 2 && pocet(co) !== (co === 'skrinky' ? 0 : 6); i++) { prepinac(co).click(); await cakaj(1800); } };
const skontroluj = async (nazov, akcia) => {
  const p = await pohyb(akcia);
  over(`${nazov}: pohyb je plynulý`, p.kroky >= 12 && p.trva >= 380 && p.zaciatok < (/1. kolo, 1. klik/.test(nazov) ? 1000 : 700) && p.medzera < 75, `${p.kroky} krokov za ${Math.round(p.trva)} ms, rozbeh ${Math.round(p.zaciatok)} ms, medzera ${Math.round(p.medzera)} ms`);
};
for (const [i, nazov] of [[1, 'prechádzka'], [0, 'Domček']].filter(([i]) => window.__POHLAD === undefined || window.__POHLAD === i)) {
  pohlad(i); await fotka(); await cakaj(4000);
  for (const co of ['skrinky', 'dvere']) {
    for (const kolo of [1, 2]) for (const k of [1, 2]) await skontroluj(`${nazov}: všetky ${co}, ${kolo}. kolo, ${k}. klik`, () => prepinac(co).click());
    // jednotlivo: miesto, kde klik prepne práve jeden kus
    let miesto = null;
    for (let o = 0; o < 6 && !miesto; o++) {
      if (o) { await tah(-260); await fotka(); }
      for (let y = 240; y < 720 && !miesto; y += 90) for (let x = 330; x < 1200 && !miesto; x += 85) {
        const pred = pocet(co); await klik(x, y);
        if (pocet(co) !== pred) miesto = [x, y];
      }
    }
    over(`${nazov}: ${co} sa dajú prepnúť aj jednotlivo`, miesto, miesto);
    if (!miesto) continue;
    await cakaj(1600); await naZaklad(co);
    await skontroluj(`${nazov}: ${co} jednotlivo`, () => { udalost('pointermove', ...miesto); setTimeout(() => { udalost('pointerdown', ...miesto); udalost('pointerup', ...miesto); udalost('click', ...miesto, plocha(), MouseEvent); }, 60); });
    await naZaklad(co);
  }
}
}
// predel kuchyne, farba stien a doplnky priamo v prechádzke aj v Domčeku; zmena sa ukáže hneď a otáčanie nezasekne
if (cast(9)) {
const zavri = () => { const o = $$('.surf__toggle[aria-expanded=true], .rooms__title[aria-expanded=true]')[0]; if (o) o.click(); };
const otvor = async (t) => { if (tlacidlo(t)?.getAttribute('aria-expanded') !== 'true') tlacidlo(t).click(); await cakaj(250); };
/** v otvorenej ponuke vyberie položku podľa textu a zmeria, kedy sa zmena ukáže na obraze */
const vyber = async (aria, text, ukazka) => {
  const pred = await odtlacok(64, 36);
  $$('.p-dropdown').find((d) => d.querySelector(`[aria-label="${aria}"]`) || d.getAttribute('aria-label') === aria).click();
  await kym(() => $('.p-dropdown-item'), 3000); await cakaj(250);
  const pol = $$('.p-dropdown-item').find((x) => x.innerText.trim().startsWith(text));
  if (!pol) { over(`ponuka „${aria}“ má „${text}“`, false, $$('.p-dropdown-item').map((x) => x.innerText.split('\n')[0]).join(', ').slice(0, 200)); return { r: 0, ms: 0 }; }
  const od = performance.now(); pol.click();
  let ms = 0;
  while (performance.now() - od < 2500 && !ms) { await new Promise(requestAnimationFrame); if (rozdiel(pred, await odtlacok(64, 36)) > ukazka) ms = Math.round(performance.now() - od); }
  await cakaj(700);
  return { r: rozdiel(pred, await odtlacok(64, 36)), ms };
};
const plynulo = async (nazov, rych) => {
  const d = []; let l = performance.now(), stale = true;
  udalost('pointerdown', 1000, 300);
  for (let i = 1; i <= 130; i++) { udalost('pointermove', 1000 - i * rych, 300); await new Promise(requestAnimationFrame); const t = performance.now(); d.push(t - l); l = t; stale &&= pocetFotiek() > 0; }
  udalost('pointerup', 1000 - 130 * rych, 300); d.sort((x, y) => x - y);
  over(`${nazov}: bez zaseknutia`, stale && d[65] < 25 && d[123] < 45 && d[129] < 150, `stred ${d[65].toFixed(0)} ms, 95 % do ${d[123].toFixed(0)} ms, najdlhší ${d[129].toFixed(0)} ms`);
};
pohlad(0); await fotka(); await cakaj(600);
await plynulo('Domček pomaly po otvorení', 3); await plynulo('Domček rýchlo', 9);
await cakaj(900);
for (const [i, nazov] of [[0, 'Domček'], [1, 'prechádzka']]) {
  pohlad(i); await fotka(); await cakaj(1200); zavri(); await cakaj(200);
  await otvor('Predel kuchyne');
  let q = { r: 0, ms: 0 }, o = 0;
  // otáča sa, kým nie je predel v zábere
  for (; o < 9 && q.r < 0.12; o++) {
    if (o) { await tah(-230); await fotka(); await cakaj(1300); }
    q = await vyber('Variant predelu medzi kuchyňou a obývačkou', o % 2 ? 'Podľa výkresu' : 'Obojstranná knižnica', 0.1);
  }
  over(`${nazov}: iný predel vidno na obraze`, q.r >= 0.12, `${q.r.toFixed(2)}, otočení ${o - 1}`);
  over(`${nazov}: predel sa ukáže rýchlo`, q.ms > 0 && q.ms < 1200, `${q.ms} ms`);
  const s = await vyber('Variant predelu medzi kuchyňou a obývačkou', 'Čierny rám so sklom', 0.08);
  over(`${nazov}: ďalší predel vidno na obraze`, s.r >= 0.08, `${s.r.toFixed(2)}, ${s.ms} ms`);
  await otvor('Farba stien');
  if (i) over('prechádzka: ponúkne sa miestnosť, v ktorej som', $('aside[aria-label="Farba stien"]').innerText.includes('Obýva'), $('aside[aria-label="Farba stien"]').innerText.slice(0, 80));
  else await vyber('Miestnosť na maľovanie', 'Obýva', 99);
  const f = await vyber('Farba stien miestnosti', i ? 'Šalvi' : 'Oliv', i ? 0.3 : 0.12);
  over(`${nazov}: farbu stien vidno na obraze`, f.r >= (i ? 0.3 : 0.12), f.r.toFixed(2));
  over(`${nazov}: farba stien sa ukáže rýchlo`, f.ms > 0 && f.ms < 900, `${f.ms} ms`);
  await otvor('Doplnky');
  const pocetDoplnkov = () => $$('.decor__list li').length;
  $('.decor__item').click(); await cakaj(200);
  const pred = await odtlacok(64, 36), n = pocetDoplnkov();
  for (const [x, y] of [[760, 600], [820, 520], [700, 660], [900, 600]]) { if (pocetDoplnkov() > n) break; await klik(x, y); }
  await cakaj(900);
  over(`${nazov}: doplnok sa klikom pridá`, pocetDoplnkov() > n, `${n} → ${pocetDoplnkov()}`);
  const zmena = rozdiel(pred, await odtlacok(64, 36));
  over(`${nazov}: pridaný doplnok vidno`, zmena > 0.05, zmena.toFixed(2));
  const m = pocetDoplnkov();
  $$('.decor__list [aria-label="Odstrániť"]').at(-1).click(); await cakaj(600);
  over(`${nazov}: doplnok sa dá odobrať`, pocetDoplnkov() === m - 1);
  if (tlacidlo('Pridávanie zapnuté')) tlacidlo('Pridávanie zapnuté').click();
  await vzdy(`${nazov} po zmenách`);
  if (!i) { zavri(); await cakaj(1500); await plynulo('Domček so zmenami pomaly', 3); await plynulo('Domček so zmenami rýchlo', 9); await cakaj(1000); }
}
}
over('obyčajné 3D nebolo vidieť ani na jednom snímku', straz.snimky > 60 && !straz.zle.length, `${straz.snimky} snímok, zlých ${straz.zle.length}, čakanie na obraz najviac ${Math.round(straz.najdlhsie)} ms`);
over('prechody s čakaním', true, straz.bliknutia.join('; '));
over('bez chýb v konzole', !window.__chyby.length, window.__chyby.slice(0, 3).join(' | ').slice(0, 300));
window.__hotovo = true;
