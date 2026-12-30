// Marcas de bala e de explosão (decals): furo próprio para pedra, metal, madeira e terra, com relevo, luz e sombra do lugar.
// O metal acabado de furar fica em brasa e esfria. O atlas é calculado uma vez, por código.
import * as THREE from 'three';
import { WORLD, rayWorldHit } from '../shared/map.js';
import { TEMPO, sorteio } from './skins.js';
import { GI, GLSL_GI, GLSL_MUNDO } from './luzgi.js';

const C = 128, N = 4, T = C * N, sm = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const TIPO = { concreto: [0, 3], tijolo: [0, 3], asfalto: [0, 3], metal: [4, 3], madeira: [8, 3], terra: [12, 2] }, FULIGEM = 14, TAM = { concreto: 0.2, tijolo: 0.2, asfalto: 0.18, metal: 0.13, madeira: 0.17, terra: 0.24 };
function atlas() {
  const cor = new Uint8Array(T * T * 4), alt = new Float32Array(T * T), r = sorteio('marcas');
  const ruido = n => { const v = Float32Array.from({ length: n * n }, () => r()); return (x, y) => { x = Math.max(0, Math.min(0.9999, x)) * (n - 1); y = Math.max(0, Math.min(0.9999, y)) * (n - 1); const i = x | 0, j = y | 0, a = x - i, b = y - j; return (v[j * n + i] * (1 - a) + v[j * n + i + 1] * a) * (1 - b) + (v[(j + 1) * n + i] * (1 - a) + v[(j + 1) * n + i + 1] * a) * b; }; };
  for (let c = 0; c < 16; c++) {
    const n1 = ruido(9), n2 = ruido(24), n3 = ruido(52), raios = Array.from({ length: 40 }, () => r()), tris = Array.from({ length: 5 }, () => [r() * 6.283, 0.45 + r() * 0.5]), ang = a => { const q = (a / 6.2832 + 1) % 1 * 40, i = q | 0; return raios[i] * (1 - q + i) + raios[(i + 1) % 40] * (q - i); };
    for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) {
      const u = (x + 0.5) / C, v = (y + 0.5) / C, X = u * 2 - 1, Y = v * 2 - 1, R = Math.hypot(X, Y), a = Math.atan2(Y, X), g = n2(u, v) * 0.6 + n3(u, v) * 0.4, o = ((c >> 2) * C + y) * T + (c & 3) * C + x; let k = [0, 0, 0], A = 0, h = 0.5;
      if (c < 4) {   // pedra: cratera lascada, miolo fundo, trincas e poeira clara em volta
        const borda = 0.34 + ang(a) * 0.30 + (n1(u, v) - 0.5) * 0.22, furo = 0.17 + ang(a + 2) * 0.05, lasca = sm(borda, borda - 0.07, R), f = sm(furo + 0.05, furo - 0.03, R); let tr = 0; for (const [q, L] of tris) { const d = Math.abs(Math.sin(a - q)) * R + (g - 0.5) * 0.04; if (Math.cos(a - q) > 0) tr = Math.max(tr, sm(0.022, 0.004, d) * sm(L, L * 0.6, R)); }
        const cl = 0.68 + g * 0.24; k = [cl, cl * 0.95, cl * 0.88].map(q => q * (1 - f * 0.86)); A = Math.max(lasca, tr * 0.7, sm(0.95, 0.3, R) * 0.20 * g); if (tr > lasca) k = [0.22, 0.2, 0.19]; h = 0.5 - lasca * (0.16 + 0.24 * (1 - R / Math.max(borda, 0.01)) + (g - 0.5) * 0.3) - f * 0.4 - tr * 0.12;
      } else if (c < 8) {   // metal: furo com beiço revirado, anel sem tinta e fuligem
        const furo = 0.24 + ang(a) * 0.07, beico = sm(0.5 + ang(a + 1) * 0.12, furo + 0.06, R) * (1 - sm(furo, furo - 0.05, R)), f = sm(furo, furo - 0.05, R), fu = sm(0.98, 0.35, R) * 0.45 * (0.5 + g); const b = 0.52 + g * 0.35;
        k = f > 0.5 ? [0.015, 0.015, 0.02] : beico > 0.25 ? [b, b, b * 1.04] : [0.05, 0.045, 0.045]; A = Math.max(f, beico > 0.25 ? sm(0.2, 0.4, beico) : 0, fu * (1 - f)); h = 0.5 + sm(0.62, furo + 0.03, R) * 0.34 * (0.6 + ang(a) * 0.6) - f * 0.8;
      } else if (c < 12) {   // madeira: farpas no sentido do veio
        const L = Math.hypot(X * 0.52, Y * (1.5 + n2(v, 0.3) * 0.8)), fio = n3(u * 0.25, v), farpa = sm(0.46 + (fio - 0.5) * 0.55, 0.30 + (fio - 0.5) * 0.5, L), furo = 0.15 + ang(a) * 0.05, f = sm(furo + 0.03, furo - 0.03, R), cl = 0.55 + fio * 0.4;
        k = [cl, cl * 0.72, cl * 0.44].map(q => q * (1 - f * 0.93)); A = Math.max(farpa, f); h = 0.5 + farpa * (fio - 0.55) * 0.7 - f * 0.45;
      } else if (c < FULIGEM) {   // terra: covinha macia com a borda levantada
        const b = 0.36 + ang(a) * 0.12, f = sm(b, 0.04, R), an = sm(b + 0.34, b + 0.05, R) * (1 - f); k = [0.30, 0.21, 0.13].map(q => q * (0.7 + g * 0.7) * (1 - f * 0.5)); A = Math.max(f * 0.95, an * 0.7 * g * 1.4); h = 0.5 + an * 0.3 - f * 0.45;
      } else {   // explosão: fuligem em leque
        const b = 0.42 + ang(a) * 0.55; const q = sm(b, b * 0.22, R); k = [0.035, 0.03, 0.03].map(z => z * (0.6 + g)); A = Math.max(q * (0.55 + g * 0.45), sm(0.34, 0.1, R) * 0.92) * sm(1, 0.86, R); h = 0.5 - sm(0.4, 0, R) * 0.2 + (g - 0.5) * 0.12 * q;
      }
      if (R > 0.98 && c !== FULIGEM) A = 0; for (let i = 0; i < 3; i++) cor[o * 4 + i] = Math.max(0, Math.min(1, k[i])) ** 0.4545 * 255; cor[o * 4 + 3] = Math.max(0, Math.min(1, A)) * 255; alt[o] = h;
    }
  }
  const nor = new Uint8Array(T * T * 4), le = (x, y, c0x, c0y) => alt[Math.max(c0y, Math.min(c0y + C - 1, y)) * T + Math.max(c0x, Math.min(c0x + C - 1, x))];
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const a = x - x % C, b = y - y % C, o = (y * T + x) * 4; nor[o] = 128 + Math.max(-1, Math.min(1, (le(x - 1, y, a, b) - le(x + 1, y, a, b)) * 5)) * 127; nor[o + 1] = 128 + Math.max(-1, Math.min(1, (le(x, y - 1, a, b) - le(x, y + 1, a, b)) * 5)) * 127; nor[o + 2] = 255; nor[o + 3] = 255; }
  const f = (d, cs) => { const t = new THREE.DataTexture(d, T, T); t.colorSpace = cs; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; };
  return [f(cor, THREE.SRGBColorSpace), f(nor, THREE.NoColorSpace)];
}
export function criaMarcas(scene, max) {
  const [mapa, normais] = atlas(), geo = new THREE.PlaneGeometry(1, 1), info = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3), G = Math.max(6, max / 12 | 0);   // info: casa do atlas, nascimento, brasa. As últimas G vagas são da fuligem, que não some com tiro
  geo.setAttribute('info', info);
  const mat = new THREE.MeshLambertMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, GI, { mapaM: { value: mapa }, normalM: { value: normais }, tempo: TEMPO });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 info; varying vec2 vU; varying vec3 vTg, vBt; flat varying vec3 vInfo;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvInfo = info; vU = (vec2(mod(info.x, ${N}.0), floor(info.x / ${N}.0)) + clamp(uv, 0.012, 0.988)) / ${N}.0; { mat3 mi = mat3(modelViewMatrix) * mat3(instanceMatrix); vTg = normalize(mi[0]); vBt = normalize(mi[1]); }`)
      // o desenho da parede pode passar alguns centímetros da caixa de colisão (tábua, porta): só a profundidade é puxada para a câmera
      .replace('#include <project_vertex>', '#include <project_vertex>\n{ vec4 pz = projectionMatrix * vec4(mvPosition.xyz * (1.0 - min(0.075 / max(-mvPosition.z, 0.1), 0.5)), 1.0); gl_Position.z = pz.z / pz.w * gl_Position.w; }');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform sampler2D mapaM, normalM; uniform float tempo; varying vec2 vU; varying vec3 vTg, vBt; flat varying vec3 vInfo; ${GLSL_GI}`)
      .replace('#include <map_fragment>', 'diffuseColor = texture2D(mapaM, vU); if (diffuseColor.a < 0.02) discard;')
      .replace('#include <normal_fragment_maps>', '{ vec2 n = (texture2D(normalM, vU).rg * 2.0 - 1.0) * 1.3; normal = normalize(normal + vTg * n.x + vBt * n.y); }')
      .replace('#include <aomap_fragment>', `{ ${GLSL_MUNDO} reflectedLight.indirectDiffuse = giSoma(reflectedLight.indirectDiffuse, diffuseColor.rgb, giP, giN); }`)
      .replace('#include <opaque_fragment>', `if (vInfo.z > 0.0) { float t = mod(tempo - vInfo.y + 1000.0, 1000.0), b = vInfo.z * exp(-t * 2.6); vec2 q = fract(vU * ${N}.0) * 2.0 - 1.0; outgoingLight += mix(vec3(2.6, 0.45, 0.04), vec3(4.0, 2.4, 0.9), b) * b * smoothstep(0.55, 0.12, length(q)); }\n#include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'marca';
  const malha = new THREE.InstancedMesh(geo, mat, max), zero = new THREE.Matrix4().makeScale(0, 0, 0); malha.frustumCulled = false; malha.receiveShadow = true; scene.add(malha);
  const limpa = () => { for (let i = 0; i < max; i++) malha.setMatrixAt(i, zero); malha.instanceMatrix.needsUpdate = true; }; limpa();
  let bala = 0, fogo = 0; const m = new THREE.Matrix4(), q = new THREE.Quaternion(), qg = new THREE.Quaternion(), p = new THREE.Vector3(), e = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), nv = new THREE.Vector3();
  const poe = (i, pos, n, tam, casa, brasa, giro) => { nv.set(...n); p.set(...pos).addScaledVector(nv, 0.006 + (i % 7) * 0.0006); q.setFromUnitVectors(Z, nv).multiply(qg.setFromAxisAngle(Z, giro)); m.compose(p, q, e.set(tam, tam, tam)); malha.setMatrixAt(i, m); info.setXYZ(i, casa, TEMPO.value, brasa); malha.instanceMatrix.needsUpdate = info.needsUpdate = true; };
  // cabe: os quatro cantos precisam ter parede atrás, senão a marca grande ficaria pendurada no ar
  const cabe = (pos, n, tam) => { const a = Math.abs(n[1]) > 0.5 ? [1, 0, 0] : [0, 1, 0], b = [n[1] * a[2] - n[2] * a[1], n[2] * a[0] - n[0] * a[2], n[0] * a[1] - n[1] * a[0]]; return [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([x, y]) => { const o = pos.map((v, i) => v + n[i] * 0.05 + (a[i] * x + b[i] * y) * tam * 0.42); return Math.abs(rayWorldHit(o, n.map(v => -v), 0.2).t - 0.05) < 0.03; }); };
  // tronco, barril, carro, saco: a caixa de colisão é maior que o desenho nas quinas; ali a marca ficaria solta no ar
  const naQuina = (pos, n) => WORLD.boxes.some(b => b[8] === 'oculta' && [0, 1, 2].every(i => pos[i] > b[i] - 0.03 && pos[i] < b[i + 3] + 0.03) && [0, 1, 2].some(i => Math.abs(n[i]) < 0.5 && Math.min(pos[i] - b[i], b[i + 3] - pos[i]) < Math.min(0.18, (b[i + 3] - b[i]) * 0.28)));
  return {
    malha, limpa,
    tira(b) { for (let i = 0; i < max; i++) { malha.getMatrixAt(i, m); if (!m.elements[15] || !(m.elements[0] || m.elements[1] || m.elements[2])) continue; const e = m.elements; if (e[12] > b[0] - 0.05 && e[12] < b[3] + 0.05 && e[13] > b[1] + 0.02 && e[13] < b[4] + 0.05 && e[14] > b[2] - 0.05 && e[14] < b[5] + 0.05) malha.setMatrixAt(i, zero); } malha.instanceMatrix.needsUpdate = true; },   // o que estava grudado no caixote que caiu
    bala(pos, n, mat2) { if (naQuina(pos, n)) return; const [c, k] = TIPO[mat2] || TIPO.concreto, t = (TAM[mat2] || 0.2) * (0.8 + Math.random() * 0.45), deLado = mat2 === 'madeira'; poe(bala, pos, n, t, c + (Math.random() * k | 0), mat2 === 'metal' ? 1 : mat2 === 'terra' || deLado ? 0 : 0.18, deLado ? (Math.random() - 0.5) * 0.3 : Math.random() * 6.28); bala = (bala + 1) % (max - G); },
    fuligem(pos, raio) {   // chão e paredes em volta da explosão
      for (const d of [[0, -1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]]) { const o = [pos[0], pos[1] + 0.35, pos[2]], h = rayWorldHit(o, d, raio * 0.8); if (!h.n || h.mat === 'ar') continue; const q2 = o.map((v, i) => v + d[i] * h.t); let t = raio * (d[1] ? 1.5 : 1.1) * (1 - h.t / raio * 0.6); while (t > 0.5 && !cabe(q2, h.n, t)) t *= 0.75; if (t > 0.5) { poe(max - G + fogo, q2, h.n, t, FULIGEM + (Math.random() * 2 | 0), d[1] ? 0.35 : 0, Math.random() * 6.28); fogo = (fogo + 1) % G; } }
    },
  };
}
