// Efeitos visuais: partículas (1 draw call por sistema), marcas de bala, tracers, cápsulas, explosões, fumaça e granadas.
import { geoGranada, matGranada } from './granada.js';
import * as THREE from 'three';
import { scene, camera, renderer } from './world.js';
import { preset, efeitos } from './settings.js';
import { stepGrenade, rayWorldHit } from '../shared/map.js';
import RUIDO, { RUIDOS } from './ruido.js';
import { criaMarcas } from './marcas.js';
import { Clarao } from './clarao.js';
import { soltaFumo, furaFumo, limpaFumo } from './fumo.js';
import { rand } from './state.js';

const P = preset();

// ---------- Sistema de partículas em pontos
class Particles {
  constructor(max, additive) {
    this.max = max; this.n = 0;
    this.pos = new Float32Array(max * 3); this.vel = new Float32Array(max * 3);
    this.col = new Float32Array(max * 4); this.size = new Float32Array(max);
    this.life = new Float32Array(max); this.maxLife = new Float32Array(max);
    this.s0 = new Float32Array(max); this.s1 = new Float32Array(max); this.a0 = new Float32Array(max);
    this.grav = new Float32Array(max); this.drag = new Float32Array(max); this.aux = new Float32Array(max * 2);   // aux: semente e idade, para o desenho da nuvenzinha
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('col', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('size', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aux', new THREE.BufferAttribute(this.aux, 2).setUsage(THREE.DynamicDrawUsage));
    this.mat = new THREE.ShaderMaterial({
      uniforms: { scale: { value: 600 }, ...(additive ? {} : RUIDOS) }, transparent: true, depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: `attribute float size; attribute vec4 col; attribute vec2 aux; varying vec4 vCol; varying vec2 vAux; uniform float scale;
        void main(){ vCol = col; vAux = aux; vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = clamp(size * scale / -mv.z, 1.0, 512.0); vCol.a *= smoothstep(0.15, 0.15 + size * 0.7, -mv.z); gl_Position = projectionMatrix * mv; vec4 pz = projectionMatrix * vec4(mv.xy, min(mv.z + min(size * 0.4, 0.16), -0.06), 1.0); gl_Position.z = pz.z / pz.w * gl_Position.w; }`,
      // poeira: nuvenzinha de ruído que ferve e se desfaz, clara em cima e sombreada embaixo. Brilho: ponto macio de miolo quente
      fragmentShader: additive ? `varying vec4 vCol; varying vec2 vAux; void main(){ float r = length(gl_PointCoord - 0.5); if (r > 0.5) discard; float m = smoothstep(0.5, 0.0, r); gl_FragColor = vec4(vCol.rgb * (1.0 + 1.6 * m * m), vCol.a * m * m * 1.35); }`
        : `precision highp sampler3D; varying vec4 vCol; varying vec2 vAux; ${RUIDO}
        void main(){ vec2 d = gl_PointCoord - 0.5; float a = vAux.x * 6.28 + vAux.y * (vAux.x - 0.5) * 2.0, c = cos(a), s = sin(a); vec2 q = mat2(c, -s, s, c) * d; vec3 m = vec3(q * 4.2, vAux.x * 31.0 + vAux.y * 1.6);
          float n = r3(m) * 0.62 + r3(m * 2.4 + 3.1) * 0.38, r = length(d) + (n - 0.5) * 0.34, al = smoothstep(0.46, 0.14 + 0.12 * vAux.y, r); if (al < 0.01) discard;
          float luz = 0.80 - d.y * 0.62 + (n - 0.5) * 0.45; gl_FragColor = vec4(vCol.rgb * mix(vec3(0.62, 0.60, 0.70), vec3(1.08, 1.04, 0.98), clamp(luz, 0.0, 1.0)), vCol.a * al); }`,
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
    scene.add(this.points);
  }
  spawn(x, y, z, vx, vy, vz, life, s0, s1, r, g, b, a, grav = 0, drag = 0) {
    if (this.n >= this.max) return;
    const i = this.n++;
    this.pos.set([x, y, z], i * 3); this.vel.set([vx, vy, vz], i * 3);
    this.col.set([r, g, b, a], i * 4);
    this.life[i] = life; this.maxLife[i] = life; this.s0[i] = s0; this.s1[i] = s1; this.a0[i] = a;
    this.grav[i] = grav; this.drag[i] = drag; this.aux[i * 2] = Math.random(); this.aux[i * 2 + 1] = 0;
  }
  update(dt) {
    for (let i = 0; i < this.n; i++) {
      this.life[i] -= dt;
      if (this.life[i] <= 0) {   // remove trocando pelo último
        const j = --this.n;
        if (i !== j) {
          this.pos.copyWithin(i * 3, j * 3, j * 3 + 3); this.vel.copyWithin(i * 3, j * 3, j * 3 + 3);
          this.col.copyWithin(i * 4, j * 4, j * 4 + 4); this.aux.copyWithin(i * 2, j * 2, j * 2 + 2);
          for (const a of [this.life, this.maxLife, this.s0, this.s1, this.a0, this.grav, this.drag]) a[i] = a[j];
          i--;
        }
        continue;
      }
      const k = 1 - this.life[i] / this.maxLife[i], dr = Math.exp(-this.drag[i] * dt);
      this.vel[i * 3] *= dr; this.vel[i * 3 + 1] = this.vel[i * 3 + 1] * dr - this.grav[i] * dt; this.vel[i * 3 + 2] *= dr;
      this.pos[i * 3] += this.vel[i * 3] * dt; this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt; this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      this.size[i] = this.s0[i] + (this.s1[i] - this.s0[i]) * (1 - (1 - k) ** 2); this.aux[i * 2 + 1] = k;   // abre rápido e vai parando
      this.col[i * 4 + 3] = this.a0[i] * (1 - k) * (k < 0.1 ? k * 10 : 1);
    }
    const g = this.points.geometry;
    g.setDrawRange(0, this.n);
    g.attributes.position.needsUpdate = g.attributes.col.needsUpdate = g.attributes.size.needsUpdate = g.attributes.aux.needsUpdate = true;
    this.mat.uniforms.scale.value = renderer.domElement.height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
  }
}
const Q = P.particles;
const dust = new Particles(Math.round(1600 * Q), false);
const glow = new Particles(Math.round(1000 * Q), true);
const n = k => Math.max(1, Math.round(k * Q));

// ---------- Fagulhas: riscos incandescentes esticados na direção do voo, que caem, quicam no chão e esfriam
const FAG = Math.round(120 + 260 * Q), fag = [], fagP = new Float32Array(FAG * 3), fagV = new Float32Array(FAG * 3), fagC = new Float32Array(FAG * 4);
const fagulhas = (() => {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 0, 1, 0, 1, 1, 0, 1, -1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  for (const [k, a, t] of [['ip', fagP, 3], ['iv', fagV, 3], ['ic', fagC, 4]]) g.setAttribute(k, new THREE.InstancedBufferAttribute(a, t).setUsage(THREE.DynamicDrawUsage)); g.instanceCount = 0;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
    vertexShader: `attribute vec3 ip, iv; attribute vec4 ic; varying vec4 vC; varying vec2 vP; void main(){ vC = ic; vP = position.xy; vec3 a = (viewMatrix * vec4(ip, 1.0)).xyz, b = (viewMatrix * vec4(ip - iv * 0.026, 1.0)).xyz; vec3 q = mix(a, b, position.x); vec2 d = a.xy - b.xy; float l = length(d); d = l > 1e-5 ? d / l : vec2(1.0, 0.0);
      q.xy += vec2(-d.y, d.x) * position.y * max(0.0045, -q.z * 0.0011); gl_Position = projectionMatrix * vec4(q, 1.0); }`,
    fragmentShader: 'varying vec4 vC; varying vec2 vP; void main(){ gl_FragColor = vec4(vC.rgb * vC.a * (1.0 - abs(vP.y)) * (1.0 - vP.x) * 2.2, 1.0); }' }));
  m.frustumCulled = false; scene.add(m); return m;
})();
function fagulha(x, y, z, vx, vy, vz, vida, chao = -1e3, cor = [1, 0.62, 0.22]) { if (fag.length >= FAG) fag.shift(); fag.push({ x, y, z, vx, vy, vz, vida, t: vida, chao, cor }); }
function passaFagulhas(dt) {
  let k = 0; const ar = Math.exp(-1.3 * dt);
  for (let i = fag.length - 1; i >= 0; i--) { const f = fag[i]; f.t -= dt; if (f.t <= 0) { fag.splice(i, 1); continue; } f.vy = f.vy * ar - 13 * dt; f.vx *= ar; f.vz *= ar; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; if (f.y < f.chao + 0.01) { f.y = f.chao + 0.01; f.vy = Math.abs(f.vy) * 0.42; f.vx *= 0.7; f.vz *= 0.7; } }
  for (const f of fag) { const q = f.t / f.vida; fagP[k * 3] = f.x; fagP[k * 3 + 1] = f.y; fagP[k * 3 + 2] = f.z; fagV[k * 3] = f.vx; fagV[k * 3 + 1] = f.vy; fagV[k * 3 + 2] = f.vz; fagC[k * 4] = f.cor[0] * 2.4; fagC[k * 4 + 1] = f.cor[1] * 2.4 * (0.35 + 0.65 * q); fagC[k * 4 + 2] = f.cor[2] * 2.4 * q * q; fagC[k * 4 + 3] = Math.min(1, q * 1.8); k++; }   // esfria: amarelo, laranja, vermelho
  const g = fagulhas.geometry; g.instanceCount = k; fagulhas.visible = k > 0; if (k) for (const a of ['ip', 'iv', 'ic']) g.attributes[a].needsUpdate = true;
}
const pisoSob = (p, max = 4) => { const h = rayWorldHit([p[0], p[1] + 0.05, p[2]], [0, -1, 0], max); return h.n ? p[1] + 0.05 - h.t : -1e3; };

// ---------- Marcas de bala e de explosão (marcas.js)
const marcas = criaMarcas(scene, P.decals), decalMesh = marcas.malha;
export const limpaMarcas = () => { marcas.limpa(); limpaFumo(); };
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3();

// ---------- Cacos: pedacinhos sólidos que pulam e quicam (uma única chamada de desenho)
const CACOS = Math.round(80 + 180 * Q);
const cacoMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial(), CACOS);
cacoMesh.frustumCulled = false; cacoMesh.count = 0; scene.add(cacoMesh);
const cacos = [], _cor = new THREE.Color(), _ce = new THREE.Euler();
cacoMesh.setColorAt(0, _cor);
function caco(x, y, z, vx, vy, vz, s, cor, vida, chao = -1e3, l = 1, k = 0) {
  if (cacos.length >= CACOS) cacos.splice(Math.max(0, cacos.findIndex(c => c.l < 3)), 1);   // cheio: sai o miúdo mais velho, a tábua fica
  cacos.push({ x, y, z, vx, vy, vz, s, vida, t: vida, chao, cor: _cor.set(cor).clone(), a: rand(0, 6), b: rand(0, 6), g: rand(-14, 14) / Math.sqrt(l), k: k || rand(0.5, 1), l });
}
function updateCacos(dt) {
  for (let i = cacos.length - 1; i >= 0; i--) {
    const c = cacos[i]; c.t -= dt; if (c.t <= 0) { cacos.splice(i, 1); continue; }
    c.vy -= 16 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.a += c.g * dt; c.b += c.g * 0.7 * dt;
    if (c.y < c.chao) { c.y = c.chao; c.vy *= -0.35; c.vx *= 0.6; c.vz *= 0.6; c.g *= 0.5; if (c.l > 1) { c.a *= 0.6; c.b *= 0.8; } }
  }
  cacos.forEach((c, i) => {
    const s = c.s * Math.min(1, c.t / (c.vida * 0.35));
    cacoMesh.setMatrixAt(i, _m.compose(_p.set(c.x, c.y, c.z), _q.setFromEuler(_ce.set(c.a, c.b, 0)), _s.set(s * c.l, s * c.k, s * 0.8))); cacoMesh.setColorAt(i, c.cor);
  });
  cacoMesh.count = cacos.length;
  if (cacos.length) { cacoMesh.instanceMatrix.needsUpdate = true; cacoMesh.instanceColor.needsUpdate = true; }
}

