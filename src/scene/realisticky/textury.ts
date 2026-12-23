import * as THREE from 'three';

const platno = (w: number, h: number) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d', { willReadFrequently: true })!] as const;
};
const nahoda = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

export const obrazok = (url: string) =>
  new Promise<HTMLImageElement>((ok, zle) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = zle;
    i.src = url;
  });

function textura(c: HTMLCanvasElement, mW: number, mH: number, farba: boolean) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1 / mW, 1 / mH);
  t.colorSpace = farba ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  return t;
}

/** normálová mapa zo svetlosti kresby (tmavé póry = priehlbiny) */
export function reliefZ(img: CanvasImageSource, w: number, h: number, sila: number): HTMLCanvasElement {
  const [c, g] = platno(w, h);
  g.drawImage(img, 0, 0, w, h);
  const s = g.getImageData(0, 0, w, h);
  const D = s.data; // getter ImageData.data je v slučke pomalý
  const L = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) L[i] = (D[i * 4] * 0.3 + D[i * 4 + 1] * 0.59 + D[i * 4 + 2] * 0.11) / 255;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const dx = (L[y * w + ((x + 1) % w)] - L[y * w + ((x + w - 1) % w)]) * sila;
      const dy = (L[((y + 1) % h) * w + x] - L[((y + h - 1) % h) * w + x]) * sila;
      const n = 1 / Math.sqrt(dx * dx + dy * dy + 1);
      const k = (y * w + x) * 4;
      D[k] = (-dx * n * 0.5 + 0.5) * 255;
      D[k + 1] = (dy * n * 0.5 + 0.5) * 255;
      D[k + 2] = (n * 0.5 + 0.5) * 255;
      D[k + 3] = 255;
    }
  g.putImageData(s, 0, 0);
  return c;
}

/** drevo bez vzorky dekoru: kresba dubu s priemerom 1 – výslednú farbu dáva `color` materiálu */
export function drevo(dub: HTMLImageElement) {
  const w = dub.width, h = dub.height;
  const [c, g] = platno(w, h);
  g.drawImage(dub, 0, 0);
  const s = g.getImageData(0, 0, w, h);
  const D = s.data;
  const tab = Float32Array.from({ length: 256 }, (_, v) => (v / 255) ** 2.2);
  const lin = (v: number) => tab[v];
  const m = [0, 0, 0];
  for (let i = 0; i < D.length; i += 4) for (let k = 0; k < 3; k++) m[k] += lin(D[i + k]);
  for (let k = 0; k < 3; k++) m[k] /= w * h;
  // 0,6 = rezerva na svetlé miesta; farba sa o to isté zosilní
  for (let i = 0; i < D.length; i += 4) for (let k = 0; k < 3; k++) D[i + k] = 255 * Math.min(1, (lin(D[i + k]) / m[k]) * 0.6) ** (1 / 2.2);
  g.putImageData(s, 0, 0);
  return { map: textura(c, 1.3, 2.8, true), normal: textura(reliefZ(c, w, h, 1.2), 1.3, 2.8, false), zosilni: 1 / 0.6 };
}

