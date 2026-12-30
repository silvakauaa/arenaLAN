// Vida no ar: folhas e papéis levados pelo vento, pombos no chão que levantam voo com tiro ou com o jogador perto, e aves ao longe.
// Uma chamada de desenho para as folhas e uma para todas as aves; o movimento é calculado na placa de vídeo.
import * as THREE from 'three';
import { WORLD, free } from '../shared/map.js';
import { sorteio } from './skins.js';
import { GI } from './luzgi.js';

const BANDOS = 5, VOO = 7;   // segundos até sumir no céu
const FIM = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
function folhas(U, r, total) {
  const g = new THREE.InstancedBufferGeometry(), a = new Float32Array(total * 4), c = new Float32Array(total * 3), k = new THREE.Color(), cores = [0x7fa04a, 0xa9b24e, 0xd9a13c, 0xc9743a, 0x94863e];
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -1, 0.42, 0.10, 0, -0.42, 0.10, 0, 0, 0, 1], 3)); g.setIndex([0, 2, 1, 1, 2, 3]); g.instanceCount = total;
  for (let i = 0; i < total; i++) { const papel = i % 11 === 10; a.set([r(), r(), r(), papel ? 1 : 0], i * 4); k.set(papel ? 0xf4efe2 : cores[r() * cores.length | 0]); c.set([k.r, k.g, k.b], i * 3); }
  g.setAttribute('sorte', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('cor', new THREE.InstancedBufferAttribute(c, 3));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { tempo: U.tempo, sol: { value: U.sol }, ...GI },
    vertexShader: `precision highp sampler3D; uniform sampler3D giTex; uniform vec3 giMin, giInv, sol; uniform float giOn, tempo; attribute vec4 sorte; attribute vec3 cor; varying vec3 vC;
      void main(){ const vec3 C = vec3(30.0, 8.0, 30.0); float s = sorte.x * 6.283, papel = sorte.w;
        vec3 p = sorte.xyz * C; p.xz += vec2(0.9, 0.45) * tempo * (0.7 + sorte.y * 0.6) + vec2(sin(tempo * 0.8 + s), cos(tempo * 0.63 + s * 1.7)) * 0.7; p.y -= tempo * (0.42 + sorte.z * 0.35); p.y += sin(tempo * 1.9 + s * 3.0) * 0.16;
        p.xz = cameraPosition.xz + (fract((p.xz - cameraPosition.xz) / C.xz) - 0.5) * C.xz; p.y = fract(p.y / C.y) * C.y;
        if (papel > 0.5) p.y = 0.04 + pow(abs(sin(tempo * 0.35 + s)), 6.0) * 1.1;   // papel: rola no chão e às vezes a rajada levanta
        vec4 l = giOn > 0.5 ? textureLod(giTex, (p - giMin) * giInv, 0.0) : vec4(0.0, 0.0, 0.0, 1.0); vec3 v = p - cameraPosition; float d = length(v);
        float tam = (papel > 0.5 ? 0.095 : 0.034 + sorte.y * 0.022) * smoothstep(0.35, 0.55, l.a) * smoothstep(15.0, 11.0, d) * smoothstep(0.5, 1.2, d);   // embaixo de telhado não voa folha
        float a = tempo * (1.4 + sorte.z * 1.8) + s, b = tempo * (0.9 + sorte.x) + s; if (papel > 0.5) { a = sin(tempo * 1.3 + s) * 0.5 * min(p.y * 3.0, 1.0); }
        vec3 q = position * vec3(1.0, 1.0, papel > 0.5 ? 0.72 : 1.0); if (papel > 0.5) q.x *= 2.0; q.yz = mat2(cos(a), sin(a), -sin(a), cos(a)) * q.yz; q.xz = mat2(cos(b), sin(b), -sin(b), cos(b)) * q.xz;
        vec3 n = vec3(0.0, cos(a), sin(a)); n.xz = mat2(cos(b), sin(b), -sin(b), cos(b)) * n.xz; vC = cor * (vec3(0.50, 0.50, 0.55) + vec3(1.0, 0.86, 0.66) * (0.35 + 0.75 * abs(dot(n, sol))) * smoothstep(0.45, 0.9, l.a) + l.rgb * l.rgb);
        gl_Position = projectionMatrix * viewMatrix * vec4(p + q * tam, 1.0); }`,
    fragmentShader: `varying vec3 vC; void main(){ gl_FragColor = vec4(vC, 1.0); ${FIM} }` }));
  m.frustumCulled = false; return m;
}
function ave() {   // corpo em anéis, do rabo ao bico, asas de dois panos e pés. asa: quanto o vértice bate; parte: 0 corpo, 1 cabeça, 2 pena escura, 3 pescoço, 4 pés, 5 bico
  const p = [], w = [], k = [], tri = (a, b, c, t = 0) => { for (const v of [a, b, c]) { p.push(v[0], v[1], v[2]); w.push(v[3] || 0); k.push(v[4] ?? t); } };
  const aneis = [[0.21, 0.018, 0.034, 0.004, 2], [0.12, 0.022, 0.030, 0.020, 2], [0.04, 0.026, 0.052, 0.042, 0], [-0.04, 0.034, 0.056, 0.050, 0], [-0.10, 0.062, 0.038, 0.040, 3], [-0.122, 0.105, 0.021, 0.024, 3], [-0.142, 0.128, 0.022, 0.022, 1], [-0.166, 0.124, 0.006, 0.006, 5], [-0.186, 0.118, 0.001, 0.001, 5]], S = 7;
  const pt = (q, i) => { const a = i / S * 6.2832; return [Math.cos(a) * q[2], q[1] + Math.sin(a) * q[3], q[0], 0, q[4]]; };
  for (let i = 0; i + 1 < aneis.length; i++) for (let j = 0; j < S; j++) { const a = pt(aneis[i], j), b = pt(aneis[i], j + 1), c = pt(aneis[i + 1], j), d = pt(aneis[i + 1], j + 1); tri(a, b, c); tri(b, d, c); }
  for (const s of [-1, 1]) {
    const r0 = [s * 0.045, 0.055, -0.065, 0.02], r1 = [s * 0.045, 0.045, 0.075, 0.02], m0 = [s * 0.16, 0.055, -0.085, 0.5], m1 = [s * 0.16, 0.045, 0.065, 0.5], pt = [s * 0.31, 0.05, 0.045, 1]; tri(r0, m0, r1, 0); tri(r1, m0, m1, 2); tri(m0, pt, m1, 2);
    tri([s * 0.018, 0, -0.01], [s * 0.026, 0, -0.01], [s * 0.022, -0.058, -0.016], 4); tri([s * 0.010, -0.056, -0.04], [s * 0.034, -0.056, -0.04], [s * 0.022, -0.056, 0.004], 4);
  }
  return { p, w, k };
}
function aves(U, r) {
  const { p, w, k } = ave(), g = new THREE.InstancedBufferGeometry(), pousos = [], cand = WORLD.waypoints.filter(q => q.length === 2 || q[1] < 0.1).map(q => (q.length === 2 ? q : [q[0], q[2]]));
  for (let t = 0; t < 400 && pousos.length < BANDOS && cand.length; t++) { const c = cand[r() * cand.length | 0], x = c[0] + (r() - 0.5) * 5, z = c[1] + (r() - 0.5) * 5; if (Math.abs(x) < WORLD.half - 3 && Math.abs(z) < WORLD.half - 3 && free(x, 0.01, z, 7) && pousos.every(q => Math.hypot(q.x - x, q.z - z) > 15)) pousos.push({ x, z, k: 0, volta: 0, est: 0 }); }
  const inst = [], cor = [], c = new THREE.Color();
  pousos.forEach((b, i) => { for (let j = 0, n = 4 + (r() * 3 | 0); j < n; j++) { const a = r() * 6.283, d = 0.3 + r() * 1.3, x = Math.cos(a) * d, z = Math.sin(a) * d; if (!free(b.x + x, 0.01, b.z + z, 1)) continue; inst.push(x, z, r(), i); c.set([0x8d949c, 0x6f7780, 0xb9b4ab, 0x5e646c][r() * 4 | 0]); cor.push(c.r, c.g, c.b); } });
  for (let j = 0; j < 12; j++) { inst.push(j / 12 + r() * 0.05, r(), r(), -1); c.set(j % 3 ? 0xf1f0ea : 0x3a3a40); cor.push(c.r, c.g, c.b); }   // gaivotas e urubus em círculo, no alto
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('asa', new THREE.Float32BufferAttribute(w, 1)); g.setAttribute('parte', new THREE.Float32BufferAttribute(k, 1));
  g.setAttribute('inst', new THREE.InstancedBufferAttribute(new Float32Array(inst), 4)); g.setAttribute('cor', new THREE.InstancedBufferAttribute(new Float32Array(cor), 3)); g.instanceCount = inst.length / 4;
  const bando = { value: Array.from({ length: BANDOS }, () => new THREE.Vector4()) }, half = WORLD.half;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { tempo: U.tempo, sol: { value: U.sol }, bando },
    vertexShader: `uniform float tempo; uniform vec3 sol; uniform vec4 bando[${BANDOS}]; attribute vec4 inst; attribute float asa, parte; bool eh(float n){ return abs(parte - n) < 0.5; } attribute vec3 cor; varying vec3 vC;
      void main(){ vec3 q = position, o; float ry, bate, abre = 1.0, e = 1.25, s = inst.z * 6.283, incl = 0.0;
        if (inst.w < -0.5) { float R = 26.0 + inst.y * 34.0, w = (0.055 + inst.z * 0.05), a = inst.x * 6.283 + tempo * w * 2.0; o = vec3(cos(a) * R, 24.0 + inst.y * 16.0 + sin(tempo * 0.3 + s) * 2.0, sin(a) * R); ry = -a + 3.1416; incl = 0.35; e = 5.0; float pl = smoothstep(0.1, 0.6, sin(tempo * 0.5 + s)); bate = sin(tempo * 7.0 + s) * 0.55 * pl + 0.12; }
        else { vec4 b = bando[int(inst.w + 0.5)]; float t = max(b.z - inst.z * 0.45, 0.0), a0 = s * 3.0 + floor(tempo * 0.21 + inst.z * 9.0) * 1.9, voa = smoothstep(0.0, 0.12, t), dir = b.w + (inst.z - 0.5) * 1.5;
          o = vec3(b.x + inst.x, 0.072, b.y + inst.y); o += vec3(-sin(dir), 0.0, -cos(dir)) * (t * 2.6 + t * t * 0.42) + vec3(0.0, t * 2.3 + t * t * 0.22, 0.0) + vec3(sin(t * 2.0 + s), 0.0, cos(t * 1.7 + s)) * 0.35 * voa;
          ry = mix(a0, dir, voa); bate = sin(tempo * 34.0 + s * 5.0) * 1.05; abre = voa; incl = 0.0; e = 1.25 * smoothstep(${VOO.toFixed(1)}, ${(VOO - 0.8).toFixed(1)}, t);
          if (t <= 0.0) { float c = max(0.0, sin(tempo * 3.1 + s * 7.0)) * step(0.35, sin(tempo * 0.7 + s * 2.0)); if (position.z < -0.09 && asa == 0.0 && !eh(4.0)) { q.y -= c * 0.10 * smoothstep(-0.09, -0.13, position.z); q.z -= c * 0.03; } } }
        if (asa > 0.0) { q.x = mix(sign(q.x) * (0.054 - asa * 0.030), q.x, abre); q.y = mix(0.058 - asa * 0.030, q.y, abre); q.z += (1.0 - abre) * asa * 0.12; } if (eh(4.0)) q *= 1.0 - abre * step(0.0, inst.w); if (eh(4.0) && inst.w < 0.0) q *= 0.0; q.y += asa * asa * 0.30 * bate * abre + (asa > 0.0 ? asa * 0.05 * bate * abre : 0.0); q.xy = mat2(cos(incl), sin(incl), -sin(incl), cos(incl)) * q.xy;
        q.xz = mat2(cos(ry), -sin(ry), sin(ry), cos(ry)) * q.xz; vC = (eh(4.0) ? vec3(0.62, 0.22, 0.18) : eh(5.0) ? vec3(0.20, 0.18, 0.17) : eh(3.0) && inst.w > -0.5 ? mix(cor, vec3(0.16, 0.36, 0.30), 0.7) : cor * (eh(2.0) ? 0.55 : eh(1.0) ? 0.75 : 1.0)) * (vec3(0.52, 0.54, 0.60) + vec3(0.62, 0.54, 0.42) * (0.55 + 0.45 * clamp((position.y - 0.03) * 22.0, -1.0, 1.0)));
        gl_Position = projectionMatrix * viewMatrix * vec4(o + q * e, 1.0); }`,
    fragmentShader: `varying vec3 vC; void main(){ gl_FragColor = vec4(vC, 1.0); ${FIM} }` }));
  m.frustumCulled = false;
  const poe = (b, i) => bando.value[i].set(b.x, b.z, b.k, b.dir || 0); pousos.forEach(poe);
  // est: 0 pousado, 1 voando, 2 voltando. O susto vem só de tiro ou de quem joga aqui: bando não entrega a posição de inimigo escondido
  m.userData.passo = (dt, cam) => pousos.forEach((b, i) => {
    const d = Math.hypot(cam.x - b.x, cam.z - b.z); if (b.est === 0 && d < 4.2) espanta(b, cam.x, cam.z);
    if (b.est === 1) { b.k = Math.min(VOO + 0.5, b.k + dt); b.volta -= dt; if (b.volta < 0 && d > 14) { b.est = 2; b.dir += 2.4; } } else if (b.est === 2) { b.k = Math.max(0, b.k - dt * 0.9); if (!b.k) b.est = 0; }
    poe(b, i);
  });
  const espanta = (b, x, z) => { if (b.est === 1) return; if (b.est === 0) b.dir = Math.atan2(-(b.x - x), -(b.z - z)); b.est = 1; b.volta = 13 + Math.random() * 9; };
  m.userData.susto = (x, z, raio) => { for (const b of pousos) if (Math.hypot(b.x - x, b.z - z) < raio) espanta(b, x, z); };
  m.userData.pousos = pousos; return m;
}
let atual = null;
export function assusta(x, z, raio) { atual?.userData.susto(x, z, raio); }
export function montaAr(mundo, U, qual) {
  const r = sorteio('ar-' + mundo.id), f = folhas(U, r, { medio: 60, alto: 100, ultra: 150 }[qual] || 40), a = aves(U, r); atual = a;
  return { malhas: [f, a], passo: (dt, cam, on) => { f.visible = a.visible = on; if (on) a.userData.passo(dt, cam); }, aves: a };
}
