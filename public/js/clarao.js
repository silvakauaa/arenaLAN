// Clarão do cano: estrela virada para a câmera e duas línguas de fogo cruzadas no sentido do tiro, desenhadas no shader e diferentes a cada disparo.
import * as THREE from 'three';

const CORPO = `uniform float k, semente, forca; uniform vec3 cor; varying vec2 vUv;
  float h(float n){ return fract(sin(n * 12.9898 + semente * 78.233) * 43758.5453); }
  float hs(float x){ float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(h(i), h(i + 1.0), f); }
  vec3 fogo(float q){ return mix(cor * vec3(1.0, 0.62, 0.32), mix(cor * 2.0, vec3(4.2, 3.8, 3.0), smoothstep(0.45, 0.95, q)), smoothstep(0.05, 0.6, q)) * q; }`;
const mat = (frag, vert) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false, fog: false,
  uniforms: { k: { value: 0 }, semente: { value: 0 }, forca: { value: 1 }, cor: { value: new THREE.Color(1, 0.72, 0.38) }, pontas: { value: 5 } }, vertexShader: vert, fragmentShader: CORPO + frag });
const estrela = () => mat(`uniform float pontas; void main(){ vec2 p = vUv * 2.0 - 1.0; float r = length(p), a = atan(p.y, p.x) / 6.2831853 + 0.5, s = a * pontas + semente * 3.0, i = floor(s), f = abs(fract(s) - 0.5) * 2.0;
    float L = 0.42 + 0.58 * h(mod(i, pontas) + 1.0), raio = pow(1.0 - f, 3.0 + 9.0 * r / L) * smoothstep(L, 0.0, r), miolo = smoothstep(0.42, 0.0, r + (hs(a * 14.0) - 0.5) * 0.12);
    float q = clamp(raio * 1.1 + miolo * 1.25, 0.0, 1.4) * (1.0 - k * k) * smoothstep(1.0, 0.7, r); gl_FragColor = vec4(fogo(q) * forca, 1.0); }`,
`varying vec2 vUv; void main(){ vUv = uv; vec4 c = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); float e = length(modelMatrix[0].xyz); c.xy += position.xy * e; c.z += 0.02; gl_Position = projectionMatrix * c; }`);
const lingua = () => mat(`void main(){ float x = vUv.x, y = abs(vUv.y * 2.0 - 1.0), w = (0.10 + 0.55 * sin(min(x * 2.4, 1.0) * 1.5708)) * (1.0 - x) * (0.75 + 0.6 * hs(x * 7.0 - k * 5.0)), q = smoothstep(w, w * 0.15, y) * smoothstep(1.0, 0.35, x + k * 0.5) * smoothstep(0.0, 0.05, x);
    gl_FragColor = vec4(fogo(clamp(q * 1.1, 0.0, 1.3)) * forca * (1.0 - k), 1.0); }`, 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }');
const GEO_E = new THREE.PlaneGeometry(1, 1), GEO_L = (() => {   // dois planos cruzados que saem do cano para -Z, comprimento 1
  const p = [], u = [], x = []; for (const [a, b] of [[1, 0], [0, 1]]) { const o = p.length / 3; for (const [z, l] of [[0, -1], [0, 1], [1, 1], [1, -1]]) { p.push(a * l * 0.28, b * l * 0.28, -z); u.push(z, l * 0.5 + 0.5); } x.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(x); return g; })();
// jeito de cada arma: [pontas da estrela, tamanho da estrela, comprimento da língua, duração em s]
const JEITO = { fuzil: [5, 1, 1, 0.05], smg: [4, 0.8, 0.65, 0.04], compacta: [4, 0.72, 0.6, 0.04], escopeta: [7, 1.5, 1.35, 0.075], dmr: [4, 1.15, 1.35, 0.06], sniper: [4, 1.6, 1.8, 0.085], pistola: [5, 0.8, 0.6, 0.045], metralhadora: [6, 1.2, 1.2, 0.05], rajada: [5, 0.95, 1, 0.045], revolver: [6, 1.25, 1.0, 0.065] };
export class Clarao extends THREE.Group {
  constructor(escala = 0.24) {
    super(); this.escala = escala; this.e = new THREE.Mesh(GEO_E, estrela()); this.l = new THREE.Mesh(GEO_L, lingua()); this.add(this.e, this.l); this.t = 0; this.dur = 0.05; this.visible = false;
    for (const m of [this.e, this.l]) { m.frustumCulled = false; m.renderOrder = 8; }
  }
  acende(arma, cor, abafado = false) {
    const [n, e, l, d] = JEITO[arma] || JEITO.fuzil, r = () => 0.82 + Math.random() * 0.36, q = abafado ? 0.3 : 1; this.t = this.dur = abafado ? 0.025 : d; this.visible = true;
    this.e.scale.setScalar(this.escala * e * r() * (abafado ? 0.4 : 1)); this.l.scale.set(this.escala * (0.5 + e * 0.5) * r(), this.escala * (0.5 + e * 0.5) * r(), this.escala * l * 1.15 * r() * (abafado ? 0.35 : 1)); this.l.rotation.z = Math.random() * 6.28;
    for (const m of [this.e, this.l]) { const u = m.material.uniforms; u.semente.value = Math.random() * 50; u.k.value = 0; u.forca.value = q; u.pontas.value = n; if (cor != null) u.cor.value.set(cor).lerp(_amb, 0.35); else u.cor.value.copy(_amb); }
  }
  passo(dt) { if (!this.visible) return; this.t -= dt; if (this.t <= 0) { this.visible = false; return; } const k = 1 - this.t / this.dur; this.e.material.uniforms.k.value = this.l.material.uniforms.k.value = k; }
}
const _amb = new THREE.Color(1, 0.72, 0.38);