/** dubová trojlamela v medovom odtieni (fotky súčasného stavu): 1,75 × 1,75 m, lamely 70 mm */
export function parketa(dub: HTMLImageElement) {
  const S = 2048, M = 1.75, px = S / (M * 1000);
  const [c, g] = platno(S, S);
  const [v, gv] = platno(S, S); // výška pre reliéf
  const [r0, gr] = platno(1024, 1024);
  const [r, grOut] = platno(1024, 1024); // drsnosť
  gv.fillStyle = '#999';
  gv.fillRect(0, 0, S, S);
  const rnd = nahoda(11);
  const tony = ['#C99C63', '#BE8F55', '#D3A86F', '#B98A50', '#CFA266', '#C4955A'];
  const riadky = Math.round((M * 1000) / 70);
  const v1 = S / riadky;
  // kresba otočená tak, aby vlákna išli pozdĺž lamely
  const [o, go] = platno(dub.height, dub.width);
  go.translate(0, dub.width);
  go.rotate(-Math.PI / 2);
  go.drawImage(dub, 0, 0);
  const lamela = (x: number, y: number, dl: number) => {
    const sw = Math.min(o.width * 0.9, (dl / px) * (o.width / 2800)), sh = 70 * (o.height / 1300);
    g.save();
    g.beginPath();
    g.rect(x, y, dl, v1 + 0.5);
    g.clip();
    g.drawImage(o, rnd() * (o.width - sw), rnd() * (o.height - sh), sw, sh, x, y, dl, v1 + 0.5);
    g.globalCompositeOperation = 'color';
    g.fillStyle = tony[Math.floor(rnd() * tony.length)];
    g.fillRect(x, y, dl, v1 + 1);
    g.globalCompositeOperation = rnd() > 0.5 ? 'multiply' : 'soft-light';
    g.globalAlpha = 0.12 + rnd() * 0.2;
    g.fillRect(x, y, dl, v1 + 1);
    // jemné póry dubu
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = '#7A5227';
    for (let k = 0; k < dl * 0.16; k++) {
      g.globalAlpha = 0.08 + rnd() * 0.2;
      g.fillRect(x + rnd() * dl, y + rnd() * v1, 6 + rnd() * 40, 0.8 + rnd() * 0.8);
    }
    g.restore();
    // škáry
    g.fillStyle = 'rgba(58,34,14,0.55)';
    g.fillRect(x, y, 1.3, v1);
    g.fillRect(x, y, dl, 1.1);
    gv.fillStyle = '#333';
    gv.fillRect(x, y, 2, v1);
    gv.fillRect(x, y, dl, 1.6);
  };
  for (let i = 0; i < riadky; i++) {
    let x = -rnd() * 400 * px;
    const zac = x;
    while (x < S + zac) {
      const dl = Math.min((280 + rnd() * 320) * px, S + zac - x);
      lamela(x, i * v1, dl);
      if (x < 0) lamela(x + S, i * v1, dl);
      x += dl;
    }
  }
  gr.fillStyle = 'rgb(0,235,0)';
  gr.fillRect(0, 0, 1024, 1024);
  for (let k = 0; k < 260; k++) {
    gr.globalAlpha = 0.25;
    gr.fillStyle = rnd() > 0.5 ? 'rgb(0,255,0)' : 'rgb(0,175,0)';
    gr.beginPath();
    gr.ellipse(rnd() * 1024, rnd() * 1024, 20 + rnd() * 90, 10 + rnd() * 30, rnd() * 3, 0, 7);
    gr.fill();
  }
  grOut.filter = 'blur(14px)';
  grOut.drawImage(r0, 0, 0);
  // reliéf: škáry + náznak pórov
  gv.globalAlpha = 0.12;
  gv.drawImage(c, 0, 0);
  return { map: textura(c, M, M, true), normal: textura(reliefZ(v, S, S, 0.9), M, M, false), drsnost: textura(r, M, M, false) };
}

/** omietka / maľba: jemná štruktúra od valčeka (0,5 × 0,5 m) */
export function omietka() {
  const S = 1024;
  const [c, g] = platno(S, S);
  const rnd = nahoda(5);
  g.fillStyle = '#808080';
  g.fillRect(0, 0, S, S);
  for (let k = 0; k < 42000; k++) {
    g.globalAlpha = 0.35;
    g.fillStyle = rnd() > 0.5 ? '#b5b5b5' : '#4b4b4b';
    const q = 1.5 + rnd() * 3.5;
    g.fillRect(rnd() * S, rnd() * S, q, q);
  }
  // rozmazať naraz (filter pri každej bodke by trval desiatky sekúnd)
  const [c2, g2] = platno(S, S);
  g2.filter = 'blur(1.6px)';
  g2.drawImage(c, 0, 0);
  return textura(reliefZ(c2, S, S, 0.5), 0.5, 0.5, false);
}

/** idú vlákna vzorky zvislo? (priečne dekory ich majú vodorovne) – menej zmien je v smere vlákien */
function vlaknaZvislo(D: Uint8ClampedArray, w: number, h: number): boolean {
  let x = 0, y = 0;
  for (let j = 0; j < h - 2; j += 3)
    for (let i = 0; i < w - 2; i += 3) {
      const k = (j * w + i) * 4;
      x += Math.abs(D[k + 1] - D[k + 9]);
      y += Math.abs(D[k + 1] - D[k + 1 + w * 8]);
    }
  return x >= y;
}

/**
 * Drevený dekor zblízka: jemné póry a vlákna pozdĺž kresby. Malá vzorka (~3 mm na bod) sa zväčší na
 * dvojnásobok a doplní výraznejšie, veľká má vlastnú kresbu a doplní sa iba slabo. Odtieň aj kresba vzorky ostávajú; pridané čiarky sú v priemere neutrálne.
 */
