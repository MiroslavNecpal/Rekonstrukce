// node scripts/svetla.mjs <adresa skúšobného servera> <kľúč sady> – spočíta svetlo a zladenie presúvaného
// nábytku pre každé miesto fotenia a zapíše public/fotky360/<sada>/nabytok.json
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [adresa, sada, iba] = process.argv.slice(2);
const dir = join(import.meta.dirname, '../public/fotky360', sada);
const subory = readdirSync(dir);
/** jas, s akým sa jednotlivé miesta fotili */
const JASY = {
  'izba-1': 1.8474676186379921, 'izba-2': 1.5541185452815025, 'kupelna-1': 1.215252769964103, 'kupelna-2': 1.215252769964103,
  'obyvacka-1': 1.6564449437012554, 'obyvacka-2': 0.8272105287882796, 'obyvacka-3': 1.2021546785274415, 'obyvacka-4': 1.2350743332073482, 'obyvacka-5': 1.8124375690019152,
  'predsien-nova-1': 0.3777134859843934, 'predsien-nova-2': 0.5856734493988883, 'predsien-nova-3': 0.5856734493988883, 'predsien-nova-4': 0.5102874851663505,
  'spalna-1': 0.641472294517315, 'spalna-2': 0.579824627992036, 'wc-1': 0.27252819210498946,
};
const chrome = spawn(process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', `--user-data-dir=${mkdtempSync(join(tmpdir(), 'svetla-'))}`, '--use-angle=metal', '--remote-debugging-port=0', '--window-size=900,700', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
// prehliadač sa vypne aj pri chybe alebo prerušení
process.on('exit', () => chrome.kill());
for (const c of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(c, () => process.exit(1));
const ws = await new Promise((ok) => { let t = ''; chrome.stderr.on('data', (d) => { t += d; const m = /ws:\/\/\S+/.exec(t); if (m) ok(m[0]); }); });
const [karta] = (await (await fetch(`http://${new URL(ws).host}/json`)).json()).filter((x) => x.type === 'page');
const s = new WebSocket(karta.webSocketDebuggerUrl);
await new Promise((ok) => (s.onopen = ok));
let id = 0;
const cakaju = new Map();
s.onmessage = (e) => { const m = JSON.parse(e.data); if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') console.error('konzola', JSON.stringify(m.params.args.map((a) => a.value ?? a.description)).slice(0, 1200)); cakaju.get(m.id)?.(m.result); };
const prikaz = (method, params = {}) => new Promise((ok) => { cakaju.set(++id, ok); s.send(JSON.stringify({ id, method, params })); });
const js = async (x) => { const r = await prikaz('Runtime.evaluate', { expression: `(async()=>{${x}})()`, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 900)); return r.result.value; };
await prikaz('Runtime.enable');
await prikaz('Page.navigate', { url: adresa });
await new Promise((ok) => setTimeout(ok, 2500));
await js(`const cakaj=(ms)=>new Promise(r=>setTimeout(r,ms));window.cakaj=cakaj;
// modul, ktorý stránka naozaj používa (po úprave súboru má adresu s ?t=)
const u=(p)=>import(performance.getEntriesByType('resource').map((x)=>x.name).find((x)=>x.includes(p))??p);window.u=u;
window.A=(await u('/src/store/useApp.ts')).useApp;
while(!document.querySelector('canvas.realisticky.je-vidno')||document.querySelector('.stahovanie'))await cakaj(100);
A.getState().setViewMode('walk');await cakaj(1500);
window.M=await Promise.all(['three','/src/scene/fotky/vlozenie.ts','/src/scene/fotky/miesta.ts','/src/scene/fotky/stahovanie.ts','/src/store/fotka.ts','/src/store/realisticky.ts'].map((m)=>u(m==='three'?'/node_modules/.vite/deps/three.js':m)));`);
const miesta = (await js(`return M[5].useRealisticky.getState().miesta`)).filter((m) => !iba || iba.split(',').includes(m.id));
const vysledok = {};
for (const m of miesta) {
  const prazdne = [0, 1, 2, 3, 4, 5].filter((i) => subory.includes(`${m.id}-p-${i}.webp`));
  const t = Date.now();
  vysledok[m.id] = await js(`
    const [THREE,{svetloZKocky},{STENY},{subor},{povodnyByt},{useRealisticky}]=M;
    const {x,get}=PREHLIADAC, m=${JSON.stringify(m)}, prazdne=${JSON.stringify(prazdne)}, sada='${sada}';
    useRealisticky.setState({chod:m.id});await cakaj(500);
    const oko=new THREE.PerspectiveCamera();
    const obr=await Promise.all(STENY.map(async({smer,hore},i)=>{const o=new Image();o.src=await subor(sada+'/'+m.id+(prazdne.includes(i)?'-p-':'-')+i+'.webp');await o.decode();oko.up.set(...hore);oko.lookAt(...smer);return{obraz:o,kam:oko.quaternion.clone()}}));
    const L=svetloZKocky(obr).flatMap((v)=>v.toArray().map((q)=>+q.toPrecision(4)));
    const data={L,jas:${JASY[m.id]},zisky:{},prazdne};
    const byt=povodnyByt(), k=x.priprav(sada,m.id,'webp');k.oko.copy(get().camera.position);
    const vstup={scena:get().scene,foteny:byt,moj:byt,zmeny:{stare:new Set(),nove:[]},miesto:m.id,svetla:{[m.id]:data}};
    const zlad=async(navyse,iba)=>{for(let i=0;i<900;i++){const z=x.zladNabytok(k,{...vstup,navyse},iba);if(z)return z;await cakaj(30)}throw new Error('nestihlo sa '+m.id+' '+iba)};
    const zisky=await zlad([]);data.vidno=x.nabytok.vlozenie.vidno;
    for(const f of byt.fixtures.filter((f)=>f.states.includes('new')&&!(f.id in zisky)&&f.parts.some((p)=>p.swing||p.slide||p.lift||p.tilt||p.arc||p.pivot))){const z=await zlad([f.id],f.id);if(z[f.id])zisky[f.id]=z[f.id]}
    data.zisky=zisky;data.odraz=(await zlad([],'odraz')).odraz;Object.assign(data,await zlad(byt.openings.filter((o)=>o.swing).map((o)=>'dvere/'+o.id),'odrazBytu'));return data;`);
  const { vidno } = vysledok[m.id];
  delete vysledok[m.id].vidno;
  console.log(m.id, 'nábytok na stenách', vidno.join(' '), 'chýba prázdna', vidno.flatMap((n, i) => (n > 25 && !prazdne.includes(i) ? [i] : [])).join(), `${((Date.now() - t) / 1000).toFixed(1)} s`, JSON.stringify(vysledok[m.id].zisky).slice(0, 400));
}
// Domček zhora: rovnomerná obloha a slnko (SVETLO_DOMCEKA), zladenie zo štyroch strán
if (!iba || iba.split(',').includes('domcek')) {
  await js(`A.getState().setViewMode('dollhouse');await cakaj(2500)`);
  vysledok.domcek = await js(`
    const [THREE,{smery},{snimka},,{povodnyByt},]=M, {x,get}=PREHLIADAC, sada='${sada}', jas=1.07055948048764;
    const {domcekUhol}=await u('/src/scene/domcekKamera.ts');
    const L=smery.flatMap((s)=>{const k=(0.35+0.65*Math.max(0,(0.5+Math.asin(s.y)/Math.PI-0.4)/0.6))*1.5*jas*4*Math.PI/smery.length;return [k,k*0.985,k*0.955].map((q)=>+q.toPrecision(4))});
    const data={L,jas,slnko:5,zisky:{},prazdne:[0]}, byt=povodnyByt(), sucet={};
    for(const i of ${JSON.stringify([0, 9, 18, 27].filter((i) => subory.includes(`domcek-${String(i).padStart(2, '0')}-p-0.webp`)))}){
      const k=x.pripravDomcek(sada,'webp',i,domcekUhol(PREHLIADAC.stred,i));
      const vstup={scena:get().scene,foteny:byt,moj:byt,zmeny:{stare:new Set(),nove:[]},miesto:'domcek',svetla:{domcek:data}};
      const zlad=async(navyse,iba)=>{for(let q=0;q<900;q++){const z=x.zladNabytok(k,{...vstup,navyse},iba);if(z)return z;await cakaj(30)}throw new Error('nestihlo sa '+i+' '+iba)};
      const z=await zlad([]);
      for(const f of byt.fixtures.filter((f)=>f.states.includes('new')&&f.parts.some((p)=>p.swing||p.slide||p.lift||p.tilt||p.arc||p.pivot)))Object.assign(z,await zlad([f.id],f.id));
      for(const id in z)(sucet[id]??=[]).push(z[id]);
      const vsetko=await zlad(byt.openings.filter((o)=>o.swing).map((o)=>'dvere/'+o.id),'odrazBytu');
      for(const id in vsetko)if(id.startsWith('dvere/'))(sucet[id]??=[]).push(vsetko[id]);
      const o=vsetko.odrazBytu, sm=domcekUhol(PREHLIADAC.stred,i).getWorldDirection(new THREE.Vector3());
      (sucet['#byt']??=[]).push(x.nabytok.vlozenie.vSmere(o,sm));
    }
    data.odrazStien=[1,1,1];data.odrazBytu=[0,1,2].map((c)=>+(sucet['#byt'].reduce((a,q)=>a+q[c],0)/sucet['#byt'].length).toFixed(3));delete sucet['#byt'];
    for(const o of byt.openings)if(o.swing)sucet['dvere/'+o.id]??=[data.odrazBytu];
    for(const id in sucet)data.zisky[id]=[0,1,2].map((c)=>+(sucet[id].reduce((a,q)=>a+q[c],0)/sucet[id].length).toFixed(3));
    return data;`);
  console.log('domcek', JSON.stringify(vysledok.domcek.zisky).slice(0, 1500));
}
// pri výbere iba niektorých miest ostanú ostatné z predošlého behu
const subor = join(dir, 'nabytok.json');
const predtym = iba && existsSync(subor) ? JSON.parse(readFileSync(subor, 'utf8')) : {};
writeFileSync(subor, JSON.stringify({ ...predtym, ...vysledok }));
chrome.kill();
process.exit(0);