// ---------- Impactos por material: cor do caco, cor da poeira
const IMPACT = {
  concreto: [0xd9d0c2, 0xe9e2d6], tijolo: [0xdfb48c, 0xf0dcc2], asfalto: [0x6d7480, 0x9aa0a8], terra: [0xb98a58, 0xd6b285],
  madeira: [0xc08a4e, 0xdcb588], metal: [0xaab4be, 0xcfd6dc],
};
export function impact(p, nrm, mat) {
  if (mat === 'ar') return;   // barreira invisível na borda do mapa
  if (mat === 'carne') return blood(p);
  const [cor, po] = IMPACT[mat] || IMPACT.concreto, c = _cor.set(po), r = c.r, g = c.g, b = c.b;
  const nx = nrm ? nrm[0] : 0, ny = nrm ? nrm[1] : 1, nz = nrm ? nrm[2] : 0;
  for (let i = 0; i < n(4); i++)   // sopro de poeira claro, na direção da superfície
    dust.spawn(p[0], p[1], p[2], nx * rand(0.6, 2.4) + rand(-0.5, 0.5), ny * rand(0.6, 2.4) + rand(0, 0.6), nz * rand(0.6, 2.4) + rand(-0.5, 0.5),
               rand(0.25, 0.55), 0.06, rand(0.2, 0.42), r, g, b, 0.6, 0.6, 4);
  for (let i = 0; i < n(mat === 'metal' ? 2 : 6); i++)
    caco(p[0], p[1], p[2], nx * rand(1.5, 4) + rand(-1.3, 1.3), ny * rand(1.5, 4) + rand(0.4, 2.6), nz * rand(1.5, 4) + rand(-1.3, 1.3), rand(0.018, 0.045), cor, rand(0.35, 0.7));
  glow.spawn(p[0] + nx * 0.03, p[1] + ny * 0.03, p[2] + nz * 0.03, 0, 0, 0, 0.07, 0.26, 0.1, 1, 0.86, 0.55, 0.8);
  const chao = mat === 'metal' ? pisoSob(p) : -1e3;
  for (let i = 0; i < n(mat === 'metal' ? 13 : 2); i++)
    fagulha(p[0], p[1], p[2], nx * rand(2, 7) + rand(-3, 3), ny * rand(2, 7) + rand(0, 3.4), nz * rand(2, 7) + rand(-3, 3), mat === 'metal' ? rand(0.25, 0.7) : rand(0.1, 0.22), chao);
  if (mat !== 'metal' && mat !== 'madeira') dust.spawn(p[0] + nx * 0.05, p[1] + ny * 0.05, p[2] + nz * 0.05, nx * 0.5, ny * 0.5 + 0.15, nz * 0.5, rand(0.7, 1.2), 0.12, rand(0.5, 0.8), r, g, b, 0.28, -0.1, 2);   // o pó que fica no ar
  if (nrm) marcas.bala(p, nrm, mat);
}
// ---------- Cenário que quebra (quem chama é reacao.js)
export const tiraMarcas = b => marcas.tira(b);
export function estilhaco(p, nrm, q, tam, area = null) {   // cacos de vidro; area: espalhados pela vidraça inteira
  const chao = pisoSob([p[0] + nrm[0] * 0.3, p[1], p[2] + nrm[2] * 0.3], 9);
  for (let i = 0; i < n(q); i++) { const u = area ? rand(-0.5, 0.5) * area[0] : 0, w = area ? rand(-0.5, 0.5) * area[1] : 0;
    caco(p[0] + nrm[2] * u + nrm[0] * 0.04, p[1] + w, p[2] + nrm[0] * u + nrm[2] * 0.04, nrm[0] * rand(0.3, 2.2) + rand(-0.7, 0.7), rand(-0.4, 1.6), nrm[2] * rand(0.3, 2.2) + rand(-0.7, 0.7), rand(0.5, 1.4) * tam, i % 3 ? 0xbfe0e6 : 0xf2fbfc, rand(0.8, 1.9), chao + 0.01, rand(1, 2), 0.14); }
  for (let i = 0; i < n(area ? 5 : 2); i++) glow.spawn(p[0] + rand(-0.2, 0.2), p[1] + rand(-0.2, 0.2), p[2] + rand(-0.2, 0.2), nrm[0], 0.3, nrm[2], rand(0.08, 0.2), 0.05, 0.02, 0.8, 0.95, 1, 0.8);
}
export function faiscas(p, q) { const chao = pisoSob(p, 9); for (let i = 0; i < n(q); i++) fagulha(p[0], p[1], p[2], rand(-1.6, 1.6), rand(-0.5, 2), rand(-1.6, 1.6), rand(0.3, 0.7), chao); }
export function polpa(p, cor, d) {   // fruta estourada: pedaços e suco para o lado do tiro
  const L = Math.hypot(d[0], d[1], d[2]) || 1, v = d.map(x => x / L), c = _cor.set(cor), r = c.r, g = c.g, b = c.b, chao = pisoSob(p, 4);
  for (let i = 0; i < n(7); i++) caco(p[0], p[1], p[2], v[0] * rand(0.5, 3) + rand(-1.5, 1.5), rand(0.8, 3.4), v[2] * rand(0.5, 3) + rand(-1.5, 1.5), rand(0.025, 0.06), i % 3 ? cor : 0xfbeec4, rand(0.7, 1.4), chao + 0.02);
  for (let i = 0; i < n(7); i++) dust.spawn(p[0], p[1], p[2], v[0] * rand(0.3, 2.6) + rand(-1, 1), rand(0.2, 1.6), v[2] * rand(0.3, 2.6) + rand(-1, 1), rand(0.25, 0.5), 0.05, rand(0.12, 0.24), r, g, b, 0.75, 5, 2);
}
export function rola(p, cor, d, y) { caco(p[0], p[1], p[2], d[0] * rand(0.5, 2.6) + rand(-1, 1), rand(0.4, 2), d[1] * rand(0.5, 2.6) + rand(-1, 1), 0.15, cor, rand(2.5, 4), y + 0.07, 1, 0.95); }
export function tabuas(b, cor, d) {   // caixote desmontado: ripas compridas, lascas e pó
  const w = b[3] - b[0], h = b[4] - b[1], p = b[5] - b[2], y = b[1] + 0.03, esc = new THREE.Color(cor).multiplyScalar(0.74).getHex();
  for (let i = 0; i < n(20); i++) { const fx = rand(-0.5, 0.5), fz = rand(-0.5, 0.5); caco(b[0] + w * (0.5 + fx), b[1] + rand(0.1, 1) * h, b[2] + p * (0.5 + fz), d[0] * rand(0.4, 3.4) + fx * 3.5, rand(0.8, 4.2), d[1] * rand(0.4, 3.4) + fz * 3.5, rand(0.085, 0.13), i % 3 ? cor : esc, rand(2.6, 4.6), y, rand(3, 6.5) * Math.min(1, w), 0.22); }
  for (let i = 0; i < n(18); i++) caco(b[0] + rand(0, w), b[1] + rand(0, h), b[2] + rand(0, p), d[0] * rand(0, 4) + rand(-2.4, 2.4), rand(1, 5), d[1] * rand(0, 4) + rand(-2.4, 2.4), rand(0.02, 0.05), i % 2 ? cor : 0xe6c795, rand(0.8, 1.7), y, rand(1, 3), 0.4);
  for (let i = 0; i < n(12); i++) dust.spawn(b[0] + rand(0, w), b[1] + rand(0, h), b[2] + rand(0, p), d[0] + rand(-1, 1), rand(0.2, 1.2), d[1] + rand(-1, 1), rand(0.7, 1.4), 0.2, rand(0.7, 1.2), 0.86, 0.72, 0.53, 0.42, -0.1, 2.4);
}
export function respingo(p, k) {   // coluna de água e gotas
  for (let i = 0; i < n(9 * k); i++) dust.spawn(p[0], p[1] + 0.03, p[2], rand(-0.35, 0.35) * k, rand(1.2, 3.6) * k, rand(-0.35, 0.35) * k, rand(0.3, 0.55), 0.05 * k, rand(0.12, 0.24) * k, 0.86, 0.95, 0.97, 0.7, 7, 0.6);
  for (let i = 0; i < n(8 * k); i++) caco(p[0], p[1] + 0.03, p[2], rand(-1.3, 1.3) * k, rand(1.4, 3.4) * k, rand(-1.3, 1.3) * k, rand(0.012, 0.028) * k, 0xd9f1f5, rand(0.35, 0.6));
}
export function pingo(p, nrm, f) { dust.spawn(p[0], p[1], p[2], nrm[0] * f + rand(-0.1, 0.1), rand(-0.08, 0.1), nrm[2] * f + rand(-0.1, 0.1), 0.42, 0.045, 0.075, 0.70, 0.88, 0.93, 0.85, 9.5, 0.1); if (Math.random() < 0.12) caco(p[0], p[1], p[2], nrm[0] * f + rand(-0.2, 0.2), 0.1, nrm[2] * f + rand(-0.2, 0.2), 0.016, 0xc6e6ee, 0.6, pisoSob([p[0] + nrm[0] * 0.12, p[1], p[2] + nrm[2] * 0.12]) + 0.01); }
// acerto no corpo: estalo claro e cacos coral, sem sangue (nítido e fácil de ler de longe)
export function blood(p, d = null) {
  const dx = d ? d[0] * 2.2 : 0, dz = d ? d[2] * 2.2 : 0;
  glow.spawn(p[0], p[1], p[2], 0, 0, 0, 0.09, 0.42, 0.14, 1, 0.95, 0.85, 0.95);
  for (let i = 0; i < n(7); i++) caco(p[0], p[1], p[2], dx + rand(-1.9, 1.9), rand(0.3, 3), dz + rand(-1.9, 1.9), rand(0.02, 0.048), i % 3 ? 0xff5a4d : 0xfff2e2, rand(0.3, 0.55));
}
// eliminação: anel que abre e confete nas cores do lado
export function abate(p, meu) {
  glow.spawn(p[0], p[1], p[2], 0, 0, 0, 0.16, 0.5, meu ? 2.1 : 1.2, 1, 0.62, 0.42, meu ? 0.75 : 0.45);
  for (let i = 0; i < n(meu ? 34 : 14); i++) {
    const a = rand(0, 6.28), v = rand(1.2, 4.6);
    caco(p[0], p[1], p[2], Math.cos(a) * v, rand(1.5, 5.5), Math.sin(a) * v, rand(0.03, 0.075), [0xff5a4d, 0xffb52e, 0xfff2e2][i % 3], rand(0.6, 1.2));
  }
}

