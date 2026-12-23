# Rekonštrukcia – vizualizácia bytu 3kk

Lokálna webová aplikácia, ktorá z výkresov interiéru postaví presný 3D model bytu
v troch stavoch (súčasný, búracie práce, nový) a umožní prechádzať miestnosti,
otvárať skrinky a meniť povrchy z číselníka.

## Spustenie

Potrebuješ Node.js 20 alebo novší (`brew install node`).

```bash
git clone https://github.com/MiroslavNecpal/Rekonstrukce.git
cd Rekonstrukce
npm install
npm run dev
```

Appka beží na <http://localhost:5280>.

Appka (lokálna aj verejná) je iba pre počítač; na telefóne a tablete ukáže len oznam (`src/zariadenie.ts`).

Ďalšie verzie: `git pull && npm install && npm run dev`.

| Príkaz | Čo robí |
| --- | --- |
| `npm run dev` | vývojový server s automatickým obnovením |
| `npm test` | kontrola plôch a rozmerov voči výkresom |
| `npm run build` | produkčný build do `dist/` |
| `npm run lint` | kontrola kódu (oxlint) |
| `npm run dekory` | stiahne vzorky dekorov Egger a Kronospan do `public/dekory/` (necommitujú sa); náhľady do 1024 px a do `velke/` vzorky do 2048 px pre 3D; ukladá WebP, potrebuje `brew install webp` |
| `npm run build:public` | verejný build do `dist-public/` (bez fotiek bytu, výhľadov a adresy) |
| `npm run fotky` | appka na prípravu realistických 360° fotiek (pozri nižšie) |
| `npm run e2e -- <adresa>` | prejde zostavenú appku v Chrome aj v jadre Safari (macOS); stráži, že v Domčeku a prechádzke nikdy nie je vidieť obyčajné 3D |
| `npm run deploy` | otestuje, zostaví verejný build a zverejní ho na GitHub Pages (vetva `gh-pages`) |


### Realistické fotky

`npm run fotky` otvorí v Chrome pomocnú stránku a sama vyfotí byt dookola z miest v každej miestnosti pre varianty A, B a C
(leto, asi hodinu a štvrť na variant; stránku nechať otvorenú a viditeľnú, skrytú systém uspí; po prerušení pokračuje, hotové varianty preskočí).
Uložia sa do `public/fotky360/`; bežná appka ani web nič nepočítajú, iba ich stiahnu. Dekor, látka či farba stien sa vymenia
priamo vo fotke, ak má miesto pomocné obrázky (`npm run fotky -- --open '/?vymena=obyvacka-1,obyvacka-2,…'`, všetky miesta jednej miestnosti naraz);
odlesky a farebný nádych na okolí ostávajú z pôvodného dekoru. Po zmene tvaru nábytku, úchytiek, záclon, dlažby v kuchyni alebo rozmerov
v `data/` treba fotky pripraviť znova; dovtedy ostáva na fotkách pôvodný tvar. Skutočný výhľad z okien v nich zámerne nie je.

Domček a prechádzka sú **vždy** realistické fotky; 3D scéna pod nimi je neviditeľná a slúži na klikanie a výmenu dekorov.
Tvar a poloha vecí sa menia v pôdoryse. Domček zo všetkých 36 strán odfotí `npm run fotky -- --open '/?domcek='` (po miestnostiach).
Bez úplnej sady fotiek neprejde `npm test`, a teda ani zverejnenie. Veľkosti súborov pre priebeh sťahovania sa merajú pri zostavení.

## Štruktúra

