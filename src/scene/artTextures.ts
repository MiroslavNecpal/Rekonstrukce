import * as THREE from 'three';

/**
 * Motívy obrazov na stene – kreslené do plátna (canvas) priamo v prehliadači, bez sťahovania.
 * Každý motív dostane kontext a rozmer v pixeloch (pomer strán ako obraz); náhodnosť je
 * deterministická (rovnaký obraz vyzerá vždy rovnako).
 */
type Draw = (g: CanvasRenderingContext2D, W: number, H: number, rnd: () => number) => void;

/** jednoduchý deterministický generátor (mulberry32) */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hash = (s: string) => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261);

const vgrad = (g: CanvasRenderingContext2D, y0: number, y1: number, stops: [number, string][]) => {
  const gr = g.createLinearGradient(0, y0, 0, y1);
  for (const [o, c] of stops) gr.addColorStop(o, c);
  return gr;
};
const circle = (g: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string | CanvasGradient) => {
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fillStyle = fill;
  g.fill();
};
/** jemná zrnitosť (plátno, papier) */
function grain(g: CanvasRenderingContext2D, W: number, H: number, rnd: () => number, a = 0.05) {
  for (let i = 0; i < (W * H) / 60; i++) {
    g.fillStyle = rnd() < 0.5 ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a})`;
    g.fillRect(rnd() * W, rnd() * H, 1.5, 1.5);
  }
}
/** pohorie: lomená čiara vrcholov po celej šírke */
function ridge(g: CanvasRenderingContext2D, W: number, H: number, base: number, amp: number, n: number, fill: string | CanvasGradient, rnd: () => number) {
  g.beginPath();
  g.moveTo(0, H);
  g.lineTo(0, base);
  for (let i = 1; i <= n; i++) g.lineTo((W * i) / n, base - amp * (0.35 + 0.65 * rnd()) * (i % 2 ? 1 : 0.45));
  g.lineTo(W, H);
  g.closePath();
  g.fillStyle = fill;
  g.fill();
}
/** akvarelová škvrna: viac priesvitných vrstiev s rozmazaným okrajom */
function blot(g: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, rnd: () => number) {
  g.save();
  g.globalAlpha = 0.18;
  g.filter = `blur(${r * 0.08}px)`;
  for (let k = 0; k < 7; k++) {
    g.beginPath();
    const n = 14;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2;
      const rr = r * (0.75 + 0.35 * rnd());
      const px = x + Math.cos(a) * rr + (rnd() - 0.5) * r * 0.1;
      const py = y + Math.sin(a) * rr + (rnd() - 0.5) * r * 0.1;
      if (i) g.lineTo(px, py);
      else g.moveTo(px, py);
    }
    g.closePath();
    g.fillStyle = color;
    g.fill();
  }
  g.restore();
}
/** list na stonke (botanika) */
function leaf(g: CanvasRenderingContext2D, x: number, y: number, len: number, ang: number, color: string) {
  g.save();
  g.translate(x, y);
  g.rotate(ang);
  g.beginPath();
  g.moveTo(0, 0);
  g.quadraticCurveTo(len * 0.5, -len * 0.32, len, 0);
  g.quadraticCurveTo(len * 0.5, len * 0.32, 0, 0);
  g.fillStyle = color;
  g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.35)';
  g.lineWidth = Math.max(1, len * 0.02);
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(len * 0.9, 0);
  g.stroke();
  g.restore();
}

const MOTIFS: Record<string, Draw> = {
  abstrakcia: (g, W, H, rnd) => {
    g.fillStyle = '#F1EDE4';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#C2332A';
    g.fillRect(W * 0.08, H * 0.1, W * 0.55, H * 0.36);
    g.fillStyle = '#B4643E';
    g.fillRect(W * 0.45, H * 0.5, W * 0.45, H * 0.4);
    g.fillStyle = '#1C1C1E';
    g.fillRect(W * 0.2, H * 0.58, W * 0.3, H * 0.24);
    g.strokeStyle = '#1C1C1E';
    g.lineWidth = W * 0.012;
    g.beginPath();
    g.moveTo(W * 0.05, H * 0.5);
    g.bezierCurveTo(W * 0.4, H * 0.3, W * 0.6, H * 0.75, W * 0.95, H * 0.45);
    g.stroke();
    grain(g, W, H, rnd);
  },
  krajina: (g, W, H, rnd) => {
    g.fillStyle = vgrad(g, 0, H * 0.6, [[0, '#BFD4E0'], [1, '#EFE6D3']]);
    g.fillRect(0, 0, W, H);
    ridge(g, W, H, H * 0.5, H * 0.2, 7, '#9FB3A0', rnd);
    ridge(g, W, H, H * 0.62, H * 0.14, 9, '#808F5C', rnd);
    g.fillStyle = vgrad(g, H * 0.68, H, [[0, '#6E8B45'], [1, '#4C6B34']]);
    g.fillRect(0, H * 0.7, W, H * 0.3);
    for (let i = 0; i < 14; i++) circle(g, W * rnd(), H * (0.7 + rnd() * 0.08), W * (0.015 + rnd() * 0.02), '#2F5B30');
    grain(g, W, H, rnd, 0.04);
  },
  plagat: (g, W, H, rnd) => {
    g.fillStyle = '#F4EFE6';
    g.fillRect(0, 0, W, H);
    circle(g, W * 0.5, H * 0.42, W * 0.3, '#E5872A');
    g.fillStyle = '#1C1C1E';
    g.fillRect(W * 0.12, H * 0.42, W * 0.76, H * 0.012);
    g.font = `600 ${W * 0.07}px system-ui, sans-serif`;
    g.textAlign = 'center';
    g.fillText('SUMMER', W * 0.5, H * 0.86);
    g.font = `${W * 0.035}px system-ui, sans-serif`;
    g.fillText('1974 · EXHIBITION', W * 0.5, H * 0.92);
    grain(g, W, H, rnd, 0.03);
  },
  more: (g, W, H, rnd) => {
    g.fillStyle = vgrad(g, 0, H * 0.55, [[0, '#7FA6C6'], [0.7, '#C9DCE6'], [1, '#F3E7D3']]);
    g.fillRect(0, 0, W, H * 0.55);
    circle(g, W * 0.72, H * 0.3, H * 0.07, '#F7D36A');
    g.fillStyle = vgrad(g, H * 0.55, H * 0.78, [[0, '#2C4E6E'], [1, '#3E7C8A']]);
    g.fillRect(0, H * 0.55, W, H * 0.23);
    g.strokeStyle = 'rgba(255,255,255,0.5)';
    g.lineWidth = H * 0.004;
    for (let i = 0; i < 18; i++) {
      const y = H * (0.58 + rnd() * 0.18);
      const x = W * rnd();
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + W * (0.04 + rnd() * 0.08), y);
      g.stroke();
    }
    g.fillStyle = vgrad(g, H * 0.76, H, [[0, '#E9DBBE'], [1, '#D8C49C']]);
    g.beginPath();
    g.moveTo(0, H * 0.8);
    g.quadraticCurveTo(W * 0.5, H * 0.74, W, H * 0.82);
    g.lineTo(W, H);
    g.lineTo(0, H);
    g.fill();
    grain(g, W, H, rnd, 0.03);
  },
  hory: (g, W, H, rnd) => {
    g.fillStyle = vgrad(g, 0, H * 0.75, [[0, '#6D5A86'], [0.45, '#E2A08D'], [1, '#F6D9A8']]);
    g.fillRect(0, 0, W, H);
    circle(g, W * 0.62, H * 0.55, H * 0.13, '#F8C76A');
    ridge(g, W, H, H * 0.55, H * 0.32, 5, '#A9809A', rnd);
    ridge(g, W, H, H * 0.68, H * 0.24, 7, '#6F5A7A', rnd);
    ridge(g, W, H, H * 0.82, H * 0.12, 11, '#3E3550', rnd);
    grain(g, W, H, rnd, 0.03);
  },
  bauhaus: (g, W, H, rnd) => {
    g.fillStyle = '#F2ECDF';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#25395A';
    g.fillRect(0, H * 0.5, W * 0.5, H * 0.5);
    g.fillStyle = '#D6A436';
    g.fillRect(W * 0.5, 0, W * 0.5, H * 0.5);
    circle(g, W * 0.68, H * 0.7, W * 0.19, '#B8402F');
    g.beginPath();
    g.moveTo(W * 0.08, H * 0.44);
    g.lineTo(W * 0.4, H * 0.44);
    g.lineTo(W * 0.24, H * 0.1);
    g.fillStyle = '#2B2B2D';
    g.fill();
    g.fillStyle = '#1C1C1E';
    g.fillRect(0, H * 0.495, W, H * 0.01);
    g.beginPath();
    g.arc(W * 0.5, H * 0.5, W * 0.3, Math.PI, Math.PI * 1.5);
    g.strokeStyle = '#1C1C1E';
    g.lineWidth = W * 0.01;
    g.stroke();
    grain(g, W, H, rnd, 0.04);
  },
  linia: (g, W, H) => {
    g.fillStyle = '#FBF8F1';
    g.fillRect(0, 0, W, H);
    // tvár z profilu jednou líniou
    g.strokeStyle = '#1C1C1E';
    g.lineWidth = W * 0.012;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(W * 0.3, H * 0.92);
    g.bezierCurveTo(W * 0.32, H * 0.7, W * 0.2, H * 0.62, W * 0.34, H * 0.5);
    g.bezierCurveTo(W * 0.42, H * 0.44, W * 0.38, H * 0.38, W * 0.44, H * 0.34);
    g.bezierCurveTo(W * 0.38, H * 0.3, W * 0.44, H * 0.26, W * 0.48, H * 0.25);
    g.bezierCurveTo(W * 0.5, H * 0.12, W * 0.78, H * 0.1, W * 0.8, H * 0.3);
    g.bezierCurveTo(W * 0.82, H * 0.45, W * 0.68, H * 0.55, W * 0.7, H * 0.92);
    g.stroke();
    circle(g, W * 0.66, H * 0.2, W * 0.07, '#E2B4A3');
  },
  akvarel: (g, W, H, rnd) => {
    g.fillStyle = '#FAF6EE';
    g.fillRect(0, 0, W, H);
    blot(g, W * 0.45, H * 0.42, W * 0.32, '#7FA6C6', rnd);
    blot(g, W * 0.62, H * 0.6, W * 0.24, '#E2A99A', rnd);
    blot(g, W * 0.38, H * 0.66, W * 0.18, '#A9B79C', rnd);
    blot(g, W * 0.58, H * 0.32, W * 0.12, '#E5C46A', rnd);
    grain(g, W, H, rnd, 0.03);
  },
  fotografia: (g, W, H, rnd) => {
    // čiernobiela fotka: mesto v hmle, odraz na mokrej ulici
    g.fillStyle = vgrad(g, 0, H, [[0, '#D9D9D6'], [0.55, '#A8A8A4'], [1, '#3A3A3A']]);
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 9; i++) {
      const x = W * (i / 9) + W * 0.01;
      const h = H * (0.25 + rnd() * 0.3);
      const shade = 70 + i * 12 + rnd() * 30;
      g.fillStyle = `rgb(${shade},${shade},${shade})`;
      g.fillRect(x, H * 0.62 - h, W / 9 - W * 0.01, h);
    }
    g.fillStyle = 'rgba(255,255,255,0.35)';
    g.fillRect(0, H * 0.5, W, H * 0.12);
    g.fillStyle = '#2A2A2A';
    g.fillRect(W * 0.47, H * 0.62, W * 0.06, H * 0.38);
    for (let i = 0; i < 30; i++) {
      g.fillStyle = `rgba(255,255,255,${0.05 + rnd() * 0.1})`;
      g.fillRect(W * rnd(), H * (0.64 + rnd() * 0.36), W * 0.004, H * (0.02 + rnd() * 0.06));
    }
    grain(g, W, H, rnd, 0.08);
  },
  panorama: (g, W, H, rnd) => {
    g.fillStyle = vgrad(g, 0, H, [[0, '#101A33'], [0.7, '#2B3F6B'], [1, '#4A4F72']]);
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 80; i++) circle(g, W * rnd(), H * rnd() * 0.5, H * 0.003, 'rgba(255,255,255,0.7)');
    circle(g, W * 0.82, H * 0.22, H * 0.08, '#F3EBD3');
    let x = 0;
    while (x < W) {
      const bw = W * (0.025 + rnd() * 0.04);
      const bh = H * (0.25 + rnd() * 0.5);
      g.fillStyle = rnd() < 0.5 ? '#141821' : '#1E2330';
      g.fillRect(x, H - bh, bw, bh);
      for (let wy = H - bh + H * 0.03; wy < H - H * 0.03; wy += H * 0.045)
        for (let wx = x + bw * 0.15; wx < x + bw * 0.85; wx += bw * 0.22)
          if (rnd() < 0.35) {
            g.fillStyle = rnd() < 0.7 ? '#F6C978' : '#FFF1C9';
            g.fillRect(wx, wy, bw * 0.1, H * 0.02);
          }
      x += bw + W * 0.003;
    }
  },
  okruhly: (g, W, H, rnd) => {
    g.fillStyle = '#E4D5B7';
    g.fillRect(0, 0, W, H);
    circle(g, W * 0.42, H * 0.55, W * 0.3, '#2F6F6B');
    circle(g, W * 0.62, H * 0.35, W * 0.17, '#D6A436');
    circle(g, W * 0.4, H * 0.56, W * 0.08, '#F7F4EC');
    g.strokeStyle = '#3B3B3D';
    g.lineWidth = W * 0.008;
    g.beginPath();
    g.arc(W * 0.5, H * 0.5, W * 0.4, 0.2, 2.4);
    g.stroke();
    grain(g, W, H, rnd, 0.04);
  },
  mapa: (g, W, H, rnd) => {
    g.fillStyle = '#B9D1E0';
    g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(255,255,255,0.45)';
    g.lineWidth = 1;
    for (let i = 1; i < 12; i++) {
      g.beginPath();
      g.moveTo((W * i) / 12, 0);
      g.lineTo((W * i) / 12, H);
      g.stroke();
    }
    for (let i = 1; i < 6; i++) {
      g.beginPath();
      g.moveTo(0, (H * i) / 6);
      g.lineTo(W, (H * i) / 6);
      g.stroke();
    }
    // kontinenty – zjednodušené obrysy v ekvidištantnej projekcii (0–1 × šírka/výška)
    const land: [number, number][][] = [
      [[0.06, 0.18], [0.2, 0.12], [0.3, 0.16], [0.33, 0.27], [0.27, 0.36], [0.24, 0.46], [0.2, 0.42], [0.13, 0.34], [0.07, 0.28]],
      [[0.25, 0.5], [0.32, 0.53], [0.35, 0.62], [0.3, 0.78], [0.27, 0.86], [0.25, 0.7], [0.23, 0.58]],
      [[0.45, 0.16], [0.56, 0.12], [0.58, 0.2], [0.53, 0.3], [0.47, 0.3], [0.44, 0.24]],
      [[0.45, 0.34], [0.55, 0.33], [0.6, 0.45], [0.57, 0.6], [0.53, 0.72], [0.5, 0.62], [0.46, 0.48]],
      [[0.57, 0.12], [0.75, 0.1], [0.9, 0.15], [0.88, 0.28], [0.8, 0.4], [0.72, 0.46], [0.66, 0.36], [0.6, 0.3]],
      [[0.8, 0.62], [0.9, 0.6], [0.92, 0.72], [0.84, 0.76], [0.79, 0.7]],
      [[0.33, 0.06], [0.4, 0.05], [0.39, 0.12], [0.34, 0.12]],
    ];
    for (const poly of land) {
      g.beginPath();
      poly.forEach(([x, y], i) => (i ? g.lineTo(x * W, y * H) : g.moveTo(x * W, y * H)));
      g.closePath();
      g.fillStyle = '#E7D9B8';
      g.fill();
      g.strokeStyle = '#B39C6E';
      g.lineWidth = W * 0.002;
      g.stroke();
    }
    grain(g, W, H, rnd, 0.03);
  },
  /** zrkadlo: svetlý odraz miestnosti (scéna nemá skutočné zrkadlenie) – jemný prechod a šikmé odlesky */
  zrkadlo: (g, W, H) => {
    const gr = g.createLinearGradient(0, 0, W, H);
    gr.addColorStop(0, '#F4F6F7');
    gr.addColorStop(0.45, '#D9E0E4');
    gr.addColorStop(1, '#B9C3C9');
    g.fillStyle = gr;
    g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(255,255,255,0.45)';
    for (const [x, w] of [[0.18, 0.12], [0.36, 0.05]]) {
      g.beginPath();
      g.moveTo(W * x, 0);
      g.lineTo(W * (x + w), 0);
      g.lineTo(W * (x + w - 0.35), H);
      g.lineTo(W * (x - 0.35), H);
      g.fill();
    }
  },
  hodiny: (g, W, H) => {
    g.fillStyle = '#F6F5F1';
    g.fillRect(0, 0, W, H);
    const c = W / 2;
    g.strokeStyle = '#1C1C1E';
    g.lineCap = 'round';
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2;
      const long = i % 5 === 0;
      g.lineWidth = long ? W * 0.018 : W * 0.006;
      g.beginPath();
      g.moveTo(c + Math.cos(a) * W * (long ? 0.36 : 0.4), c + Math.sin(a) * W * (long ? 0.36 : 0.4));
      g.lineTo(c + Math.cos(a) * W * 0.44, c + Math.sin(a) * W * 0.44);
      g.stroke();
    }
    // 10:10 – ručičky
    const hand = (deg: number, len: number, w: number, color = '#1C1C1E') => {
      const a = ((deg - 90) * Math.PI) / 180;
      g.strokeStyle = color;
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(c - Math.cos(a) * len * 0.15, c - Math.sin(a) * len * 0.15);
      g.lineTo(c + Math.cos(a) * len, c + Math.sin(a) * len);
      g.stroke();
    };
    hand(305, W * 0.24, W * 0.03);
    hand(60, W * 0.36, W * 0.02);
    hand(200, W * 0.38, W * 0.006, '#C2332A');
    circle(g, c, c, W * 0.022, '#1C1C1E');
  },
};

/** triptych: jeden súvislý motív rozrezaný na tri plátna */
for (let i = 0; i < 3; i++)
  MOTIFS[`triptych-${i}`] = (g, W, H, rnd) => {
    g.save();
    g.translate(-i * W * (480 / 440), 0);
    const TW = W * (1400 / 440);
    g.fillStyle = vgrad(g, 0, H, [[0, '#E9E4D8'], [1, '#D8CDB5']]);
    g.fillRect(0, 0, TW, H);
    ridge(g, TW, H, H * 0.6, H * 0.3, 9, '#A9B79C', rng(7));
    ridge(g, TW, H, H * 0.75, H * 0.2, 13, '#808F5C', rng(9));
    circle(g, TW * 0.52, H * 0.3, H * 0.09, '#D6A436');
    g.restore();
    grain(g, W, H, rnd, 0.04);
  };
/** galéria: čiernobiele a farebné fotky (krajina, portrét, more…) */
const FOTO: [string, string, string][] = [
  ['#8CA9B8', '#5D7A6A', '#D9C9A8'],
  ['#C9C2B5', '#7B6F63', '#3B3B3D'],
  ['#E7D3B5', '#B4643E', '#5D5E60'],
  ['#AFC2CC', '#E8E0CF', '#808F5C'],
  ['#D6CCBD', '#4E6A7A', '#2F3A2F'],
];
FOTO.forEach(([sky, mid, low], i) => {
  MOTIFS[`foto-${i}`] = (g, W, H, rnd) => {
    g.fillStyle = vgrad(g, 0, H, [[0, sky], [0.55, mid], [1, low]]);
    g.fillRect(0, 0, W, H);
    ridge(g, W, H, H * (0.55 + 0.1 * (i % 2)), H * 0.2, 6, mid, rnd);
    if (i % 2) circle(g, W * 0.5, H * 0.45, W * 0.16, low);
    grain(g, W, H, rnd, 0.06);
  };
});
/** botanické plagáty: stonka s listami a popis */
for (let i = 0; i < 2; i++)
  MOTIFS[`botanika-${i}`] = (g, W, H, rnd) => {
    g.fillStyle = '#F5F0E4';
    g.fillRect(0, 0, W, H);
    const cx = W / 2;
    g.strokeStyle = '#3E5B32';
    g.lineWidth = W * 0.012;
    g.beginPath();
    g.moveTo(cx, H * 0.85);
    g.quadraticCurveTo(cx + W * 0.05, H * 0.5, cx, H * 0.12);
    g.stroke();
    for (let k = 0; k < 7; k++) {
      const y = H * (0.75 - k * 0.09);
      const len = W * (0.3 - k * 0.025);
      const col = i ? (k % 2 ? '#7E9461' : '#5F7D4A') : k % 2 ? '#4C7D3C' : '#2F5B30';
      leaf(g, cx, y, len, -0.5 - rnd() * 0.2, col);
      leaf(g, cx, y - H * 0.04, len, Math.PI + 0.5 + rnd() * 0.2, col);
    }
    g.fillStyle = '#3B3B3D';
    g.font = `italic ${W * 0.055}px Georgia, serif`;
    g.textAlign = 'center';
    g.fillText(i ? 'Olea europaea' : 'Ficus elastica', cx, H * 0.95);
    grain(g, W, H, rnd, 0.03);
  };
/** detské obrázky: slniečko, domček, stromček */
const KIDS: Draw[] = [
  (g, W, H) => {
    g.fillStyle = '#BFD8EA';
    g.fillRect(0, 0, W, H);
    circle(g, W * 0.5, H * 0.45, W * 0.22, '#F2C94C');
    g.strokeStyle = '#F2C94C';
    g.lineWidth = W * 0.03;
    g.lineCap = 'round';
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      g.beginPath();
      g.moveTo(W * 0.5 + Math.cos(a) * W * 0.29, H * 0.45 + Math.sin(a) * W * 0.29);
      g.lineTo(W * 0.5 + Math.cos(a) * W * 0.38, H * 0.45 + Math.sin(a) * W * 0.38);
      g.stroke();
    }
  },
  (g, W, H) => {
    g.fillStyle = '#F3D3C6';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#F7F4EC';
    g.fillRect(W * 0.25, H * 0.45, W * 0.5, H * 0.35);
    g.beginPath();
    g.moveTo(W * 0.18, H * 0.47);
    g.lineTo(W * 0.5, H * 0.22);
    g.lineTo(W * 0.82, H * 0.47);
    g.fillStyle = '#C2332A';
    g.fill();
    g.fillStyle = '#25395A';
    g.fillRect(W * 0.44, H * 0.6, W * 0.12, H * 0.2);
  },
  (g, W, H) => {
    g.fillStyle = '#D5E0C8';
    g.fillRect(0, 0, W, H);
    for (let k = 0; k < 3; k++) {
      g.beginPath();
      g.moveTo(W * (0.2 + k * 0.05), H * (0.7 - k * 0.17));
      g.lineTo(W * 0.5, H * (0.35 - k * 0.12));
      g.lineTo(W * (0.8 - k * 0.05), H * (0.7 - k * 0.17));
      g.fillStyle = k % 2 ? '#3E6E35' : '#2F5B30';
      g.fill();
    }
    g.fillStyle = '#6B4A35';
    g.fillRect(W * 0.46, H * 0.7, W * 0.08, H * 0.14);
  },
];
KIDS.forEach((d, i) => (MOTIFS[`detsky-${i}`] = d));

/** zátišie s kvetmi vo váze – klasická olejomaľba v tmavom tóne */
MOTIFS.zatisie = (g, W, H, rnd) => {
  const bg = g.createRadialGradient(W * 0.45, H * 0.4, W * 0.05, W * 0.5, H * 0.5, W * 0.8);
  bg.addColorStop(0, '#5A4A36');
  bg.addColorStop(1, '#1E1A15');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#3A2E22';
  g.fillRect(0, H * 0.8, W, H * 0.2);
  // váza
  g.fillStyle = vgrad(g, H * 0.55, H * 0.82, [[0, '#B9A57D'], [1, '#6E5D40']]);
  g.beginPath();
  g.moveTo(W * 0.42, H * 0.56);
  g.bezierCurveTo(W * 0.3, H * 0.66, W * 0.34, H * 0.8, W * 0.43, H * 0.82);
  g.lineTo(W * 0.57, H * 0.82);
  g.bezierCurveTo(W * 0.66, H * 0.8, W * 0.7, H * 0.66, W * 0.58, H * 0.56);
  g.closePath();
  g.fill();
  // listy a kvety (pivónie, ruže)
  for (let i = 0; i < 16; i++) leaf(g, W * (0.5 + (rnd() - 0.5) * 0.3), H * (0.5 + (rnd() - 0.5) * 0.12), W * (0.12 + rnd() * 0.1), rnd() * Math.PI * 2, rnd() < 0.5 ? '#3E5B32' : '#2F4426');
  const cols = ['#E9C7C0', '#C9485B', '#F2E6D0', '#D98A5F', '#A8324A'];
  for (let i = 0; i < 13; i++) {
    const a = rnd() * Math.PI * 2;
    const d = rnd() * W * 0.24;
    const x = W * 0.5 + Math.cos(a) * d;
    const y = H * 0.36 + Math.sin(a) * d * 0.8;
    const r = W * (0.06 + rnd() * 0.05);
    const c = cols[i % cols.length];
    circle(g, x, y, r, c);
    circle(g, x - r * 0.2, y - r * 0.2, r * 0.55, 'rgba(255,255,255,0.18)');
    circle(g, x + r * 0.1, y + r * 0.1, r * 0.25, 'rgba(0,0,0,0.2)');
  }
  grain(g, W, H, rnd, 0.06);
};
/** pop art: štyri polia s rovnakým motívom v rôznych farbách */
MOTIFS.popart = (g, W, H, rnd) => {
  const sets = [
    ['#F2C94C', '#E0457B', '#1C1C1E'],
    ['#38B6D9', '#F28C28', '#1C1C1E'],
    ['#7BC86C', '#8E44AD', '#1C1C1E'],
    ['#F06292', '#2D9CDB', '#1C1C1E'],
  ];
  sets.forEach(([bg, fg, ink], i) => {
    const x0 = (i % 2) * (W / 2);
    const y0 = Math.floor(i / 2) * (H / 2);
    g.fillStyle = bg;
    g.fillRect(x0, y0, W / 2, H / 2);
    // rastrové bodky
    g.fillStyle = 'rgba(255,255,255,0.25)';
    for (let yy = y0 + 6; yy < y0 + H / 2; yy += 12) for (let xx = x0 + ((yy / 12) % 2) * 6; xx < x0 + W / 2; xx += 12) g.fillRect(xx, yy, 3, 3);
    // banán / kvet ako jednoduchý tvar
    const cx = x0 + W / 4;
    const cy = y0 + H / 4;
    for (let k = 0; k < 5; k++) circle(g, cx + Math.cos((k / 5) * Math.PI * 2) * W * 0.07, cy + Math.sin((k / 5) * Math.PI * 2) * W * 0.07, W * 0.065, fg);
    circle(g, cx, cy, W * 0.045, ink);
  });
  g.fillStyle = '#1C1C1E';
  g.fillRect(W / 2 - 2, 0, 4, H);
  g.fillRect(0, H / 2 - 2, W, 4);
  grain(g, W, H, rnd, 0.03);
};
/** japonský motív: hora, slnko a vetvička sakury, ryžový papier */
MOTIFS.japonsko = (g, W, H, rnd) => {
  g.fillStyle = '#F1E8D6';
  g.fillRect(0, 0, W, H);
  circle(g, W * 0.68, H * 0.3, W * 0.13, '#C8463B');
  g.fillStyle = '#5C6B7A';
  g.beginPath();
  g.moveTo(W * 0.05, H * 0.82);
  g.lineTo(W * 0.42, H * 0.38);
  g.lineTo(W * 0.5, H * 0.36);
  g.lineTo(W * 0.95, H * 0.82);
  g.closePath();
  g.fill();
  g.fillStyle = '#F7F4EC';
  g.beginPath();
  g.moveTo(W * 0.42, H * 0.38);
  g.lineTo(W * 0.5, H * 0.36);
  g.lineTo(W * 0.6, H * 0.48);
  g.lineTo(W * 0.53, H * 0.45);
  g.lineTo(W * 0.47, H * 0.5);
  g.lineTo(W * 0.41, H * 0.45);
  g.lineTo(W * 0.33, H * 0.49);
  g.closePath();
  g.fill();
  g.fillStyle = 'rgba(241,232,214,0.85)';
  g.fillRect(0, H * 0.7, W, H * 0.03);
  // vetva sakury
  g.strokeStyle = '#3B2A22';
  g.lineWidth = W * 0.012;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(0, H * 0.12);
  g.quadraticCurveTo(W * 0.25, H * 0.15, W * 0.45, H * 0.08);
  g.moveTo(W * 0.2, H * 0.14);
  g.quadraticCurveTo(W * 0.3, H * 0.22, W * 0.32, H * 0.3);
  g.stroke();
  for (let i = 0; i < 22; i++) circle(g, W * (0.03 + rnd() * 0.42), H * (0.06 + rnd() * 0.22), W * (0.012 + rnd() * 0.01), rnd() < 0.5 ? '#F2B8C6' : '#E896AA');
  // pečiatka
  g.fillStyle = '#B8402F';
  g.fillRect(W * 0.85, H * 0.86, W * 0.06, W * 0.06);
  grain(g, W, H, rnd, 0.04);
};
/** tkaná tapiséria so vzorom a strapcami dole */
MOTIFS.tapiseria = (g, W, H, rnd) => {
  g.fillStyle = '#E9DFCC';
  g.fillRect(0, 0, W, H);
  const cols = ['#C77B4A', '#8C5A3C', '#D9B26F', '#6F7D5C', '#E9DFCC'];
  const band = H * 0.07;
  for (let y = H * 0.05, i = 0; y < H * 0.8; y += band, i++) {
    g.fillStyle = cols[i % cols.length];
    g.fillRect(0, y, W, band * 0.55);
    if (i % 2 === 0)
      for (let x = 0; x < W; x += band) {
        g.beginPath();
        g.moveTo(x, y + band * 0.55);
        g.lineTo(x + band / 2, y + band);
        g.lineTo(x + band, y + band * 0.55);
        g.fillStyle = cols[(i + 2) % cols.length];
        g.fill();
      }
  }
  // strapce
  g.fillStyle = '#E9DFCC';
  g.fillRect(0, H * 0.8, W, H * 0.2);
  g.strokeStyle = '#D6C7AA';
  g.lineWidth = Math.max(1, W * 0.004);
  for (let x = 2; x < W; x += W * 0.012) {
    g.beginPath();
    g.moveTo(x, H * 0.8);
    g.lineTo(x + (rnd() - 0.5) * W * 0.01, H * (0.95 + rnd() * 0.05));
    g.stroke();
  }
  // textúra väzby
  g.strokeStyle = 'rgba(0,0,0,0.06)';
  for (let y = 0; y < H * 0.8; y += 3) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(W, y);
    g.stroke();
  }
  grain(g, W, H, rnd, 0.05);
};
/** typografický plagát s citátom */
MOTIFS.citat = (g, W, H, rnd) => {
  g.fillStyle = '#EFE9DD';
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#1C1C1E';
  g.textAlign = 'center';
  g.font = `700 ${W * 0.16}px Georgia, serif`;
  g.fillText('Doma', W * 0.5, H * 0.38);
  g.font = `italic ${W * 0.075}px Georgia, serif`;
  g.fillText('je tam,', W * 0.5, H * 0.5);
  g.fillText('kde je srdce', W * 0.5, H * 0.6);
  g.fillStyle = '#B4643E';
  g.fillRect(W * 0.42, H * 0.68, W * 0.16, H * 0.006);
  g.fillStyle = '#5D5E60';
  g.font = `${W * 0.035}px system-ui, sans-serif`;
  g.fillText('E S T .  2 0 2 6', W * 0.5, H * 0.76);
  grain(g, W, H, rnd, 0.03);
};
/** mramor so zlatými žilkami (fluid art) */
MOTIFS.mramor = (g, W, H, rnd) => {
  g.fillStyle = '#F4F2EE';
  g.fillRect(0, 0, W, H);
  g.save();
  g.filter = `blur(${W * 0.01}px)`;
  for (let i = 0; i < 6; i++) {
    g.strokeStyle = `rgba(120,128,140,${0.15 + rnd() * 0.2})`;
    g.lineWidth = W * (0.01 + rnd() * 0.04);
    g.beginPath();
    g.moveTo(-W * 0.1, H * rnd());
    g.bezierCurveTo(W * 0.3, H * rnd(), W * 0.7, H * rnd(), W * 1.1, H * rnd());
    g.stroke();
  }
  g.restore();
  for (let i = 0; i < 4; i++) {
    g.strokeStyle = '#C9A24A';
    g.lineWidth = W * (0.003 + rnd() * 0.006);
    g.beginPath();
    let x = -W * 0.05;
    let y = H * (0.15 + rnd() * 0.7);
    g.moveTo(x, y);
    while (x < W * 1.05) {
      x += W * (0.04 + rnd() * 0.08);
      y += H * (rnd() - 0.5) * 0.12;
      g.lineTo(x, y);
    }
    g.stroke();
  }
  grain(g, W, H, rnd, 0.02);
};
/** boho oblúky (2 plagáty): dúhové oblúky v zemitých tónoch */
for (let i = 0; i < 2; i++)
  MOTIFS[`obluky-${i}`] = (g, W, H, rnd) => {
    g.fillStyle = '#F3ECE0';
    g.fillRect(0, 0, W, H);
    const cols = i ? ['#6F7D5C', '#D9B26F', '#C77B4A', '#E8D2B8'] : ['#C77B4A', '#E3A87C', '#8C5A3C', '#E8D2B8'];
    const cx = W / 2;
    const cy = H * 0.72;
    cols.forEach((c, k) => {
      const r = W * (0.38 - k * 0.085);
      g.beginPath();
      g.arc(cx, cy, r, Math.PI, 0);
      g.lineTo(cx + r, cy);
      g.lineTo(cx - r, cy);
      g.fillStyle = c;
      g.fill();
    });
    if (i) circle(g, W * 0.74, H * 0.24, W * 0.08, '#C77B4A');
    else circle(g, W * 0.26, H * 0.22, W * 0.07, '#D9B26F');
    grain(g, W, H, rnd, 0.04);
  };
/** fázy mesiaca: 5 okrúhlych tabuliek */
for (let i = 0; i < 5; i++)
  MOTIFS[`mesiac-${i}`] = (g, W, H, rnd) => {
    g.fillStyle = '#1E2433';
    g.fillRect(0, 0, W, H);
    const r = W * 0.36;
    const cx = W / 2;
    const cy = H / 2;
    circle(g, cx, cy, r, '#2E3546');
    // osvetlená časť: kosák → spln → kosák
    const lit = [0.25, 0.6, 1, 0.6, 0.25][i];
    const right = i < 2;
    g.save();
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.clip();
    circle(g, cx, cy, r, '#E9E2CF');
    if (lit < 1) {
      const off = r * 2 * lit * (right ? -1 : 1);
      circle(g, cx + off, cy, r * 1.02, '#2E3546');
    }
    for (let k = 0; k < 9; k++) circle(g, cx + (rnd() - 0.5) * r * 1.4, cy + (rnd() - 0.5) * r * 1.4, r * (0.05 + rnd() * 0.08), 'rgba(0,0,0,0.08)');
    g.restore();
    grain(g, W, H, rnd, 0.03);
  };
/** architektonický plán domu (modrotlač) */
MOTIFS.planik = (g, W, H, rnd) => {
  g.fillStyle = '#1F4E79';
  g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(255,255,255,0.12)';
  g.lineWidth = 1;
  const step = W / 24;
  for (let x = 0; x < W; x += step) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, H);
    g.stroke();
  }
  for (let y = 0; y < H; y += step) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(W, y);
    g.stroke();
  }
  g.strokeStyle = '#EAF2FA';
  g.lineWidth = W * 0.008;
  const x0 = W * 0.12, y0 = H * 0.14, x1 = W * 0.88, y1 = H * 0.78;
  g.strokeRect(x0, y0, x1 - x0, y1 - y0);
  g.lineWidth = W * 0.004;
  g.beginPath();
  g.moveTo(W * 0.5, y0);
  g.lineTo(W * 0.5, H * 0.5);
  g.moveTo(x0, H * 0.5);
  g.lineTo(W * 0.42, H * 0.5);
  g.moveTo(W * 0.58, H * 0.5);
  g.lineTo(x1, H * 0.5);
  g.moveTo(W * 0.68, H * 0.5);
  g.lineTo(W * 0.68, y1);
  g.stroke();
  // dvere (oblúky otvárania)
  g.beginPath();
  g.arc(W * 0.42, H * 0.5, W * 0.08, 0, Math.PI / 2);
  g.stroke();
  g.beginPath();
  g.arc(W * 0.58, H * 0.5, W * 0.08, Math.PI / 2, Math.PI);
  g.stroke();
  // kóty a popis
  g.fillStyle = '#EAF2FA';
  g.textAlign = 'center';
  g.font = `${W * 0.028}px ui-monospace, monospace`;
  g.fillText('OBÝVAČKA', W * 0.31, H * 0.33);
  g.fillText('SPÁLŇA', W * 0.69, H * 0.33);
  g.fillText('KUCHYŇA', W * 0.4, H * 0.66);
  g.fillText('KÚPEĽŇA', W * 0.78, H * 0.66);
  g.font = `600 ${W * 0.04}px ui-monospace, monospace`;
  g.fillText('PÔDORYS  M 1:50', W * 0.5, H * 0.9);
  grain(g, W, H, rnd, 0.03);
};
/** kuchynský plagát: citróny s listami */
MOTIFS.citrony = (g, W, H, rnd) => {
  g.fillStyle = '#F6F1E6';
  g.fillRect(0, 0, W, H);
  const spots: [number, number][] = [
    [0.32, 0.3], [0.66, 0.38], [0.42, 0.6], [0.7, 0.72], [0.25, 0.8],
  ];
  for (const [x, y] of spots) {
    leaf(g, W * x, H * y, W * 0.26, -0.9 + rnd() * 0.4, '#4C7D3C');
    g.save();
    g.translate(W * x, H * y);
    g.rotate(rnd() * Math.PI);
    g.beginPath();
    g.ellipse(0, 0, W * 0.15, W * 0.11, 0, 0, Math.PI * 2);
    g.fillStyle = '#F2C230';
    g.fill();
    g.beginPath();
    g.ellipse(-W * 0.04, -W * 0.035, W * 0.06, W * 0.032, 0, 0, Math.PI * 2);
    g.fillStyle = 'rgba(255,255,255,0.3)';
    g.fill();
    g.restore();
  }
  g.fillStyle = '#3B3B3D';
  g.textAlign = 'center';
  g.font = `italic ${W * 0.06}px Georgia, serif`;
  g.fillText('Limoni', W * 0.5, H * 0.95);
  grain(g, W, H, rnd, 0.03);
};

/** neznámy motív – neutrálna sivá plocha */
const FALLBACK: Draw = (g, W, H) => {
  g.fillStyle = '#D8D6D0';
  g.fillRect(0, 0, W, H);
};

const cache = new Map<string, THREE.CanvasTexture>();

/**
 * Textúra motívu (pomer strán w × h, pasparta `passe` mm na okraji). Dlhšia strana ~1024 px.
 * Kreslí sa iba v prehliadači (canvas); výsledok sa medzi obrazmi rovnakého typu zdieľa.
 */
export function artTexture(motif: string, w: number, h: number, passe = 0): THREE.CanvasTexture {
  const key = `${motif}|${w}|${h}|${passe}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const s = 1024 / Math.max(w, h);
  const W = Math.round(w * s);
  const H = Math.round(h * s);
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  const rnd = rng(hash(motif));
  const p = Math.round(passe * s);
  if (p > 0) {
    // pasparta: biely okraj s jemným tieňom zrezanej hrany
    g.fillStyle = '#F7F5EF';
    g.fillRect(0, 0, W, H);
    g.save();
    g.beginPath();
    g.rect(p, p, W - 2 * p, H - 2 * p);
    g.clip();
    g.translate(p, p);
    (MOTIFS[motif] ?? FALLBACK)(g, W - 2 * p, H - 2 * p, rnd);
    g.restore();
    g.strokeStyle = 'rgba(0,0,0,0.18)';
    g.lineWidth = Math.max(2, s * 3);
    g.strokeRect(p, p, W - 2 * p, H - 2 * p);
  } else (MOTIFS[motif] ?? FALLBACK)(g, W, H, rnd);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  cache.set(key, t);
  return t;
}

/** známe motívy (test: každý obraz má nakreslený motív) */
export const ART_MOTIFS = (): string[] => Object.keys(MOTIFS);
