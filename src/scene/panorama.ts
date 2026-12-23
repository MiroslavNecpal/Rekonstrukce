/**
 * Panoráma za oknami zložená z dvoch vlastných fotiek (podklady/vyhlad: `zapad`, `sever` – mimo gitu).
 * Fotky sú cez okno za súmraku: majú modrý nádych a na nich je zábradlie. Tu sa vyváži biela, tyče
 * zábradlia sa vyplnia okolím a susedný dom (raz), vzdialená zástavba a zem sa poskladajú na spoločnú
 * oblohu. Skutočný je pohľad na dom a zástavbu vpravo od neho; ďalej do strán je zástavba doplnená.
 *
 * Súradnice sú body fotky `zapad`; pri iných fotkách treba výrezy určiť znova.
 */
const PX_RAD = 1467; // bodov fotky na radián
const HORIZONT = 745;
/** pravá hrana susedného domu vo fotke a jej svetová strana (° od severu v smere hodín) */
const DOM = { x: 345, azimut: 315 };
export const PANORAMA = { od: 215, do: 405, hore: 1445 / PX_RAD, dole: 955 / PX_RAD } as const;

const X0 = DOM.x - ((DOM.azimut - PANORAMA.od) * Math.PI * PX_RAD) / 180;
const X1 = DOM.x + ((PANORAMA.do - DOM.azimut) * Math.PI * PX_RAD) / 180;
const Y0 = HORIZONT - 1445;
const Y1 = HORIZONT + 955;

type Tyc = { x0: number; y0: number; x1: number; y1: number; r: number };
type Farba = [number, number, number];

const platno = (w: number, h: number) => {
  const c = document.createElement('canvas');
  c.width = Math.round(w);
  c.height = Math.round(h);
  return [c, c.getContext('2d', { willReadFrequently: true })!] as const;
};

/** výrez fotky s vyváženou farbou a bez tyčí zábradlia (každý riadok tyče sa preklenie z oboch strán) */
function vyrez(img: HTMLImageElement, x: number, y: number, w: number, h: number, zosilni: Farba, sytost: number, tyce: Tyc[], madlo?: [number, number]) {
  const [c, g] = platno(w, h);
  g.drawImage(img, x, y, w, h, 0, 0, w, h);
  const s = g.getImageData(0, 0, c.width, c.height);
  const D = s.data;
  const W = c.width;
  for (const t of tyce)
    for (let j = 0; j < c.height; j++) {
      const k = (j + y - t.y0) / (t.y1 - t.y0);
      if (k < 0 || k > 1) continue;
      const stred = t.x0 + (t.x1 - t.x0) * k - x;
      const a = Math.round(stred - t.r), b = Math.round(stred + t.r);
      if (b < 0 || a >= W) continue;
      const A = a >= 0 ? a : b, B = b < W ? b : a;
      for (let i = Math.max(0, a); i <= Math.min(W - 1, b); i++) {
        const f = (i - a) / (b - a);
        for (let q = 0; q < 3; q++) D[(j * W + i) * 4 + q] = D[(j * W + A) * 4 + q] * (1 - f) + D[(j * W + B) * 4 + q] * f;
      }
    }
  if (madlo) {
    const [a, b] = madlo.map((q) => q - y);
    for (let j = a; j <= b; j++) {
      const f = (j - a) / (b - a);
      for (let i = 0; i < W; i++) for (let q = 0; q < 3; q++) D[(j * W + i) * 4 + q] = D[(a * W + i) * 4 + q] * (1 - f) + D[(b * W + i) * 4 + q] * f;
    }
  }
  for (let i = 0; i < D.length; i += 4) {
    const f = zosilni.map((z, q) => D[i + q] * z);
    const jas = f[0] * 0.3 + f[1] * 0.59 + f[2] * 0.11;
    for (let q = 0; q < 3; q++) D[i + q] = Math.min(255, jas + (f[q] - jas) * sytost);
  }
  g.putImageData(s, 0, 0);
  return c;
}

/** okraje výrezu do stratena (body zľava, zhora, sprava, zdola) */
function zjemni(c: HTMLCanvasElement, [l, t, r, b]: [number, number, number, number]) {
  const g = c.getContext('2d')!;
  g.globalCompositeOperation = 'destination-in';
  for (const [dlzka, x, y] of [[c.width, 1, 0], [c.height, 0, 1]] as const) {
    const gr = g.createLinearGradient(0, 0, dlzka * x, dlzka * y);
    const [a, z] = x ? [l, r] : [t, b];
    gr.addColorStop(0, a ? 'rgba(0,0,0,0)' : '#000');
    gr.addColorStop(a / dlzka, '#000');
    gr.addColorStop(1 - z / dlzka, '#000');
    gr.addColorStop(1, z ? 'rgba(0,0,0,0)' : '#000');
    g.fillStyle = gr;
    g.fillRect(0, 0, c.width, c.height);
  }
  g.globalCompositeOperation = 'source-over';
  return c;
}