// ---------- Finalizadores das coleções (nível 4): cada uma mata do seu jeito.
// Pool fixo de anéis de choque e colunas de luz (aditivos, sem luz nova na cena) + as partículas de sempre: custo de um abate comum.
const ondaMat = () => new THREE.ShaderMaterial({
  uniforms: { cor: { value: new THREE.Color() }, k: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform vec3 cor; uniform float k; varying vec2 vUv;
    void main(){ float a = (1.0 - k) * (1.0 - k); float b = smoothstep(0.0, 0.35, vUv.y) * (1.0 - smoothstep(0.6, 1.0, vUv.y));
      gl_FragColor = vec4(cor * (1.6 + 2.0 * (1.0 - k)), min(1.0, a * (0.45 + 1.4 * b))); }`,
});
const ondaGeo = new THREE.RingGeometry(0.75, 1, 48, 1), colunaGeo = new THREE.CylinderGeometry(0.42, 0.6, 1, 24, 1, true).translate(0, 0.5, 0);
{ const uv = ondaGeo.attributes.uv, p = ondaGeo.attributes.position; for (let i = 0; i < uv.count; i++) uv.setY(i, (Math.hypot(p.getX(i), p.getY(i)) - 0.75) / 0.25); }   // v: de dentro para fora do anel
const ondas = Array.from({ length: 8 }, (_, i) => { const col = i >= 5, m = new THREE.Mesh(col ? colunaGeo : ondaGeo, ondaMat()); m.visible = false; m.frustumCulled = false; m.renderOrder = 6; if (!col) m.rotation.x = -Math.PI / 2; scene.add(m); return { m, t: 0, dur: 1, r0: 0, r1: 1, col }; });
function onda(p, cor, r1, dur, coluna = false, atraso = 0) {
  const o = ondas.filter(x => x.col === coluna).sort((a, b) => (a.m.visible - b.m.visible) || (b.t / b.dur - a.t / a.dur))[0];
  o.m.position.set(p[0], p[1], p[2]); o.m.material.uniforms.cor.value.set(cor); o.t = -atraso; o.dur = dur; o.r1 = r1; o.m.visible = true; o.m.scale.setScalar(0.01);
}
function updateOndas(dt) {
  for (const o of ondas) {
    if (!o.m.visible) continue;
    o.t += dt; if (o.t < 0) { o.m.scale.setScalar(0.001); continue; }
    const k = Math.min(1, o.t / o.dur), e = 1 - Math.pow(1 - k, 3);
    if (o.col) o.m.scale.set(0.4 + 0.8 * e, o.r1 * Math.min(1, k * 4), 0.4 + 0.8 * e); else o.m.scale.setScalar(Math.max(0.01, o.r1 * e));
    o.m.material.uniforms.k.value = k; if (k >= 1) o.m.visible = false;
  }
}
const rgbDe = c => { _cor.set(c); return [_cor.r, _cor.g, _cor.b]; };
export function finalizador(p, estilo, cols, meu) {
  const [a, b, c] = cols, chao = [p[0], p[1] - 1.05, p[2]], m = meu ? 1 : 0.6, q = k => n(k * m);
  const brilho = (x, y, z, vx, vy, vz, vida, s0, s1, cor, al = 1, grav = 0, drag = 0) => { const [r, g, bb] = rgbDe(cor); glow.spawn(x, y, z, vx, vy, vz, vida, s0 * 2, s1 * 2, r, g, bb, al, grav, drag); };
  glow.spawn(p[0], p[1], p[2], 0, 0, 0, 0.3, 0.8, meu ? 4.2 : 2.6, ...rgbDe(b), 1); glow.spawn(p[0], p[1], p[2], 0, 0, 0, 0.18, 0.4, meu ? 2 : 1.3, 1, 1, 1, 0.9);   // clarão no corpo
  if (estilo === 'marajo') {   // espiral de cacos dourados que sobe girando, e dois anéis
    for (let i = 0; i < q(46); i++) { const t = i / 46, ang = t * 14, r = 0.35 + t * 0.5; brilho(p[0] + Math.cos(ang) * r, p[1] - 0.8 + t * 1.6, p[2] + Math.sin(ang) * r, -Math.sin(ang) * 2.2, 1.6 + t * 1.5, Math.cos(ang) * 2.2, rand(0.7, 1.1), 0.12, 0.02, i % 3 ? b : c, 1, -1, 1.2); }
    for (let i = 0; i < q(14); i++) { const ang = rand(0, 6.28); caco(p[0], p[1], p[2], Math.cos(ang) * rand(1, 3), rand(2, 5), Math.sin(ang) * rand(1, 3), rand(0.03, 0.06), i % 2 ? a : b, rand(0.8, 1.3)); }
    onda(chao, b, 2.6, 0.55); onda(chao, c, 1.8, 0.7, false, 0.15);
  } else if (estilo === 'obsidiana') {   // erupção: coluna de fogo, pedras pretas e brasas caindo
    onda(chao, b, 1.6, 0.9, true); onda(chao, c, 3.2, 0.6);
    for (let i = 0; i < q(60); i++) { const ang = rand(0, 6.28), v = rand(0.3, 2.2); brilho(p[0] + Math.cos(ang) * 0.2, chao[1] + rand(0, 0.6), p[2] + Math.sin(ang) * 0.2, Math.cos(ang) * v, rand(3, 8), Math.sin(ang) * v, rand(0.6, 1.3), rand(0.08, 0.16), 0.02, i % 4 ? b : c, 1, 7, 0.8); }
    for (let i = 0; i < q(16); i++) { const ang = rand(0, 6.28), v = rand(1.5, 4); caco(p[0], chao[1] + 0.3, p[2], Math.cos(ang) * v, rand(3, 7), Math.sin(ang) * v, rand(0.05, 0.11), i % 3 ? a : b, rand(1, 1.6), chao[1]); }
    flashLight(p, meu ? 9 : 5, 0.25, 9, b);
  } else if (estilo === 'bloco') {   // trio elétrico: três anéis de néon em cores trocadas e chuva de serpentina
    onda(chao, b, 2.2, 0.45); onda(chao, c, 3, 0.55, false, 0.1); onda([p[0], p[1], p[2]], b, 2.4, 0.5, false, 0.2);
    for (let i = 0; i < q(70); i++) { const ang = rand(0, 6.28), v = rand(2, 5.5); brilho(p[0], p[1], p[2], Math.cos(ang) * v, rand(1, 6), Math.sin(ang) * v, rand(0.7, 1.4), rand(0.06, 0.12), 0.05, [b, c, 0xffffff][i % 3], 1, 6, 1.6); }
  } else if (estilo === 'abissal') {   // implosão: o brilho é puxado para dentro e estoura em bolhas que sobem
    for (let i = 0; i < q(54); i++) { const ang = rand(0, 6.28), el = rand(-0.8, 0.9), r = rand(1.4, 2.2), x = Math.cos(ang) * r, z = Math.sin(ang) * r, y = el * r * 0.6; brilho(p[0] + x, p[1] + y, p[2] + z, -x * 2.4, -y * 2.4, -z * 2.4, 0.42, 0.05, 0.16, i % 2 ? b : c, 1, 0, 0); }
    for (let i = 0; i < q(30); i++) brilho(p[0] + rand(-0.4, 0.4), p[1] + rand(-0.6, 0.4), p[2] + rand(-0.4, 0.4), rand(-0.3, 0.3), rand(0.8, 2.2), rand(-0.3, 0.3), rand(1, 1.8), 0.02, 0.14, c, 0.8, -0.6, 0.6);
    onda(p, b, 2.8, 0.7, false, 0.38); onda(chao, c, 1.2, 1.1, true, 0.38);
  } else {   // relíquia: chuva de moedas de ouro e coluna de luz
    onda(chao, b, 2.6, 1.2, true); onda(chao, c, 2.4, 0.6);
    for (let i = 0; i < q(26); i++) { const ang = rand(0, 6.28), v = rand(1, 3.4); caco(p[0], p[1] + 0.2, p[2], Math.cos(ang) * v, rand(4, 8), Math.sin(ang) * v, rand(0.06, 0.09), i % 3 ? b : c, rand(1.3, 2), chao[1]); }
    for (let i = 0; i < q(40); i++) brilho(p[0] + rand(-0.5, 0.5), chao[1] + rand(0, 2.4), p[2] + rand(-0.5, 0.5), 0, rand(0.4, 1.6), 0, rand(0.6, 1.2), 0.03, 0.1, i % 2 ? c : b, 0.9, 0, 0.5);
  }
}

// ---------- Tracers (cilindros aditivos que viajam rápido)
// A grossura acompanha a distância: no mínimo ~1 px de longe, no máximo ~2 px de perto, e some a menos de 1,5 m da câmera.
// Sem isso, um tiro que passa rente ao rosto vira uma barra branca de ponta a ponta da tela.
const tracoPerto = sh => {
  sh.vertexShader = 'varying vec3 vOlho;\n' + sh.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position;
    float dOlho = length((modelViewMatrix * vec4(0.0, 0.0, position.z, 1.0)).xyz);
    transformed.xy *= clamp(0.0095, dOlho * 0.0008, dOlho * 0.0015) / 0.0095;
    vOlho = (modelViewMatrix * vec4(transformed, 1.0)).xyz;`);
  sh.fragmentShader = 'varying vec3 vOlho;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= smoothstep(1.5, 6.0, length(vOlho));');
};
const tracerGeo = new THREE.CylinderGeometry(0.0095, 0.003, 1, 6, 6, true).rotateX(Math.PI / 2);
const tracers = [];
for (let i = 0; i < 40; i++) {
  const m = new THREE.Mesh(tracerGeo, new THREE.MeshBasicMaterial({ color: 0xffd08a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  m.material.onBeforeCompile = tracoPerto; m.visible = false; m.frustumCulled = false; scene.add(m);
  tracers.push({ m, a: new THREE.Vector3(), d: new THREE.Vector3(), len: 0, t: 0 });
}
let tracerNext = 0;
export function tracer(a, b, color = 0xffd08a) {
  const tr = tracers[tracerNext]; tracerNext = (tracerNext + 1) % tracers.length;
  tr.a.copy(a); tr.d.copy(b).sub(a); tr.len = tr.d.length(); tr.d.divideScalar(tr.len || 1); tr.t = 0;
  tr.m.material.color.set(color); tr.m.visible = true; furaFumo([a.x, a.y, a.z], [b.x, b.y, b.z]);
}
function updateTracers(dt) {
  for (const tr of tracers) {
    if (!tr.m.visible) continue;
    tr.t += dt;
    const vai = tr.t * 480, head = Math.min(tr.len, vai), tail = Math.max(0, vai - 6);
    if (tail >= tr.len - 0.01) { tr.m.visible = false; continue; }
    tr.m.position.copy(tr.a).addScaledVector(tr.d, (head + tail) / 2);
    tr.m.lookAt(_p.copy(tr.m.position).add(tr.d));
    tr.m.scale.set(1, 1, Math.max(0.01, head - tail));
  }
}

// ---------- Clarões (luzes fixas no pool: o número de luzes não muda, evitando recompilar shaders)
const lights = [];
for (let i = 0; i < 2; i++) { const l = new THREE.PointLight(0xffc27a, 0, 10, 2); scene.add(l); lights.push({ l, t: 0, peak: 0 }); }
let lightNext = 0;
export function flashLight(p, intensity = 6, dur = 0.06, dist = 10, color = 0xffc27a) {
  const L = lights[lightNext]; lightNext = (lightNext + 1) % lights.length;
  L.l.position.copy(p); L.l.color.set(color); L.l.distance = dist; L.peak = intensity; L.t = dur; L.dur = dur;
}
function updateLights(dt) {
  for (const L of lights) { if (L.t > 0) { L.t -= dt; L.l.intensity = L.peak * Math.max(0, L.t / L.dur); } else L.l.intensity = 0; }
}

// clarão no cano dos outros jogadores e fumacinha que fica na boca do cano
const claroes = Array.from({ length: 6 }, () => { const c = new Clarao(0.42); scene.add(c); return c; }); let claraoNext = 0; const _alvoC = new THREE.Vector3();
export function claraoTiro(p, d, arma, cor, abafado) { const c = claroes[claraoNext]; claraoNext = (claraoNext + 1) % claroes.length; c.position.copy(p); c.lookAt(_alvoC.set(p.x - d[0], p.y - d[1], p.z - d[2])); c.acende(arma, cor, abafado); fumacaCano(p, d, 1); }
export function fumacaCano(p, d, q = 1) { dust.spawn(p.x + d[0] * 0.08, p.y + d[1] * 0.08, p.z + d[2] * 0.08, d[0] * rand(0.6, 1.6), d[1] + rand(0.15, 0.4), d[2] * rand(0.6, 1.6), rand(0.35, 0.7), 0.03, rand(0.18, 0.34), 0.78, 0.76, 0.76, 0.16 * q, -0.35, 3); }

// ---------- Cápsulas ejetadas
const shellGeo = new THREE.CylinderGeometry(0.0062, 0.0072, 0.032, 8);
const shellMat = new THREE.MeshStandardMaterial({ color: 0xffc04a, metalness: 0.35, roughness: 0.35 });
const shells = [];
for (let i = 0; i < 24; i++) { const m = new THREE.Mesh(shellGeo, shellMat); m.visible = false; scene.add(m); shells.push({ m, v: new THREE.Vector3(), w: new THREE.Vector3(), t: 0, floor: 0 }); }
let shellNext = 0;
export function ejectShell(pos, right, up, floorY, shotgun) {
  const s = shells[shellNext]; shellNext = (shellNext + 1) % shells.length;
  s.m.position.copy(pos); s.m.visible = true; s.t = 1.6; s.floor = floorY;
  s.m.scale.setScalar(shotgun ? 0.95 : 0.42);
  s.v.copy(right).multiplyScalar(rand(1.8, 2.8)).addScaledVector(up, rand(1.5, 2.5));
  s.w.set(rand(-20, 20), rand(-20, 20), rand(-20, 20));
}
function updateShells(dt) {
  for (const s of shells) {
    if (!s.m.visible) continue;
    s.t -= dt;
    if (s.t <= 0) { s.m.visible = false; continue; }
    s.v.y -= 20 * dt;
    s.m.position.addScaledVector(s.v, dt);
    s.m.rotation.x += s.w.x * dt; s.m.rotation.z += s.w.z * dt;
    if (s.m.position.y < s.floor + 0.01) { s.m.position.y = s.floor + 0.01; s.v.y *= -0.3; s.v.x *= 0.5; s.v.z *= 0.5; s.w.multiplyScalar(0.5); }
  }
}

// ---------- Explosões
export function explosion(p, big = false) {
  const k = big ? 1.4 : 1;
  flashLight(new THREE.Vector3(p[0], p[1] + 1, p[2]), 60 * k, 0.25, 22 * k, 0xffa040);
  for (let i = 0; i < n(40 * k); i++) {
    const a = rand(0, 6.28), e = rand(0.1, 1.4), sp = rand(4, 14) * k;
    glow.spawn(p[0], p[1] + 0.3, p[2], Math.cos(a) * Math.cos(e) * sp, Math.sin(e) * sp, Math.sin(a) * Math.cos(e) * sp, rand(0.15, 0.45), 0.5 * k, 0.1, 1, rand(0.45, 0.75), 0.2, 1, 6, 3);
  }
  for (let i = 0; i < n((efeitos().fumo ? 14 : 30) * k); i++) {
    const a = rand(0, 6.28), sp = rand(1, 5) * k;
    dust.spawn(p[0] + rand(-0.5, 0.5), p[1] + rand(0, 1), p[2] + rand(-0.5, 0.5), Math.cos(a) * sp, rand(1, 5) * k, Math.sin(a) * sp,
               rand(1.5, 3.2), 0.8 * k, rand(2.5, 4.5) * k, ...(i % 3 ? [0.86, 0.78, 0.7] : [0.5, 0.46, 0.46]), 0.8, -0.6, 1.6);
  }
  const chao = pisoSob(p); for (let i = 0; i < n(46 * k); i++) { const a = rand(0, 6.28), e = rand(0.15, 1.3), v = rand(5, 17) * k; fagulha(p[0], p[1] + 0.2, p[2], Math.cos(a) * Math.cos(e) * v, Math.sin(e) * v, Math.sin(a) * Math.cos(e) * v, rand(0.4, 1.1), chao); }
  if (efeitos().fumo) soltaFumo(p, 2.3 * k, 2.4, 1); marcas.fuligem(p, 2.1 * k); onda([p[0], Math.max(p[1], chao) + 0.08, p[2]], 0xffb070, 5.5 * k, 0.32);
  for (let i = 0; i < n(16); i++)
    caco(p[0], p[1] + 0.2, p[2], rand(-8, 8), rand(4, 11), rand(-8, 8), rand(0.06, 0.15), i % 2 ? 0xb98a58 : 0x6d7480, rand(0.8, 1.6), p[1]);
}

// ---------- Fumaça (sprites grandes e macios)
const smokeTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  for (let i = 0; i < 18; i++) {
    const x = 64 + rand(-25, 25), y = 64 + rand(-25, 25), r = rand(25, 45);
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    grd.addColorStop(0, 'rgba(255,255,255,0.22)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  }
  return new THREE.CanvasTexture(c);
})();
const smokes = [];
export function smokeCloud(p, radius, dur) {
  if (efeitos().fumo) return soltaFumo(p, radius, dur);
  const group = [];
  const count = Math.round(14 + 14 * Q);
  for (let i = 0; i < count; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, color: 0xb9bcbf, transparent: true, depthWrite: false, opacity: 0, fog: true }));
    const a = rand(0, 6.28), r = Math.sqrt(Math.random()) * radius * 0.75;
    s.userData = { x: p[0] + Math.cos(a) * r, y: p[1] + rand(0.3, radius * 0.55), z: p[2] + Math.sin(a) * r, size: rand(3.5, 6), rot: rand(-0.2, 0.2) };
    s.position.set(p[0], p[1] + 0.3, p[2]);
    s.material.rotation = rand(0, 6.28);
    scene.add(s); group.push(s);
  }
  smokes.push({ group, t: 0, dur });
}
function updateSmokes(dt) {
  for (let i = smokes.length - 1; i >= 0; i--) {
    const sm = smokes[i];
    sm.t += dt;
    const grow = Math.min(1, sm.t / 2.2), fade = Math.min(1, Math.max(0, (sm.dur - sm.t) / 3));
    for (const s of sm.group) {
      const u = s.userData;
      s.position.x += (u.x - s.position.x) * Math.min(1, dt * 1.8);
      s.position.y += (u.y - s.position.y) * Math.min(1, dt * 1.8);
      s.position.z += (u.z - s.position.z) * Math.min(1, dt * 1.8);
      const sz = u.size * (0.3 + 0.7 * grow);
      s.scale.set(sz, sz, 1);
      s.material.rotation += u.rot * dt;
      s.material.opacity = 0.95 * grow * fade;
    }
    if (sm.t >= sm.dur) { for (const s of sm.group) { scene.remove(s); s.material.dispose(); } smokes.splice(i, 1); }
  }
}

