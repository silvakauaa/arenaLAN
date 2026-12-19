// Efeitos das skins: brasas, faíscas, pétalas, vaga-lumes, pixels e estrelas que saem do uniforme ou da arma.
// Custo baixo de propósito: uma chamada de desenho por cena e a placa de vídeo calcula o movimento (só enviamos dados quando uma partícula nasce).
// Regras do jogo limpo: vivem pouco e colados ao corpo (não denunciam por onde alguém passou), não atravessam parede,
// somem ao mirar e não existem no preset Baixo.
import * as THREE from 'three';
import { camera, renderer } from './world.js';
import { S } from './settings.js';
import { SKINS, CAMOS, WEAPONS } from '../shared/weapons.js';

// por tipo: [código, por segundo, vida (s), tamanho (m), sobe (m/s), espalha (m/s)]
const TIPO = { brasas: [0, 11, 0.8, 0.032, 0.42, 0.12], faiscas: [1, 7, 0.42, 0.075, 0.03, 0.03], petalas: [2, 6, 1.1, 0.06, -0.3, 0.16], vagalumes: [3, 5, 1.3, 0.05, 0.08, 0.14], pixels: [4, 10, 0.7, 0.034, 0.32, 0.05], estrelas: [5, 7, 0.9, 0.065, 0.06, 0.07] };
const N = 320, r = (a, b) => a + Math.random() * (b - a), agora = () => performance.now() / 1000 % 10000;
const u = { tempo: { value: 0 }, altura: { value: 1080 } };
let mat = null;
function material() {
  return (mat ||= new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, toneMapped: false,
    vertexShader: `attribute vec3 vel; attribute vec4 dados; attribute vec3 cor; uniform float tempo, altura; varying vec3 vCor; varying vec4 vD;
      void main(){
        float t = tempo - dados.x, k = t / dados.y, tp = dados.w, f = fract(dados.x * 7.31 + position.x * 13.7) * 6.283; vec3 p = position;
        if (k < 0.0 || k >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; return; }
        p += vel * t;
        if (tp < 0.5) p.xz += vec2(sin(t * 7.0 + f), cos(t * 6.0 + f)) * 0.03 * k;
        else if (tp > 1.5 && tp < 2.5) p.x += sin(t * 4.5 + f) * 0.06;
        else if (tp > 2.5 && tp < 3.5) p += vec3(sin(t * 2.6 + f), sin(t * 3.4 + f * 2.0), cos(t * 2.2 + f)) * 0.06;
        float a = smoothstep(0.0, 0.12, k) * (1.0 - smoothstep(0.55, 1.0, k));
        if (tp > 2.5 && tp < 3.5) a *= 0.45 + 0.55 * sin(t * 9.0 + f); else if (tp > 4.5) a *= 0.6 + 0.4 * sin(t * 13.0 + f);
        float s = dados.z * (tp < 0.5 ? 1.0 - k * 0.6 : tp > 0.5 && tp < 1.5 ? sin(k * 3.1416) : 1.0);
        vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(s * projectionMatrix[1][1] * altura * 0.5 / -mv.z, 1.5, 60.0);
        vCor = cor; vD = vec4(tp, a, f + t * (tp > 1.5 && tp < 2.5 ? 3.5 : 0.8), t);
      }`,
    fragmentShader: `varying vec3 vCor; varying vec4 vD;
      void main(){
        vec2 d = gl_PointCoord * 2.0 - 1.0; float c = cos(vD.z), s = sin(vD.z), a = 0.0; vec3 cor = vCor; float tp = vD.x;
        if (tp < 0.5 || (tp > 2.5 && tp < 3.5)) { float q = length(d); a = (1.0 - smoothstep(0.1, 1.0, q)) * 0.8 + 1.0 - smoothstep(0.22, 0.42, q); cor = mix(cor, vec3(1.0, 0.97, 0.8), (1.0 - smoothstep(0.0, 0.4, q)) * 0.8); }
        else if (tp < 1.5 || tp > 4.5) { float q = length(d), e = max(0.0, 1.0 - q); a = e * e * 0.02 / (abs(d.x * d.y) + 0.012); cor = mix(cor, vec3(1.0), (1.0 - smoothstep(0.0, 0.45, q)) * 0.85); }
        else if (tp < 2.5) { d = mat2(c, -s, s, c) * d; d.y *= 1.0 + 0.9 * abs(sin(vD.w * 5.0)); float q = d.x * d.x * 1.1 + d.y * d.y * (2.6 + d.x * 1.2); a = 1.0 - smoothstep(0.86, 1.0, q); cor *= 0.86 + 0.24 * d.x; }
        else { a = step(max(abs(d.x), abs(d.y)), 0.8); cor = mix(cor, vec3(1.0), step(max(abs(d.x + 0.3), abs(d.y + 0.3)), 0.3) * 0.5); }
        a = min(1.0, a) * vD.y; if (a < 0.02) discard;
        gl_FragColor = vec4(cor, a);
        #include <colorspace_fragment>
      }`,
  }));
}
const nuvens = new Map();   // cena -> sistema
function nuvem(cena) {
  let n = nuvens.get(cena); if (n) return n;
  const g = new THREE.BufferGeometry(), at = (k, t) => { const a = new THREE.BufferAttribute(new Float32Array(N * t), t).setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; };
  n = { p: at('position', 3), v: at('vel', 3), d: at('dados', 4), c: at('cor', 3), i: 0, ate: 0 };
  n.d.array.fill(-9999);
  const o = n.o = new THREE.Points(g, material()); o.frustumCulled = false; o.renderOrder = 5; o.visible = false;
  o.onBeforeRender = () => { u.tempo.value = agora(); u.altura.value = renderer.domElement.height; };
  cena.add(o); nuvens.set(cena, n); return n;
}
const _c = new THREE.Color(), _p = new THREE.Vector3();
function nasce(n, T, cor, esc) {
  const i = n.i = (n.i + 1) % N, t = agora(), vida = T[2] * r(0.75, 1.2);
  n.p.setXYZ(i, _p.x, _p.y, _p.z); n.v.setXYZ(i, r(-T[5], T[5]) * esc, T[4] * r(0.6, 1.3) * esc, r(-T[5], T[5]) * esc);
  n.d.setXYZW(i, t, vida, T[3] * r(0.7, 1.25) * esc, T[0]); _c.set(cor); n.c.setXYZ(i, _c.r, _c.g, _c.b);
  n.p.needsUpdate = n.v.needsUpdate = n.d.needsUpdate = n.c.needsUpdate = true; n.ate = Math.max(n.ate, t + vida); n.o.visible = true;
}
export const ligado = () => S.preset !== 'baixo';
// apaga o desenho das cenas sem partícula viva
export function arruma() { const t = agora(); for (const n of nuvens.values()) if (n.o.visible && t > n.ate) { n.o.visible = false; n.ate = 0; } }
const corDe = def => def.cols[Math.random() < 0.6 ? 2 : 1] ?? def.cols[0] ?? 0xffffff;
const OSSOS = ['spine_03', 'spine_01', 'upperarm_l', 'upperarm_r', 'lowerarm_l', 'thigh_l', 'thigh_r', 'calf_l', 'calf_r'];
// chamado por characters.js para quem está na tela e com a pose em dia
export function efeitoSoldado(m, dt) {
  if (!ligado() || dt > 0.2) return;
  const vit = m.ally === null, sk = SKINS[m.skin], arma = WEAPONS[m.gunId]?.id === 'faca' ? CAMOS[m.facaCm] : CAMOS[m.camo];
  if (!sk?.fx && !arma?.fx) return;
  if (!vit && m.root.position.distanceToSquared(camera.position) > 484) return;
  let cena = m.root; while (cena.parent) cena = cena.parent;
  if (!cena.isScene) return;
  const T = TIPO[sk?.fx];
  if (T && (m.fxT = (m.fxT || 0) + dt * T[1] * (vit ? 2.2 : 1)) >= 1) {
    m.fxT = Math.min(1, m.fxT - 1); const o = m.rig.bones[OSSOS[Math.random() * OSSOS.length | 0]];
    _p.setFromMatrixPosition(o.matrixWorld); const a = r(0, 6.283), q = r(0.1, 0.24); _p.x += Math.sin(a) * q; _p.z += Math.cos(a) * q; _p.y += r(-0.12, 0.08);
    nasce(nuvem(cena), T, corDe(sk), 1);
  }
  const Ta = TIPO[arma?.fx], g = m.gun?.modelo;
  if (Ta && g && (m.fxA = (m.fxA || 0) + dt * Ta[1] * (vit ? 1.4 : 0.4)) >= 1) {
    m.fxA = Math.min(1, m.fxA - 1); pontoArma(g); g.localToWorld(_p); nasce(nuvem(cena), Ta, corDe(arma), 0.7);
  }
}
function pontoArma(g) {
  const uu = g.userData;
  if (uu.posa) _p.set(r(-0.01, 0.01), r(0.03, 0.14), r(-0.06, 0.0)); else _p.set(r(-0.03, 0.03), r(0.0, 0.08), r(uu.pts.muzzle[2] * 0.85, 0.06));
}
// arma em 1ª pessoa: poucas partículas, longe do centro da tela, e nenhuma ao mirar
let acum = 0;
export function efeitoArma(cena, g, def, dt, ads) {
  const T = TIPO[def?.fx], n = nuvens.get(cena); if (n && ads > 0.25) n.o.visible = false;
  if (!T || ads > 0.25 || !ligado() || !g || dt > 0.2) return;
  if ((acum += dt * T[1] * 0.8) < 1) return;
  acum = Math.min(1, acum - 1); pontoArma(g); g.localToWorld(_p); if (_p.y > -0.05 && !g.userData.posa) return;
  nasce(nuvem(cena), T, corDe(def), 0.3);
}
