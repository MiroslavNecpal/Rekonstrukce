# Pokyny pre prácu na projekte

- Komunikácia a texty v UI: slovenčina.
- Rozmery v `data/` sú vždy v milimetroch; zdroj je výkres architektky (M 1:50 pôdorysy, M 1:30 detaily).
- 2D aj 3D sa generuje z rovnakých dát. Nikdy needitovať geometriu ručne len v jednom z pohľadov.
- Variant A = vzhľad z renderov architektky. Kolekcie obkladov (CE.SI. I Colori, Full Body, Metro, Primus Vitória Technical) sú voliteľné možnosti.
- Podlaha sprchového kúta: ponúkať iba protišmykové dlažby.
- Súkromie: do repa nikdy nedávať mená osôb, adresu, telefóny, e-maily ani zdrojové PDF. Podklady patria do `podklady/` (ignorované).
- UI komponenty: PrimeReact 10 (MIT) s vlastnou témou podľa `src/theme.ts` a `src/index.css`. Nepridávať PrimeReact 11 (vyžaduje licenčný kľúč).
- Žiadne sťahovanie zdrojov z CDN za behu (HDRI, fonty, textúry): všetko lokálne v `public/`.
- Pred commitom: `npm test` a `npm run build` musia prejsť.