/** poskladá panorámu do `dielov` vedľa seba (každý najviac 2048 bodov – strop realistického výpočtu) */
export function poskladajPanoramu(zapad: HTMLImageElement, sever: HTMLImageElement, dielov = 2): HTMLCanvasElement[] {
  const k = (2048 * dielov) / (X1 - X0);
  const tyceZ: Tyc[] = [[82, 68, 16], [177, 163, 7], [273, 258, 7], [365, 350, 7], [459, 442, 8], [550, 532, 8], [634, 624, 9]].map(([x0, x1, r]) => ({ x0, x1, r, y0: 795, y1: 1505 }));
  const tyceS: Tyc[] = [[119, 118, 25], [283, 274, 8], [427, 415, 8], [565, 551, 9], [700, 682, 10], [828, 808, 11]].map(([x0, x1, r]) => ({ x0, x1, r, y0: 860, y1: 1896 }));

  // zástavba sa na oblohu násobí: jej vlastná obloha je po zosilnení biela, takže nevznikne šev
  const NEBO: Farba = [1.5, 1.27, 1.16];
  const HMOTA: Farba = [1.42, 1.1, 1];
  const ZEM: Farba = [1.16, 0.95, 0.9];
  const zastavba = zjemni(vyrez(zapad, 345, 560, 285, 215, NEBO, 0.45, []), [0, 24, 30, 14]);
  const okraj = zjemni(vyrez(zapad, 352, 585, 278, 190, NEBO, 0.45, []), [40, 24, 40, 14]);
  const zem = zjemni(vyrez(zapad, 208, 752, 424, 748, ZEM, 0.8, tyceZ, [760, 806]), [90, 10, 90, 0]);
  // pokračovanie zeme do strán: rozmazaný priemer riadkov a široko roztiahnutá kresba, nie opakovaný obrázok
  const [pas, gp] = platno(16, 748);
  gp.filter = 'blur(6px)';
  gp.drawImage(zem, 90, 0, 244, 748, -8, 0, 32, 748);
  const [kresba, gk] = platno(424, 748);
  gk.filter = 'blur(3px)';
  gk.drawImage(zem, 0, 0);
  const dom = vyrez(sever, 80, 900, 310, 996, HMOTA, 0.75, tyceS);
  const prizemie = zjemni(vyrez(zapad, 84, 640, 262, 128, HMOTA, 0.75, []), [0, 14, 0, 10]);

  return Array.from({ length: dielov }, (_, d) => {
    const [c, g] = platno(2048, (Y1 - Y0) * k);
    g.setTransform(k, 0, 0, k, -X0 * k - d * 2048, -Y0 * k);
    const nebo = g.createLinearGradient(0, Y0, 0, HORIZONT);
    nebo.addColorStop(0, '#b9cddf');
    nebo.addColorStop(0.55, '#d6e1ea');
    nebo.addColorStop(1, '#ebeeef');
    g.fillStyle = nebo;
    g.fillRect(X0 - 2, Y0, X1 - X0 + 4, Y1 - Y0);

    // zem: skutočný výrez a pokračovanie do strán
    g.drawImage(pas, 2, 0, 12, 748, X0 - 2, 752, X1 - X0 + 4, 748 * 1.28);
    const ukaz = (co: HTMLCanvasElement, x: number, y: number, m: number, otoc: boolean, vyska = m) => {
      g.save();
      g.translate(x + (otoc ? co.width * m : 0), y);
      g.scale(otoc ? -m : m, vyska);
      g.drawImage(co, 0, 0);
      g.restore();
    };
    g.globalAlpha = 0.45;
    for (const [x, m, y] of [[-2250, 3.4, 770], [-1080, 2.6, 758], [-420, 1.9, 775], [430, 2.3, 764], [1180, 3.1, 756], [2100, 2.2, 772]]) ukaz(kresba, x, y, m, false, 1.28);
    g.globalAlpha = 1;
    ukaz(zem, 208, 752, 1, false, 1.28);

    g.globalCompositeOperation = 'multiply';
    ukaz(zastavba, 345, 560, 1, false);
    // vzdialená zástavba do strán: menšia a rozličná, v opare
    g.globalAlpha = 0.72;
    let x = 345 + 262;
    for (let i = 0; x < X1; i++) {
      const m = [0.78, 1.02, 0.66, 0.9, 0.72][i % 5];
      ukaz(okraj, x, 772 - 190 * m, m, i % 2 === 0);
      x += 278 * m - 42;
    }
    x = 84 + 30;
    for (let i = 0; x > X0; i++) {
      const m = [0.86, 0.7, 1, 0.62, 0.8][i % 5];
      x -= 278 * m - 42;
      ukaz(okraj, x, 772 - 190 * m, m, i % 2 === 1);
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';

    // susedný dom: poschodia z fotky na sever (je na nej aj strecha), prízemie z fotky na západ
    const sx = 1 / 1.136, sy = 1 / 1.097;
    const naX = (q: number) => DOM.x + (q - 380) * sx;
    const naY = (q: number) => 560 + (q - 1710) * sy;
    g.save();
    g.beginPath();
    for (const [a, b] of [[80, 953], [332, 1020], [334, 1078], [372, 1090], [386, 1120], [383, 1880], [80, 1880]]) g.lineTo(naX(a), naY(b));
    g.closePath();
    g.clip();
    g.drawImage(dom, naX(80), naY(900), 310 * sx, 996 * sy);
    g.restore();
    g.drawImage(prizemie, 84, 640);
    return c;
  });
}