```text
data/
  building/     steny, otvory, miestnosti (3 stavy), zariadenie súčasné a nové,
                nábytok na mieru, elektro, dlažba v kuchyni, regál, záclony
  catalog/      číselníky: dekory (Egger, Kronospan), obklady (Primus), vypínače,
                úchytky, gauče, jedáleň, doplnky, záclony, obchody pre predel
  variants/     varianty povrchov
public/
  brand/        logo a značka (SVG)
  textures/     textúry
  dekory/       vzorky dekorov od výrobcov (sťahuje `npm run dekory`)
  fotky360/     hotové realistické fotky miestností (necommitujú sa; pozri nižšie)
  models/       spotrebiče, sanita, voľný nábytok (glTF)
scripts/        zverejnenie, sťahovanie dekorov, import fotiek
podklady/       výkresy (`vykresy/*.pdf`), fotky a výhľady (necommitujú sa)
src/
  types/        dátový model
  geometry/     generátory stien, otvorov, nábytku
  scene/        3D scéna, svetlá, kamery, interakcie
  plan2d/       SVG pôdorys
  ui/           panely a lišty (PrimeReact)
  store/        stav aplikácie, komentáre
tests/          kontroly plôch, rozmerov, otvárania a katalógov
```

Všetky rozmery v dátach sú v **milimetroch**. 2D aj 3D sa generuje z rovnakých dát.

## Stav

| Etapa | Obsah | Stav |
| --- | --- | --- |
| 0 | Kostra: React + Vite + Three.js + PrimeReact, dátový model, 2D/3D, testy | hotovo |
| 1 | Stavba z výkresov: steny, otvory, predsteny pre 3 stavy, 2D pôdorys, testy plôch | hotovo – súčasný stav a búranie z DPS 2NP, nový stav napojený 1:1 (testy `konzistencia`) |
| 2 | 3D základ: domček, prechádzka, body v miestnostiach, denná scéna | hotovo (sever na výkrese chýba – overiť; zatiaľ sa predpokladá sever hore) |
| 3 | Nábytok na mieru, spotrebiče, sanita, klimatizácia, otváranie skriniek | hotovo podľa projektu interiéru 06/2026 – dvierka, šuplíky a výsuvy sa otvárajú vo všetkých miestnostiach bez kolízií (testy `skrinky-otvaranie`, `otvaranie-kuchyna-obyvacka`) |
| 4 | Realizmus: textúry, dlažba, scény, umelé svetlá, realistický obraz, režim Fotka | hotovo – 360° fotky vypočítané vopred (path tracing), v prehliadači sa už nič nepočíta: dekory zo vzoriek výrobcov s reliéfom a leskom podľa typu povrchu, automatická expozícia, tlačidlo Fotka uloží hotový obraz |
| 5 | Konfigurátor povrchov, varianty, porovnanie | hotovo – panel Povrchy (varianty A/B/C + vlastné), obklady kúpeľne a WC, sprcha iba protišmyk, porovnanie vedľa seba; audit povrchov a hrán (`povrchy-hrany`) |
| 6 | Zariadenie a výber z katalógov | hotovo – dekory Egger a Kronospan (značka → filtre → dekor), karty výberu s podrobnosťami, gauč (tvar → model), jedáleň, záclony, farba stien kliknutím, zaoblené rohy dlažby v kuchyni |
| 7 | Predel kuchyňa – obývačka a doplnky | hotovo – 20 variantov predelu (regály na kvety, pult, priečka, záves, knižnica, akvárium, pergola) s „Kde kúpiť“; rastliny, textílie, obrazy, zrkadlá a hodiny v 3D |
| 8 | Projektová dokumentácia v appke | hotovo – PDF výkresy z `podklady/vykresy/` (pdf.js, ostré pri priblížení); pri vybranom prvku a miestnosti odkaz na detail M 1:30 so zvýrazneným výrezom, tlačidlo v hornej lište; iba lokálne, verejná verzia ich nemá (test `vykresy`) |
| – | Komentáre, fotky bytu, verejná verzia | hotovo – komentáre priamo v 3D, galéria fotiek, verejná verzia na GitHub Pages bez súkromných údajov |

**Otvorené:** overiť orientáciu na sever (chýba na výkrese).

## Súkromie

Repo neobsahuje mená, adresu ani kontakty. Zdrojové PDF (výkresy, objednávky)
sa necommitujú – patria do priečinka `podklady/`, ktorý je v `.gitignore`.
Zoznam súkromných výrazov pre kontrolu pred zverejnením je v `podklady/sukromne-vyrazy.txt`
(jeden na riadok); bez neho sa `npm run deploy` zastaví.
