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

Ďalšie verzie: `git pull && npm install && npm run dev`.

| Príkaz | Čo robí |
| --- | --- |
| `npm run dev` | vývojový server s automatickým obnovením |
| `npm test` | kontrola plôch a rozmerov voči výkresom |
| `npm run build` | produkčný build do `dist/` |

## Štruktúra

```text
data/
  building/     steny, otvory, miestnosti (3 stavy)
  furniture/    nábytok na mieru (parametre z výkresov 1:30)
  catalog/      materiály a produkty (číselník)
  variants/     uložené varianty povrchov
public/
  brand/        logo a značka (SVG)
  textures/     Egger, Kronospan, dlažba
  models/       spotrebiče, sanita, voľný nábytok (glTF)
src/
  types/        dátový model
  geometry/     generátory stien, otvorov, nábytku
  scene/        3D scéna, svetlá, kamery, interakcie
  plan2d/       SVG pôdorys
  ui/           panely a lišty (PrimeReact)
  store/        stav aplikácie
docs/           IA a rozhodnutia
tests/          kontroly plôch a rozmerov
```

Všetky rozmery v dátach sú v **milimetroch**. 2D aj 3D sa generuje z rovnakých dát.

## Stav

| Etapa | Obsah | Stav |
| --- | --- | --- |
| 0 | Kostra: React + Vite + Three.js + PrimeReact, dátový model, 2D/3D, testy | hotovo |
| 1 | Stavba z výkresov: steny, otvory, predsteny pre 3 stavy, 2D pôdorys, testy plôch | hotovo – súčasný stav a búranie z DPS 2NP, nový stav napojený 1:1 (testy `konzistencia`) |
| 2 | 3D základ: domček, prechádzka, body v miestnostiach, denná scéna | hotovo (sever na výkrese chýba – overiť) |
| 3 | Nábytok na mieru, spotrebiče, sanita, klimatizácia, otváranie skriniek | hotovo podľa projektu interiéru 06/2026 (otváranie skriniek zatiaľ nie) |
| 4 | Realizmus: textúry, dlažba, 4 scény, umelé svetlá, režim Fotka | hotovo (procedurálne textúry parkiet a dlažby, svetlá podľa scény, tlačidlo Fotka) |
| 5 | Konfigurátor povrchov, varianty, porovnanie | hotovo – panel Povrchy (varianty A/B/C + vlastné), obklady kúpeľne a WC, sprcha iba protišmyk, porovnanie vedľa seba; audit povrchov a hrán (`povrchy-hrany`) |

## Súkromie

Repo neobsahuje mená, adresu ani kontakty. Zdrojové PDF (výkresy, objednávky)
sa necommitujú – patria do priečinka `podklady/`, ktorý je v `.gitignore`.