// ---------- Granadas em voo (simulação igual à do servidor)
const nadeGeo = k => geoGranada('corpo', k === 1 ? 1 : 0);
const nadeMats = [matGranada, matGranada];
const nades = new Map();
export function nadeThrown(m) {
  const mesh = new THREE.Mesh(nadeGeo(m.k), matGranada); mesh.castShadow = true; mesh.scale.setScalar(1.75);
  scene.add(mesh);
  nades.set(m.id, { mesh, k: m.k, g: { x: m.o[0], y: m.o[1], z: m.o[2], vx: m.v[0], vy: m.v[1], vz: m.v[2] }, by: m.by, t: 0, fuse: m.f });
}
export function nadeGone(id) { const n = nades.get(id); if (n) { scene.remove(n.mesh); nades.delete(id); } }
export function liveNades() { return nades; }
function updateNades(dt) {
  for (const nd of nades.values()) {
    nd.t += dt;
    for (let s = 0; s < 4; s++) stepGrenade(nd.g, dt / 4);
    nd.mesh.position.set(nd.g.x, nd.g.y, nd.g.z);
    nd.mesh.rotation.x += dt * 8;
    if (nd.t > nd.fuse + 1) nadeGone([...nades.entries()].find(([, v]) => v === nd)?.[0]);
  }
}
// Desenha uma vez, num quadro que ninguém vê, tudo o que nasce invisível (traçante, cápsula, granadas, fumaça, marca e
// "extra"): sem isto a placa de vídeo só compila os shaders no primeiro tiro e o jogo trava por ~0,2 s.
export function warmup(draw, extra = []) {
  const at = camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(3).add(camera.position);
  const temp = [...nadeMats.map((m, k) => new THREE.Mesh(nadeGeo(k), m)),
                new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, transparent: true, depthWrite: false, opacity: 0, fog: true }))];
  for (const o of temp) { o.position.copy(at); scene.add(o); }
  soltaFumo([at.x, at.y, at.z], 1, 9); furaFumo([at.x, at.y, at.z - 3], [at.x, at.y, at.z + 3]);
  const objs = [tracers[0].m, shells[0].m, cacoMesh, fagulhas, ondas[0].m, claroes[0], ...temp, ...extra].map(o => [o, o.visible, o.frustumCulled]);
  for (const [o] of objs) { o.visible = true; o.frustumCulled = false; }
  fagulhas.geometry.instanceCount = 1; const nc = cacoMesh.count; cacoMesh.count = 1;
  draw(); cacoMesh.count = nc; fagulhas.geometry.instanceCount = 0; limpaFumo();
  for (const [o, visible, culled] of objs) { o.visible = visible; o.frustumCulled = culled; }
  for (const o of temp) scene.remove(o);
  temp[temp.length - 1].material.dispose();
}
// fumaça saindo da granada de fumaça antes de estourar / rastro da frag
export function update(dt) {
  if (scene.userData.camera0) dt = scene.userData.camera0(dt);   // testes: câmera lenta para fotografar
  dust.update(dt); glow.update(dt); passaFagulhas(dt); for (const c of claroes) c.passo(dt);
  updateTracers(dt); updateOndas(dt); updateCacos(dt); updateLights(dt); updateShells(dt); updateSmokes(dt); updateNades(dt);
}
