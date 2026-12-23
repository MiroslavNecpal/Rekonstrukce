#!/usr/bin/env node
/**
 * Stiahne skutočné vzorky dekorov od výrobcov do `public/dekory/` (necommituje sa – obrázky patria výrobcom):
 * - EGGER: „Raport – použití pro CAD programy“ z detailu dekoru (opakovateľná vzorka v mierke 72 dpi = 1 px ≈ 0,353 mm)
 * - Kronospan: fotka dekoru z detailu (1200 × 1800 px; mierka orientačná – výrobca ju neuvádza)
 * Náhľad zmenší na max. 1024 px, vzorku pre 3D na max. 2048 px (`velke/`, strop realistického výpočtu); zapíše `public/dekory/index.json`: id → súbor, veľká vzorka (`velky`) a fyzický rozmer v mm.
 * Už stiahnuté preskočí; `--max=N` stiahne najviac N dekorov. Spustenie: `node scripts/stiahni-dekory.mjs` (macOS – zmenšuje cez `sips`, WebP ukladá `cwebp` z `brew install webp`; pri kvalite 82 je na polovici veľkosti JPEG bez viditeľného rozdielu).
 */
import { createServer } from 'vite';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const ROOT = join(import.meta.dirname, '..');
const OUT = join(ROOT, 'public/dekory');
const TMP = join(tmpdir(), 'rekonstrukcia-dekory');
const VELKE = join(OUT, 'velke');
mkdirSync(VELKE, { recursive: true });
mkdirSync(TMP, { recursive: true });
const UA = { 'User-Agent': 'Mozilla/5.0 (Macintosh) rekonstrukcia-vizualizacia' };
/** Kronospan neuvádza mierku fotky dekoru – odhad: výška fotky ≈ 1050 mm */
const KRONO_MM_H = 1050;
const EGGER_PX_PER_MM = 72 / 25.4;

const server = await createServer({ root: ROOT, logLevel: 'error', server: { middlewareMode: true }, appType: 'custom' });
const { decors } = await server.ssrLoadModule('/data/catalog/povrchy.ts');
const { codeFromName, eggerDetail } = await server.ssrLoadModule('/data/catalog/odkazy.ts');
await server.close();

const indexFile = join(OUT, 'index.json');
const index = existsSync(indexFile) ? JSON.parse(readFileSync(indexFile, 'utf8')) : {};
const save = () => writeFileSync(indexFile, JSON.stringify(index, null, 1));

const size = (f) => {
  const o = execFileSync('sips', ['-g', 'pixelWidth', '-g', 'pixelHeight', f]).toString();
  return { w: +o.match(/pixelWidth: (\d+)/)[1], h: +o.match(/pixelHeight: (\d+)/)[1] };
};
function shrink(src, dst, max) {
  const png = `${src}.zmensene.png`;
  execFileSync('sips', ['-Z', String(max), '-s', 'format', 'png', src, '--out', png], { stdio: 'ignore' });
  execFileSync('cwebp', ['-quiet', '-q', '82', '-m', '6', '-sharp_yuv', png, '-o', dst], { stdio: 'ignore' });
  rmSync(png);
}
/** náhľad (ak ešte nie je) a veľká vzorka; tú nikdy nezväčšuje nad originál */
function uloz(d, src, s) {
  const nahlad = join(OUT, `${d.id}.webp`);
  if (!existsSync(nahlad)) shrink(src, nahlad, 1024);
  shrink(src, join(VELKE, `${d.id}.webp`), Math.min(2048, Math.max(s.w, s.h)));
  rmSync(src);
  return { velky: `velke/${d.id}.webp` };
}
async function download(url, file) {
  const r = await fetch(url, { headers: UA, redirect: 'follow', signal: AbortSignal.timeout(90_000) });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  writeFileSync(file, Buffer.from(await r.arrayBuffer()));
}

async function egger(d, kod) {
  const page = await fetch(eggerDetail(kod), { headers: UA, signal: AbortSignal.timeout(30_000) });
  if (!page.ok) throw new Error(`detail ${page.status}`);
  const html = await page.text();
  const m = html.match(/"fileType":\s*"Raport"[\s\S]*?"url":\s*"(https:\/\/cdn\.egger\.com\/img\/pim\/[^"]+\/original\.(?:png|jpg|tif))"/);
  if (!m) throw new Error('raport nenájdený');
  const src = join(TMP, `${d.id}.${m[1].split('.').pop()}`);
  await download(m[1], src);
  const s = size(src);
  return { ...uloz(d, src, s), mmW: Math.round(s.w / EGGER_PX_PER_MM), mmH: Math.round(s.h / EGGER_PX_PER_MM), zdroj: 'Egger raport' };
}

async function kronospan(d, kod) {
  const l = kod[0];
  const src = join(TMP, `${d.id}.jpg`);
  await download(`https://kronospan.com/cs_CZ/ajax/express_services/download?show=0&args%5B0%5D=decors&args%5B1%5D=kronodesign&args%5B2%5D=${l}&args%5B3%5D=${encodeURIComponent(kod)}.jpg&name=${encodeURIComponent(kod)}`, src);
  const s = size(src);
  return { ...uloz(d, src, s), mmW: Math.round((KRONO_MM_H * s.w) / s.h), mmH: KRONO_MM_H, zdroj: 'Kronospan (mierka odhad)' };
}

const todo = decors.filter((d) => (d.znacka === 'Egger' || d.znacka === 'Kronospan') && !(index[d.id]?.velky && existsSync(join(OUT, `${d.id}.webp`)) && existsSync(join(VELKE, `${d.id}.webp`))));
const max = Number(process.argv.find((a) => a.startsWith('--max='))?.slice(6) ?? Infinity);
todo.splice(max);
console.log(`Na stiahnutie: ${todo.length} dekorov`);
let ok = 0;
const failed = [];
let i = 0;
async function worker() {
  while (i < todo.length) {
    const d = todo[i++];
    const kod = d.links?.kod ?? codeFromName(d.nazov, d.znacka);
    try {
      const meta = d.znacka === 'Egger' ? await egger(d, kod) : await kronospan(d, kod);
      index[d.id] = { file: `${d.id}.webp`, ...meta };
      ok++;
      if (ok % 20 === 0) {
        save();
        console.log(`… ${ok} hotových`);
      }
    } catch (e) {
      failed.push(`${d.id} (${kod}): ${e.message}`);
    }
  }
}
await Promise.all([worker(), worker(), worker(), worker()]);
save();
console.log(`Hotovo: ${ok} stiahnutých, ${failed.length} chýba`);
if (failed.length) console.log(failed.join('\n'));
