/**
 * Vymyslená zeleň za oknami pre realistické fotky: koruny stromov z jednotlivých listov. Nie je to
 * skutočný výhľad (ten by na verejnom webe prezradil polohu bytu). Listy pred slnkom robia na podlahe
 * a stenách škvrny svetla.
 */
import * as THREE from 'three';

/** úroveň terénu pod oknami (m), vymyslená */
const ZEM = -4.5;

export type Sklo = { stred: THREE.Vector3; /** smer von */ von: THREE.Vector3; sirka: number };

/** opakovateľná náhoda: každá stena kocky aj každé miesto musí vidieť tú istú zeleň */
const nahoda = (s: number) => () => {
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

class Listy {
  pos: number[] = [];
  nrm: number[] = [];
  col: number[] = [];
  private c = new THREE.Color();
  private r: () => number;
  constructor(r: () => number) {
    this.r = r;
  }
  /** list: dve polovice zohnuté pozdĺž žilky, `von` = smer, ktorým sa otáča lícom */
  list(p: THREE.Vector3, von: THREE.Vector3, dlzka: number, odtien: number) {
    const r = this.r;
    const n = von.clone().add(new THREE.Vector3(r() - 0.5, r() - 0.1, r() - 0.5).multiplyScalar(1.5)).normalize();
    const os = new THREE.Vector3(r() - 0.5, -0.35 - r() * 0.5, r() - 0.5).cross(n).cross(n).normalize();
    const bok = os.clone().cross(n).normalize();
    const w = dlzka * (0.2 + r() * 0.08);
    const b = (dl: number, s: number, h: number) => p.clone().addScaledVector(os, dl * dlzka).addScaledVector(bok, s * w).addScaledVector(n, h * dlzka);
    const zac = b(0, 0, 0), kon = b(1, 0, -0.12);
    this.c.setHSL(0.2 + 0.075 * r() + odtien * 0.02, 0.36 + 0.2 * r(), 0.27 + 0.2 * r() + 0.05 * odtien, THREE.SRGBColorSpace);
    for (const s of [-1, 1]) {
      const v = [zac, b(0.3, s, 0.1), b(0.68, s * 0.82, 0.06), kon];
      for (const t of [[0, 1, 2], [0, 2, 3]]) {
        const q = t.map((i) => v[i]);
        if (s < 0) q.reverse();
        const nn = q[1].clone().sub(q[0]).cross(q[2].clone().sub(q[0])).normalize();
        for (const x of q) {
          this.pos.push(x.x, x.y, x.z);
          this.nrm.push(nn.x, nn.y, nn.z);
          this.col.push(this.c.r, this.c.g, this.c.b, 1);
        }
      }
    }
  }
  /** kmeň alebo konár: kónický hranol z a do b */
  konar(a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number) {
    const os = b.clone().sub(a).normalize();
    const u = os.clone().cross(new THREE.Vector3(0.3, 0.1, 1)).normalize(), v = os.clone().cross(u);
    const N = 7;
    const bod = (c: THREE.Vector3, r: number, i: number) => c.clone().addScaledVector(u, r * Math.cos((i * 2 * Math.PI) / N)).addScaledVector(v, r * Math.sin((i * 2 * Math.PI) / N));
    this.c.setHSL(0.08, 0.2, 0.24, THREE.SRGBColorSpace);
    for (let i = 0; i < N; i++) {
      const [p, q, s, t] = [bod(a, r0, i), bod(a, r0, i + 1), bod(b, r1, i + 1), bod(b, r1, i)];
      const n = p.clone().add(q).sub(a).sub(a).normalize();
      for (const x of [p, q, s, p, s, t]) {
        this.pos.push(x.x, x.y, x.z);
        this.nrm.push(n.x, n.y, n.z);
        this.col.push(this.c.r, this.c.g, this.c.b, 1);
      }
    }
  }
  /** chumáč listov okolo konca vetvičky */
  chumac(stred: THREE.Vector3, von: THREE.Vector3, polomer: number, pocet: number, odtien: number) {
    const r = this.r;
    for (let i = 0; i < pocet; i++) {
      const s = new THREE.Vector3(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1).normalize().multiplyScalar(polomer * Math.cbrt(r()));
      this.list(stred.clone().add(s), s.clone().normalize().add(von).normalize(), 0.075 + r() * 0.06, odtien);
    }
  }
}

/** listy a zem; `obrys` = byt s balkónom, stromy stoja mimo neho */
export function zelen(skla: Sklo[], slnko: THREE.Vector3, obrys: THREE.Box3): { siete: THREE.Mesh[]; uprac: () => void } {
  const r = nahoda(71);
  const L = new Listy(r);
  const nahore = new THREE.Vector3(0, 1, 0);
  const strany = new Map<string, Sklo[]>();
  for (const s of skla) {
    const k = `${Math.round(s.von.x)},${Math.round(s.von.z)}`;
    strany.set(k, [...(strany.get(k) ?? []), s]);
  }
  for (const skupina of strany.values()) {
    const von = skupina[0].von.clone().setY(0).normalize();
    const poz = new THREE.Vector3(-von.z, 0, von.x);
    // kraj bytu v tomto smere
    const kraj = Math.max(...[obrys.min, obrys.max].flatMap((a) => [obrys.min, obrys.max].map((b) => a.x * von.x + b.z * von.z)));
    const u = skupina.map((s) => s.stred.dot(poz));
    for (const [rad, odstup, krok] of [[0, 3.2, 1.9], [1, 6.4, 2.1], [2, 4.6, 2]] as const)
      for (let t = Math.min(...u) - 5 - rad * 2; t <= Math.max(...u) + 5 + rad * 2; t += krok) {
        const R = 1.25 + r() * 0.75;
        const c = poz.clone().multiplyScalar(t + (r() - 0.5) * 0.9).addScaledVector(von, kraj + odstup + r() * 1.3);
        c.y = [0.2, 1.3, -2.9][rad] + r() * 1.4;
        if (rad < 2) L.konar(new THREE.Vector3(c.x, ZEM, c.z), c, 0.11, 0.05);
        const odtien = r() * 2 - 1;
        // chumáče po povrchu koruny, medzi nimi ostávajú priehľady
        const n = Math.round(95 * R * R);
        for (let i = 0; i < n; i++) {
          const s = new THREE.Vector3(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1).normalize();
          // odvrátenú stranu koruny nevidno
          if (s.dot(von) > 0.45) continue;
          const v = s.clone().multiplyScalar(R * (0.62 + 0.42 * r()));
          v.y *= 1.35;
          L.chumac(c.clone().add(v), s, 0.2 + r() * 0.12, 26, odtien);
        }
      }
  }
  // koruna medzi slnkom a oknom: husté trsy s medzerami. Drobné listy rovnomerne by svetlo iba stlmili, škvrny robia až medzery.
  for (const s of skla) {
    if (s.von.dot(slnko) < 0.15) continue;
    const c = s.stred.clone().addScaledVector(slnko, 5);
    const a = nahore.clone().cross(slnko).normalize(), b = slnko.clone().cross(a);
    const pata = c.clone().addScaledVector(slnko, 0.4).setY(ZEM), vrch = c.clone().addScaledVector(slnko, 0.4);
    L.konar(pata, vrch, 0.1, 0.045);
    for (let i = 0; i < 95; i++) {
      const k = c.clone().addScaledVector(a, (r() - 0.5) * (s.sirka + 1.6)).addScaledVector(b, (r() - 0.5) * 2.9).addScaledVector(slnko, (r() - 0.5) * 1.2);
      if (i % 4 === 0) L.konar(pata.clone().lerp(vrch, 0.75 + 0.25 * r()), k, 0.018, 0.006);
      L.chumac(k, nahore, 0.09 + r() * 0.13, 42, 0.4);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(L.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(L.nrm, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(L.col, 4));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((L.pos.length / 3) * 2), 2));
  const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.5, transmission: 0.3, thickness: 0 });
  const zemG = new THREE.PlaneGeometry(120, 120).rotateX(-Math.PI / 2);
  const zemM = new THREE.MeshStandardMaterial({ color: '#5c7040', roughness: 1 });
  const zem = new THREE.Mesh(zemG, zemM);
  const st = obrys.getCenter(new THREE.Vector3());
  zem.position.set(st.x, ZEM, st.z);
  console.info(`zeleň: ${L.pos.length / 9} trojuholníkov`);
  return { siete: [new THREE.Mesh(g, m), zem], uprac: () => [g, m, zemG, zemM].forEach((x) => x.dispose()) };
}
