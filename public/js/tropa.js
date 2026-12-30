// A tropa: malhas esculpidas por ferramentas/tropa.mjs, presas direto ao esqueleto do soldado, com o acabamento pintado por shader:
// planos marcados como em massinha, quina clareada, sombra quente nas dobras, camuflagem e olhos desenhados que piscam e olham em volta.
import * as THREE from 'three';
import { A } from './assets.js';
import RUIDO, { RUIDOS } from './ruido.js';
import { TEMPO } from './skins.js';
import { GI, GLSL_GI, GLSL_MUNDO } from './luzgi.js';

// zonas: 0 farda | 1 colete | 2 lona | 3 casco | 4 ferragem | 5 luz | 6 pele | 7 pano do rosto | 8 luva | 9 bota | 10 cor viva | 11 visor | 12 cabelo
export const N_ZONAS = 13;
const MASCARA = { caveira: 1, dentes: 2, tricolor: 3, chama: 4, poa: 5, sorriso: 6 }, CAPA = { faixa: 1, dentes: 2, chama: 3, estrela: 4, ondas: 5 };
// manga de cada modelo na 1ª pessoa (igual a ferramentas/tropa.mjs)
export const MANGA = { praca: 'dobrada', cangaco: 'dobrada', faisca: 'dobrada', capitao: 'dobrada', falcoa: 'nua', veterano: 'nua' };
const CAMUFLA = { liso: 0, mata: 1, digital: 2, tigre: 3, estilhaco: 4, onca: 5, urbano: 6, listra: 7, circuito: 8 };
const FOSCO = [[0.9, 0], [0.82, 0], [0.86, 0], [0.62, 0.04], [0.5, 0.25], [0.4, 0], [0.6, 0], [0.9, 0], [0.72, 0], [0.62, 0], [0.6, 0], [0.1, 0.45], [0.7, 0]];
export const PELES = [0xf2c4a0, 0xd99a6c, 0xb87548, 0x8a5534, 0x5f3a24];

const moldes = new Map();
export function carrega(id) {
  if (!moldes.has(id)) moldes.set(id, fetch(`/assets/modelos/tropa_${id}.esc`).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(b => { const T = monta(b); prontos.set(id, T); return T; }).catch(e => { console.warn('personagem', id, e); moldes.delete(id); return null; }));
  return moldes.get(id);
}
const prontos = new Map();
export const molde = id => prontos.get(id) || null;
function monta(buf) {
  const tam = new DataView(buf).getUint32(0, true), cab = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, tam))), n = cab.v, ini = 4 + tam, dv = new DataView(buf, ini, n * 20);
  const p = new Float32Array(n * 3), nor = new Int8Array(n * 3), zona = new Float32Array(n), ab = new Uint8Array(n * 2), si = new Uint16Array(n * 4), sw = new Uint8Array(n * 4), osso = cab.ossos.map(o => A.soldier.indice[o] ?? 0);
  for (let i = 0; i < n; i++) { const o = i * 20; for (let k = 0; k < 3; k++) { p[i * 3 + k] = dv.getInt16(o + k * 2, true) / 32767 * 1.3 + (k === 1 ? 1 : 0); nor[i * 3 + k] = dv.getInt8(o + 6 + k); } zona[i] = dv.getUint8(o + 9); ab[i * 2] = dv.getUint8(o + 10); ab[i * 2 + 1] = dv.getUint8(o + 11); for (let k = 0; k < 4; k++) { si[i * 4 + k] = osso[dv.getUint8(o + 12 + k)]; sw[i * 4 + k] = dv.getUint8(o + 16 + k); } }
  const at = { position: new THREE.BufferAttribute(p, 3), normal: new THREE.BufferAttribute(nor, 3, true), zona: new THREE.BufferAttribute(zona, 1), marca: new THREE.BufferAttribute(ab, 2, true), skinIndex: new THREE.BufferAttribute(si, 4), skinWeight: new THREE.BufferAttribute(sw, 4, true) }; at.suave = at.normal;
  const faz = l => { const g = new THREE.BufferGeometry(); for (const k in at) g.setAttribute(k, at[k]); g.setIndex(new THREE.BufferAttribute(l, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 1.4); g.boundingBox = new THREE.Box3(new THREE.Vector3(-0.9, 0, -0.35), new THREE.Vector3(0.9, 2, 0.35)); return g; };
  const fim = ini + n * 20;
  return { perto: faz(new Uint16Array(buf.slice(fim, fim + cab.perto * 2))), longe: faz(new Uint16Array(buf.slice(fim + cab.perto * 2, fim + (cab.perto + cab.longe) * 2))) };
}
// malha de um triângulo sem área: o soldado já existe enquanto o modelo chega
export const VAZIA = (() => {
  const g = new THREE.BufferGeometry(), a = (n, t = 3, C = Float32Array) => new THREE.BufferAttribute(new C(3 * t), t, n);
  g.setAttribute('position', a(false)); g.setAttribute('normal', a(false)); g.setAttribute('suave', a(false)); g.setAttribute('zona', a(false, 1)); g.setAttribute('marca', a(true, 2, Uint8Array)); g.setAttribute('skinIndex', a(false, 4, Uint16Array)); g.setAttribute('skinWeight', a(true, 4, Uint8Array)); g.setIndex([0, 1, 2]); return g;
})();

