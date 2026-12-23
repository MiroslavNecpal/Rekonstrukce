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

/** A, B = susedné snímky, C, D = z protiľahlej strany a zboku na miesta, ktoré susedné nevidia */
const POHLADY = ['A', 'B', 'C', 'D'] as const;

export class Premietanie {
  private mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    toneMapped: false,
    uniforms: Object.fromEntries([
      ...POHLADY.flatMap((x): [string, THREE.IUniform][] => [[`o${x}`, { value: null }], [`h${x}`, { value: null }], [`m${x}`, { value: new THREE.Matrix4() }], [`roviny${x}`, { value: new THREE.Vector2() }]]),
      ['t', { value: 0 }],
    ]),
    vertexShader: vrchol,
    fragmentShader: /* glsl */ `
      ${POHLADY.map((x) => `uniform sampler2D o${x}, h${x}; uniform mat4 m${x}; uniform vec2 roviny${x};`).join('\n')}
      uniform float t;
      varying vec3 vSvet;
      ${TON}
      float dialka(float z, vec2 r){ return r.x * r.y / (r.y - z * (r.y - r.x)); }
      // xy = miesto na snímke, z = ako dobre ho snímka vidí (0 až 1), w = o koľko (m) je bod za tým, čo vidí
      vec4 naSnimke(mat4 m, sampler2D h, vec2 r){
        vec4 p = m * vec4(vSvet, 1.0);
        vec2 u = p.xy / p.w * 0.5 + 0.5;
        if (u != clamp(u, 0.0, 1.0)) return vec4(clamp(u, 0.001, 0.999), 1.0, 0.0);
        vec2 s = vec2(textureSize(h, 0)), g = u * s - 0.5, f = fract(g), px = 1.0 / s, o = (floor(g) + 0.5) * px;
        // štyri body okolo: hladký prechod namiesto zubatého okraja
        vec4 d = p.w - vec4(dialka(texture2D(h, o).r, r), dialka(texture2D(h, o + vec2(px.x, 0.0)).r, r), dialka(texture2D(h, o + vec2(0.0, px.y)).r, r), dialka(texture2D(h, o + px).r, r));
        vec4 v = 1.0 - smoothstep(0.03, 0.09, d);
        float vidi = mix(mix(v.x, v.y, f.x), mix(v.z, v.w, f.x), f.y);
        // tesne pri obryse bližšej veci je na snímke už jej okraj: radšej druhá snímka
        px *= 1.6;
        vec4 e = p.w - vec4(dialka(texture2D(h, u + vec2(px.x, 0.0)).r, r), dialka(texture2D(h, u - vec2(px.x, 0.0)).r, r), dialka(texture2D(h, u + vec2(0.0, px.y)).r, r), dialka(texture2D(h, u - vec2(0.0, px.y)).r, r));
        float okraj = max(max(e.x, e.y), max(e.z, e.w)) - 0.12;
        return vec4(u, vidi * (1.0 - smoothstep(0.03, 0.09, okraj)), max(min(min(d.x, d.y), min(d.z, d.w)), okraj));
      }
      void main(){
        vec4 a = naSnimke(mA, hA, rovinyA), b = naSnimke(mB, hB, rovinyB);
        // aj na samom uhle jednej snímky má druhá malú váhu: miesto, ktoré vidí iba ona, by inak ostalo čierne
        vec2 w = max(vec2(1.0 - t, t), 0.01) * vec2(a.z, b.z);
        vec3 c = texture2D(oA, a.xy).rgb * w.x + texture2D(oB, b.xy).rgb * w.y;
        float s = w.x + w.y;
        if (max(a.z, b.z) < 0.5) {
          // zakryté na oboch susedných snímkach: pozrie sa z ďalších uhlov
          vec4 e = naSnimke(mC, hC, rovinyC), f = naSnimke(mD, hD, rovinyD);
          vec2 q = vec2(e.z, f.z) * (0.5 - max(a.z, b.z));
          c += texture2D(oC, e.xy).rgb * q.x + texture2D(oD, f.xy).rgb * q.y;
          s += q.x + q.y;
          // nevidí ho nikto: tá, kde je zakrytý najmenej
          if (s < 0.002) {
            float n = min(min(a.w, b.w), min(e.w, f.w));
            c = a.w == n ? texture2D(oA, a.xy).rgb : b.w == n ? texture2D(oB, b.xy).rgb : e.w == n ? texture2D(oC, e.xy).rgb : texture2D(oD, f.xy).rgb;
            s = 1.0;
          }
        }
        gl_FragColor = sRGBTransferOETF(vec4(fotograficky(sRGBTransferEOTF(vec4(c / s, 1.0)).rgb), 1.0));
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

  /** `t` = 0 pri snímke `a`, 1 pri snímke `b`; `c`, `d` = pohľady z iných strán */
  kresli(r: THREE.WebGLRenderer, kamera: THREE.PerspectiveCamera, [a, b, c, d]: [Premietnuta, Premietnuta, Premietnuta, Premietnuta], t: number) {
    const u = this.mat.uniforms;
    for (const [x, s] of [['A', a], ['B', b], ['C', c], ['D', d]] as const) {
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