export function dekorDreva(img: HTMLImageElement): { farba: HTMLCanvasElement; relief: HTMLCanvasElement } {
  const k = Math.min(2, 2048 / Math.max(img.width, img.height));
  const w = Math.round(img.width * k), h = Math.round(img.height * k);
  const [c, g] = platno(w, h);
  g.imageSmoothingQuality = 'high';
  g.drawImage(img, 0, 0, w, h);
  const sila = k > 1.2 ? 1 : 0.4;
  const zvislo = vlaknaZvislo(g.getImageData(0, 0, w, h).data, w, h);
  const [v, gv] = platno(w, h);
  gv.drawImage(c, 0, 0);
  const rnd = nahoda(23);
  const ciara = (p: CanvasRenderingContext2D, x: number, y: number, dl: number, hr: number) => {
    const [a, b] = zvislo ? [hr, dl] : [dl, hr];
    p.fillRect(x, y, a, b);
    // presah cez okraj sa vráti na druhej strane – vzorka sa opakuje bez švu
    if (x + a > w) p.fillRect(x - w, y, a, b);
    if (y + b > h) p.fillRect(x, y - h, a, b);
  };
  const n = Math.round((w * h) / 90);
  for (let i = 0; i < n; i++) {
    const x = rnd() * w, y = rnd() * h, dl = 5 + rnd() * rnd() * 60, tmava = rnd() < 0.5;
    g.globalAlpha = (0.03 + rnd() * 0.07) * sila;
    g.fillStyle = tmava ? '#2a1808' : '#fff1dc';
    ciara(g, x, y, dl, 1);
    if (tmava) {
      gv.globalAlpha = 0.1 + rnd() * 0.25;
      gv.fillStyle = '#000';
      ciara(gv, x, y, dl, 1);
    }
  }
  return { farba: c, relief: reliefZ(v, w, h, 1.1) };
}

/** jemná „perlička“ laminátu (jednofarebné dekory a kameň): 0,25 × 0,25 m */
export function perlicka() {
  const S = 512;
  const [c, g] = platno(S, S);
  const rnd = nahoda(31);
  g.fillStyle = '#808080';
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 26000; i++) {
    g.globalAlpha = 0.3;
    g.fillStyle = rnd() > 0.5 ? '#a8a8a8' : '#585858';
    g.fillRect(rnd() * S, rnd() * S, 2 + rnd() * 2, 2 + rnd() * 2);
  }
  return textura(reliefZ(c, S, S, 0.6), 0.25, 0.25, false);
}

/** poťahová látka: hrubšia melírovaná priadza (0,4 × 0,4 m); násobí farbu látky, priemer ostáva */
export function tkanina() {
  const S = 1024;
  const [c, g] = platno(S, S);
  const rnd = nahoda(47);
  g.fillStyle = '#e2e2e2';
  g.fillRect(0, 0, S, S);
  const B = 8; // hrúbka priadze v bodoch (~3 mm)
  const [v, gv] = platno(S, S);
  gv.fillStyle = '#404040';
  gv.fillRect(0, 0, S, S);
  for (let j = 0; j < S / B; j++)
    for (let i = 0; i < S / B; i++) {
      const vodorovne = (i + j) % 2 === 0;
      const t = Math.round(226 + (rnd() - 0.5) * 58);
      g.fillStyle = `rgb(${t},${t},${t})`;
      g.fillRect(i * B, j * B, B, B);
      g.fillStyle = 'rgba(60,60,60,0.28)';
      if (vodorovne) g.fillRect(i * B, j * B + B - 1.5, B, 1.5);
      else g.fillRect(i * B + B - 1.5, j * B, 1.5, B);
      for (let q = 0; q < 3; q++) {
        gv.fillStyle = ['#6a6a6a', '#a0a0a0', '#d8d8d8'][q];
        const o = 0.8 + q;
        if (vodorovne) gv.fillRect(i * B, j * B + o, B, B - 2 * o);
        else gv.fillRect(i * B + o, j * B, B - 2 * o, B);
      }
    }
  return { map: textura(c, 0.4, 0.4, true), normal: textura(reliefZ(v, S, S, 0.8), 0.4, 0.4, false) };
}
