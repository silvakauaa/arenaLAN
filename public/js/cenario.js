// Cenário "maquete ao sol": transforma as caixas e os enfeites do mapa em poucas malhas pintadas por vértice.
// Quinas chanfradas, sombra de contato calculada uma vez ao montar o mapa (sai de graça em cada quadro) e uma textura só,
// em camadas, com os acabamentos (tijolo, madeira, azulejo...), gerada por código.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { caixa, torno, tubo, esfera } from './forma.js';
import { sorteio } from './skins.js';
import { rayBox } from '../shared/map.js';
import { relevo } from './natureza.js';
import { RUA, cola, malhaAdesivos, marcaDe } from './rua.js';
import { CIDADE, pisoCentro } from './cidade.js';
import { GI, GLSL_GI } from './luzgi.js';

// ---------- Acabamentos: [metros por repetição, desenho]. 204 (0xcc) = cor do vértice sem alteração.
const T = 512, cinza = (v, a = 1) => `rgba(${v},${v},${v},${a})`;
const ESTILO = {
  liso: [3, (g, r) => mancha(g, r, 40, 0.05)],
  tijolo: [1.7, (g, r) => {
    const n = 8, h = T / n, w = T / 4;
    for (let j = 0; j < n; j++) for (let i = -1; i < 4; i++) { const v = 192 + r() * 26; g.fillStyle = cinza(176); g.fillRect((i + (j & 1) / 2) * w, j * h, w, h); g.fillStyle = cinza(v); g.fillRect((i + (j & 1) / 2) * w + 3, j * h + 3, w - 6, h - 6); }
  }],
  madeira: [1.5, (g, r) => {
    const n = 6, h = T / n;
    for (let j = 0; j < n; j++) {
      const v = 190 + r() * 26; g.fillStyle = cinza(v); g.fillRect(0, j * h, T, h);
      g.strokeStyle = cinza(v - 22, 0.6); g.lineWidth = 2;
      for (let k = 0; k < 4; k++) { const y = (j + 0.15 + k * 0.22) * h, a = r() * 6; g.beginPath(); for (let x = 0; x <= T; x += 16) g.lineTo(x, y + Math.sin(x / T * 12.566 + a) * 4); g.stroke(); }
      g.fillStyle = cinza(120); g.fillRect(0, j * h - 2, T, 4);
    }
  }],
  pedra: [2.6, (g, r) => {
    const n = 5, h = T / n;
    for (let j = 0; j < n; j++) { const m = 3 + (j % 2), w = T / m, d = r() * w; for (let i = -1; i <= m; i++) { const v = 188 + r() * 30; g.fillStyle = cinza(170); g.fillRect(i * w + d, j * h, w, h); g.fillStyle = cinza(v); g.beginPath(); g.roundRect(i * w + d + 3, j * h + 3, w - 6, h - 6, 9); g.fill(); } }
  }],
  calcada: [5, (g, r) => {   // calçadão de ondas em pedra clara e escura
    const faixas = 4, h = T / faixas, A = 34;
    g.fillStyle = cinza(212); g.fillRect(0, 0, T, T);
    g.fillStyle = cinza(142);
    for (let k = -1; k <= faixas; k++) { g.beginPath(); for (let x = 0; x <= T; x += 8) g.lineTo(x, k * h + Math.sin(x / T * 12.566) * A); for (let x = T; x >= 0; x -= 8) g.lineTo(x, (k + 0.5) * h + Math.sin(x / T * 12.566) * A); g.fill(); }
    const s = T / 40; for (let j = 0; j < 40; j++) for (let i = 0; i < 40; i++) { g.strokeStyle = cinza(120, 0.16); g.lineWidth = 1; g.strokeRect(i * s, j * s, s, s); if (r() < 0.3) { g.fillStyle = cinza(r() < 0.5 ? 90 : 255, 0.08); g.fillRect(i * s, j * s, s, s); } }
  }],
  telha: [1.5, (g, r) => {
    const n = 6, m = 6, h = T / n, w = T / m;
    for (let j = 0; j < n; j++) for (let i = 0; i < m; i++) {
      const gr = g.createLinearGradient(i * w, 0, (i + 1) * w, 0), v = 186 + r() * 24;
      gr.addColorStop(0, cinza(v - 62)); gr.addColorStop(0.3, cinza(v + 14)); gr.addColorStop(0.6, cinza(v)); gr.addColorStop(1, cinza(v - 62));
      g.fillStyle = gr; g.fillRect(i * w, j * h, w, h); g.fillStyle = cinza(90, 0.45); g.fillRect(i * w, j * h, w, 6);
    }
  }],
  azulejo: [1.6, g => {
    const n = 4, s = T / n, az = '#3f6fae', cl = '#9db9d8', br = '#cccccc';
    g.fillStyle = br; g.fillRect(0, 0, T, T);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      g.save(); g.translate((i + 0.5) * s, (j + 0.5) * s);
      for (let q = 0; q < 4; q++) {
        g.rotate(Math.PI / 2); g.fillStyle = az; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(s * 0.28, 0, s * 0.32, s * 0.32); g.quadraticCurveTo(0, s * 0.28, 0, 0); g.fill();
        g.fillStyle = cl; g.beginPath(); g.ellipse(s * 0.32, 0, s * 0.11, s * 0.05, 0, 0, 7); g.fill();
        g.fillStyle = az; g.beginPath(); g.arc(s / 2, s / 2, s * 0.16, 0, 7); g.fill(); g.fillStyle = br; g.beginPath(); g.arc(s / 2, s / 2, s * 0.09, 0, 7); g.fill();
      }
      g.strokeStyle = cl; g.lineWidth = 3; g.strokeRect(-s / 2, -s / 2, s, s); g.restore();
    }
  }],
  ondulado: [1.4, g => { const n = 8, w = T / n; for (let i = 0; i < n; i++) { const gr = g.createLinearGradient(i * w, 0, (i + 1) * w, 0); gr.addColorStop(0, cinza(168)); gr.addColorStop(0.45, cinza(220)); gr.addColorStop(1, cinza(168)); g.fillStyle = gr; g.fillRect(i * w, 0, w + 1, T); } }],
  reboco: [4.5, (g, r) => mancha(g, r, 26, 0.09)],
  ripas: [1.1, (g, r) => {
    const n = 4, h = T / n; g.fillStyle = cinza(96); g.fillRect(0, 0, T, T);
    for (let j = 0; j < n; j++) { const v = 188 + r() * 30; g.fillStyle = cinza(v); g.fillRect(0, j * h + 9, T, h - 18); g.strokeStyle = cinza(v - 24, 0.6); g.lineWidth = 2; for (let k = 1; k < 4; k++) { g.beginPath(); g.moveTo(0, j * h + k * h / 4); g.lineTo(T, j * h + k * h / 4 + 3); g.stroke(); } }
  }],
  grade: [0.9, g => { const n = 6, w = T / n; g.fillStyle = cinza(138); g.fillRect(0, 0, T, T); for (let i = 0; i < n; i++) { g.fillStyle = cinza(212); g.fillRect(i * w + 12, 0, w - 24, T); } }],
  ladrilho: [2.4, (g, r) => { const n = 4, s = T / n; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { g.fillStyle = cinza(170); g.fillRect(i * s, j * s, s, s); g.fillStyle = cinza(((i + j) & 1 ? 178 : 214) + r() * 8); g.fillRect(i * s + 2, j * s + 2, s - 4, s - 4); } }],
  concreto: [3.2, (g, r) => { mancha(g, r, 60, 0.1); g.strokeStyle = cinza(150, 0.8); g.lineWidth = 4; g.strokeRect(0, 0, T, T / 2); g.strokeRect(T / 2, T / 2, T / 2, T / 2); }],
  asfalto: [4, (g, r) => { mancha(g, r, 60, 0.12); for (let i = 0; i < 900; i++) { g.fillStyle = cinza(r() < 0.5 ? 160 : 235, 0.35); g.fillRect(r() * T, r() * T, 3, 3); } }],
  terra: [5, (g, r) => mancha(g, r, 70, 0.14)],
};
function mancha(g, r, n, a) {   // pinceladas largas e discretas, fechando nas bordas
  for (let i = 0; i < n; i++) {
    const x = r() * T, y = r() * T, R = 40 + r() * 110, v = r() < 0.5 ? 120 : 255;
    for (const dx of [-T, 0, T]) for (const dy of [-T, 0, T]) { if (x + dx + R < 0 || x + dx - R > T || y + dy + R < 0 || y + dy - R > T) continue; const gr = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, R); gr.addColorStop(0, cinza(v, a)); gr.addColorStop(1, cinza(v, 0)); g.fillStyle = gr; g.fillRect(x + dx - R, y + dy - R, R * 2, R * 2); }
  }
}
const NOMES = Object.keys(ESTILO), CAMADA = Object.fromEntries(NOMES.map((k, i) => [k, i]));
let camadasTex = null, desenho = null;
function desenhaCamada() {   // pinta o próximo acabamento; falso quando acabou
  if (!desenho) { const cv = document.createElement('canvas'); cv.width = cv.height = T; desenho = { dados: new Uint8Array(T * T * 4 * NOMES.length), g: cv.getContext('2d', { willReadFrequently: true }), i: 0 }; }
  const { dados, g, i } = desenho, k = NOMES[i]; if (!k) return false;
  g.save(); g.globalAlpha = 1; g.fillStyle = cinza(204); g.fillRect(0, 0, T, T); ESTILO[k][1](g, sorteio(k)); dados.set(g.getImageData(0, 0, T, T).data, i * T * T * 4); g.restore();
  fazFisico(k, i, desenho.dados.subarray(i * T * T * 4, (i + 1) * T * T * 4));
  return ++desenho.i < NOMES.length;
}
// Mapa de materiais, uma camada por acabamento: R = altura (parallax), G e B = inclinação, A = desgaste (até a metade ferrugem, dali em diante metal exposto).
// A altura sai do próprio desenho (rejunte fundo, tijolo alto): [cinza do fundo, cinza do topo]. Sem faixa = liso.
const TF = 256, ALTURAS = { tijolo: [176, 196], madeira: [130, 192], pedra: [170, 190], telha: [128, 214], ondulado: [168, 218], ripas: [96, 190], grade: [138, 210], ladrilho: [170, 180], concreto: [158, 196], asfalto: [168, 226], terra: [170, 226], reboco: [178, 222], calcada: [186, 214] };
const GASTO = { ondulado: 0.80, grade: 0.77 };   // metal pintado: a partir de que ruído a tinta lascou
let fisicos = null, fisTex = null;
const nuvem = sem => {   // ruído de valor em 4 oitavas que se repete nas bordas
  const r = sorteio(sem), g = [7, 14, 28, 56].map(n => ({ n, v: Float32Array.from({ length: n * n }, () => r()) })), f = t => t * t * (3 - 2 * t);
  return (x, y) => { let s = 0, w = 0, a = 1; for (const { n, v } of g) { const X = x * n, Y = y * n, i = Math.floor(X), j = Math.floor(Y), u = f(X - i), q = f(Y - j), I = i % n, J = j % n, I1 = (I + 1) % n, J1 = (J + 1) % n; s += a * ((v[J * n + I] * (1 - u) + v[J * n + I1] * u) * (1 - q) + (v[J1 * n + I] * (1 - u) + v[J1 * n + I1] * u) * q); w += a; a *= 0.8; } return s / w; };
};
function fazFisico(k, i, cor) {
  fisicos ||= new Uint8Array(TF * TF * 4 * NOMES.length); const L = T / TF, h = ALTURAS[k], g = GASTO[k], a = g && nuvem(k + 'metal'), nu = g && new Float32Array(TF * TF), alts = new Float32Array(TF * TF), W = (x, y) => ((y + TF) % TF) * TF + (x + TF) % TF, sm = (x, y, v) => { v = Math.max(0, Math.min(1, (v - x) / (y - x))); return v * v * (3 - 2 * v); };
  for (let y = 0; y < TF; y++) for (let x = 0; x < TF; x++) {
    const o = ((i * TF + y) * TF + x) * 4; let v = 0; for (let q = 0; q < L; q++) for (let w = 0; w < L; w++) v += cor[((y * L + q) * T + x * L + w) * 4 + 1];
    const alt = h ? sm(h[0], h[1], v / L / L) : 1; alts[y * TF + x] = alt; fisicos[o] = alt * 255;
    if (g) { nu[y * TF + x] = sm(g - 0.02, g + 0.02, a(x / TF, y / TF) * 1.18 + (alt - 0.5) * 0.10); }
  }
  for (let y = 0; y < TF; y++) for (let x = 0; x < TF; x++) { const o = ((i * TF + y) * TF + x) * 4; fisicos[o + 1] = 128 + (alts[W(x + 1, y)] - alts[W(x - 1, y)]) * 0.75 * 127; fisicos[o + 2] = 128 + (alts[W(x, y + 1)] - alts[W(x, y - 1)]) * 0.75 * 127; }
  // ferrugem: contorna a lasca e escorre para baixo dela
  if (g) {
    const tmp = new Float32Array(TF * TF), falha = nuvem(k + 'escorre');
    for (let y = 0; y < TF; y++) for (let x = 0; x < TF; x++) {   // halo redondo em volta + escorrido que some aos poucos, mais comprido em umas colunas do que em outras
      let v = 0; for (let b = -4; b <= 4; b++) for (let a = -4; a <= 4; a++) { const d = Math.hypot(a, b); if (d < 4.5) v = Math.max(v, nu[W(x + a, y + b)] * (1 - d / 4.8)); }
      const L = 6 + 34 * sm(0.45, 0.7, falha(x / TF, 0.5)); for (let q = 0; q < L; q++) v = Math.max(v, nu[W(x, y + q)] * (1 - q / L) ** 1.4 * 0.7); tmp[y * TF + x] = v;
    }
    for (let y = 0; y < TF; y++) for (let x = 0; x < TF; x++) { let s = 0, m = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const w = (2 - Math.abs(a)) * (2 - Math.abs(b)) / 16, c = W(x + a, y + b); s += tmp[c] * w; m += nu[c] * w; } const o = ((i * TF + y) * TF + x) * 4; fisicos[o + 3] = Math.min(1, s * 0.5 + m * 0.5) * 255; }
  }
}
function texturaFisica() {
  if (fisTex) return fisTex; texturaCamadas(); const t = fisTex = new THREE.DataArrayTexture(fisicos, TF, TF, NOMES.length);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
// aos poucos, enquanto a placa de vídeo prepara os shaders, para a página não congelar
export async function preparaCamadas() { while (desenhaCamada()) await new Promise(r => setTimeout(r)); }
function texturaCamadas() {
  if (camadasTex) return camadasTex;
  while (desenhaCamada());
  const t = camadasTex = new THREE.DataArrayTexture(desenho.dados, T, T, NOMES.length);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}
// Pintura do cenário: luz difusa simples (barata em vídeo integrado), com a oclusão de cada vértice tingindo a sombra de quente.
// No Alto e no Ultra o material é PBR: brilho do sol por GGX e reflexo do céu por Fresnel, sem mapa de ambiente (era o mais caro). Cada acabamento tem rugosidade, metal e relevo próprios [rugosidade, metal, altura em m].
const FISICO = { liso: [0.62, 0, 0], tijolo: [0.88, 0, 0.010], madeira: [0.6, 0, 0.006], pedra: [0.72, 0, 0.012], calcada: [0.5, 0, 0.003], telha: [0.7, 0, 0.012], reboco: [0.92, 0, 0.004], azulejo: [0.16, 0, 0.002], ladrilho: [0.42, 0, 0.004], concreto: [0.85, 0, 0.005], asfalto: [0.9, 0, 0.006], terra: [0.97, 0, 0.012], ondulado: [0.42, 0.45, 0.010], ripas: [0.65, 0, 0.008] };
// no Médio só o metal exposto brilha: reflexo do céu e do sol sem a conta inteira do PBR
const METAL = `
        if (metalP > 0.02) { vec3 v = normalize(vViewPosition), r = (vec4(reflect(-v, normal), 0.0) * viewMatrix).xyz; vec3 ceu = mix(vec3(0.50, 0.42, 0.34), mix(vec3(0.95, 0.90, 0.82), vec3(0.40, 0.68, 0.92), smoothstep(0.05, 0.7, r.y)), smoothstep(-0.2, 0.15, r.y));
          reflectedLight.directDiffuse = mix(reflectedLight.directDiffuse, reflectedLight.directDiffuse * (0.45 + 9.0 * pow(max(dot(r, solMundo), 0.0), 24.0)) + ceu * diffuseColor.rgb * vOc * 0.55, metalP); }`;
const BRILHO = `
        { vec3 v = normalize(vViewPosition), l = normalize((viewMatrix * vec4(solMundo, 0.0)).xyz), h = normalize(v + l); float nv = max(dot(normal, v), 0.02), nh = max(dot(normal, h), 0.0);
          float ru = clamp(fis.x + (0.7 - tomP) * 0.25, 0.10, 1.0), a2 = pow(ru, 4.0), q = nh * nh * (a2 - 1.0) + 1.0; vec3 f0 = mix(vec3(0.04), diffuseColor.rgb, fis.y);
          vec3 F = f0 + (1.0 - f0) * pow(1.0 - max(dot(v, h), 0.0), 5.0), luz = reflectedLight.directDiffuse / max(diffuseColor.rgb, vec3(0.03));
          vec3 r = inverseTransformDirection(reflect(-v, normal), viewMatrix); float liso = (1.0 - ru) * (1.0 - ru);
          vec3 ceu = mix(vec3(0.80, 0.70, 0.58), mix(vec3(0.95, 0.90, 0.82), vec3(0.40, 0.68, 0.92), smoothstep(0.05, 0.7, r.y)), smoothstep(-0.25, 0.1, r.y));
          vec3 Fc = f0 + (max(vec3(1.0 - ru), f0) - f0) * pow(1.0 - nv, 5.0);
          reflectedLight.directDiffuse *= 1.0 - fis.y * 0.6; reflectedLight.directDiffuse += min(luz * F * a2 / (q * q) * 0.25 / max(nv, 0.25), vec3(4.0)) + ceu * Fc * (0.25 + 0.75 * liso) * vOc * vOc; }`;
// Relevo de verdade por parallax (displacement no pixel): quanto cada acabamento afunda, em metros
const FUNDO = { tijolo: 0.026, madeira: 0.010, pedra: 0.032, telha: 0.045, ondulado: 0.036, ripas: 0.030, grade: 0.030, ladrilho: 0.007, concreto: 0.012, asfalto: 0.006, terra: 0.014, reboco: 0.004, calcada: 0.003 };
export const RELEVO = { relOn: { value: 1 }, relAlc: { value: 14 } };
let matCen = null, pbr = false, passos = 0;
export function usaPBR(v, n = 0) { pbr = v; passos = n; }
export function materialCenario() {
  if (matCen) return matCen;
  matCen = new THREE.MeshLambertMaterial({ vertexColors: true });
  matCen.onBeforeCompile = s => {
    s.uniforms.camadas = { value: texturaCamadas() };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 pint; varying vec3 vPint, vMundo; varying float vOc;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPint = pint.xyz; vOc = pint.w; vMundo = (modelMatrix * vec4(position, 1.0)).xyz;');
    Object.assign(s.uniforms, GI, RELEVO, { fisTex: { value: texturaFisica() }, solMundo: { value: new THREE.Vector3(-0.42, 0.62, 0.56).normalize() },
      fundo: { value: NOMES.map(n => new THREE.Vector3(FUNDO[n] || 0, ESTILO[n][0], GASTO[n] ? 1 : 0)) } });
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      precision highp sampler2DArray; uniform sampler2DArray camadas, fisTex; uniform vec3 fundo[${NOMES.length}]; uniform vec3 solMundo; uniform float relOn, relAlc; varying vec3 vPint, vMundo; varying float vOc; ${GLSL_GI}
      vec3 relN; float relS, relH;`)
      .replace('#include <map_fragment>', `
      { float cam = floor(vPint.z + 0.5); int ci = int(cam); vec2 uvR = vPint.xy, dx = dFdx(uvR), dy = dFdy(uvR); vec3 fd = fundo[ci], tinta = texture(camadas, vec3(uvR, cam)).rgb;
        vec3 vM = vMundo - cameraPosition, gN = normalize(cross(dFdx(vMundo), dFdy(vMundo))), aN = abs(gN); float dV = length(vM), perto = relOn * smoothstep(relAlc, relAlc * 0.5, dV); if (dot(gN, vM) > 0.0) gN = -gN; perto *= smoothstep(0.06, 0.30, -dot(gN, vM) / dV);
        bool eX = aN.x >= aN.y && aN.x >= aN.z, eY = !eX && aN.y >= aN.z; vec2 vt = eX ? vM.zy : eY ? vM.xz : vM.xy; float vn = max(abs(eX ? vM.x : eY ? vM.y : vM.z), dV * 0.2);
        relN = vec3(0.0); relS = 1.0; relH = 1.0; metalP = ferrugem = 0.0;
        if (fd.x > 0.0 && perto > 0.0) {
          ${passos ? `vec2 P = vt / vn * fd.x / fd.y * perto; float st = 1.0 / float(${passos}), t = 0.0, nivel = max(0.0, log2(max(length(dx), length(dy)) * ${TF}.0)), fu = 1.0 - textureLod(fisTex, vec3(uvR, cam), nivel).r, an = fu;
          for (int i = 0; i < ${passos}; i++) { if (t >= fu) break; t += st; an = fu; fu = 1.0 - textureLod(fisTex, vec3(uvR + P * t, cam), nivel).r; }
          { float a = max(t - fu, 0.0), b = max(an - (t - st), 0.0); t = max(0.0, t - st * a / max(a + b, 1e-4)); } uvR += P * t;` : ''}
          // inclinação da altura vira a direção da superfície
          const float E = 1.5 / ${TF}.0; vec3 fi = textureGrad(fisTex, vec3(uvR, cam), dx, dy).rgb; float h0 = fi.r;
          vec2 g = clamp((fi.gb * 255.0 - 128.0) / 127.0 * fd.x / (E * fd.y), -1.4, 1.4) * perto; relH = mix(1.0, h0, perto);
          relN = eX ? vec3(0.0, g.y, g.x) : eY ? vec3(g.x, 0.0, g.y) : vec3(g, 0.0);
          ${passos > 8 ? `// o relevo faz sombra em si mesmo
          float ns = dot(gN, solMundo); if (ns > 0.02) { vec2 S = (eX ? solMundo.zy : eY ? solMundo.xz : solMundo.xy) / max(ns, 0.25) * fd.x / fd.y; float s = 0.0; for (int i = 1; i <= 4; i++) { float a = float(i) * 0.25 * (1.0 - h0); s = max(s, textureLod(fisTex, vec3(uvR + S * a, cam), nivel).r - h0 - a - 0.05); } relS = 1.0 - smoothstep(0.0, 0.22, s) * 0.75 * perto; }` : ''}
          tinta = textureGrad(camadas, vec3(uvR, cam), dx, dy).rgb;
        }
        diffuseColor.rgb *= tinta * 1.25;
        if (fd.z > 0.0) { float w = textureGrad(fisTex, vec3(uvR * 0.47, cam), dx * 0.47, dy * 0.47).a; metalP = smoothstep(0.55, 0.92, w); ferrugem = min(w * 2.0, 1.0) * (1.0 - metalP); }   /* em escala maior: não repete a cada onda */ }`)
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.20, 0.078, 0.032), ferrugem * 0.72); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.235, 0.25, 0.275), metalP * 0.9);')
      .replace('vec3 relN; float relS, relH;', 'vec3 relN; float relS, relH, metalP, ferrugem;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize(normal - (viewMatrix * vec4(relN, 0.0)).xyz);')
      .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse *= mix(vec3(0.52, 0.42, 0.40), vec3(1.0), vOc) * (0.72 + 0.28 * relH);
        reflectedLight.directDiffuse *= (0.72 + 0.28 * vOc) * relS; reflectedLight.indirectDiffuse = giSoma(reflectedLight.indirectDiffuse, diffuseColor.rgb, vMundo, (vec4(normal, 0.0) * viewMatrix).xyz);${pbr ? BRILHO : METAL}`);
    if (!pbr) return;
    s.uniforms.fisico = { value: NOMES.map(n => new THREE.Vector3(...(FISICO[n] || [0.75, 0, 0.004]))) };
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform vec3 fisico[${NOMES.length}]; vec3 fis; float tomP;`)
      .replace('#include <normal_fragment_maps>', '')
      .replace('normal = normalize(normal - ', `fis = fisico[int(floor(vPint.z + 0.5))]; tomP = dot(diffuseColor.rgb, vec3(0.3333)); fis.x = mix(mix(fis.x, 0.95, ferrugem), 0.28, metalP); fis.y = mix(fis.y * (1.0 - ferrugem), 0.92, metalP);
        normal = normalize(normal - `);
  };
  matCen.customProgramCacheKey = () => 'cenario' + pbr + passos;
  return matCen;
}

// Junta vértices iguais (até 0,1 mm). Mesmo resultado do mergeVertices do Three.js, que monta um texto por vértice e levava segundos.
function solda(g) {
  const at = Object.entries(g.attributes), n = g.attributes.position.count, larg = at.reduce((s, [, a]) => s + a.itemSize, 0), q = new Int32Array(n * larg), idx = new Uint32Array(n), ori = new Uint32Array(n);
  let col = 0; for (const [, a] of at) { for (let i = 0; i < n; i++) for (let k = 0; k < a.itemSize; k++) q[i * larg + col + k] = Math.round(a.array[i * a.itemSize + k] * 1e4); col += a.itemSize; }
  let tam = 16; while (tam < n * 2) tam *= 2; const tab = new Int32Array(tam).fill(-1); let u = 0;
  for (let i = 0; i < n; i++) {
    let h = 2166136261; for (let k = i * larg, f = k + larg; k < f; k++) { h = Math.imul(h ^ q[k], 16777619); h ^= h >>> 15; }
    for (h &= tam - 1; ; h = (h + 1) & (tam - 1)) {
      const j = tab[h]; if (j < 0) { tab[h] = u; ori[u] = i; idx[i] = u++; break; }
      let igual = true; for (let k = 0, a = ori[j] * larg, b = i * larg; k < larg; k++) if (q[a + k] !== q[b + k]) { igual = false; break; }
      if (igual) { idx[i] = j; break; }
    }
  }
  const s = new THREE.BufferGeometry();
  for (const [nome, a] of at) { const z = a.itemSize, d = new Float32Array(u * z); for (let i = 0; i < u; i++) for (let k = 0; k < z; k++) d[i * z + k] = a.array[ori[i] * z + k]; s.setAttribute(nome, new THREE.BufferAttribute(d, z)); }
  s.setIndex(new THREE.BufferAttribute(u < 65536 ? new Uint16Array(idx) : idx, 1)); return s;
}

// ---------- Oclusão: raios curtos contra as caixas vizinhas
const ALC = 2.6, CEL = 4;
const DIRS = (() => { const l = []; for (const [n, e] of [[6, 0.35], [5, 0.95]]) for (let i = 0; i < n; i++) { const a = (i + e) / n * 6.283; l.push([Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)]); } l.push([0, 1, 0]); return l; })();
class Oclusao {
  constructor(boxes) {
    this.g = new Map();
    for (const b of boxes) {
      if (b[7] === 'ar') continue;
      for (let i = Math.floor((b[0] - ALC) / CEL); i <= Math.floor((b[3] + ALC) / CEL); i++) for (let k = Math.floor((b[2] - ALC) / CEL); k <= Math.floor((b[5] + ALC) / CEL); k++) {
        const c = i * 1000 + k; let l = this.g.get(c); if (!l) this.g.set(c, l = []); l.push(b);
      }
    }
    this.o = [0, 0, 0]; this.d = [0, 0, 0]; this.memo = new Map();
  }
  em(x, y, z, nx, ny, nz) {
    const ck = `${Math.round(x * 20)},${Math.round(y * 20)},${Math.round(z * 20)},${Math.round(nx * 3)},${Math.round(ny * 3)},${Math.round(nz * 3)}`;
    const m = this.memo.get(ck); if (m !== undefined) return m;
    const l = this.g.get(Math.floor(x / CEL) * 1000 + Math.floor(z / CEL)), { o, d } = this;
    o[0] = x + nx * 0.06; o[1] = y + ny * 0.06; o[2] = z + nz * 0.06;
    let soma = 0, peso = 0;
    // base ortonormal em torno da normal
    const s = nz >= 0 ? 1 : -1, a = -1 / (s + nz), b = nx * ny * a;
    const tx = 1 + s * nx * nx * a, ty = s * b, tz = -s * nx, ux = b, uy = s + ny * ny * a, uz = -ny;
    for (const D of DIRS) {
      const w = D[1] + 0.15; peso += w;
      d[0] = tx * D[0] + nx * D[1] + ux * D[2]; d[1] = ty * D[0] + ny * D[1] + uy * D[2]; d[2] = tz * D[0] + nz * D[1] + uz * D[2];
      let t = ALC;
      if (d[1] < -1e-4) t = Math.min(t, o[1] / -d[1]);
      if (l) for (const bx of l) { const q = rayBox(o, d, bx); if (q !== null && q < t) t = q; }
      soma += w * Math.sqrt(Math.max(0, t) / ALC);
    }
    const v = 0.15 + 0.85 * Math.min(1, soma / peso * 1.12);
    this.memo.set(ck, v);
    return v;
  }
}

// ---------- Acumulador: um pedaço de malha a cada 20 m, para o navegador descartar o que está fora da tela
const _c = new THREE.Color(), _A = new THREE.Vector3(), _B = new THREE.Vector3(), _C = new THREE.Vector3();
const simples = (w, h, d) => { const g = new THREE.BoxGeometry(w, h, d); g.deleteAttribute('uv'); return g; };
// o que pode quebrar no mapa ativo: caixotes, frutas e lâmpadas (somem da malha) e vidros (ganham marca por cima). Quem quebra é quebra.js
export const QUEBRA = { soltos: [], vidros: [], fontes: [] };
const VIDROS = new Set([0x5a7884, 0x3f6478, 0x5b8a9c]);   // cores usadas só em vidraça (janelas daqui e VIDRO/VIDRO2 de cidade.js)
class Malha {
  constructor(oc, lado = 20) { this.p = new Map(); this.oc = oc; this.lado = lado; }
  // desenha por fn e guarda quais vértices são deste objeto, para ele poder sumir sozinho depois
  solto(o, fn) {
    const antes = new Map([...this.p.values()].map(c => [c, c.pos.length / 3])); fn();
    o.faixas = []; for (const c of this.p.values()) { const a = antes.get(c) || 0, n = c.pos.length / 3 - a; if (n) o.faixas.push([c, a, n]); } o.fora = false; QUEBRA.soltos.push(o);
  }
  pedaco(x, z) { const k = Math.floor(x / this.lado) + ',' + Math.floor(z / this.lado); let c = this.p.get(k); if (!c) this.p.set(k, c = { pos: [], nor: [], cor: [], pint: [] }); return c; }
  vert(P, x, y, z, n, cor, cam, oc) {
    const esc = ESTILO[NOMES[cam]][0], ax = Math.abs(n[0]), ay = Math.abs(n[1]), az = Math.abs(n[2]);
    P.pos.push(x, y, z); P.nor.push(n[0], n[1], n[2]); P.cor.push(cor.r, cor.g, cor.b);
    if (ax >= ay && ax >= az) P.pint.push(z / esc, y / esc, cam, oc); else if (ay >= az) P.pint.push(x / esc, z / esc, cam, oc); else P.pint.push(x / esc, y / esc, cam, oc);
  }
  // geometria solta já no lugar. oclui = false para enfeites pequenos
  geo(g, cor, estilo = 'liso', oclui = true) {
    if (g.index) g = g.toNonIndexed();
    const p = g.attributes.position, n = g.attributes.normal, cam = CAMADA[estilo];
    g.computeBoundingBox();
    const P = this.pedaco((g.boundingBox.min.x + g.boundingBox.max.x) / 2, (g.boundingBox.min.z + g.boundingBox.max.z) / 2);
    const c = new THREE.Color(cor);
    for (let t = 0; t < p.count; t += 3) {
      _A.fromBufferAttribute(p, t); _B.fromBufferAttribute(p, t + 1); _C.fromBufferAttribute(p, t + 2);
      const f = _B.clone().sub(_A).cross(_C.clone().sub(_A)).normalize();
      for (let j = 0; j < 3; j++) {
        const i = t + j, x = p.getX(i), y = p.getY(i), z = p.getZ(i), N = [n.getX(i), n.getY(i), n.getZ(i)];
        const oc = oclui ? this.oc.em(x, y, z, ...N) : 1, k = P.pint.length;
        this.vert(P, x, y, z, N, c, cam, oc);
        // UV pelo plano do triângulo (não pela normal suave), para não esticar
        const esc = ESTILO[estilo][0], ax = Math.abs(f.x), ay = Math.abs(f.y), az = Math.abs(f.z);
        const [u, v] = ax >= ay && ax >= az ? [z, y] : ay >= az ? [x, z] : [x, y];
        P.pint[k] = u / esc; P.pint[k + 1] = v / esc;
      }
    }
  }
  em(g, x, y, z, cor, estilo, oclui, ry = 0, rx = 0, rz = 0) {
    if (rx || ry || rz) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')));
    g.translate(x, y, z); this.geo(g, cor, estilo, oclui);
  }
  bloco(x0, y0, z0, x1, y1, z1, cor, estilo = 'liso', ch = 0.02, oclui = true) {
    const w = Math.abs(x1 - x0), h = Math.abs(y1 - y0), d = Math.abs(z1 - z0);
    // peça miúda: chanfro de 1 ou 2 cm não aparece e custa quatro vezes mais triângulos
    this.em(!oclui && ch <= 0.02 ? simples(w, h, d) : caixa(w, h, d, ch), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, cor, estilo, oclui);
  }
  // quadrilátero visível dos dois lados (lona, bandeirinha)
  pano(a, b, c, d, cor, estilo = 'liso', corBaixo = cor) {
    const n = new THREE.Vector3(...b).sub(_A.set(...a)).cross(new THREE.Vector3(...c).sub(_A));
    if (n.lengthSq() < 1e-10) n.set(...c).sub(_A).cross(_B.set(...d).sub(_A));
    n.normalize();
    const P = this.pedaco((a[0] + c[0]) / 2, (a[2] + c[2]) / 2), cam = CAMADA[estilo];
    const c1 = new THREE.Color(n.y >= 0 ? cor : corBaixo), c2 = new THREE.Color(n.y >= 0 ? corBaixo : cor), N = n.toArray(), M = N.map(v => -v);
    for (const q of [a, b, c, a, c, d]) this.vert(P, ...q, N, c1, cam, 1);
    for (const q of [a, c, b, a, d, c]) this.vert(P, ...q, M, c2, cam, 0.85);
  }
  // caixa do mapa: faces divididas para receber a oclusão, quinas chanfradas
  caixaMapa(b, estilo, cor) {
    const lo = [b[0], b[1], b[2]], hi = [b[3], b[4], b[5]], dim = hi.map((v, i) => v - lo[i]);
    const ch = Math.min(0.045, Math.min(...dim) * 0.2), cam = CAMADA[estilo], P = this.pedaco((b[0] + b[3]) / 2, (b[2] + b[5]) / 2);
    const s = Math.abs(Math.sin(b[0] * 12.9 + b[2] * 78.2 + b[1] * 37.7) * 43758) % 1;
    const base = new THREE.Color(cor).multiplyScalar(0.96 + s * 0.08), cv = new THREE.Color();
    const v = (q, n) => {
      cv.copy(base); if (q[1] < 0.5 && Math.abs(n[1]) < 0.5) cv.multiplyScalar(0.86 + 0.28 * Math.max(0, q[1]));   // pé da parede levemente sujo
      this.vert(P, ...q, n, cv, cam, this.oc.em(...q, ...n));
    };
    const quad = (A, B, C, D, n) => {
      const f = (B[0] - A[0]) * ((C[1] - A[1]) * n[2] - (C[2] - A[2]) * n[1]) + (B[1] - A[1]) * ((C[2] - A[2]) * n[0] - (C[0] - A[0]) * n[2]) + (B[2] - A[2]) * ((C[0] - A[0]) * n[1] - (C[1] - A[1]) * n[0]);
      for (const q of f > 0 ? [A, B, C, A, C, D] : [A, C, B, A, D, C]) v(q, n);
    };
    for (let f = 0; f < 3; f++) for (const sg of [0, 1]) {
      if (f === 1 && !sg && lo[1] < 0.01) continue;   // base no chão não aparece
      const i = (f + 1) % 3, j = (f + 2) % 3, n = [0, 0, 0]; n[f] = sg ? 1 : -1;
      const ni = Math.min(16, Math.max(1, Math.ceil(dim[i] / 1.5))), nj = Math.min(16, Math.max(1, Math.ceil(dim[j] / 1.5)));
      const pt = (a, c) => { const q = [0, 0, 0]; q[f] = sg ? hi[f] : lo[f]; q[i] = lo[i] + ch + (dim[i] - 2 * ch) * a / ni; q[j] = lo[j] + ch + (dim[j] - 2 * ch) * c / nj; return q; };
      for (let a = 0; a < ni; a++) for (let c = 0; c < nj; c++) quad(pt(a, c), pt(a + 1, c), pt(a + 1, c + 1), pt(a, c + 1), n);
    }
    for (let e = 0; e < 3; e++) for (const a of [0, 1]) for (const c of [0, 1]) {   // quinas
      const i = (e + 1) % 3, j = (e + 2) % 3;
      if (lo[1] < 0.01 && ((i === 1 && !a) || (j === 1 && !c))) continue;
      const n = [0, 0, 0]; n[i] = (a ? 1 : -1) * 0.7071; n[j] = (c ? 1 : -1) * 0.7071;
      const pt = (k, qual) => { const q = [0, 0, 0]; q[e] = k ? hi[e] - ch : lo[e] + ch; q[i] = (a ? hi[i] : lo[i]) + (qual ? 0 : (a ? -ch : ch)); q[j] = (c ? hi[j] : lo[j]) + (qual ? (c ? -ch : ch) : 0); return q; };
      quad(pt(0, 1), pt(1, 1), pt(1, 0), pt(0, 0), n);
    }
    for (const x of [0, 1]) for (const y of lo[1] < 0.01 ? [1] : [0, 1]) for (const z of [0, 1]) {   // cantos
      const s = [x, y, z], n = s.map(k => (k ? 0.577 : -0.577)), q = [0, 1, 2].map(f => [0, 1, 2].map(k => (s[k] ? hi[k] - (k === f ? 0 : ch) : lo[k] + (k === f ? 0 : ch))));
      quad(q[0], q[1], q[2], q[2], n);
    }
  }
  malhas() {
    return [...this.p.values()].map(c => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(c.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(c.nor, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(c.cor, 3)); g.setAttribute('pint', new THREE.Float32BufferAttribute(c.pint, 4));
      const i = solda(g); i.computeBoundingSphere();
      const m = new THREE.Mesh(i, materialCenario()); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; c.malha = m; c.pos = c.nor = c.cor = c.pint = null;
      return m;
    });
  }
}

// ---------- Enfeites
const FRUTA = { caju: [0xe8a045, 0xd9823f], limao: [0x9dbb57, 0x86a94c], manga: [0xe9b44c, 0xd99a45], abacaxi: [0xd9a441, 0xd9a441], coco: [0x8fa863, 0x7a6a4c], laranja: [0xe59a3c, 0xeaa94e], peixe: [0xa9bcc4, 0x8fa6b2] };
const LONA = [[0xe2b04a, 0xf5ecd8], [0x5fa596, 0xf5ecd8], [0x9a86ad, 0xf5ecd8], [0x7d9c5c, 0xf5ecd8]];
export const bola = (r, det = 1) => { const g = new THREE.IcosahedronGeometry(r, det); g.deleteAttribute('uv'); if (det) { const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { _A.fromBufferAttribute(p, i).normalize(); n.setXYZ(i, _A.x, _A.y, _A.z); } } return g; };
function frutas(M, x, y, z, w, d, carga, r) {
  const [a, b] = FRUTA[carga] || FRUTA.laranja, raio = carga === 'coco' ? 0.14 : carga === 'peixe' ? 0.1 : carga === 'abacaxi' ? 0.12 : 0.1;
  if (carga === 'peixe') M.bloco(x - w / 2, y, z - d / 2, x + w / 2, y + 0.07, z + d / 2, 0xe6f0f2, 'liso', 0.02, false);
  const nx = Math.max(1, Math.round(w / (raio * 2.6))), nz = Math.max(1, Math.round(d / (raio * 2.6)));
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
    const px = x + ((i + 0.5) / nx - 0.5) * w + (r() - 0.5) * 0.04, pz = z + ((k + 0.5) / nz - 0.5) * d + (r() - 0.5) * 0.04, cor = r() < 0.5 ? a : b;
    if (carga === 'peixe') { const g = bola(raio); g.scale(0.55, 0.5, 1.7); M.em(g, px, y + 0.1, pz, cor, 'liso', false, r() * 0.5); continue; }
    const alto = y + raio * (carga === 'abacaxi' ? 1.2 : 0.85) + ((i + k) & 1 ? 0.03 : 0), giro = r() * 6;
    M.solto({ t: 'fruta', p: [px, alto, pz], r: raio, cor }, () => {
    const g = bola(raio); if (carga === 'abacaxi') g.scale(0.85, 1.35, 0.85);
    M.em(g, px, alto, pz, cor, 'liso', false, giro);
    if (carga === 'abacaxi') M.em(new THREE.ConeGeometry(0.07, 0.2, 5, 1, true), px, alto + 0.24, pz, 0x6f9050, 'liso', false);
    if (carga === 'caju') { const n = bola(0.04, 0); M.em(n, px, alto + raio, pz, 0x8c7a5c, 'liso', false); }
    });
  }
}
const ENFEITE = {
  frutas: (M, d, r) => frutas(M, d.x, d.y, d.z, d.w, d.d, d.carga, r),
  barraca(M, d, r) {
    const { x, y, z } = d, [c1, c2] = LONA[d.toldo % LONA.length], W = 1.75, D = 1.15, n = 7;
    // q(ao longo, altura, através) -> mundo
    const q = (a, h, t) => (d.aoLongoX ? [x + a, y + h, z + t] : [x + t, y + h, z + a]);
    for (const a of [-1.55, 1.55]) for (const t of [-0.95, 0.95]) { const p = q(a, 0, t); M.bloco(p[0] - 0.04, y, p[2] - 0.04, p[0] + 0.04, y + 2.5, p[2] + 0.04, 0xe9dcc0, 'liso', 0.01, false); }
    for (let i = 0; i < n; i++) {
      const a0 = -W + i * 2 * W / n, a1 = a0 + 2 * W / n, cor = i & 1 ? c2 : c1, baixo = new THREE.Color(cor).multiplyScalar(0.8);
      for (const s of [-1, 1]) {
        M.pano(q(a0, 2.86, 0), q(a1, 2.86, 0), q(a1, 2.5, s * D), q(a0, 2.5, s * D), cor, 'liso', baixo);
        const am = (a0 + a1) / 2;   // babado recortado
        M.pano(q(a0, 2.5, s * D), q(a1, 2.5, s * D), q(a1, 2.36, s * D), q(a0, 2.36, s * D), cor, 'liso', baixo);
        M.pano(q(a0, 2.36, s * D), q(a1, 2.36, s * D), q(am + 0.08, 2.27, s * D), q(am - 0.08, 2.27, s * D), cor, 'liso', baixo);
      }
    }
    for (const a of [-W, W]) M.pano(q(a, 2.86, 0), q(a, 2.5, -D), q(a, 2.5, 0), q(a, 2.5, D), c2);
    const b = q(0, 1.12, 0), [w, p] = d.aoLongoX ? [2.5, 0.8] : [0.8, 2.5];
    M.bloco(b[0] - w / 2 - 0.12, b[1], b[2] - p / 2 - 0.08, b[0] + w / 2 + 0.12, b[1] + 0.06, b[2] + p / 2 + 0.08, 0xdfbf8c, 'madeira', 0.015);
    frutas(M, b[0], b[1] + 0.05, b[2], w, p, d.carga, r);
  },
  canteiro(M, d, r) {
    M.bloco(d.x - d.s / 2 + 0.12, 0.5, d.z - d.s / 2 + 0.12, d.x + d.s / 2 - 0.12, 0.68, d.z + d.s / 2 - 0.12, 0x8d7355, 'terra');
    for (let i = 0; i < 9; i++) { const a = r() * 6.28, q = d.s * (0.2 + r() * 0.2), b = bola(0.16 + r() * 0.12); b.scale(1, 0.8, 1); M.em(b, d.x + Math.cos(a) * q, 0.76, d.z + Math.sin(a) * q, [0x86a862, 0x9cb56a, 0x769c62][i % 3], 'liso', true, r() * 6); }
    if (!d.arvore) return;
    M.geo(tubo([{ c: [d.x, 0.6, d.z], rx: 0.24, rz: 0.24 }, { c: [d.x + 0.05, 1.8, d.z], rx: 0.16, rz: 0.16 }, { c: [d.x, 3.4, d.z + 0.05], rx: 0.13, rz: 0.13 }], 7), 0x94704f, 'liso');
    for (const [a, h, R] of [[0, 3.9, 1.25], [2.1, 3.5, 0.95], [4.2, 3.6, 1.0], [1, 4.7, 0.9]]) {
      const b = new THREE.IcosahedronGeometry(R, 1); b.deleteAttribute('uv'); b.scale(1, 0.78, 1);
      M.em(b, d.x + (h > 4.5 ? 0 : Math.cos(a) * 0.75), h, d.z + (h > 4.5 ? 0 : Math.sin(a) * 0.75), [0x8fb063, 0x7ea35c, 0x86aa66, 0xa3bd6e][(h * 10 | 0) % 4], 'liso', false, r() * 6);
    }
  },
  barril(M, d) { const g = torno([[0, 1.2], [0.38, 1.2], [0.42, 1.16], [0.42, 0.84], [0.45, 0.81], [0.42, 0.78], [0.42, 0.44], [0.45, 0.41], [0.42, 0.38], [0.42, 0]], 14); M.em(g, d.x, d.y || 0, d.z, d.c); },
  caixaagua(M, d) {
    if (d.y === undefined) { M.em(torno([[0, 11.2], [2.2, 11], [2.2, 8], [0, 8]], 16), d.x, 0, d.z, 0xa9c4c6, 'liso'); for (const [ox, oz] of [[1.5, 1.5], [-1.5, 1.5], [1.5, -1.5], [-1.5, -1.5]]) M.bloco(d.x + ox - 0.12, 0, d.z + oz - 0.12, d.x + ox + 0.12, 8, d.z + oz + 0.12, 0x8b9a9c); return; }
    M.em(torno([[0, d.h], [d.r * 0.5, d.h], [d.r, d.h - 0.22], [d.r, d.h - 0.34], [d.r * 0.92, d.h - 0.38], [d.r * 0.84, 0.16], [d.r * 0.95, 0.1], [d.r * 0.95, 0]], 18), d.x, d.y, d.z, 0x8fb3c4);
  },
  poste(M, d) {
    M.em(torno([[0.05, 3.9], [0.06, 0.5], [0.13, 0.42], [0.16, 0]], 8), d.x, 0, d.z, 0x5f7672);
    M.em(torno([[0, 4.62], [0.06, 4.55], [0.24, 4.36], [0.2, 4.34]], 8), d.x, 0, d.z, 0x5f7672, 'liso', false);
    M.em(torno([[0.2, 4.34], [0.12, 3.92], [0, 3.9]], 8), d.x, 0, d.z, 0xfff0c4, 'liso', false);
  },
  bandeirinhas(M, d, r) {
    const n = Math.max(6, Math.round(Math.hypot(d.b[0] - d.a[0], d.b[2] - d.a[2]) / 0.55)), cores = [0xe9b44c, 0x6fae9d, 0xf3ead6, 0xa58fb8, 0x97b765];
    const em = t => [0, 1, 2].map(i => d.a[i] + (d.b[i] - d.a[i]) * t - (i === 1 ? Math.sin(t * Math.PI) * 0.9 : 0));
    for (let i = 0; i < n; i++) {
      const a = em(i / n), b = em((i + 0.72) / n), c = em((i + 1) / n), k = cores[i % 5], h = 0.42, m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - h * 0.62, (a[2] + b[2]) / 2];
      M.pano(a, m, [a[0], a[1] - h, a[2]], a, k); M.pano(a, b, m, a, k); M.pano(b, [b[0], b[1] - h, b[2]], m, b, k);
      M.pano(a, c, [c[0], c[1] + 0.025, c[2]], [a[0], a[1] + 0.025, a[2]], 0xd9ccb0);
    }
  },
  cano(M, d) { const a = new THREE.Vector3(...d.a), b = new THREE.Vector3(...d.b), L = a.distanceTo(b), R = d.r || 0.15, g = torno([[0, L / 2], [R, L / 2], [R, -L / 2], [0, -L / 2]], 10); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize())); a.add(b).multiplyScalar(0.5); M.em(g, a.x, a.y, a.z, 0x9aa5a0); },
  listra(M, d) { M.pano([d.x - d.w / 2, 0.02, d.z + d.l / 2], [d.x + d.w / 2, 0.02, d.z + d.l / 2], [d.x + d.w / 2, 0.02, d.z - d.l / 2], [d.x - d.w / 2, 0.02, d.z - d.l / 2], 0xf0dca0); },
  janelinha(M, d) { const l = lado(M, [d.x, d.z], [1, 0], [0, d.lado]); janela(l, 0, 1.25, 1.2, 1.2, 0x7fa59b); },
  vitrine(M, d) {
    const l = lado(M, [(d.x0 + d.x1) / 2, d.z], [1, 0], [0, d.lado]), w = d.x1 - d.x0;
    l.b(-w / 2 + 0.4, 0.5, w / 2 - 1.8, 2.3, 0, 0.07, 0xf0e6cf); l.b(-w / 2 + 0.52, 0.62, w / 2 - 1.92, 2.18, 0.02, 0.09, 0x54707a);
    for (const k of [0.33, 0.66]) l.b(-w / 2 + 0.5 + (w - 2.4) * k, 0.6, -w / 2 + 0.56 + (w - 2.4) * k, 2.2, 0.02, 0.12, 0xf0e6cf);
    porta(l, w / 2 - 1.0, 0x8d6b4c); toldo(l, 0, w - 0.5, 2.55, 1.0, d.lado < 0 ? 0 : 1);
  },
  casa(M, d, r) {
    const eixo = { l: [[d.x1, (d.z0 + d.z1) / 2], [0, 1], [1, 0], d.z1 - d.z0], o: [[d.x0, (d.z0 + d.z1) / 2], [0, 1], [-1, 0], d.z1 - d.z0], n: [[(d.x0 + d.x1) / 2, d.z0], [1, 0], [0, -1], d.x1 - d.x0], s: [[(d.x0 + d.x1) / 2, d.z1], [1, 0], [0, 1], d.x1 - d.x0] };
    for (const f of d.frente || '') { const [c, a, n, w] = eixo[f]; fachada(lado(M, c, a, n), w, d.h, r, d.toldo); if (d.porto) frontao(lado(M, c, a, n), w, d.h, d.c, r() * 3 | 0); }
    for (const f of d.extra || '') { const [c, a, n, w] = eixo[f]; fachada(lado(M, c, a, n), w, d.h, r); }
    if (d.porto) return laje(M, d.x0, d.z0, d.x1, d.z1, d.h, d.c);
    telhado(M, d.x0, d.z0, d.x1, d.z1, d.h, r() < 0.5 ? 0xc98f6b : 0xb98063);
  },
  coreto(M, d) {
    const e = Math.PI / 8;
    M.em(torno([[d.r, 0.0], [d.r + 0.12, -0.12], [d.r - 0.2, -0.28], [3.2, -0.3], [0, -0.1]], 8, e), d.x, d.y, d.z, 0xf0e4ca, 'liso', false);
    M.em(torno([[0, 2.9], [0.4, 2.75], [1.5, 1.75], [3.2, 0.85], [d.r + 0.05, 0.02], [d.r, 0]], 8, e), d.x, d.y, d.z, 0x76aa9c, 'ondulado', false);
    M.em(torno([[0, 4.1], [0.06, 3.9], [0.22, 3.4], [0.3, 3.2], [0.2, 2.95], [0.3, 2.7]], 8), d.x, d.y, d.z, 0xe2b04a, 'liso', false);
    for (let i = 0; i < 8; i++) { const a = e + i / 8 * 6.283, b = bola(0.13); M.em(b, d.x + Math.cos(a) * (d.r - 0.3), d.y - 0.42, d.z + Math.sin(a) * (d.r - 0.3), 0xffe7a8, 'liso', false); }
  },
  torre(M, d) {
    const { x, z, h } = d, w = d.w / 2, p = d.d / 2, cr = 0xf0e2c2, br = 0xfbf3e0, az = 0x6f9fa8;
    M.caixaMapa([x - w, 0, z - p, x + w, h, z + p], 'reboco', cr);
    for (const [y, e] of [[0, 0.14], [3.4, 0.1], [7.4, 0.12], [h - 0.2, 0.22]]) M.bloco(x - w - e, y, z - p - e, x + w + e, y + (y ? 0.28 : 0.7), z + p + e, br, 'liso', 0.04);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) M.bloco(x + sx * (w - 0.25) - 0.3, 0, z + sz * (p - 0.25) - 0.3, x + sx * (w - 0.25) + 0.3, h, z + sz * (p - 0.25) + 0.3, br, 'liso', 0.04);
    for (const [c, a, n, L] of [[[x + w, z], [0, 1], [1, 0], d.d], [[x - w, z], [0, 1], [-1, 0], d.d], [[x, z - p], [1, 0], [0, -1], d.w], [[x, z + p], [1, 0], [0, 1], d.w]]) {
      const l = lado(M, c, a, n); porta(l, 0, 0x5f8f8a, 1.5, 2.5); janela(l, 0, 4.4, 1.1, 2.0, az);
      const ry = Math.atan2(n[0], n[1]);   // relógio
      for (const [R, e, cor] of [[1.12, 0.16, 0x7a6a55], [0.98, 0.2, 0xfdf8ea]]) { const g = torno([[0, e], [R - 0.04, e], [R, e - 0.04], [R, 0]], 24); g.rotateX(Math.PI / 2); M.em(g, c[0], 9.15, c[1], cor, 'liso', false, ry); }
      for (let i = 0; i < 12; i++) { const g = caixa(0.06, i % 3 ? 0.12 : 0.22, 0.03, 0.005); g.translate(0, 0.8, 0.215); g.rotateZ(i / 12 * 6.283); M.em(g, c[0], 9.15, c[1], 0x4a5560, 'liso', false, ry); }
      for (const [L2, a2, e] of [[0.5, -1.0, 0.09], [0.74, 0.9, 0.06]]) { const g = caixa(e, L2, 0.03, 0.01); g.translate(0, L2 / 2 - 0.06, 0.235); g.rotateZ(a2); M.em(g, c[0], 9.15, c[1], 0x4a5560, 'liso', false, ry); }
    }
    // sineira e telhado
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) M.bloco(x + sx * 1.7 - 0.3, h, z + sz * 2.3 - 0.3, x + sx * 1.7 + 0.3, h + 2.3, z + sz * 2.3 + 0.3, br, 'liso', 0.04, false);
    M.em(torno([[0, 1.5], [0.16, 1.45], [0.3, 1.2], [0.42, 0.5], [0.62, 0.16], [0.6, 0.1], [0, 0.2]], 12), x, h + 0.5, z, 0xe2b04a, 'liso', false);
    M.bloco(x - 2.3, h + 2.3, z - 2.9, x + 2.3, h + 2.6, z + 2.9, br, 'liso', 0.04, false);
    const t = torno([[0, 3.6], [0.35, 3.0], [2.0, 0.9], [3.5, 0]], 4, Math.PI / 4); t.scale(0.93, 1, 1.16); t.computeVertexNormals(); M.em(t, x, h + 2.6, z, az, 'telha', false);
    M.em(torno([[0, 1.1], [0.05, 0.9], [0.16, 0.5], [0, 0.3]], 8), x, h + 5.9, z, 0xe2b04a, 'liso', false);
  },
  caju(M, d) {
    const { x, y, z } = d;
    M.em(torno([[0, 0.5], [1.5, 0.5], [1.6, 0.4], [1.75, 0.1], [1.75, 0]], 8, Math.PI / 8), x, y, z, 0xe9dfca, 'liso');
    // pedúnculo gordinho, manchado do amarelo ao laranja, com a castanha em cima
    const aneis = [[0.5, 0.5, 0xf2cf62], [0.95, 0.8, 0xf2cb5c], [1.14, 1.3, 0xf1c455], [1.22, 1.9, 0xefbb4e], [1.34, 2.5, 0xecb04a], [1.5, 3.1, 0xe8a447], [1.56, 3.6, 0xe49a47], [1.42, 4.1, 0xe09149], [1.0, 4.48, 0xdc8a4a], [0.5, 4.6, 0xdc8a4a], [0, 4.6, 0xdc8a4a]];
    for (let i = 0; i < aneis.length - 1; i++) M.em(suaviza(torno([[aneis[i + 1][0], aneis[i + 1][1]], [aneis[i][0], aneis[i][1]]], 22), aneis, i), x, y, z, aneis[i][2], 'liso', false, 0, 0, 0.06);
    const arco = [], R = 0.62, gx = 0.78, gz = -0.62;
    for (let i = 0; i <= 10; i++) { const a = -0.55 + i / 10 * 3.5, e = Math.pow(Math.sin(Math.min(1, (i + 0.25) / 10.5) * Math.PI), 0.5) * (1.12 - i * 0.03), o = Math.cos(a) * R - 0.1; arco.push({ c: [x + o * gx, y + 5.15 + Math.sin(a) * R, z + o * gz], rx: 0.06 + 0.5 * e, rz: 0.06 + 0.55 * e, u: [Math.cos(a) * gx, Math.sin(a), Math.cos(a) * gz], w: [-gz, 0, gx] }); }
    M.geo(tubo(arco, 14), 0x8f8468, 'liso', false);
    for (const [ox, oz] of [[0.42, 0.5], [-0.42, 0.5]]) M.em(esfera(0.13, 1, 1.25, 0.5), x + ox * 0.9, y + 3.2, z + 1.36, 0x4a3b36, 'liso', false);   // carinha simpática voltada para o mar
  },
  perua(M, d, r) {
    const { x, z, c } = d, cr = 0xf6eeda, vi = 0x4f6c78;
    const corpo = new THREE.Shape([[-2.25, 0.42], [2.2, 0.42], [2.28, 0.6], [2.28, 1.15], [2.02, 1.98], [1.8, 2.1], [-2.05, 2.1], [-2.28, 1.9], [-2.3, 0.6]].map(p => new THREE.Vector2(...p)));
    const ex = (forma, larg, ch) => { const g = new THREE.ExtrudeGeometry(forma, { depth: larg - 2 * ch, bevelEnabled: true, bevelThickness: ch, bevelSize: ch, bevelOffset: -ch, bevelSegments: 2, steps: 1 }); g.deleteAttribute('uv'); g.translate(0, 0, -(larg - 2 * ch) / 2); g.rotateY(Math.PI / 2); return g; };
    M.em(ex(corpo, 1.94, 0.12), x, 0, z, cr);
    const saia = new THREE.Shape([[-2.33, 0.45], [2.24, 0.45], [2.32, 0.62], [2.32, 1.1], [-2.34, 1.1]].map(p => new THREE.Vector2(...p)));
    M.em(ex(saia, 2.0, 0.1), x, 0, z, c);
    for (const s of [-1, 1]) {
      for (const [a, b] of [[-1.95, -0.75], [-0.6, 0.45], [0.6, 1.62]]) M.bloco(x + s * 0.965, 1.28, z - b, x + s * 0.985, 1.85, z - a, vi, 'liso', 0.008, false);
      for (const k of [-1.4, 1.42]) for (const [R, e, cor] of [[0.4, 0.1, 0x4a4c50], [0.2, 0.125, 0xf0e6d0]]) { const g = torno([[0, e], [R - 0.03, e], [R, e - 0.03], [R, -0.1], [0, -0.1]], 16); g.rotateZ(-s * Math.PI / 2); M.em(g, x + s * 0.93, 0.4, z + k, cor, 'liso', false); }
      M.em(esfera(0.15, 1, 1, 0.4), x + s * 0.68, 0.9, z - 2.31, 0xfff3cf, 'liso', false); M.bloco(x + s * 0.72 - 0.1, 0.75, z + 2.33, x + s * 0.72 + 0.1, 1.0, z + 2.36, 0xc8705a, 'liso', 0.01, false);
    }
    const pb = caixa(1.62, 0.66, 0.03, 0.01); pb.rotateX(0.3); M.em(pb, x, 1.52, z - 2.19, vi, 'liso', false); M.bloco(x - 0.75, 1.3, z + 2.28, x + 0.75, 1.82, z + 2.3, vi, 'liso', 0.008, false);
    M.bloco(x - 1.02, 0.42, z - 2.42, x + 1.02, 0.58, z - 2.28, 0xd9dcd6, 'liso', 0.03); M.bloco(x - 1.02, 0.42, z + 2.3, x + 1.02, 0.58, z + 2.44, 0xd9dcd6, 'liso', 0.03);
    for (const k of [-1.5, 0.1, 1.6]) M.bloco(x - 0.85, 2.1, z + k - 0.04, x + 0.85, 2.2, z + k + 0.04, 0x8d6b4c, 'liso', 0.01, false);
    M.bloco(x - 0.72, 2.2, z - 1.4, x + 0.1, 2.55, z - 0.2, 0xc79a66, 'ripas'); frutas(M, x - 0.31, 2.52, z - 0.8, 0.7, 1.05, 'laranja', r); M.bloco(x - 0.5, 2.2, z + 0.2, x + 0.7, 2.5, z + 1.5, 0x8fae9c, 'liso', 0.06);
  },
  quiosque(M, d) {
    const t = torno([[0, 1.5], [0.2, 1.4], [d.w * 0.72, 0], [d.w * 0.69, -0.1]], 4, Math.PI / 4); t.scale(1, 1, d.d / d.w); t.computeVertexNormals(); M.em(t, d.x, d.y, d.z, 0xd9b979, 'telha', false);
    for (const s of [-1, 1]) { const l = lado(M, [d.x, d.z + s * 1.4], [1, 0], [0, s]); l.b(-1.7, 2.1, 1.7, 3.6, 0, 0.05, 0x5f4a3a); l.b(-1.9, 2.0, 1.9, 2.1, 0, 0.4, 0xdfbf8c); toldo(l, 0, 4, 3.85, 0.8, s < 0 ? 3 : 1); }
  },
  fonte(M, d) {
    QUEBRA.fontes.push(d);
    M.em(torno([[0, 0.9], [d.r - 0.2, 0.9], [d.r - 0.18, 1.0], [d.r + 0.05, 1.0], [d.r + 0.1, 0.86], [d.r, 0.8]], 16), d.x, 0, d.z, 0xf0e6d0);
    if (!M.rico) M.em(torno([[0, 0.965], [d.r - 0.2, 0.965]], 16), d.x, 0, d.z, 0x8cc5cc, 'liso', false);   // fora do Baixo a água é de agua.js
    M.em(torno([[0, 2.0], [0.1, 1.95], [0.14, 1.7], [0.5, 1.6], [0.52, 1.54], [0.14, 1.45], [0.12, 1.1], [0.2, 0.95]], 12), d.x, 0, d.z, 0xf0e6d0);
  },
  // fachadas que fecham um lado do mapa: c = meio da frente, a = direção, n = para dentro, L = comprimento
  fileira(M, d, r) {
    const { c, a, n, L } = d, cores = d.cores || [0x96bba7, 0xeac989, 0xf0e4c8, 0xd8a689, 0xb4aac2, 0xbdcb9b, 0xe0bbb5, 0x95babd];
    let t = -L / 2, k = n[0] > 0 ? 0 : 3;
    while (t < L / 2 - 1) {
      let w = d.armazem ? 10.5 : 5 + r() * 2.6; if (L / 2 - t - w < (d.armazem ? 8 : 4)) w = L / 2 - t;
      const h = d.armazem ? 6.4 : (d.alto || 6.8) + r() * 2.6, cor = d.armazem ? [0xd9ad92, 0xe2c9a4, 0xaec2b6][k++ % 3] : cores[(k++ * 3) % cores.length], m = t + w / 2, cx = c[0] + a[0] * m, cz = c[1] + a[1] * m;
      const q = [cx - a[0] * w / 2, cx + a[0] * w / 2 - n[0] * 5].sort((p, u) => p - u), v = [cz - a[1] * w / 2, cz + a[1] * w / 2 - n[1] * 5].sort((p, u) => p - u);
      M.caixaMapa([q[0], 0, v[0], q[1], h, v[1]], d.armazem ? 'tijolo' : 'reboco', cor);
      const l = lado(M, [cx, cz], a, n);
      if (d.armazem) galpao(l, w, h, cor); else { fachada(l, w, h, r, r() < 0.35); frontao(l, w, h, cor, k % 3); laje(M, q[0], v[0], q[1], v[1], h, cor); }
      t += w;
    }
  },
  armazem(M, d) {
    const { x0, x1, z0, z1, h, c } = d, m = (z0 + z1) / 2, T2 = h + 2.3, cl = 0xf3e8d0;
    // duas águas com lanternim e empenas de tijolo
    for (const [za, zb] of [[z1 + 0.5, m], [z0 - 0.5, m]]) { const p = [[x0 - 0.4, h, za], [x1 + 0.4, h, za], [x1 + 0.4, T2, zb], [x0 - 0.4, T2, zb]]; M.pano(...(za > m ? p : [p[1], p[0], p[3], p[2]]), 0xb9c4bd, 'ondulado', 0x8d9690); }
    for (const x of [x0 + 0.05, x1 - 0.05]) M.pano([x, h, z0], [x, h, z1], [x, T2 - 0.15, m], [x, T2 - 0.15, m], c, 'tijolo');
    M.bloco(x0 + 2, T2 - 0.5, m - 1.1, x1 - 2, T2 + 0.6, m + 1.1, cl, 'ripas', 0.04, false); M.bloco(x0 + 1.8, T2 + 0.6, m - 1.35, x1 - 1.8, T2 + 0.74, m + 1.35, 0xb9c4bd, 'liso', 0.04, false);
    // pilares claros nos cantos, cinta e molduras das portas
    for (const x of [x0, x1]) for (const z of [z0, z1]) M.bloco(x - 0.28, 0, z - 0.28, x + 0.28, h, z + 0.28, cl, 'liso', 0.05);
    for (const z of [z0, z1]) M.bloco(x0, 5.1, z - 0.07, x1, 5.35, z + 0.07, cl, 'liso', 0.03, false);
    for (const [a, b, z, n, alto] of d.portas || []) for (const [p, q, y0, y1] of [[a - 0.2, a, 0, alto + 0.2], [b, b + 0.2, 0, alto + 0.2], [a, b, alto, alto + 0.2]]) M.bloco(p, y0, z + Math.min(0, n * 0.1) - 0.02, q, y1, z + Math.max(0, n * 0.1) + 0.02, 0xe6b85c, 'liso', 0.02, false);
    garoupa(M, d.placa, 4.35, z1 + 0.16, 1.25, d.peixe);
    for (const x of [x0 + 3.2, x1 - 3.2]) { for (const z of [z1 - 3.4, z1 - 7]) { M.bloco(x - 0.015, 4.7, z - 0.015, x + 0.015, 5.6, z + 0.015, 0x56635f, 'liso', 0.004, false); M.em(torno([[0.08, 4.75], [0.42, 4.5], [0.4, 4.47], [0.07, 4.7]], 12), x, 0, z, 0x5fa08c, 'liso', false); M.em(bola(0.13), x, 4.52, z, 0xfff0c4, 'liso', false); } boia(M, x + (x < d.placa ? -1 : 1), 2.35, z0 + 0.48, 0); }
  },
  conteiner(M, d) {
    const { x, y, z, aoLongoX, c } = d, [w, p] = aoLongoX ? [3, 1.2] : [1.2, 3], esc = new THREE.Color(c).multiplyScalar(0.78), cl = new THREE.Color(c).lerp(new THREE.Color(0xffffff), 0.25);
    for (const i of [-1, 1]) for (const k of [-1, 1]) M.bloco(x + i * w - 0.09, y, z + k * p - 0.09, x + i * w + 0.09, y + 2.62, z + k * p + 0.09, esc, 'liso', 0.02);
    for (const h of [0.02, 2.5]) for (const k of [-1, 1]) { M.bloco(x - w, y + h, z + k * p - 0.05, x + w, y + h + 0.12, z + k * p + 0.05, esc, 'liso', 0.015, false); M.bloco(x + k * w - 0.05, y + h, z - p, x + k * w + 0.05, y + h + 0.12, z + p, esc, 'liso', 0.015, false); }
    for (const k of [-1, 1]) {   // portas: folhas, trancas e faixa do número
      const l = aoLongoX ? lado(M, [x + k * w, z], [0, 1], [k, 0]) : lado(M, [x, z + k * p], [1, 0], [0, k]), g = lado(M, aoLongoX ? [x, z + k * p] : [x + k * w, z], aoLongoX ? [1, 0] : [0, 1], aoLongoX ? [0, k] : [k, 0]);
      for (const s of [-1, 1]) { l.b(s * 0.54 - 0.5, y + 0.16, s * 0.54 + 0.5, y + 2.44, 0, 0.05, cl, 'liso', false); for (const u of [0.2, 0.8]) l.b(s * u - 0.025, y + 0.14, s * u + 0.025, y + 2.46, 0.04, 0.1, 0xd9ded6, 'liso', false); }
      const q = g.pt(0, 0.01); cola(M, marcaDe(x, z), q[0], y + 1.45, q[1], g.n, 2.9);
    }
  },
  bobina(M, d) {   // carretel de cabo deitado
    M.em(torno([[0, 1.5], [0.75, 1.5], [0.75, 1.38], [0.5, 1.38], [0.5, 0.12], [0.75, 0.12], [0.75, 0], [0, 0]], 18), d.x, 0, d.z, 0xc79a66, 'madeira');
    M.em(torno([[0.5, 1.3], [0.62, 1.26], [0.66, 0.75], [0.62, 0.24], [0.5, 0.2]], 18), d.x, 0, d.z, 0x5d8b92, 'ondulado'); M.em(torno([[0, 1.53], [0.14, 1.53], [0.14, 1.5]], 10), d.x, 0, d.z, 0x6b5a48, 'liso', false);
  },
  cabeco(M, d) { M.em(torno([[0, 0.6], [0.3, 0.58], [0.34, 0.48], [0.26, 0.38], [0.18, 0.3], [0.2, 0.1], [0.32, 0.04], [0.32, 0]], 12), d.x, 0, d.z, 0x56635f); M.em(torno([[0.24, 0.26], [0.3, 0.2], [0.24, 0.12]], 12), d.x, 0, d.z, 0xe6dcc2, 'liso', false); },
  coqueiro(M, d, r) {
    const { x, z, w } = d, dx = (r() - 0.5) * 1.6, dz = (r() - 0.5) * 1.6, H = 5.6 + r() * 1.2;
    M.bloco(x - w / 2, 0, z - w / 2, x + w / 2, 0.55, z + w / 2, 0xe4d8bf, 'pedra', 0.05); M.bloco(x - w / 2 + 0.14, 0.5, z - w / 2 + 0.14, x + w / 2 - 0.14, 0.6, z + w / 2 - 0.14, 0x8d7355, 'terra');
    const an = [0, 0.3, 0.6, 1].map(t => ({ c: [x + dx * t * t, 0.5 + (H - 0.5) * t, z + dz * t * t], rx: 0.2 - t * 0.08, rz: 0.2 - t * 0.08 })); M.geo(tubo(an, 7), 0xa98a66, 'ripas');
    for (let i = 0; i < 9; i++) {   // palmas em dobra, caídas na ponta
      const a = i / 9 * 6.283 + r() * 0.3, c = Math.cos(a), s = Math.sin(a), L = 2.1 + r() * 0.5, o = [x + dx, H, z + dz], cor = [0x86a862, 0x769c62, 0x97b56a][i % 3];
      const pt = (t, l) => [o[0] + c * L * t - s * l, o[1] + Math.sin(t * 2.5) * 0.65 - t * t * 1.1 - Math.abs(l) * 0.35, o[2] + s * L * t + c * l];
      for (const [t0, t1, l0, l1] of [[0, 0.5, 0.1, 0.42], [0.5, 1, 0.42, 0.05]]) for (const m of [-1, 1]) M.pano(pt(t0, 0), pt(t1, 0), pt(t1, m * l1), pt(t0, m * l0), cor, 'liso', new THREE.Color(cor).multiplyScalar(0.8));
    }
    for (let i = 0; i < 4; i++) M.em(bola(0.15), x + dx + Math.cos(i * 1.6) * 0.22, H - 0.18, z + dz + Math.sin(i * 1.6) * 0.22, 0xb98f5c, 'liso', false);
  },
  canoa(M, d) { for (const s of [-1, 1]) M.bloco(d.x + s * 1.5 - 0.12, 0, d.z - 0.7, d.x + s * 1.5 + 0.12, 0.5, d.z + 0.7, 0x9a7650, 'madeira'); casco(M, d.x, 0.25, d.z, 2.6, 0.85, 1.1, d.c, 0xf3ead6); for (const k of [-1.1, 0.1, 1.2]) M.bloco(d.x + k - 0.16, 1.18, d.z - 0.68, d.x + k + 0.16, 1.26, d.z + 0.68, 0xc79a66, 'madeira', 0.01, false); M.em(torno([[0, 2], [0.045, 2], [0.045, -2], [0, -2]], 6), d.x, 1.38, d.z + 0.2, 0xdfbf8c, 'liso', false, 0.12, 0, Math.PI / 2); },
  ancora(M, d) {
    const { x, z } = d, fe = 0x4f7f86, e = (x0, y0, x1, y1, t = 0.2) => M.bloco(x + x0, y0, z - t, x + x1, y1, z + t, fe, 'liso', 0.06);
    M.bloco(x - 1.3, 0, z - 1.3, x + 1.3, 0.9, z + 1.3, 0xe4d8bf, 'pedra', 0.06); M.bloco(x - 1.42, 0.78, z - 1.42, x + 1.42, 0.92, z + 1.42, 0xf3ead6, 'liso', 0.04);
    e(-0.16, 0.9, 0.16, 3.5); e(-0.75, 2.9, 0.75, 3.12, 0.16);
    const arco = []; for (let i = 0; i <= 10; i++) { const a = Math.PI * (1.08 + i / 10 * 0.84); arco.push({ c: [x + Math.cos(a) * 1.05, 2.15 + Math.sin(a) * 1.05, z], rx: 0.2 - Math.abs(i - 5) * 0.012, rz: 0.2 - Math.abs(i - 5) * 0.012, u: [Math.cos(a), Math.sin(a), 0] }); } M.geo(tubo(arco, 8), fe);
    for (const s of [-1, 1]) { const g = new THREE.ConeGeometry(0.34, 0.6, 4); M.em(g, x + s * 1.05, 2.0, z, fe, 'liso', true, 0, 0, s * 0.35); }
    const an = new THREE.TorusGeometry(0.3, 0.08, 8, 18); an.deleteAttribute('uv'); M.em(an, x, 3.78, z, fe, 'liso', false);
  },
  balsa(M, d) {   // costados, defensas de pneu, janelas da cabine, casa do leme e chaminé
    const cr = 0xf3ead6, ve = 0x3f7f7a, am = 0xe6b85c, P = d.passadico;
    for (const l of [-1, 1]) {
      M.bloco(-15, 1.02, l * 5 - 0.05, 15, 1.18, l * 5 + 0.05, cr, 'liso', 0.02, false);
      for (const x of [-9.3, -8, -4.4, -2.8, 2.8, 4.4, 8, 9.3]) { const g = new THREE.TorusGeometry(0.3, 0.12, 6, 14); g.deleteAttribute('uv'); M.em(g, x, 0.6, l * 5.06, 0x54585c, 'liso', false); }
      for (const s of [-1, 1]) {
        const w = lado(M, [s * 3.95, l * 5], [1, 0], [0, l]), i = lado(M, [s * 3.95, l * 3.1], [1, 0], [0, -l]);
        for (const f of [w, i]) { f.b(-2.55, 3.75, 2.55, 3.95, 0, 0.07, am, 'liso', false); for (const u of [-1.6, 0, 1.6]) { f.b(u - 0.55, 2.3, u + 0.55, 3.3, 0, 0.05, 0xd8c8a8, 'liso', false); f.b(u - 0.46, 2.39, u + 0.46, 3.21, 0.02, 0.07, 0x5a7884, 'liso', false); } }
        boia(M, s * 1.75, 3.0, l * 5.1, 0);
      }
    }
    for (const [x0, z0, x1, z1] of [[-1.8, -1.4, 1.8, 1.4]]) {
      M.caixaMapa([x0, P, z0, x1, 6.8, z1], 'liso', cr); M.bloco(x0 - 0.35, 6.8, z0 - 0.35, x1 + 0.35, 6.98, z1 + 0.35, ve, 'liso', 0.05, false); M.bloco(x0 - 0.04, P + 0.02, z0 - 0.04, x1 + 0.04, P + 0.5, z1 + 0.04, am, 'liso', 0.02);
      for (const [c, a, n, L] of [[[x1, 0], [0, 1], [1, 0], 2.8], [[x0, 0], [0, 1], [-1, 0], 2.8], [[0, z0], [1, 0], [0, -1], 3.6], [[0, z1], [1, 0], [0, 1], 3.6]]) { const l = lado(M, c, a, n), k = L > 3 ? 3 : 2; for (let i = 0; i < k; i++) { const u = (i - (k - 1) / 2) * 1.12; l.b(u - 0.46, 5.4, u + 0.46, 6.35, 0, 0.06, 0x54707a, 'liso', false); } }
    }
    M.em(torno([[0, 3], [0.5, 3], [0.55, 2.9], [0.6, 0]], 14), 0.6, 6.95, 0, cr, 'liso', false); M.em(torno([[0.62, 2.3], [0.62, 1.5]], 14), 0.6, 6.95, 0, 0xc8694f, 'liso', false);
    M.em(torno([[0, 3.6], [0.04, 3.6], [0.06, 0]], 6), -1.2, 6.95, 0, 0x8b9a9c, 'liso', false); M.pano([-1.2, 10.4, 0], [-2.5, 10.2, 0.2], [-2.5, 9.6, 0.2], [-1.2, 9.7, 0], am);
  },
  farol(M, d) {
    const { x, z } = d, cr = 0xf7edd8, te = 0xc8694f, e = Math.PI / 8;
    M.caixaMapa([x - 2, 0, z - 2, x + 2, 5.9, z + 2], 'reboco', cr); M.bloco(x - 2.12, 0, z - 2.12, x + 2.12, 0.6, z + 2.12, 0xd8ccb2, 'pedra', 0.05); M.bloco(x - 2.2, 5.8, z - 2.2, x + 2.2, 6.15, z + 2.2, te, 'liso', 0.06, false);
    for (const s of [-1, 1]) for (const k of [-1, 1]) M.bloco(x + s * 1.86 - 0.2, 0, z + k * 1.86 - 0.2, x + s * 1.86 + 0.2, 5.8, z + k * 1.86 + 0.2, te, 'liso', 0.04);
    for (const s of [-1, 1]) { const l = lado(M, [x, z + s * 2], [1, 0], [0, s]); l.b(-0.75, 3.0, 0.75, 5.35, 0, 0.07, 0xe6b85c, 'liso', false); l.b(-0.6, 3.0, 0.6, 5.2, 0.02, 0.1, 0x3f7f7a, 'ripas', false); }
    const alt = [6.1, 8.2, 10.3, 12.4, 14.5, 16.6], R = h => 1.95 - (h - 6.1) * 0.062;
    for (let i = 0; i < 5; i++) M.em(torno([[R(alt[i + 1]), alt[i + 1]], [R(alt[i]), alt[i]]], 20), x, 0, z, i & 1 ? te : cr, 'liso', false);
    for (const h of [8.9, 12.9]) for (const s of [-1, 1]) M.bloco(x - 0.28, h, z + s * R(h) - 0.12, x + 0.28, h + 0.8, z + s * R(h) + 0.04, 0x54707a, 'liso', 0.02, false);
    M.em(torno([[0, 16.95], [2.0, 16.95], [2.05, 16.8], [1.3, 16.5]], 20), x, 0, z, 0xe6dcc2, 'liso', false);
    for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; M.bloco(x + Math.cos(a) * 1.9 - 0.03, 16.9, z + Math.sin(a) * 1.9 - 0.03, x + Math.cos(a) * 1.9 + 0.03, 17.7, z + Math.sin(a) * 1.9 + 0.03, te, 'liso', 0.005, false); }
    M.em(torno([[1.95, 17.75], [1.95, 17.66]], 20), x, 0, z, te, 'liso', false);
    M.em(torno([[0.95, 18.9], [0.95, 16.95]], 8, e), x, 0, z, 0xffefb8, 'liso', false); for (let i = 0; i < 8; i++) { const a = e + i / 8 * 6.283; M.bloco(x + Math.cos(a) * 0.96 - 0.05, 16.95, z + Math.sin(a) * 0.96 - 0.05, x + Math.cos(a) * 0.96 + 0.05, 18.9, z + Math.sin(a) * 0.96 + 0.05, 0x4f6c78, 'liso', 0.01, false); }
    M.em(torno([[0, 20.6], [0.08, 20.1], [0.3, 19.9], [0.9, 19.3], [1.2, 18.85], [0, 18.85]], 16), x, 0, z, te, 'liso', false);
  },
  guindaste(M, d) {
    const { x, y, z } = d, am = 0xe6b23f, es = 0x5b6b6c, B = (x0, y0, z0, x1, y1, z1, c = am, e = 'liso') => M.bloco(x + x0, y + y0, z + z0, x + x1, y + y1, z + z1, c, e, 0.04);
    const viga = (a, b, R = 0.09, c = am) => { const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b), g = caixa(R * 2, p.distanceTo(q), R * 2, 0.01); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.clone().sub(p).normalize())); p.add(q).multiplyScalar(0.5); M.em(g, p.x, p.y, p.z, c, 'liso', false); };
    B(-1.25, 0, -1.25, 1.25, 2.4, 1.25, am); B(-1.3, 0.2, -1.3, 1.3, 0.55, 1.3, es); B(-1.3, 2.0, -1.3, 1.3, 2.25, 1.3, es);
    M.em(torno([[0, 3.0], [1.0, 3.0], [1.0, 2.4]], 16), x, y, z, es);
    // cabine giratória, contrapeso e lança treliçada sobre o pátio
    B(-1.25, 3.0, -1.25, 1.25, 5.4, 1.25, am); B(-1.45, 5.4, -1.45, 1.45, 5.6, 1.45, 0xf3ead6); B(-1.0, 3.9, -1.32, 1.0, 5.0, -1.22, 0x54707a); for (const s of [-1, 1]) B(s * 1.28 - 0.05, 3.9, -0.9, s * 1.28 + 0.05, 5.0, 0.2, 0x54707a); B(-1.1, 3.2, 1.25, 1.1, 4.8, 2.5, es);
    const p0 = [x, y + 5.2, z - 1.1], p1 = [x, y + 15.2, z - 14.5], em = (t, u, v) => [x + u, p0[1] + (p1[1] - p0[1]) * t + v * 0.8, p0[2] + (p1[2] - p0[2]) * t + v * 0.6], L = t => 0.75 - t * 0.5;
    for (const u of [-1, 1]) for (const v of [-0.5, 0.5]) viga(em(0, u * L(0), v), em(1, u * L(1), v * 0.4), 0.09);
    for (let i = 0; i < 9; i++) { const a = i / 9, b = (i + 1) / 9; for (const u of [-1, 1]) viga(em(a, u * L(a), -0.5 + a * 0.3), em(b, u * L(b), 0.5 - b * 0.3), 0.05); viga(em(a, -L(a), 0.5 - a * 0.3), em(b, L(b), 0.5 - b * 0.3), 0.05); }
    viga([x, y + 8.4, z + 1.6], [x, y + 5.4, z + 1.0], 0.12); viga([x, y + 8.4, z + 1.6], em(0.97, 0, 0.3), 0.03, es); viga([x, y + 8.4, z + 1.6], [x, y + 4.6, z + 2.4], 0.05, es);
    const g = p1; viga([g[0], g[1], g[2]], [g[0], 11.4, g[2]], 0.03, es);   // contêiner pendurado
    for (const s of [-1, 1]) viga([g[0], 11.4, g[2]], [g[0] + s * 2.6, 10.1, g[2]], 0.03, es); M.caixaMapa([g[0] - 3, 7.5, g[2] - 1.2, g[0] + 3, 10.1, g[2] + 1.2], 'ondulado', 0xb07d8e); ENFEITE.conteiner(M, { x: g[0], y: 7.5, z: g[2], aoLongoX: true, c: 0xb07d8e });
  },
  barco(M, d) {   // traineira atracada fora da mureta
    const { x, y, z, c } = d, cr = 0xf3ead6, k = d.k || 1; casco(M, x, y - 0.5, z, 5.2 * k, 1.5 * k, 2.1 * k, c, cr);
    M.bloco(x - 2.6 * k, y + 1.2 * k, z - 0.9 * k, x - 0.2 * k, y + 3.2 * k, z + 0.9 * k, cr, 'liso', 0.06, false); M.bloco(x - 2.9 * k, y + 3.2 * k, z - 1.1 * k, x + 0.1 * k, y + 3.4 * k, z + 1.1 * k, c, 'liso', 0.05, false);
    for (const s of [-1, 1]) for (const u of [-2, -1]) M.bloco(x + (u - 0.3) * k, y + 2.2 * k, z + s * 0.9 * k - 0.03, x + (u + 0.3) * k, y + 2.8 * k, z + s * 0.9 * k + 0.03, 0x54707a, 'liso', 0.01, false);
    M.em(torno([[0, 6 * k], [0.06, 6 * k], [0.1, 1]], 6), x + 1.2 * k, y, z, 0xb98f5f, 'liso', false); M.pano([x + 1.2 * k, y + 5.8 * k, z], [x + 4.9 * k, y + 1.9 * k, z], [x + 4.9 * k, y + 1.94 * k, z], [x + 1.2 * k, y + 5.84 * k, z], 0x7d7466);
    for (let i = 0; i < 5; i++) { const t = (i + 0.5) / 6, px = x + (1.2 + 3.7 * t) * k, py = y + (5.8 - 3.9 * t) * k; M.pano([px, py, z], [px + 0.45, py - 0.47, z], [px + 0.1, py - 0.85, z], [px, py - 0.4, z], [0xe6b85c, 0x5fa08c, 0xf3ead6, 0x8f86b8][i % 4]); }
  },
  // --- Laje das Pipas
  tanque(M, d) {   // caixa d'água: corpo cônico com frisos e tampa; a grande ganha cinta e número de anéis
    const R = d.w / 2, h = d.h, y = d.y || 0, c = new THREE.Color(d.c), esc = c.clone().multiplyScalar(0.82);
    M.em(torno([[0, h], [R * 0.3, h - 0.02], [R * 0.85, h - 0.12], [R, h - 0.2], [R, h - 0.34], [R * 0.93, h - 0.38]], 20), d.x, y, d.z, esc);
    const f = d.grande ? 4 : 2, yy = k => (h - 0.38) * k / f; for (let k = 0; k < f; k++) M.em(torno([[R * (0.86 + 0.07 * (k + 1) / f), yy(k + 1)], [R * (0.9 + 0.07 * (k + 1) / f), yy(k + 1) - 0.05], [R * (0.84 + 0.07 * k / f), yy(k) + 0.03], [R * (0.84 + 0.07 * k / f), yy(k)]], 20), d.x, y, d.z, c);
    M.em(torno([[0.16, h + 0.06], [0.16, h - 0.1]], 10), d.x, y, d.z, 0xf3ead6, 'liso', false); M.bloco(d.x + R * 0.8, y + 0.12, d.z - 0.06, d.x + R + 0.14, y + 0.24, d.z + 0.06, 0xf3ead6, 'liso', 0.02, false);
  },
  churrasqueira(M, d) {
    const { x, y, z } = d, w = 0.75, p = 0.55;
    M.caixaMapa([x - w, y, z - p, x + w, y + 0.85, z + p], 'tijolo', 0xc98f6b); for (const k of [-1, 1]) M.bloco(x + k * w - k * 0.14 - 0.14, y + 0.85, z - p, x + k * w - k * 0.14 + 0.14, y + 1.5, z + p, 0xc98f6b, 'tijolo', 0.02);
    M.bloco(x - w - 0.06, y + 0.8, z - p - 0.06, x + w + 0.06, y + 0.92, z + p + 0.06, 0xf3ead6, 'liso', 0.02); for (let i = -3; i <= 3; i++) M.bloco(x + i * 0.13 - 0.015, y + 1.12, z - p + 0.05, x + i * 0.13 + 0.015, y + 1.15, z + p - 0.05, 0x6b7473, 'liso', 0.004, false);
    for (let i = 0; i < 8; i++) M.em(bola(0.09, 0), x - 0.4 + (i % 4) * 0.27, y + 0.96, z - 0.2 + (i >> 2) * 0.4, i % 3 ? 0x5a4a44 : 0xe9a45c, 'liso', false, i);
    for (const [i, c] of [[-0.3, 0xb5714f], [0.02, 0xc98a5a], [0.3, 0xa9684a]]) M.bloco(x + i - 0.1, y + 1.15, z - 0.3, x + i + 0.1, y + 1.23, z + 0.3, c, 'liso', 0.03, false);
    M.bloco(x - w, y + 1.5, z - p, x + w, y + 1.72, z + p, 0xf3ead6, 'liso', 0.04);
    // chaminé que atravessa o telhado e segura a pipa gigante
    M.bloco(x - 0.35, y + 1.7, z - 0.3, x + 0.35, d.teto + 1.5, z + 0.3, 0xc98f6b, 'tijolo', 0.03); M.bloco(x - 0.48, d.teto + 1.5, z - 0.42, x + 0.48, d.teto + 1.66, z + 0.42, 0xf3ead6, 'liso', 0.03, false);
    M.em(torno([[0, 4.2], [0.05, 4.2], [0.08, 0]], 8), x, d.teto + 1.6, z, 0xb98f5f, 'liso', false); pipa(M, x, d.teto + 6.6, z, 1.75, [0xe6b23f, 0x4f9a94, 0xf3ead6, 0x8f86b8], 0.8, 0.1);
  },
  puxadinho(M, d) {
    const { s, x0, x1, z0, z1, h, c, portas } = d, cl = 0xf7edd8, q = (a0, y0, b0, a1, y1, b1, cor, est, oc) => M.bloco(s * a0, y0, s * b0, s * a1, y1, s * b1, cor, est, 0.015, oc);
    for (const [eixo, a, b, p, n] of portas) for (const [u, v, y0, y1] of [[a - 0.14, a, 0, 2.44], [b, b + 0.14, 0, 2.44], [a, b, 2.3, 2.44]]) eixo === 'x' ? q(u, y0, p - 0.06 * n - (n < 0 ? 0 : 0), v, y1, p + 0.09 * n, cl, 'liso', false) : q(p - 0.06 * n, y0, u, p + 0.09 * n, y1, v, cl, 'liso', false);
    for (const x of [x0, x1]) for (const z of [z0, z1]) q(x - 0.1, 0, z - 0.1, x + 0.1, h, z + 0.1, cl, 'liso', true);   // cantoneiras
    q(x0 - 0.12, h - 0.02, z0 - 0.12, x1 + 0.12, h + 0.14, z0 + 0.02, cl, 'liso', false); q(x0 - 0.12, h - 0.02, z1 - 0.02, x1 + 0.12, h + 0.14, z1 + 0.12, cl, 'liso', false); q(x0 - 0.12, h - 0.02, z0, x0 + 0.02, h + 0.14, z1, cl, 'liso', false); q(x1 - 0.02, h - 0.02, z0, x1 + 0.12, h + 0.14, z1, cl, 'liso', false);
    for (const [a, b, z, n] of [[10.2, 12, z0, -1], [6, 7.6, z1, 1]]) { q(a - 0.1, 0.9, z, b + 0.1, 1.0, z + n * 0.2, cl, 'liso', false); q(a - 0.12, 2.0, z, b + 0.12, 2.12, z + n * 0.12, cl, 'liso', false); toldo(lado(M, [s * (a + b) / 2, s * z], [1, 0], [0, s * n]), 0, b - a + 0.5, 2.12, 0.7, s > 0 ? 0 : 1); }
    q(x1, 1.7, 7.0, x1 + 0.42, 2.3, 8.0, 0xe6e6de, 'liso', false); const g = torno([[0, 0.02], [0.2, 0.02], [0.24, 0]], 14); g.rotateZ(-s * Math.PI / 2); M.em(g, s * (x1 + 0.42), 2.0, s * 7.5, 0x8b9a9c, 'liso', false);   // ar-condicionado
    q(5.5, 0.02, 10.2, 7.3, 0.04, 12.2, s > 0 ? 0x9fb7a8 : 0xd9b98c, 'ripas', false); q(12.35, 0.9, 11, 12.6, 1.9, 12.3, 0x54605f, 'liso', false);   // tapete e televisão
  },
  sofa(M, d) { const { x, z, s } = d, c = s > 0 ? 0x7f9fb0 : 0xc9a27f, e = new THREE.Color(c).multiplyScalar(0.85); M.bloco(x - 0.95, 0.1, z - 0.45, x + 0.95, 0.42, z + 0.45, e, 'liso', 0.06); for (const k of [-1, 1]) { M.bloco(x + k * 0.85 - 0.12, 0.1, z - 0.45, x + k * 0.85 + 0.12, 0.62, z + 0.45, c, 'liso', 0.07); M.bloco(x + k * 0.37 - 0.35, 0.4, z - 0.36, x + k * 0.37 + 0.35, 0.56, z + 0.4, c, 'liso', 0.06, false); } M.bloco(x - 0.95, 0.4, z + s * 0.3 - 0.14, x + 0.95, 0.82, z + s * 0.3 + 0.14, c, 'liso', 0.07); },
  toto(M, d) {   // mesa de totó
    const { x, z } = d; for (const a of [-0.68, 0.68]) for (const b of [-0.36, 0.36]) M.bloco(x + a - 0.06, 0, z + b - 0.06, x + a + 0.06, 0.62, z + b + 0.06, 0x8a6446, 'liso', 0.01);
    M.bloco(x - 0.8, 0.6, z - 0.47, x + 0.8, 0.96, z + 0.47, 0xb98f5f, 'madeira', 0.03); M.bloco(x - 0.7, 0.955, z - 0.38, x + 0.7, 0.975, z + 0.38, 0x8fb063, 'liso', 0.005, false);
    for (let i = 0; i < 5; i++) { const a = -0.56 + i * 0.28, cor = i & 1 ? 0xe6b85c : 0x5f8f9f; M.bloco(x + a - 0.015, 1.05, z - 0.72, x + a + 0.015, 1.08, z + 0.72, 0xd9ded6, 'liso', 0.004, false); for (const b of [-0.2, 0, 0.2]) M.bloco(x + a - 0.04, 0.98, z + b - 0.03, x + a + 0.04, 1.16, z + b + 0.03, cor, 'liso', 0.015, false); M.bloco(x + a - 0.04, 1.02, z + (i & 1 ? 0.7 : -0.84), x + a + 0.04, 1.1, z + (i & 1 ? 0.84 : -0.7), 0x54605f, 'liso', 0.02, false); }
  },
  tijolos(M, d) {   // pilha de tijolo baiano: furos nas pontas
    const { x, z, w, h } = d, p = d.d, al = w > p, n = 5, m = 4, L = Math.max(w, p), C = Math.min(w, p);
    for (let k = 0; k < n; k++) for (let i = 0; i < m; i++) {
      if (k === n - 1 && i === m - 1) continue;
      const y0 = k * h / n, a0 = -L / 2 + i * L / m, f = ((i * 7 + k * 3) % 5) * 0.008, cor = [0xd08f68, 0xc98562, 0xd99b74][(i + k * 2) % 3];
      const B = (u0, v0, u1, v1, ya, yb, c, e) => (al ? M.bloco(x + u0, ya, z + v0, x + u1, yb, z + v1, c, 'liso', e, e > 0.01) : M.bloco(x + v0, ya, z + u0, x + v1, yb, z + u1, c, 'liso', e, e > 0.01));
      B(a0 + 0.01, -C / 2 + f, a0 + L / m - 0.01, C / 2 - f, y0 + 0.006, y0 + h / n - 0.006, cor, 0.015);
      for (const s of [-1, 1]) for (const q of [0.28, 0.72]) B(a0 + L / m * q - 0.055, s * (C / 2 - f) - 0.004, a0 + L / m * q + 0.055, s * (C / 2 - f) + 0.004, y0 + 0.07, y0 + h / n - 0.07, 0x7d4f3a, 0.003);
    }
  },
  mural(M, d) {   // biombo pintado: sol, morro e pipas de um lado; ondas e peixes do outro
    const { s, z, w, b } = d, cr = 0xfaf2df; M.bloco(s * d.x - s * 0.05, 2.46, s * (z - w / 2) - s * 0.05, s * d.x2 + s * 0.05, 2.6, s * (z + w / 2) + s * 0.05, cr, 'liso', 0.03, false);
    for (const k of [-1, 1]) {
      const l = lado(M, [s * (k < 0 ? d.x : d.x2), s * z], [0, 1], [s * k, 0]); l.b(-w / 2 + 0.1, 0.06, w / 2 - 0.1, 0.4, 0, 0.03, b ? 0x5f9fa8 : 0x8fb063, 'liso', false);
      const tri = (u0, y0, u1, y1, u2, y2, c, e) => { const P = (u, y) => { const q = l.pt(u, e); return [q[0], y, q[1]]; }; M.pano(P(u0, y0), P(u1, y1), P(u2, y2), P(u2, y2), c); };
      if (b) for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) tri(-w / 2 + 0.15 + i * 0.68, 0.4 + j * 0.5, -w / 2 + 0.83 + i * 0.68, 0.4 + j * 0.5, -w / 2 + 0.49 + i * 0.68, 0.8 + j * 0.5, [0x5f9fa8, 0x8fc0bf, 0xe6b85c][(i + j) % 3], 0.02 + j * 0.004);
      else { for (const [u, h, g, c] of [[-1.4, 1.2, 1.1, 0x7ea35c], [0.2, 1.6, 1.4, 0x8fb063], [1.5, 1.1, 0.8, 0xa3bd6e]]) tri(u - g, 0.4, u + g, 0.4, u, 0.4 + h, c, 0.02 + h * 0.01); for (const [u, y, t, c] of [[-1.2, 2.0, 0.28, 0xe6b23f], [1.3, 1.95, 0.34, 0x8f86b8], [0.1, 2.15, 0.2, 0x4f9a94]]) { tri(u - t, y, u + t, y, u, y + t * 0.9, c, 0.045); tri(u - t, y, u + t, y, u, y - t * 1.2, cr, 0.045); } }
    }
  },
  varal(M, d) {   // roupa curta e acima da cabeça: enfeita sem esconder ninguém
    const n = 7, cores = [0xf3ead6, 0xe6b85c, 0x8fb7b0, 0xb3a6c8, 0xa9bf8a], P = t => [0, 1, 2].map(i => d.a[i] + (d.b[i] - d.a[i]) * t - (i === 1 ? Math.sin(t * Math.PI) * 0.18 : 0));
    for (const q of [d.a, d.b]) M.bloco(q[0] - 0.04, d.poste, q[2] - 0.04, q[0] + 0.04, q[1] + 0.1, q[2] + 0.04, 0xe9dcc0, 'liso', 0.01, false);
    for (let i = 0; i < n; i++) { const a = P(i / n), b = P((i + 1) / n), c = P((i + 0.8) / n), h = 0.5 + (i * 5 % 3) * 0.12; M.pano(a, b, [b[0], b[1] + 0.02, b[2]], [a[0], a[1] + 0.02, a[2]], 0x8b9a9c); if (i % 4 !== 3) M.pano(a, c, [c[0] + 0.03, c[1] - h, c[2] + 0.05], [a[0] + 0.03, a[1] - h, a[2] + 0.05], cores[i % 5]); }
  },
  lampadas(M, d) { const n = 9, P = t => [0, 1, 2].map(i => d.a[i] + (d.b[i] - d.a[i]) * t - (i === 1 ? Math.sin(t * Math.PI) * 0.45 : 0)); for (let i = 0; i < n; i++) { const a = P(i / n), b = P((i + 1) / n), m = P((i + 0.5) / n); M.pano(a, b, [b[0], b[1] + 0.025, b[2]], [a[0], a[1] + 0.025, a[2]], 0x56635f); M.solto({ t: 'lampada', p: [m[0], m[1] - 0.1, m[2]], r: 0.09, cor: 0xffe7a8 }, () => M.em(bola(0.075), m[0], m[1] - 0.1, m[2], 0xffe7a8, 'liso', false)); } },
  parabolica(M, d) { M.em(torno([[0.05, 1.0], [0.06, 0]], 8), d.x, d.y, d.z, 0x8b9a9c, 'liso', false); for (const v of [1, -1]) { const g = torno(v > 0 ? [[0.62, 0.22], [0.4, 0.08], [0, 0]] : [[0, -0.02], [0.4, 0.06], [0.62, 0.2]], 16); g.rotateX(0.9); M.em(g, d.x, d.y + 1.05, d.z, 0xd9ded6, 'liso', false, d.s > 0 ? 0.6 : 3.7); } },
  casario(M, d, r) {   // casas que fecham o mapa a oeste, leste e norte
    const cores = [0xeadbb9, 0xb4c6a6, 0xdfb88e, 0xa9c4c6, 0xdabab2, 0xe9cf95, 0xc9b3c4, 0xe6e0d2];
    const fila = (c, a, n, L) => {
      let t = -L / 2, k = 0;
      while (t < L / 2 - 1) {
        let w = 5.4 + r() * 3; if (L / 2 - t - w < 4) w = L / 2 - t;
        const h = 6.6 + r() * 3.4, cor = cores[(k++ * 3 + (n[0] > 0 ? 0 : 2)) % cores.length], m = t + w / 2, cx = c[0] + a[0] * m, cz = c[1] + a[1] * m;
        const q = [cx - a[0] * w / 2, cx + a[0] * w / 2 - n[0] * 5].sort((p, u) => p - u), v = [cz - a[1] * w / 2, cz + a[1] * w / 2 - n[1] * 5].sort((p, u) => p - u);
        M.caixaMapa([q[0], 0, v[0], q[1], h, v[1]], 'reboco', cor);
        const l = lado(M, [cx, cz], a, n); fachada(l, w, h, r, r() < 0.4);
        telhado(M, q[0], v[0], q[1], v[1], h, [0xc98f6b, 0xb98063, 0xd2a07a][k % 3]);
        t += w;
      }
    };
    fila([-40, 0], [0, 1], [1, 0], 80); fila([40, 0], [0, 1], [-1, 0], 80); fila([0, -40], [1, 0], [0, 1], 80);
  },
};
// plano de parede: b(a0, y0, a1, y1, saliência0, saliência1, cor) em coordenadas da fachada
export function lado(M, c, a, n) {
  const pt = (u, e) => [c[0] + a[0] * u + n[0] * e, c[1] + a[1] * u + n[1] * e];
  return { M, a, n, pt, b(a0, y0, a1, y1, e0, e1, cor, est = 'liso', oclui = true) { const p = pt(a0, e0 - 0.02), q = pt(a1, e1); M.bloco(p[0], y0, p[1], q[0], y1, q[1], cor, est, 0.015, oclui);
    if (VIDROS.has(cor)) { const W = Math.abs(a1 - a0), H = y1 - y0, nx = Math.max(1, Math.round(W / 2.2)), ny = Math.max(1, Math.round(H / 3.1)); for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const c = pt(Math.min(a0, a1) + (i + 0.5) * W / nx, e1 + 0.003); QUEBRA.vidros.push({ p: [c[0], y0 + (j + 0.5) * H / ny, c[1]], n: [n[0], 0, n[1]], w: W / nx - 0.04, h: H / ny - 0.04, e: 0 }); } } } };
}
// platibanda do casario de porto: testeira alta, recortada em degraus, curva ou frontão
function frontao(l, w, h, cor, tipo) {
  const cl = 0xfaf2df, c = new THREE.Color(cor).lerp(new THREE.Color(0xffffff), 0.12);
  l.b(-w / 2, h - 0.05, w / 2, h + 0.75, -0.3, 0.06, c, 'reboco', false); l.b(-w / 2 - 0.05, h + 0.75, w / 2 + 0.05, h + 0.9, -0.34, 0.14, cl, 'liso', false);
  if (tipo === 0) for (const [k, y] of [[0.36, 1.45], [0.2, 1.95]]) { l.b(-w * k, h + 0.8, w * k, h + y, -0.28, 0.04, c, 'reboco', false); l.b(-w * k - 0.05, h + y, w * k + 0.05, h + y + 0.12, -0.32, 0.1, cl, 'liso', false); }
  else if (tipo === 1) { const R = Math.min(1.5, w * 0.28), g = torno([[0, 0.1], [R, 0.1], [R, -0.2], [0, -0.2]], 20, Math.PI, Math.PI); g.rotateX(Math.PI / 2); const q = l.pt(0, 0); l.M.em(g, q[0], h + 0.85, q[1], c, 'liso', false, Math.atan2(l.n[0], l.n[1])); l.b(-0.28, h + 1.1, 0.28, h + 1.66, 0.05, 0.16, cl, 'liso', false); }
  else for (let i = 0, n = Math.max(3, Math.round(w / 1.5)); i <= n; i++) { const u = -w / 2 + 0.2 + i * (w - 0.4) / n, q = l.pt(u, -0.1); l.M.em(torno([[0, 0.75], [0.1, 0.68], [0.17, 0.5], [0.08, 0.32], [0.16, 0.1], [0.16, 0]], 8), q[0], h + 0.9, q[1], cl, 'liso', false); }
  // barra de azulejo no pé da parede
  l.b(-w / 2 + 0.02, 0.5, w / 2 - 0.02, 0.98, 0, 0.035, 0xdfe6df, 'azulejo', false);
}
function laje(M, x0, z0, x1, z1, h, cor) { M.bloco(x0, h - 0.04, z0, x1, h + 0.3, z1, new THREE.Color(cor).multiplyScalar(0.9), 'liso', 0.03, false); M.bloco(x0 + 0.7, h + 0.25, z0 + 0.7, x1 - 0.7, h + 0.75, z1 - 0.7, 0xc98f6b, 'telha', 0.2, false); }
function galpao(l, w, h, cor) {   // frente de armazém: portão de correr, óculo e empena
  const cl = 0xf3e8d0, p = (a, y, e) => { const q = l.pt(a, e); return [q[0], y, q[1]]; };
  l.M.pano(p(-w / 2, h, 0), p(w / 2, h, 0), p(0, h + 2.6, 0), p(0, h + 2.6, 0), cor, 'tijolo'); for (const s of [-1, 1]) { l.M.pano(p(s * w / 2, h, 0.2), p(0, h + 2.75, 0.2), p(0, h + 2.45, 0.2), p(s * w / 2, h - 0.3, 0.2), cl); l.M.pano(p(s * w / 2, h + 0.02, 0.2), p(0, h + 2.77, 0.2), p(0, h + 2.77, -6), p(s * w / 2, h + 0.02, -6), 0xb9c4bd, 'ondulado'); }
  l.b(-2, 0, 2, 3.6, 0, 0.08, cl); l.b(-1.8, 0.02, 1.8, 3.4, 0.02, 0.12, 0x4f8f88, 'ripas'); l.b(-0.04, 0.02, 0.04, 3.4, 0.05, 0.16, cl, 'liso', false);
  const g = torno([[0, 0.1], [0.62, 0.1], [0.75, 0.06], [0.75, 0]], 18); g.rotateX(Math.PI / 2); const q = l.pt(0, 0); l.M.em(g, q[0], h + 0.7, q[1], cl, 'liso', false, Math.atan2(l.n[0], l.n[1]));
  for (const s of [-1, 1]) { l.b(s * w / 2 - 0.3, 0, s * w / 2 + 0.3, h, 0, 0.14, cl, 'liso', false); l.b(s * 3.5 - 0.6, 2.0, s * 3.5 + 0.6, 3.3, 0, 0.07, cl, 'liso', false); l.b(s * 3.5 - 0.48, 2.12, s * 3.5 + 0.48, 3.18, 0.02, 0.09, 0x54707a, 'liso', false); }
}
// pipa losango com rabiola; gira: em torno do eixo vertical, tomba: inclinação
function pipa(M, x, y, z, k, cores, gira = 0, tomba = 0.25, rabo = true) {
  const c = Math.cos(gira), s = Math.sin(gira), P = (u, v, e = 0) => { const w = e + v * Math.sin(tomba); return [x + c * u * k + s * w * k, y + v * Math.cos(tomba) * k, z - s * u * k + c * w * k]; };
  M.pano(P(-0.8, 0.15), P(0, 1), P(0, 0.15, 0.06), P(0, 0.15, 0.06), cores[0]); M.pano(P(0, 1), P(0.8, 0.15), P(0, 0.15, 0.06), P(0, 0.15, 0.06), cores[1]);
  M.pano(P(0.8, 0.15), P(0, -1), P(0, 0.15, 0.06), P(0, 0.15, 0.06), cores[0]); M.pano(P(0, -1), P(-0.8, 0.15), P(0, 0.15, 0.06), P(0, 0.15, 0.06), cores[1]);
  if (rabo) for (let i = 0; i < 9; i++) { const f = t => [Math.sin(t * 0.9) * 0.22, -1 - t * 0.3], a = f(i), b = f(i + 1); M.pano(P(a[0] - 0.02, a[1]), P(a[0] + 0.02, a[1]), P(b[0] + 0.02, b[1]), P(b[0] - 0.02, b[1]), 0xf3ead6); M.pano(P(b[0] - 0.14, b[1] + 0.08), P(b[0] + 0.14, b[1] - 0.06), P(b[0] + 0.14, b[1] + 0.08), P(b[0] - 0.14, b[1] - 0.06), cores[i % cores.length]); }
}
function boia(M, x, y, z, ry) { for (let i = 0; i < 8; i++) { const g = new THREE.TorusGeometry(0.3, 0.085, 6, 3, Math.PI / 4); g.deleteAttribute('uv'); g.rotateZ(i * Math.PI / 4); M.em(g, x, y, z, i & 1 ? 0xc8694f : 0xfaf2df, 'liso', false, ry); } }
function garoupa(M, x, y, z, k, cor) {   // o peixe que dá nome ao cais
  const c = new THREE.Color(cor), b = c.clone().lerp(new THREE.Color(0xffffff), 0.4);
  M.em(esfera(k, 1, 0.56, 0.14, 16, 10), x, y, z, c, 'liso', false); M.em(esfera(k * 0.7, 1, 0.4, 0.2, 14, 8), x - k * 0.1, y - k * 0.2, z + 0.02, b, 'liso', false);
  for (const s of [-1, 1]) M.pano([x + k * 0.85, y, z], [x + k * 1.5, y + s * k * 0.5, z], [x + k * 1.3, y, z], [x + k * 1.3, y, z], c);
  M.pano([x - k * 0.5, y + k * 0.45, z], [x + k * 0.1, y + k * 0.85, z], [x + k * 0.6, y + k * 0.75, z], [x + k * 0.6, y + k * 0.35, z], b);
  M.em(esfera(k * 0.13, 1, 1, 0.6), x - k * 0.62, y + k * 0.14, z + k * 0.12, 0xfdf8ea, 'liso', false); M.em(esfera(k * 0.07, 1, 1, 0.6), x - k * 0.64, y + k * 0.14, z + k * 0.19, 0x3a3f46, 'liso', false);
}
// casco de barco ao longo de x: L = meio comprimento, B = meia boca, P = pontal
function casco(M, x, y, z, L, B, P, cor, borda) {
  const n = 12, sec = t => { const f = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), 2.6)), 0.6), sobe = t * t * P * 0.32; return { b: B * f, q: y + sobe * 0.6, t: y + P + sobe }; };
  for (let i = 0; i < n; i++) {
    const a = -1 + i * 2 / n, b = a + 2 / n, p = sec(a), q = sec(b), X = t => x + t * L;
    for (const s of [-1, 1]) {
      const m = (u, k) => u.q + (u.t - u.q) * k, e = (u, k) => z + s * u.b * (0.45 + 0.55 * Math.sqrt(k));
      for (const [k0, k1, c] of [[0, 0.4, new THREE.Color(cor).multiplyScalar(0.72)], [0.4, 0.82, cor], [0.82, 1, borda]]) M.pano([X(a), m(p, k0), e(p, k0)], [X(b), m(q, k0), e(q, k0)], [X(b), m(q, k1), e(q, k1)], [X(a), m(p, k1), e(p, k1)], c);
    }
    M.pano([X(a), m0(p), z - p.b * 0.9], [X(b), m0(q), z - q.b * 0.9], [X(b), m0(q), z + q.b * 0.9], [X(a), m0(p), z + p.b * 0.9], 0xc79a66, 'madeira');
  }
  function m0(u) { return u.q + (u.t - u.q) * 0.78; }
}
const VENEZIANA = [0x7fa59b, 0x8fa56f, 0xb08a66, 0x86a3b5, 0xa58fa8];
function janela(l, u, y, w, h, cor) {
  l.b(u - w / 2 - 0.1, y - 0.1, u + w / 2 + 0.1, y + h + 0.1, 0, 0.07, 0xfaf2df, 'liso', false);
  l.b(u - w / 2, y, u + w / 2, y + h, 0.02, 0.085, 0x5a7884, 'liso', false);
  l.b(u - 0.03, y, u + 0.03, y + h, 0.02, 0.11, 0xfaf2df, 'liso', false); l.b(u - w / 2, y + h * 0.6, u + w / 2, y + h * 0.6 + 0.05, 0.02, 0.11, 0xfaf2df, 'liso', false);
  for (const s of [-1, 1]) { const c = u + s * (w / 2 + 0.1 + w * 0.24); l.b(c - w * 0.23, y - 0.06, c + w * 0.23, y + h + 0.06, 0, 0.09, cor, 'ripas', false); }
  l.b(u - w / 2 - 0.16, y - 0.2, u + w / 2 + 0.16, y - 0.1, 0, 0.16, 0xfaf2df, 'liso', false);
}
export function porta(l, u, cor, w = 1.2, h = 2.25) {
  l.b(u - w / 2 - 0.12, 0, u + w / 2 + 0.12, h + 0.14, 0, 0.08, 0xfaf2df, 'liso', false);
  l.b(u - w / 2, 0.02, u + w / 2, h, 0.02, 0.11, cor, 'liso', false);
  for (const s of [-1, 1]) for (const [a, b] of [[0.2, 0.95], [1.1, h - 0.18]]) l.b(u + s * w * 0.25 - w * 0.17, a, u + s * w * 0.25 + w * 0.17, b, 0.04, 0.14, new THREE.Color(cor).multiplyScalar(1.18), 'liso', false);
}
export function toldo(l, u, w, y, prof, k) {
  const [c1, c2] = LONA[k % LONA.length], n = Math.max(3, Math.round(w / 0.45));
  for (let i = 0; i < n; i++) {
    const a0 = u - w / 2 + i * w / n, a1 = a0 + w / n, cor = i & 1 ? c2 : c1, baixo = new THREE.Color(cor).multiplyScalar(0.8);
    const p = (a, h, e) => { const q = l.pt(a, e); return [q[0], h, q[1]]; };
    l.M.pano(p(a0, y + 0.42, 0.02), p(a1, y + 0.42, 0.02), p(a1, y, prof), p(a0, y, prof), cor, 'liso', baixo);
    l.M.pano(p(a0, y, prof), p(a1, y, prof), p(a1, y - 0.2, prof), p(a0, y - 0.2, prof), cor, 'liso', baixo);
  }
}
function fachada(l, w, h, r, comToldo) {
  const n = Math.max(1, Math.floor(w / 2.7)), passo = w / n, pp = r() * n | 0, cor = VENEZIANA[r() * 5 | 0], cp = VENEZIANA[r() * 5 | 0];
  l.b(-w / 2, 0, w / 2, 0.55, 0, 0.05, new THREE.Color(0xcdbf9f), 'liso'); l.b(-w / 2, h - 0.32, w / 2, h - 0.04, 0, 0.16, 0xfaf2df, 'liso', false);
  if (h > 6) l.b(-w / 2, 3.25, w / 2, 3.42, 0, 0.09, 0xfaf2df, 'liso', false);
  for (let i = 0; i < n; i++) {
    const u = -w / 2 + (i + 0.5) * passo;
    if (i === pp) { porta(l, u, cp); if (comToldo) toldo(l, u, 2.2, 2.45, 1.0, r() * 4 | 0); } else janela(l, u, 1.05, 1.0, 1.25, cor);
    if (h > 6) { janela(l, u, 4.0, 1.0, 1.45, cor); if (r() < 0.45) { l.b(u - 0.75, 3.62, u + 0.75, 3.84, 0.05, 0.34, 0xb98063, 'liso', false); for (let k = 0; k < 5; k++) { const q = l.pt(u - 0.56 + k * 0.28, 0.2), b = bola(0.13 + r() * 0.06); l.M.em(b, q[0], 3.92, q[1], k % 2 ? 0x8fb063 : [0xe2b04a, 0xd9a0b4, 0xf3ead6][k % 3], 'liso', false); } } }
  }
}
function telhado(M, x0, z0, x1, z1, h, cor) {
  const e = 0.35, X0 = x0 - e, X1 = x1 + e, Z0 = z0 - e, Z1 = z1 + e, emX = x1 - x0 > z1 - z0, m = emX ? (z0 + z1) / 2 : (x0 + x1) / 2, sob = Math.min(x1 - x0, z1 - z0) * 0.26, y = h - 0.02;
  M.bloco(X0 + 0.1, y, Z0 + 0.1, X1 - 0.1, y + 0.14, Z1 - 0.1, 0xfaf2df, 'liso', 0.03, false);
  const pol = (pts, c, est) => { for (let i = 1; i < pts.length - 1; i++) M.pano(pts[0], pts[i], pts[i + 1], pts[0], c, est); };
  const Y = y + 0.14, T2 = Y + sob;
  if (emX) {
    pol([[X0, Y, Z1], [X1, Y, Z1], [X1, T2, m], [X0, T2, m]], cor, 'telha'); pol([[X1, Y, Z0], [X0, Y, Z0], [X0, T2, m], [X1, T2, m]], cor, 'telha');
    for (const x of [X0 + 0.3, X1 - 0.3]) pol([[x, Y, Z0 + 0.3], [x, Y, Z1 - 0.3], [x, T2 - 0.12, m]], 0xf0e6d0, 'liso');
  } else {
    pol([[X0, Y, Z0], [X0, Y, Z1], [m, T2, Z1], [m, T2, Z0]], cor, 'telha'); pol([[X1, Y, Z1], [X1, Y, Z0], [m, T2, Z0], [m, T2, Z1]], cor, 'telha');
    for (const z of [Z0 + 0.3, Z1 - 0.3]) pol([[X0 + 0.3, Y, z], [X1 - 0.3, Y, z], [m, T2 - 0.12, z]], 0xf0e6d0, 'liso');
  }
}

// ---------- Chão em células de 1 m: recebe a sombra de contato dos prédios e troca de piso por região
const PISO = {
  feira(x, z) {
    const ax = Math.abs(x);
    if (ax < 10 && Math.abs(z) < 9) return ['ladrilho', 0xe6d3ae];
    if (z > 18.2 && ax < 22) return ['calcada', 0xe9dfca];
    if (ax > 29 || ax > 22 && (z < -26 || z > 22 || Math.abs(z) < 4.6)) return ['pedra', x < 0 ? 0xd3cdb0 : 0xdcc6a8];
    return ['pedra', 0xd9c7a4];
  },
};
PISO.cais = (x, z) => {
  const ax = Math.abs(x);
  if (z > 29.5 && ax < 30.5) return z > 37 ? ['concreto', 0xd9cfb8] : ['madeira', 0xc7aa83];   // tábuas do trapiche
  if (ax > 7 && ax < 21 && z > -32 && z < -19) return ['concreto', 0xcabfa8];
  if (ax < 7 && z < -12) return ['calcada', 0xe6dcc6];
  if (ax < 17.5 && Math.abs(z) < 8) return ['ladrilho', 0xbfc9c0];   // dique da balsa
  if (ax > 30) return ['pedra', x < 0 ? 0xcfd0b6 : 0xdac6b4];
  return ['asfalto', 0xc2bcab];
};
PISO.laje = (x, z) => {
  const ax = Math.abs(x), az = Math.abs(z), no = x * Math.sign(z) > 0;   // nordeste/sudoeste do giro
  if (no && ax > 5 && ax < 13 && az > 6 && az < 13) return ['ladrilho', z > 0 ? 0xe9d2b4 : 0xd2dccb];
  if (ax < 6 && az < 5) return ['ladrilho', 0xd9a98c];
  if (ax > 15) return ['ladrilho', x < 0 ? 0xb9c9c4 : 0xe0c6b4];
  if (!no && ax < 13 && az > 13.5) return ['calcada', 0xe6dcc6];
  return ['concreto', 0xd6cbb4];
};
PISO.patio = (x, z) => {
  const ax = Math.abs(x), az = Math.abs(z);
  if (ax > 12.9) return ['concreto', x < 0 ? 0xc9c4b4 : 0xcfc3b0];   // pátio das bases
  if (ax < 1.6 && az > 11 && az < 16) return ['concreto', 0xe9c46a];
  return ['asfalto', (Math.floor(x / 4) + Math.floor(z / 4)) & 1 ? 0xa6a49c : 0x9d9b93];
};
PISO.pelo = (x, z) => {
  const ax = Math.abs(x), az = Math.abs(z);
  if (ax < 3.2 && az < 3.8) return ['ladrilho', 0xe6d3ae];   // adro da igreja
  if (ax > 13.5) return ['ladrilho', x < 0 ? 0xbfd0c8 : 0xe9cdb4];
  return ['pedra', (x * 7 + z * 13 & 3) ? 0xcdb99a : 0xc4ae8c];   // pé de moleque
};
PISO.centro = pisoCentro;
const COR_CHAO = { asfalto: ['asfalto', 0xa9a79f], terra: ['terra', 0xcdb38a] };
function chao(M, mundo) {
  const H = mundo.half + 1, f = PISO[mundo.piso], fora = COR_CHAO[mundo.ground] || COR_CHAO.terra, n = [0, 1, 0];
  for (let x = -H; x < H; x++) for (let z = -H; z < H; z++) {
    if (mundo.cais && z >= 40) continue;   // dali em diante é água
    const [est, cor] = f ? f(x + 0.5, z + 0.5) : fora, P = M.pedaco(x + 0.5, z + 0.5), c = _c.set(cor), cam = CAMADA[est];
    for (const [a, b] of [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]]) M.vert(P, x + a, 0, z + b, n, c, cam, M.oc.em(x + a, 0, z + b, 0, 1, 0));
  }
}
// ---------- Fundo (fora do mapa, sem colisão e sem sombra)
// onde ficam mar, costa e solo de fora; meia: só há terra na metade norte
export function geografia(mundo) {
  const mar = mundo.detail.some(d => d.t === 'mar'), laje = mundo.detail.some(d => d.t === 'morro');
  return { mar, laje, meia: mar || laje, agua: mar || laje, nivel: laje ? -26 : mundo.cais ? -1.3 : -7, costa: laje ? 120 : 40.2, solo: laje ? -18 : 0 };
}
function fundo(mundo, r, rico, morros) {
  const M = new Malha(new Oclusao([]), 90), H = mundo.half, { mar, laje, nivel: N, costa, solo } = geografia(mundo);
  const morro = (x, y, z, R, h, cor) => { let g = new THREE.IcosahedronGeometry(1, rico ? 8 : 2); g.deleteAttribute('uv'); g.deleteAttribute('normal'); if (rico) g = mergeVertices(g); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = relevo(p.getX(i), p.getY(i), p.getZ(i), x); p.setXYZ(i, p.getX(i) * R * k, p.getY(i) * h * k, p.getZ(i) * R * k); } g.computeVertexNormals(); M.em(g, x, y, z, cor, 'liso', false); };
  const casas = [0xeadbb9, 0xb4c6a6, 0xdfb88e, 0xa9c4c6, 0xdabab2, 0xe9cf95, 0xc9b3c4];
  if (laje) vizinhanca(M, H, r);
  for (let i = 0; i < 13; i++) {   // morros com casinhas empilhadas
    const a = mar || laje ? Math.PI * (0.93 + i / 12 * 1.14) : i / 13 * 6.283, d = H + 62 + (i % 3) * 22, x = Math.cos(a) * d, z = Math.sin(a) * d, R = 34 + r() * 14, h = (24 + r() * 16) * (laje ? 1.5 : 1);
    morro(x, -4 + solo, z, R, h, [0x9fb887, 0x8fab80, 0xabc091][i % 3]); morros.push({ x, y: -4 + solo, z, R, h, s: x });
    for (let k = 0; k < 16; k++) {
      const b = Math.atan2(-z, -x) + (r() - 0.5) * 2.2, t = 0.35 + r() * 0.5, cs = Math.cos(Math.asin(Math.min(0.98, t))), kk = relevo(Math.cos(b) * cs, t, Math.sin(b) * cs, x), q = cs * R * kk, s = 3 + r() * 2.4;
      const px = x + Math.cos(b) * q, pz = z + Math.sin(b) * q, py = -4 + solo + t * h * kk;
      M.em(caixa(s, 5, s, 0.1), px, py, pz, casas[r() * 7 | 0], 'liso', false, -b); M.em(caixa(s + 0.5, 0.4, s + 0.5, 0.1), px, py + 2.6, pz, 0xc98f6b, 'liso', false, -b);
      const jan = caixa(0.06, 1, 0.9, 0.01); jan.translate(s / 2 + 0.02, 0.6, (r() - 0.5) * 1.2); M.em(jan, px, py, pz, 0x6a8791, 'liso', false, -b);
    }
  }
  const g0 = new THREE.PlaneGeometry(900, mar || laje ? 420 : 900); g0.rotateX(-Math.PI / 2); g0.deleteAttribute('uv');
  M.em(g0, 0, -0.05 + solo, mar || laje ? costa - 210 : 0, 0xbcc59a, 'liso', false);
  if (mar || laje) {
    for (const [x, z, R, h, c] of [[-150, 250, 30, 62, 0x8fa58c], [-112, 262, 34, 30, 0x9db38f], [120, 300, 60, 34, 0x9db38f], [175, 285, 26, 48, 0x8fa58c], [20, 360, 40, 16, 0xa7bb98]]) morro(x, N, z + costa - 40, R, h, c);
    for (const [x, z, s] of [[-40, 120, 1], [35, 150, 1.2], [70, 95, 0.9], [-85, 170, 1.3]].map(q => [q[0], q[1] + costa - 40, q[2]])) {   // jangadas
      M.em(caixa(5 * s, 0.6, 1.6 * s, 0.2), x, N + 0.4, z, 0xb08a66, 'liso', false);
      M.pano([x - 1.6 * s, N + 1, z], [x + 1.8 * s, N + 1.4, z], [x + 0.2 * s, 0.2 * s + N + 1 + 7 * s, z + 0.4], [x - 0.5 * s, N + 5, z], 0xfaf2df);
    }
    if (!rico) { const ag = new THREE.PlaneGeometry(900, 700, 24, 24); ag.rotateX(-Math.PI / 2); ag.deleteAttribute('uv'); M.em(ag, 0, N, 350 + costa, 0x79b7bd, 'liso', false); }
    if (mundo.cais) {   // cargueiro no horizonte e boias do canal
      casco(M, 70, N, 210, 46, 9, 12, 0x6f8fa0, 0xf3ead6); M.bloco(30, 10, 203, 40, 26, 217, 0xf3ead6, 'liso', 0.2, false); M.bloco(32, 26, 206, 38, 31, 214, 0xc8694f, 'liso', 0.2, false);
      for (let i = 0; i < 14; i++) M.bloco(46 + (i % 7) * 8, 10 + (i / 7 | 0) * 4.6, 204, 53 + (i % 7) * 8, 14.4 + (i / 7 | 0) * 4.6, 216, [0x5fa08c, 0xe6b85c, 0xc97f5c, 0x8f86b8, 0xd9d0bc][(i * 3) % 5], 'liso', 0.15, false);
      for (const [x, z, c] of [[-14, 66, 0xc8694f], [12, 84, 0x5fa08c], [-30, 100, 0xe6b85c]]) M.em(torno([[0, 2.6], [0.2, 2.5], [0.7, 0.6], [1, 0.4], [1, -0.4]], 12), x, N, z, c, 'liso', false);
    }
    if (!laje) M.bloco(-60, -8, mundo.cais ? 39.9 : 40.1, 60, mundo.cais ? -0.02 : 0, mundo.cais ? 40.6 : 41.5, 0xcbbb9c, 'pedra', 0.05, false);
  }
  return M.malhas().map(m => { m.castShadow = m.receiveShadow = false; return m; });
}

// laje no alto do morro: o prédio embaixo dela, as casas vizinhas em degraus até o mar e as pipas no céu
function vizinhanca(M, H, r) {
  const cores = [0xeadbb9, 0xb9cbb0, 0xe2c2a0, 0xb4c9ca, 0xdcc0ba, 0xe9d5a6, 0xcdbdca, 0xd9ad92], E = H + 0.34;
  M.bloco(-E, -20, -E, E, -0.02, E, 0xe2c9a6, 'reboco', 0.02, false); M.bloco(-E - 0.15, -0.5, -E - 0.15, E + 0.15, -0.2, E + 0.15, 0xfaf2df, 'liso', 0.02, false);
  for (let gx = -9; gx <= 9; gx++) for (let gz = -8; gz <= 11; gz++) {
    const x = gx * 9.2 + (gz & 1 ? 4.6 : 0) + (r() - 0.5) * 1.6, z = gz * 9 + (r() - 0.5) * 1.6, w = 3.3 + r() * 1.1, p = 3.2 + r() * 1.1;
    if (Math.abs(x) < H + w + 1 && Math.abs(z) < H + p + 1) continue;
    const alto = z < -H ? 1.2 + (-z - H) * 0.24 + r() * 2.2 : -2.4 - Math.max(0, z + 6) * 0.13 - Math.max(0, Math.abs(x) - H) * 0.05 - r() * 2.4, cor = cores[r() * 8 | 0];
    M.bloco(x - w, alto - 16, z - p, x + w, alto, z + p, cor, 'reboco', 0.02, false);
    for (const a of [-1, 1]) { M.bloco(x + a * w - 0.1, alto, z - p, x + a * w + 0.1, alto + 0.6, z + p, cor, 'liso', 0.02, false); M.bloco(x - w, alto, z + a * p - 0.1, x + w, alto + 0.6, z + a * p + 0.1, cor, 'liso', 0.02, false); }
    // janelas só nas duas faces voltadas para a laje
    const sx = x > 0 ? -1 : 1, sz = z > 0 ? -1 : 1;
    for (let k = 0; k < 2; k++) for (const u of [-0.45, 0.45]) { const y = alto - 2.2 - k * 3; M.bloco(x + sx * (w + 0.03) - 0.03, y, z + u * p - 0.5, x + sx * (w + 0.03) + 0.03, y + 1.2, z + u * p + 0.5, 0x6a8791, 'liso', 0.01, false); M.bloco(x + u * w - 0.5, y, z + sz * (p + 0.03) - 0.03, x + u * w + 0.5, y + 1.2, z + sz * (p + 0.03) + 0.03, 0x6a8791, 'liso', 0.01, false); }
    const t = r(); if (t < 0.45) M.em(torno([[0, 1.25], [0.64, 1.14], [0.75, 0.9], [0.62, 0]], 10), x + (r() - 0.5) * w, alto, z + (r() - 0.5) * p, 0x7fb0c4, 'liso', false);
    else if (t < 0.75) { M.bloco(x - w * 0.2, alto, z - p * 0.8, x + w * 0.85, alto + 2.4, z + p * 0.3, cores[r() * 8 | 0], 'reboco', 0.02, false); M.bloco(x - w * 0.3, alto + 2.4, z - p * 0.9, x + w * 0.95, alto + 2.56, z + p * 0.5, 0xc98f6b, 'telha', 0.02, false); }
    else M.bloco(x - w - 0.2, alto + 0.6, z - p - 0.2, x + w + 0.2, alto + 0.8, z + p + 0.2, 0xc98f6b, 'telha', 0.02, false);
  }
  const c = [0xe6b23f, 0x4f9a94, 0xf3ead6, 0x9a8fc0, 0x8fb063, 0xe0a0a8];
  for (let i = 0; i < 11; i++) {
    const a = i / 11 * 6.283 + r() * 0.4, d = 34 + (i % 3) * 17, x = Math.cos(a) * d, z = Math.sin(a) * d, y = 17 + (i * 7 % 5) * 4.5, k = 1.5 + (i % 3) * 0.5;
    pipa(M, x, y, z, k, [c[i % 6], c[(i + 2) % 6]], Math.atan2(-x, -z) + (r() - 0.5) * 0.8, 0.45);
    const f = [x * 0.8 + 6, -3, z * 0.8]; let o = [x, y, z]; for (let j = 1; j <= 6; j++) { const t = j / 6, q = [x + (f[0] - x) * t, y + (f[1] - y) * t - Math.sin(t * Math.PI) * 2.5, z + (f[2] - z) * t]; M.pano(o, [o[0], o[1] + 0.03, o[2]], [q[0], q[1] + 0.03, q[2]], q, 0xf3ead6); o = q; }
  }
}

const PADRAO = { concreto: 'concreto', tijolo: 'tijolo', metal: 'ondulado', madeira: 'madeira', asfalto: 'asfalto', terra: 'terra' };
// monta o mapa ativo; devolve as malhas prontas para a cena
// rico: o mar e a natureza vêm de natureza.js; morros recebe a posição de cada morro
export function montarCenario(mundo, rico = false, morros = []) {
  const r = sorteio(mundo.id), M = new Malha(new Oclusao(mundo.boxes)); M.rico = rico; QUEBRA.soltos = []; QUEBRA.vidros = []; QUEBRA.fontes = [];
  chao(M, mundo);
  for (const b of mundo.boxes) {
    if (b[8] === 'oculta' || b[7] === 'ar') continue;
    // mapas sem acabamento próprio: clareia as cores antigas
    const cor = b[9] ? b[6] : new THREE.Color(b[6]).lerp(new THREE.Color(0xf3e6cc), 0.45);
    const pinta = () => M.caixaMapa(b, b[9] || PADRAO[b[7]] || 'liso', cor);
    if (b.q != null) M.solto({ t: 'caixote', q: b.q, b, cor }, pinta); else pinta();
  }
  for (const d of mundo.detail) (ENFEITE[d.t] || RUA[d.t] || CIDADE[d.t])?.(M, d, r);
  return [...M.malhas(), ...malhaAdesivos(M), ...fundo(mundo, r, rico, morros)];
}
// normais contínuas entre os anéis do caju
function suaviza(g, an, i) {
  const inc = k => { const a = an[Math.max(0, k - 1)], b = an[Math.min(an.length - 1, k + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[1] - a[1]) / L, -(b[0] - a[0]) / L]; };
  const n0 = inc(i), n1 = inc(i + 1), p = g.attributes.position, n = g.attributes.normal, meio = (an[i][1] + an[i + 1][1]) / 2;
  for (let k = 0; k < p.count; k++) { const q = p.getY(k) < meio ? n0 : n1, x = p.getX(k), z = p.getZ(k), L = Math.hypot(x, z) || 1; n.setXYZ(k, x / L * q[0], q[1], z / L * q[0]); }
  return g;
}
