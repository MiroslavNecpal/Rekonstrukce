/**
 * Pohyb medzi dvoma snímkami domčeka. Snímky sa premietnu z miesta, odkiaľ sa fotili, na skutočný tvar
 * bytu, takže obraz je ostrý a plynulý v každom uhle, nielen v tých, ktoré sú odfotené.
 */
import * as THREE from 'three';
import { TON } from './vymena';
import { kusObjektu } from './nabytok';
import { zlej } from './zlej';

/** snímka pripravená na premietanie: hotový obraz (aj s novými dekormi) a hĺbka z miesta fotenia */
export type Premietnuta = { obraz: THREE.Texture; hlbka: THREE.Texture; kamera: THREE.PerspectiveCamera };

const vrchol = /* glsl */ `
  varying vec3 vSvet;
  void main(){
    vSvet = position;
    gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
  }`;

export class Premietanie {
  private mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    toneMapped: false,
    uniforms: {
      oA: { value: null }, oB: { value: null }, hA: { value: null }, hB: { value: null },
      mA: { value: new THREE.Matrix4() }, mB: { value: new THREE.Matrix4() },
      rovinyA: { value: new THREE.Vector2() }, rovinyB: { value: new THREE.Vector2() }, t: { value: 0 },
    },
    vertexShader: vrchol,
    fragmentShader: /* glsl */ `
      uniform sampler2D oA, oB, hA, hB; uniform mat4 mA, mB; uniform vec2 rovinyA, rovinyB; uniform float t;
      varying vec3 vSvet;
      ${TON}
      float dialka(float z, vec2 r){ return r.x * r.y / (r.y - z * (r.y - r.x)); }
      // xy = miesto na snímke, z = o koľko (m) je bod za tým, čo snímka vidí
      vec3 naSnimke(mat4 m, sampler2D h, vec2 r){
        vec4 p = m * vec4(vSvet, 1.0);
        vec2 u = p.xy / p.w * 0.5 + 0.5;
        if (u != clamp(u, 0.0, 1.0)) return vec3(clamp(u, 0.001, 0.999), 0.0);
        float za = p.w - dialka(texture2D(h, u).r, r);
        // tesne pri obryse bližšej veci je na snímke už jej okraj: radšej druhá snímka
        vec2 px = 1.6 / vec2(textureSize(h, 0));
        float z = min(min(texture2D(h, u + vec2(px.x, 0.0)).r, texture2D(h, u - vec2(px.x, 0.0)).r), min(texture2D(h, u + vec2(0.0, px.y)).r, texture2D(h, u - vec2(0.0, px.y)).r));
        return vec3(u, max(za, p.w - dialka(z, r) - 0.12));
      }
      void main(){
        vec3 a = naSnimke(mA, hA, rovinyA), b = naSnimke(mB, hB, rovinyB);
        vec2 vidi = 1.0 - smoothstep(0.03, 0.07, vec2(a.z, b.z));
        vec2 w = vec2(1.0 - t, t) * vidi;
        // bod, ktorý nevidí ani jedna snímka: tá, kde je zakrytý menej
        if (w.x + w.y < 0.001) w = a.z < b.z ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
        vec3 c = (texture2D(oA, a.xy).rgb * w.x + texture2D(oB, b.xy).rgb * w.y) / (w.x + w.y);
        gl_FragColor = sRGBTransferOETF(vec4(fotograficky(sRGBTransferEOTF(vec4(c, 1.0)).rgb), 1.0));
      }`,
  });
  private matHlbka = new THREE.ShaderMaterial({ side: THREE.DoubleSide, colorWrite: false, vertexShader: vrchol, fragmentShader: 'void main(){ gl_FragColor = vec4(1.0); }' });
  private scena = new THREE.Scene();
  private tvar: THREE.BufferGeometry | null = null;

  /** prevezme tvary zo živej scény (volať po každej zmene bytu) */
  nastav(ziva: THREE.Scene, /** kusy, ktoré už stoja inak než na fotkách */ stare: ReadonlySet<string>) {
    this.scena.clear();
    ziva.updateMatrixWorld(true);
    const diely: THREE.Mesh<THREE.BufferGeometry, THREE.Material>[] = [];
    ziva.traverse((o) => {
      const m = o as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
      if (!m.isMesh || Array.isArray(m.material) || !(m.material instanceof THREE.MeshStandardMaterial) || !m.material.visible || m.material.transparent) return;
      // terajšie rozmiestnenie je v scéne schované (iba na klikanie), do obrazu však patrí
      let teraz = false;
      for (let q: THREE.Object3D | null = m; q; q = q.parent) {
        if (q.name === 'terajsie') teraz = true;
        else if (!q.visible) return;
      }
      if (!teraz && stare.size && stare.has(kusObjektu(m) ?? '')) return;
      diely.push(m);
    });
    // celý byt ako jeden tvar: kreslí sa naraz, nie po tisícke kusov
    const g = zlej(diely.map((m) => {
      const matica = m.matrixWorld.clone();
      if (m.material.polygonOffset) matica.elements[13] += 0.0006;
      return { mesh: m, matica };
    }));
    this.tvar?.dispose();
    this.tvar = g;
    const n = new THREE.Mesh(g, this.mat);
    n.frustumCulled = false;
    this.scena.add(n);
  }

  /** hĺbka bytu z miesta fotenia */
  hlbka(r: THREE.WebGLRenderer, kamera: THREE.PerspectiveCamera, ciel: THREE.WebGLRenderTarget) {
    this.scena.overrideMaterial = this.matHlbka;
    r.setRenderTarget(ciel);
    r.clear();
    r.render(this.scena, kamera);
    r.setRenderTarget(null);
    this.scena.overrideMaterial = null;
  }

  /** `t` = 0 pri snímke `a`, 1 pri snímke `b` */
  kresli(r: THREE.WebGLRenderer, kamera: THREE.PerspectiveCamera, a: Premietnuta, b: Premietnuta, t: number) {
    const u = this.mat.uniforms;
    for (const [x, s] of [['A', a], ['B', b]] as const) {
      u[`o${x}`].value = s.obraz;
      u[`h${x}`].value = s.hlbka;
      (u[`m${x}`].value as THREE.Matrix4).multiplyMatrices(s.kamera.projectionMatrix, s.kamera.matrixWorldInverse);
      (u[`roviny${x}`].value as THREE.Vector2).set(s.kamera.near, s.kamera.far);
    }
    u.t.value = t;
    r.render(this.scena, kamera);
  }

  zrus() {
    this.scena.clear();
    this.tvar?.dispose();
    this.mat.dispose();
    this.matHlbka.dispose();
  }
}