// tintas da skin: cor por zona (nomes em weapons.js); o que faltar sai das outras
export function tintasDe(skin) {
  const t = skin.tinta, c = k => t[k], esc = (v, k) => new THREE.Color(v).multiplyScalar(k).getHex();
  return [c('farda'), c('colete'), c('lona') ?? esc(c('colete'), 1.35), c('casco') ?? c('colete'), c('ferro') ?? 0x2b2f35, c('luz') ?? 0x6fe9ff, skin.pele ?? PELES[1], c('pano') ?? c('colete'), c('luva') ?? 0x2a2c31, c('bota') ?? 0x3a2f28, c('viva'), c('visor') ?? 0x16222e, c('cabelo') ?? 0x2a1c16];
}
const _claro = new THREE.Color(0xb09a80);
// op: { lado, aro } contorno de time; { mao: true } braços da 1ª pessoa (sem rosto)
export function matTropa(skin, { lado = 0xffffff, aro = 0, mao = false, zumbi = false } = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0 }), c2 = skin.tinta.farda2 ?? skin.tinta.farda, prop = FOSCO.map(([a, b], i) => new THREE.Vector2(i === 3 && skin.brilho ? 0.28 : a, i === 3 && skin.brilho ? 0.6 : b));
  const u = m.userData.u = { tinta: { value: tintasDe(skin).map(c => new THREE.Color(c)) }, tinta2: { value: new THREE.Color(c2) }, tinta3: { value: new THREE.Color(skin.tinta.farda3 ?? c2) }, olho: { value: new THREE.Color(skin.olho ?? 0x5a3a22) }, prop: { value: prop }, padrao: { value: CAMUFLA[skin.camufla] ?? 0 }, noCasco: { value: skin.cascoCamo ? 1 : 0 }, mascara: { value: MASCARA[skin.mascara] ?? 0 }, capa: { value: CAPA[skin.capa] ?? 0 }, tempo: TEMPO, fase: { value: Math.random() * 40 }, rosto: { value: mao ? 0 : skin.rosto ?? 1 }, escala: { value: mao ? 1.6 : 1 }, luzF: { value: mao ? 0.14 : skin.luzF ?? 2.2 }, aro: { value: new THREE.Color(lado) }, aroForca: { value: aro }, clarao: { value: 0 } };
  if (mao) { const l = u.tinta.value[8]; l.lerp(_claro, 0.1).multiplyScalar(1.25); }   // de perto a luva precisa aparecer contra a arma escura
  if (zumbi) { u.tinta.value[6].set(0x6fbf4a); u.tinta.value[5].set(0x9dff5a); u.tinta.value[12].set(0x1c2a14); u.olho.value.set(0xd8ff2a); }   // Infectado: pele verde e olho aceso
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u, RUIDOS, GI); if (mao) s.uniforms.giOn = { value: 0 };   // os braços moram na cena da arma: quem ilumina é world.js (luzDaArma)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float zona; attribute vec2 marca; flat varying float vZ; varying vec2 vMarca; varying vec3 vMolde;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvZ = zona; vMarca = marca; vMolde = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      flat varying float vZ; varying vec2 vMarca; varying vec3 vMolde; uniform vec3 tinta[${N_ZONAS}], tinta2, tinta3, olho, aro; uniform vec2 prop[${N_ZONAS}]; uniform float tempo, fase, luzF, aroForca, clarao, rosto, escala, noCasco; uniform int padrao, mascara, capa;
      ${RUIDO} ${GLSL_GI}
      vec3 brilhoC; float lisoC;
      float h1(float n){ return fract(sin(n * 91.17) * 4371.3); }
      float h3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float borda(float d, float w){ return 1.0 - smoothstep(-w, w, d); }
      // camuflagens: a, b, c são as três cores
      vec3 camufla(vec3 q, vec3 a, vec3 b, vec3 c) {
        if (padrao == 1) { float n = r3(q * vec3(7.0, 9.0, 7.0)), k = r3(q * vec3(8.0, 11.0, 8.0) + 9.0); a = mix(a, b, step(0.53, n + 0.12 * r3(q * 30.0) - 0.06)); a = mix(a, c, step(0.62, k + 0.1 * r3(q * 34.0) - 0.05)); }
        else if (padrao == 2) { vec3 g = floor(q * 62.0) / 62.0; float n = r3(g * vec3(8.0, 11.0, 8.0)), k = r3(g * vec3(10.0, 13.0, 10.0) + 5.0); a = mix(a, b, step(0.54, n)); a = mix(a, c, step(0.64, k)); }
        else if (padrao == 3) { float f = sin(q.y * 58.0 + r3(q * 9.0) * 9.0 + q.x * 8.0) + 0.7 * (r3(q * vec3(11.0, 5.0, 11.0)) - 0.5); a = mix(a, b, step(0.42, f)); a = mix(a, c, step(0.9, -f)); }
        else if (padrao == 4) { vec3 g = q * 9.0 + 0.35 * vec3(q.y * 5.0, q.z * 6.0, q.x * 5.0), i = floor(g), f = fract(g); float k = h3(i + step(f.x + f.y, 1.0) * 3.7 + step(f.y + f.z, 1.0) * 7.1); a = k < 0.42 ? a : k < 0.75 ? b : c; }
        else if (padrao == 5) { vec3 g = q * vec3(17.0, 19.0, 17.0), i = floor(g); float d = 9.0; for (int n = 0; n < 8; n++) { vec3 w = i + vec3(n & 1, (n >> 1) & 1, n >> 2); d = min(d, length(w + vec3(h3(w), h3(w + 7.1), h3(w + 3.7)) * 0.8 - g)); } float r = smoothstep(0.2, 0.25, d) * (1.0 - smoothstep(0.42, 0.47, d)) * step(0.33, r3(q * 46.0)); a = mix(mix(a, c, 1.0 - smoothstep(0.17, 0.22, d)), b, r); }
        else if (padrao == 6) { vec2 g = vec2(abs(q.x) > 0.24 && q.y > 1.3 ? q.x : atan(q.x, q.z) * 0.16, q.y) * 15.0; vec2 i = floor(g + vec2(0.5 * mod(floor(g.y), 2.0), 0.0)); float k = h3(vec3(i, 2.0)); a = k < 0.45 ? a : k < 0.8 ? b : c; }
        else if (padrao == 7) { float s = abs(q.x) > 0.22 && q.y > 1.3 ? abs(q.x) - 0.33 : q.y - 1.0; a = abs(s) < 0.022 ? c : abs(s) < 0.03 ? a : abs(s) < 0.044 ? b : a; }
        else if (padrao == 8) { vec2 g = vec2(abs(q.x) > 0.24 && q.y > 1.3 ? q.x : atan(q.x, q.z) * 0.15, q.y) * 26.0, i = floor(g), f = abs(fract(g) - 0.5); float k = h3(vec3(i, 1.0)), l = k < 0.4 ? f.x : k < 0.8 ? f.y : min(f.x, f.y); a = mix(a, b, step(0.5, r3(q * 6.0))); a = mix(a, c, (1.0 - smoothstep(0.05, 0.09, l)) * step(0.35, h3(vec3(i, 5.0)))); }
        return a;
      }
      const vec3 OSSO = vec3(0.86, 0.82, 0.72);
      float estrela(vec2 p, float r) { float a = atan(p.x, p.y), k = 6.28318 / 5.0; a = abs(mod(a + k * 0.5, k) - k * 0.5); vec2 q = length(p) * vec2(sin(a), cos(a)); return dot(q - vec2(0.0, r), normalize(vec2(0.62, 0.42))); }
      float fogo(vec2 p) { return p.y - 0.018 * abs(fract(p.x * 19.0) - 0.5) * 2.0 - 0.014 * sin(p.x * 61.0 + 1.0) - 0.008 * sin(p.x * 127.0); }
      // pano do rosto: caveira | dentes | tricolor | chama | poá | sorriso costurado
      vec3 estampaRosto(vec3 c, vec3 q, float w) {
        float ax = abs(q.x), y = q.y;
        if (mascara == 1) { float curva = q.x * q.x * 3.2, m = y - 1.638 - curva, dente = max(abs(m) - 0.0165, ax - 0.052), risco = min(abs(m) - 0.0012, abs(mod(ax + 0.0062, 0.0124) - 0.0062) - 0.0011), osso = max(max(dente, -risco), -100.0); c = mix(c, OSSO, borda(osso, w));
          float nariz = max(abs(ax - 0.0062) - 0.0052 + max(0.0, y - 1.668) * 0.35, abs(y - 1.6715) - 0.0085), maca = max(length(vec2(ax - 0.06, (y - 1.672) * 1.7)) - 0.021, 0.0105 - length(vec2(ax - 0.052, (y - 1.661) * 1.4))); c = mix(c, OSSO, borda(max(max(ax - 0.021, abs(y - 1.671) - 0.013), -nariz), w)); c = mix(c, OSSO, borda(maca, w)); }
        else if (mascara == 2) { float m = y - 1.643 - q.x * q.x * 4.0, z = abs(fract(q.x * 46.0) - 0.5) * 2.0, boca = max(abs(m) - 0.019, ax - 0.062); c = mix(c, vec3(0.16, 0.03, 0.04), borda(boca, w)); float d = min(0.019 - m - 0.017 * (1.0 - z), m + 0.019 - 0.017 * z); c = mix(c, OSSO, borda(boca, w) * borda(d, w)); c = mix(c, vec3(0.05, 0.03, 0.03), borda(abs(boca) - 0.0016, w)); }
        else if (mascara == 3) { float v = q.x + (y - 1.65) * 0.25; c = mix(mix(c, tinta[0], step(0.03, v)), tinta[10], step(v, -0.03)); }
        else if (mascara == 4) { float f = fogo(vec2(q.x, y - 1.625)); c = mix(c, tinta[0], borda(f, w)); c = mix(c, tinta3, borda(f + 0.017, w)); }
        else if (mascara == 5) { vec2 g = vec2(atan(q.x, q.z + 0.01) * 0.115, y) * 62.0; g.x += 0.5 * mod(floor(g.y), 2.0); c = mix(c, mix(tinta[10], OSSO, 0.35), borda(length(fract(g) - 0.5) - 0.2, w * 62.0)); }
        else { float m = y - 1.632 - q.x * q.x * 9.0, l = max(abs(m) - 0.0022, ax - 0.055), p = max(max(abs(m) - 0.008, ax - 0.052), abs(mod(ax, 0.013) - 0.0065) - 0.0016); c = mix(c, tinta[10], borda(min(l, p), w)); } return c;
      }
      // capacete, chapéu ou boina: faixa | boca de fera | chama | estrelas | ondas do calçadão
      vec3 estampaCasco(vec3 c, vec3 q, float w) {
        if (capa == 1) { c = mix(c, tinta[10], borda(max(abs(abs(q.x + 0.045) - 0.0085) - 0.0045, 1.765 - q.y), w)); }
        else if (capa == 2) { float ax = abs(q.x), m = q.y - 1.645, z = abs(fract(q.x * 38.0) - 0.5) * 2.0, boca = max(abs(m) - 0.02, 0.02 - q.z); c = mix(c, vec3(0.1, 0.03, 0.03), borda(boca, w)); c = mix(c, tinta[10], borda(max(boca, min(0.02 - m - 0.019 * (1.0 - z), m + 0.02 - 0.019 * z)), w)); float s = abs(q.y - 1.765 - ax * 0.35) - 0.006; c = mix(c, tinta[4], borda(max(s, 0.05 - q.z), w)); }
        else if (capa == 3) { float f = fogo(vec2(atan(q.x, q.z) * 0.11, q.y - 1.775)); c = mix(c, tinta[10], borda(f, w)); c = mix(c, tinta3, borda(f + 0.018, w)); }
        else if (capa == 4) { vec2 g = vec2(atan(q.x, q.z + 0.02) * 2.9, (q.y - 1.76) * 21.0), i = floor(g + 0.5); float k = h1(i.x + i.y * 7.0 + 2.0); c = k < 0.35 ? c : mix(c, tinta[10], borda(estrela(g - i, 0.16 + 0.12 * k), w * 21.0)); }
        else { float o = sin((q.y - 1.7) * 150.0 + 2.2 * sin(atan(q.x, q.z) * 7.0)); c = mix(tinta[1], c, smoothstep(-0.12, 0.12, o)); } return c;
      }
      // olhos, sobrancelha e boca desenhados no molde (frente em +Z): saem nítidos de qualquer distância
      vec3 face(vec3 pele, vec3 q, float w) {
        float s = q.x < 0.0 ? -1.0 : 1.0, ax = abs(q.x);
        pele = mix(pele, pele * vec3(1.12, 0.72, 0.66), 0.55 * (1.0 - smoothstep(0.008, 0.034, length(vec2(ax - 0.062, (q.y - 1.668) * 1.2)))));
        vec3 antes = pele;
        float t = tempo + fase, ciclo = floor(t / 3.7), f = fract(t / 3.7) * 3.7, pisca = max(1.0 - abs(f - 0.12) / 0.09, h1(ciclo) > 0.7 ? 1.0 - abs(f - 0.42) / 0.09 : 0.0); pisca = saturate(pisca);
        vec2 e = vec2(ax - 0.0425, q.y - 1.7015), olhar = vec2(h1(ciclo + 3.0) - 0.5, h1(ciclo + 5.0) - 0.5) * vec2(0.009, 0.004) * step(0.45, h1(ciclo + 9.0));
        float alto = 0.0165, cima = mix(0.0135 + e.x * 0.2 - e.x * e.x * 9.0, -0.0105, pisca), forma = (pow(pow(abs(e.x) / 0.0245, 2.5) + pow(abs(e.y) / alto, 2.5), 0.4) - 1.0) * 0.0165, dentro = max(forma, e.y - cima);
        float sombra = borda(length(e * vec2(0.8, 1.0)) - 0.024, 0.008); pele = mix(pele, pele * vec3(0.74, 0.56, 0.52), sombra * 0.55);
        vec3 c = pele; float br = borda(dentro, w);
        vec2 i = vec2(e.x * s, e.y) - olhar - vec2(-0.002 * s, -0.0012); float r = length(i);
        vec3 gl = mix(vec3(0.95, 0.94, 0.92), vec3(0.62, 0.64, 0.72), smoothstep(0.004, 0.013, e.y - cima + 0.013));
        vec3 iris = mix(olho * 1.7 + 0.05, olho * 0.55, smoothstep(-0.009, 0.007, i.y)); iris = mix(iris, olho * 0.25, smoothstep(0.0088, 0.0108, r)); iris = mix(vec3(0.02), iris, smoothstep(0.0048 - w, 0.0048 + w, r));
        gl = mix(gl, iris, borda(r - 0.0112, w)); gl = mix(gl, vec3(1.0), borda(length(i - vec2(0.0042, 0.0046)) - 0.0029, w)); gl = mix(gl, vec3(1.0), 0.7 * borda(length(i - vec2(-0.0042, -0.0048)) - 0.0014, w));
        c = mix(c, gl, br); lisoC = max(lisoC, br);
        float lin = max(abs(max(forma, e.y - cima)) - 0.0023 * smoothstep(-0.008, 0.012, e.y - cima + 0.014), -(e.y - cima + 0.009)); c = mix(c, vec3(0.07, 0.045, 0.05), borda(lin, w));   // cílios
        float cil = max(abs(e.y - 0.009 - (e.x - 0.024) * 0.55) - 0.0022 + max(0.0, e.x - 0.024) * 0.18, abs(e.x - 0.0255) - 0.0052); c = mix(c, vec3(0.07, 0.045, 0.05), borda(cil, w) * (1.0 - pisca) * step(1.5, rosto));
        float sob = abs(e.y - 0.0262 - e.x * 0.2 + e.x * e.x * 11.0) - 0.0042 * (1.0 - smoothstep(-0.02, 0.034, e.x) * 0.75); sob = max(sob, abs(e.x - 0.002) - 0.0245); c = mix(c, tinta[12] * 0.7, borda(sob, w));
        float boca = max(abs(q.y - 1.6365 - q.x * q.x * 1.6) - 0.0016, ax - 0.0205); c = mix(c, pele * vec3(0.42, 0.26, 0.26), borda(boca, w)); c = mix(c, pele * vec3(1.0, 0.7, 0.68), 0.5 * borda(max(abs(q.y - 1.6315) - 0.0035, ax - 0.013), 0.0015));
        if (rosto > 2.5) { float ci = max(abs(q.x + 0.047 + (q.y - 1.7) * 0.18) - 0.0021, abs(q.y - 1.705) - 0.036); c = mix(c, pele * vec3(1.25, 0.86, 0.82), borda(ci, w) * (1.0 - br)); }
        return q.z < 0.05 ? antes : c;
      }`)
      .replace('#include <map_fragment>', `int zi = int(vZ + 0.5); vec3 q = vMolde, qe = vMolde * escala; float ao = vMarca.x, quina = vMarca.y, fino = saturate(1.5 - length(fwidth(q)) * 110.0); brilhoC = vec3(0.0); lisoC = 0.0;
        vec3 c = tinta[zi], qc = vec3(q.x, q.y - 1.57, q.z) / 1.07 + vec3(0.0, 1.57, 0.0); float wc = max(length(fwidth(qc)), 0.0003) * 0.6; bool cabeca = rosto > 0.5 && q.y > 1.55 && abs(q.x) < 0.3;
        if (padrao > 0 && (zi == 0 || (zi == 3 && noCasco > 0.5))) c = camufla(qe + (zi == 3 ? 3.0 : 0.0), tinta[0], tinta2, tinta3);
        if (zi == 6 && cabeca && abs(q.x) < 0.12) c = face(c, qc, wc);
        if (zi == 7 && cabeca && mascara > 0 && qc.z > 0.0) c = estampaRosto(c, qc, wc);
        if (zi == 3 && cabeca && capa > 0) c = estampaCasco(c, qc, wc);
        float pincel = r3(q * vec3(16.0, 9.0, 16.0)), gr = r3(q * 85.0);
        if (zi != 5 && zi != 11 && lisoC < 0.5) {
          c *= 0.9 + 0.2 * pincel;   // mancha larga de pincel
          float claro = smoothstep(0.42, 0.85, quina + (gr - 0.5) * 0.22); c = mix(c, c * 1.25 + (zi == 4 || zi == 3 ? 0.11 : 0.05), claro * (zi == 6 ? 0.12 : 0.75));   // quina gasta
          c = mix(c * mix(vec3(0.46, 0.36, 0.42), vec3(0.8, 0.45, 0.38), zi == 6 ? 1.0 : 0.0), c, smoothstep(0.1, 0.9, ao));   // sombra quente nas dobras
          if (zi <= 2 || zi == 7) c *= 1.0 + 0.1 * fino * sin((q.x + q.y) * 1300.0) * sin((q.y - q.x + q.z) * 1300.0);   // trama
        }
        if (zi == 12) c *= 0.85 + 0.3 * r3(q * vec3(60.0, 9.0, 60.0));
        if (zi == 5) { brilhoC = c * luzF * (0.88 + 0.12 * sin(tempo * 2.6 + q.y * 6.0)); c *= 0.2; }
        if (zi == 11) { float f = saturate(1.0 - dot(normalize(vNormal), normalize(vViewPosition))); c = mix(c, tinta[5], 0.5 * pow(f, 2.0)); float l = fract((q.x * 0.8 + q.y) * 5.0); brilhoC = tinta[5] * 0.1 * smoothstep(0.44, 0.47, l) * (1.0 - smoothstep(0.6, 0.63, l)); }
        c = mix(vec3(dot(c, vec3(0.3, 0.59, 0.11))), c, zi == 6 ? 0.7 : 0.88); if (zi == 6) c *= 1.22;   // a tonemap do jogo já satura: a tinta entra um pouco mais apagada
        diffuseColor.rgb = c;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(mix(prop[zi].x, 0.18, lisoC) + (gr - 0.5) * 0.12, 0.06, 1.0);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = prop[zi].y;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 pl = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))); pl *= sign(dot(pl, normal)); normal = normalize(mix(normal, pl, zi == 6 || zi == 11 ? 0.12 : 0.5)); }   // meio facetado: planos visíveis sem virar pedra`)
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nfloat luzD = zi == 6 ? mix(vMarca.x, 1.0, 0.55) : vMarca.x; reflectedLight.indirectDiffuse *= mix(0.5, 1.2, luzD); reflectedLight.indirectSpecular *= vMarca.x * vMarca.x; reflectedLight.directDiffuse *= mix(0.65, 1.0, luzD);\n{ ' + GLSL_MUNDO + ' reflectedLight.indirectDiffuse = giSoma(reflectedLight.indirectDiffuse, diffuseColor.rgb * vMarca.x, giP, giN); }')
      .replace('#include <opaque_fragment>', `outgoingLight += brilhoC + diffuseColor.rgb * lisoC * 0.16;
        { float fr = 1.0 - saturate(dot(normal, normalize(vViewPosition))), lg = smoothstep(6.0, 18.0, length(vViewPosition)); outgoingLight += vec3(0.62, 0.8, 1.0) * pow(fr, 3.5) * 0.2 * vMarca.x; if (aroForca > 0.0) outgoingLight = mix(outgoingLight, aro * 1.15, saturate(pow(fr, 3.0) * aroForca * mix(0.1, 0.9, lg))); }
        outgoingLight = mix(outgoingLight, vec3(1.3, 1.25, 1.17), clarao);
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'tropa';
  return m;
}
// só a malha parada, para o retrato
export async function tropaParada(skin) {
  const T = await carrega(skin.tropa); if (!T) return null; const mat = matTropa(skin); mat.userData.u.fase.value = 1.2 - TEMPO.value; const raiz = new THREE.Mesh(T.perto, mat);
  return { raiz, caixa: new THREE.Box3(new THREE.Vector3(-0.15, 1.55, -0.14), new THREE.Vector3(0.15, 1.9, 0.17)), solta() { mat.dispose(); } };
}
