/** Dvierka a dvere sa začnú hýbať, až keď je obraz pripravený: inak by sa začiatok pohybu preskočil. */
export const pohyb = { /** od kedy sa čaká na obraz; 0 = nečaká sa */ caka: 0, /** kedy sa dvierka naposledy pohli */ naposledy: 0 };
/** práve sa niečo hýbe: práca na pozadí počká */
export const hybeSa = () => performance.now() - pohyb.naposledy < 120;
/** dlhšie než 2 s sa nečaká, dvierka sa vtedy otvoria aj bez obrazu */
export const stoji = (teraz: number) => pohyb.caka > 0 && teraz - pohyb.caka < 2000;
/** plynulý rozbeh aj dobeh, 0 a 1 ostávajú presné */
export const hladko = (t: number) => t * t * (3 - 2 * t);
/** ďalšia poloha; pomalší snímok pohyb iba spomalí, nepreskočí */
export const krokPohybu = (faza: number, ciel: number, dt: number) => {
  const r = ciel - faza, k = Math.min(dt, 0.04) * 1.9;
  return Math.abs(r) <= k ? ciel : faza + Math.sign(r) * k;
};
