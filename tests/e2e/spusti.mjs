// npm run e2e -- <adresa> [chrome|safari] [pomaly]   – skúša zostavenú appku, nič na nej nemení
import { execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [adresa = 'http://localhost:4173/', ktore = 'oba', rezim = ''] = process.argv.slice(2);
const tu = import.meta.dirname;
const tmp = mkdtempSync(join(tmpdir(), 'e2e-'));
const LIMIT = Number(process.env.LIMIT ?? 110);
const zaklad = readFileSync(join(tu, 'scenar.js'), 'utf8');
const scenar = (cast) => `${process.env.POHLAD ? `window.__POHLAD=${Number(process.env.POHLAD)};` : ""}window.__CAST=${cast};window.__POMALY=${rezim === 'pomaly'};${process.env.MIN_IZIEB ? `window.__MIN_IZIEB=${Number(process.env.MIN_IZIEB)};` : ''}\n${zaklad}`;
const spi = (ms) => new Promise((r) => setTimeout(r, ms));

async function chrome(cast) {
  const p = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', `--user-data-dir=${tmp}/ch${cast}`, '--no-first-run', '--use-angle=metal', '--enable-gpu', '--window-size=1280,900', '--remote-debugging-port=0', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  try {
    const ws = await new Promise((ok, zle) => { let t = ''; p.stderr.on('data', (d) => { t += d; const m = /ws:\/\/[^\s]+/.exec(t); if (m) ok(m[0]); }); setTimeout(() => zle(new Error('Chrome neštartuje')), 15000); });
    const [strana] = (await (await fetch(`http://${new URL(ws).host}/json`)).json()).filter((x) => x.type === 'page');
    const s = new WebSocket(strana.webSocketDebuggerUrl);
    await new Promise((r) => (s.onopen = r));
    let id = 0; const cakaju = new Map();
    s.onmessage = (e) => { const m = JSON.parse(e.data); cakaju.get(m.id)?.(m.result ?? m.error); };
    const posli = (method, params = {}) => new Promise((r) => { cakaju.set(++id, r); s.send(JSON.stringify({ id, method, params })); });
    await posli('Page.enable'); await posli('Network.enable');
    await posli('Emulation.setDeviceMetricsOverride', { width: 1280, height: 760, deviceScaleFactor: 2, mobile: false });
    await posli('Page.addScriptToEvaluateOnNewDocument', { source: "window.__chyby=[];addEventListener('error',e=>__chyby.push(e.message));addEventListener('unhandledrejection',e=>__chyby.push(String(e.reason)));const ce=console.error;console.error=(...x)=>{__chyby.push(x.join(' '));ce(...x)};" });
    if (rezim === 'pomaly') await posli('Network.emulateNetworkConditions', { offline: false, latency: 80, downloadThroughput: 1_250_000, uploadThroughput: 500_000 });
    await posli('Page.navigate', { url: adresa }); await spi(1500);
    await posli('Runtime.evaluate', { expression: `(async()=>{${scenar(cast)}\n})().catch(e=>{__vysledky.push({nazov:'scenár dobehol',ok:false,info:String(e.stack||e)});window.__hotovo=true});0` });
    let v = '';
    for (let t = 0; t < LIMIT; t++) {
      v = (await posli('Runtime.evaluate', { expression: 'JSON.stringify([!!window.__hotovo, window.__vysledky||[]])', returnByValue: true })).result?.value ?? '';
      if (v.startsWith('[true')) break;
      await spi(1000);
    }
    const o = await posli('Page.captureScreenshot', { format: 'png' });
    writeFileSync(join(process.env.SNIMKY ?? tmp, `chrome-${cast}.png`), Buffer.from(o.data, 'base64'));
    return v;
  } finally { p.kill(); }
}
async function safari(cast) {
  writeFileSync(join(tmp, `s${cast}.js`), scenar(cast));
  return new Promise((ok) => {
    let t = '';
    const p = spawn(join(tmp, 'safari'), [adresa, join(tmp, `s${cast}.js`), join(process.env.SNIMKY ?? tmp, `safari-${cast}.png`), String(LIMIT)]);
    p.stdout.on('data', (d) => (t += d));
    p.on('close', () => ok(t.trim()));
  });
}
if (ktore !== 'chrome') execFileSync('swiftc', ['-O', join(tu, 'safari.swift'), '-o', join(tmp, 'safari')], { stdio: 'ignore' });
const casti = (process.env.CASTI ?? '1,2,3,4,5,6,7,8,9').split(',').map(Number);
let zle = 0;
const uloha = async (n, f, cast) => {
  const v = await f(cast).catch((e) => `CHYBA ${e}`);
  let hotovo, r;
  try { [hotovo, r] = JSON.parse(v); } catch { zle++; console.log(`✗ ${n} ${cast}: scenár spadol: ${v.slice(0, 500)}`); return; }
  if (!hotovo) r.push({ nazov: `scenár nedobehol do ${LIMIT} s, posledné: ${r.at(-1)?.nazov ?? 'nič'}`, ok: false, info: '' });
  const chyby = r.filter((x) => !x.ok); zle += chyby.length;
  console.log(`${chyby.length ? '✗' : '✓'} ${n} ${cast}: ${r.length - chyby.length} z ${r.length} kontrol prešlo${process.env.VSETKO ? r.map((x) => `\n     ${x.nazov} ${x.info}`).join('') : `\n   ${r.find((x) => x.nazov.startsWith('obyčajné 3D'))?.info ?? ''}`}${chyby.map((x) => `\n   ✗ ${x.nazov} ${x.info}`).join('')}`);
};
await Promise.all([['Chrome', chrome], ['Safari', safari]].filter(([n]) => ktore === 'oba' || ktore === n.toLowerCase()).flatMap(([n, f]) => casti.map((c) => uloha(n, f, c))));
await spi(500);
try { rmSync(tmp, { recursive: true, force: true }); } catch { /* prehliadač ešte dopisuje svoj dočasný priečinok */ }
process.exit(zle ? 1 : 0);
