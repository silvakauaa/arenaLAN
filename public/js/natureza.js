// Tudo que é gerado por conta em volta da arena: serra fractal, cidade ao longe, árvores e capim, mar por espectro de ondas e
// partículas no ar. Só visual: nada aqui tem colisão. Fica fora do mapa de sombra (grupo próprio, sem castShadow).
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { sorteio } from './skins.js';
import { criaEspectro, N } from './oceano.js';
import { GLSL_CEU } from './ceu.js';
import { montaFontes, BATIDAS, GLSL_BATIDAS } from './agua.js';
import { montaAr } from './ar.js';

// ---------- Ruído fractal
const h2 = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967295; };
const suave = t => t * t * t * (t * (t * 6 - 15) + 10), mix = (a, b, t) => a + (b - a) * t;
export function ruido2(x, y) { const i = Math.floor(x), j = Math.floor(y), u = suave(x - i), v = suave(y - j); return mix(mix(h2(i, j), h2(i + 1, j), u), mix(h2(i, j + 1), h2(i + 1, j + 1), u), v); }
export function fbm(x, y, oit = 5) { let s = 0, a = 0.5; for (let i = 0; i < oit; i++) { s += a * ruido2(x, y); a *= 0.5; [x, y] = [x * 1.6 + y * 1.2 + 3.1, -x * 1.2 + y * 1.6 + 7.7]; } return s; }
// crista: dobra o ruído ao meio, e cada oitava só pesa onde a anterior já é alta (vales lisos, picos quebrados)
export function crista(x, y, oit = 6) { let s = 0, a = 0.5, p = 1; for (let i = 0; i < oit; i++) { let n = 1 - Math.abs(ruido2(x, y) * 2 - 1); n *= n * p; p = Math.min(1, n * 2); s += n * a; a *= 0.5; [x, y] = [x * 1.6 + y * 1.2 + 5.2, -x * 1.2 + y * 1.6 + 1.3]; } return s; }
// relevo de um morro: quanto a superfície sai do elipsoide na direção (x, y, z)
export const relevo = (x, y, z, s) => 1 + (fbm(x * 2.6 + s, z * 2.6 + y * 1.7 - s, 4) - 0.47) * 0.42;

const pinta = (g, cor) => { const c = new THREE.Color(cor), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; };

// ---------- Serra fractal
function serra(mundo, geo) {
  const NA = 220, NR = 30, r0 = mundo.half + 150, r1 = 640, pos = [], cor = [], idx = [], c = new THREE.Color(), mato = new THREE.Color(0x7d9a72), rocha = new THREE.Color(0xa79a8c), claro = new THREE.Color(0xa9bd8a);
  const alt = (x, z, k) => { const b = Math.sin(Math.min(1, k * 1.25) * Math.PI * 0.62); return b * (18 + crista(x * 0.0062 + 3, z * 0.0062 + 9) * 210); };
  const [a0, a1] = geo.meia ? [Math.PI * 0.97, Math.PI * 2.03] : [0, Math.PI * 2];
  for (let i = 0; i <= NA; i++) for (let j = 0; j <= NR; j++) {
    const a = a0 + (a1 - a0) * i / NA, k = j / NR, R = r0 + (r1 - r0) * k, x = Math.cos(a) * R, z = Math.sin(a) * R, y = alt(x, z, k), e = 3;
    const inc = Math.hypot(alt(x + e, z, k) - y, alt(x, z + e, k) - y) / e;
    pos.push(x, y + geo.solo - 2, z); c.copy(mato).lerp(claro, fbm(x * 0.03, z * 0.03, 3)).lerp(rocha, THREE.MathUtils.smoothstep(inc, 0.55, 1.15)); cor.push(c.r, c.g, c.b);
    if (i < NA && j < NR) { const p = i * (NR + 1) + j, q = p + NR + 1; idx.push(p, p + 1, q, q, p + 1, q + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cor, 3)); g.setIndex(idx); g.computeVertexNormals();
  return new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
}

// ---------- Cidade: torres recuadas em degraus, com janelas desenhadas no shader
function cidade(mundo, geo, r) {
  const lista = [], cores = [0xe9dcc4, 0xd8c3ae, 0xc6d0cf, 0xe3cfa9, 0xcbb8bd, 0xdfe2dc, 0xc9d4bd], q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < 130; i++) {
    const a = geo.meia ? Math.PI * (1.0 + r()) : r() * 6.283, d = mundo.half + 84 + r() * 92, x = Math.cos(a) * d, z = Math.sin(a) * d;
    const centro = fbm(x * 0.012 + 20, z * 0.012, 3), h = 14 + Math.max(0, centro - 0.36) * 190 * (0.55 + r() * 0.75), w = 5 + r() * 5, p = 5 + r() * 5, cor = new THREE.Color(cores[r() * cores.length | 0]);
    q.setFromAxisAngle(Y, Math.round(r() * 3) * 0.4);
    let y = geo.solo - 3, k = 1;
    for (let n = 0, partes = h > 38 ? 3 : h > 24 ? 2 : 1; n < partes; n++) { const hh = h * [0.62, 0.26, 0.12][n] / (partes === 1 ? 0.62 : 1); lista.push([new THREE.Matrix4().compose(new THREE.Vector3(x, y + hh / 2, z), q, new THREE.Vector3(w * 2 * k, hh, p * 2 * k)), cor]); y += hh; k *= 0.72; }
  }
  const mat = new THREE.MeshLambertMaterial();
  mat.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vM, vF;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvM = position * vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); vF = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vM, vF;').replace('#include <map_fragment>', `
      if (abs(vF.y) < 0.5) { vec2 g = vec2(abs(vF.x) > 0.5 ? vM.z : vM.x, vM.y) / vec2(2.3, 2.9), f = abs(fract(g) - 0.5), l = max(fwidth(g), 1e-4);
        float jan = (1.0 - smoothstep(0.30 - l.x, 0.30 + l.x, f.x)) * (1.0 - smoothstep(0.27 - l.y, 0.27 + l.y, f.y)), a = fract(sin(dot(floor(g), vec2(12.9, 78.2))) * 43758.5);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.20, 0.31, 0.38), vec3(0.50, 0.66, 0.74), a), jan * 0.8); }`);
  };
  mat.customProgramCacheKey = () => 'cidade';
  const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, lista.length); lista.forEach(([t, c], i) => { m.setMatrixAt(i, t); m.setColorAt(i, c); }); return m;
}

// ---------- Árvores: galhos por regra recursiva (cada galho se divide em três menores), com copa na ponta
function arvore(r) {
  const partes = [], Y = new THREE.Vector3(0, 1, 0);
  const galho = (p, d, len, raio, n) => {
    const g = new THREE.CylinderGeometry(raio * 0.62, raio, len, 5, 1, true); g.translate(0, len / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(Y, d)); g.translate(p.x, p.y, p.z); partes.push(pinta(g, 0x8a6a4c));
    const f = p.clone().addScaledVector(d, len);
    if (n === 0) {
      const s = 0.75 + r() * 0.45, c = new THREE.IcosahedronGeometry(s, 1), v = c.attributes.position; for (let i = 0; i < v.count; i++) { const k = 0.86 + ruido2(v.getX(i) * 3 + p.x * 5, v.getY(i) * 3 + v.getZ(i) * 2) * 0.34; v.setXYZ(i, v.getX(i) * k, v.getY(i) * k * 0.8, v.getZ(i) * k); }
      c.translate(f.x, f.y, f.z); const lisa = mergeVertices((c.deleteAttribute('uv'), c.deleteAttribute('normal'), c)); lisa.computeVertexNormals(); partes.push(pinta(lisa, [0x6f9f55, 0x83ad5c, 0x5d9058][r() * 3 | 0])); return;
    }
    const giro = r() * 6.283; for (let i = 0; i < 3; i++) { const a = giro + i * 2.094, ab = 0.5 + r() * 0.35; galho(f, d.clone().multiplyScalar(Math.cos(ab)).add(new THREE.Vector3(Math.cos(a), 0.12, Math.sin(a)).multiplyScalar(Math.sin(ab))).normalize(), len * (0.62 + r() * 0.16), raio * 0.6, n - 1); }
  };
  galho(new THREE.Vector3(), Y.clone(), 1.5 + r() * 0.5, 0.2, 2);
  return mergeGeometries(partes);
}
const VENTO = (forca, alto) => s => {
  s.uniforms.tempo = forca.tempo;
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float tempo;').replace('#include <begin_vertex>', `#include <begin_vertex>
    { vec3 o = instanceMatrix[3].xyz; float k = max(0.0, transformed.y) / ${alto.toFixed(2)}, r = sin(tempo * 1.1 + o.x * 0.35 + o.z * 0.21) + 0.5 * sin(tempo * 2.7 + o.x * 1.3 + transformed.x * 2.0);
      transformed.xz += vec2(0.8, 0.45) * r * k * k * ${(alto * 0.07).toFixed(4)}; }`);
};
function arvores(morros, r, U, total) {
  const saida = [], q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  mat.onBeforeCompile = VENTO(U, 4); mat.customProgramCacheKey = () => 'arvore';
  for (let v = 0; v < 3; v++) {
    const n = Math.floor(total / 3), m = new THREE.InstancedMesh(arvore(r), mat, n);
    for (let i = 0; i < n; i++) {
      const o = morros[r() * morros.length | 0], b = Math.atan2(-o.z, -o.x) + (r() - 0.5) * 2.9, t = 0.2 + r() * 0.75, c = Math.sqrt(1 - t * t), k = relevo(Math.cos(b) * c, t, Math.sin(b) * c, o.s), s = 1.0 + r() * 1.0;
      m.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(o.x + Math.cos(b) * c * o.R * k, o.y + t * o.h * k - 0.3, o.z + Math.sin(b) * c * o.R * k), q.setFromAxisAngle(Y, r() * 6.283), new THREE.Vector3(s, s, s)));
    }
    saida.push(m);
  }
  return saida;
}
// capim nas frestas: nasce no pé das paredes e, em chão de terra, também solto. Baixo de propósito: não esconde ninguém
function capim(mundo, r, U, total) {
  const pos = [], nor = [], cor = [], baixo = new THREE.Color(0x5f8a3e), cima = new THREE.Color(0xb4cf68);
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * 6.283 + r(), dx = Math.cos(a), dz = Math.sin(a), h = 0.09 + r() * 0.09, w = 0.007 + r() * 0.005, x = dx * 0.02, z = dz * 0.02, P = (t, l) => [x + dx * t * t * 0.07 - dz * l * w, t * h, z + dz * t * t * 0.07 + dx * l * w];
    for (const [t, l] of [[0, -1], [0, 1], [0.55, 0.7], [0, -1], [0.55, 0.7], [0.55, -0.7], [0.55, -0.7], [0.55, 0.7], [1, 0]]) { pos.push(...P(t, l)); nor.push(dx * 0.3, 0.95, dz * 0.3); const c = baixo.clone().lerp(cima, t); cor.push(c.r, c.g, c.b); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cor, 3));
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }); mat.onBeforeCompile = VENTO(U, 0.18); mat.customProgramCacheKey = () => 'capim';
  const chao = mundo.boxes.filter(b => b[1] < 0.05 && b[7] !== 'ar'), H = mundo.half - 0.3, lista = [], q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < total * 12 && lista.length < total; i++) {
    let x, z;
    if (mundo.ground === 'terra' && !mundo.piso && r() < 0.3) { x = (r() * 2 - 1) * H; z = (r() * 2 - 1) * H; }
    else { const b = chao[r() * chao.length | 0]; if (!b || b[4] < 0.25) continue; const f = r() * 4 | 0, d = 0.02 + r() * r() * 0.16; x = f < 2 ? mix(b[0], b[3], r()) : f === 2 ? b[0] - d : b[3] + d; z = f < 2 ? (f ? b[2] - d : b[5] + d) : mix(b[2], b[5], r()); }
    if (Math.abs(x) > H || Math.abs(z) > H || (mundo.cais && z > 39.5) || fbm(x * 0.35, z * 0.35, 3) < 0.44 || chao.some(b => x > b[0] - 0.01 && x < b[3] + 0.01 && z > b[2] - 0.01 && z < b[5] + 0.01)) continue;
    const s = 0.7 + r() * 0.8; lista.push(new THREE.Matrix4().compose(new THREE.Vector3(x, 0, z), q.setFromAxisAngle(Y, r() * 6.283), new THREE.Vector3(s, s, s)));
  }
  const m = new THREE.InstancedMesh(g, mat, Math.max(1, lista.length)); m.count = lista.length; lista.forEach((t, i) => m.setMatrixAt(i, t)); m.receiveShadow = true; return m;
}

// ---------- Mar
function mar(geo, U, ceu) {
  const esp = criaEspectro({ altura: geo.nivel > -3 ? 0.16 : 0.34 }), dados = new Uint16Array(N * N * 4), tex = new THREE.DataTexture(dados, N, N, THREE.RGBAFormat, THREE.HalfFloatType);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.anisotropy = 4;
  const nx = 130, nz = 110, pos = [], idx = [];   // malha densa perto da costa, larga no horizonte
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const u = i / nx * 2 - 1, v = j / nz; pos.push(Math.sign(u) * (Math.abs(u) * 55 + Math.abs(u) ** 4 * 640), 0, v * 60 + v ** 4 * 760); if (i < nx && j < nz) { const p = j * (nx + 1) + i, q = p + nx + 1; idx.push(p, q, p + 1, p + 1, q, q + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...ceu, ondas: { value: tex }, tempo: U.tempo, lado: { value: esp.lado }, nevoa: { value: new THREE.Color(0xdfd6cc) }, costa: { value: geo.costa }, batidas: BATIDAS },
    vertexShader: `uniform sampler2D ondas; uniform float lado; varying vec3 vW;
      void main(){ vec4 w = modelMatrix * vec4(position, 1.0); float k = smoothstep(260.0, 60.0, distance(w.xyz, cameraPosition));
        w.y += k * (textureLod(ondas, w.xz / lado, 0.0).r + textureLod(ondas, w.zx / 17.3 + 0.37, 0.0).r * 0.28); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `${GLSL_CEU}
      uniform sampler2D ondas; uniform float lado, tempo, costa; uniform vec3 nevoa; varying vec3 vW; ${GLSL_BATIDAS}
      void main(){
        vec3 V = vW - cameraPosition; float dist = length(V); V /= dist;
        vec4 a = texture2D(ondas, vW.xz / lado), b = texture2D(ondas, vW.zx / 17.3 + 0.37), c = texture2D(ondas, vW.xz / 5.1 + tempo * 0.013);
        float k = 1.0 / (1.0 + dist * 0.006); vec2 inc = (a.gb + b.bg * 0.75 + c.gb * 0.55) * k; float ae = 0.0;
        if (dist < 70.0) { float e = 0.02 + dist * 0.0012; ae = anel(vW.xz, tempo); inc += vec2(anel(vW.xz + vec2(e, 0.0), tempo) - ae, anel(vW.xz + vec2(0.0, e), tempo) - ae) * 0.035 / e; } vec3 n = normalize(vec3(-inc.x, 1.0, -inc.y));
        float F = 0.02 + 0.98 * pow(1.0 - max(dot(-V, n), 0.0), 5.0); vec3 R = reflect(V, n); R.y = abs(R.y) + 0.01;
        float alto = clamp(a.r * 1.2 + 0.45, 0.0, 1.0), beira = vW.z - costa;
        vec3 agua = mix(vec3(0.015, 0.17, 0.24), vec3(0.06, 0.42, 0.44), alto) + vec3(0.10, 0.38, 0.33) * exp(-max(beira, 0.0) * 0.12);
        if (beira < 14.0 && dist < 60.0) {   // perto do cais dá para ver o fundo: areia e pedra com a luz dançando
          vec3 T = refract(V, n, 0.75); float prof = 0.7 + max(beira, 0.0) * 0.30, fundo = prof / max(-T.y, 0.25); vec2 q = vW.xz + T.xz * fundo;
          vec4 s1 = textureLod(ondas, q / 3.1, 1.0), s2 = textureLod(ondas, q / 4.3 - tempo * 0.02, 0.0), s3 = textureLod(ondas, q.yx / 3.7 + tempo * 0.017, 0.0); float luz = pow(clamp(1.0 - abs(s2.r - s3.r) * 5.5, 0.0, 1.0), 5.0);
          agua = mix(agua, mix(vec3(0.50, 0.46, 0.33), vec3(0.26, 0.30, 0.24), smoothstep(-0.05, 0.12, s1.r)) * (0.6 + luz * 1.3) * exp(-vec3(0.55, 0.16, 0.18) * fundo), exp(-prof * 0.42) * 1.15); }
        agua += vec3(0.05, 0.32, 0.26) * pow(max(dot(V, sol * vec3(1.0, -0.2, 1.0)), 0.0), 3.0) * alto;   // luz atravessando a crista
        vec3 cor = mix(agua, corCeu(normalize(R), 0.0), min(F, 0.85));
        cor += corSol * pow(max(dot(normalize(R), sol), 0.0), 420.0) * 7.0;
        float esp = smoothstep(0.15, 0.9, a.a + b.a * 0.4) * smoothstep(0.35, 0.8, fract(c.r * 3.0 + 0.5)) + smoothstep(0.9 + a.r * 1.5, 0.0, beira) * (0.45 + 0.5 * smoothstep(-0.1, 0.12, c.r)) + smoothstep(0.35, 0.9, ae) * 0.6;
        cor = mix(cor, vec3(0.95, 0.97, 0.95), clamp(esp, 0.0, 0.85) * k);
        gl_FragColor = vec4(mix(nevoa, cor, exp(-pow(dist * 0.0024, 2.0))), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const m = new THREE.Mesh(g, mat); m.position.set(0, geo.nivel, geo.costa); m.frustumCulled = false;
  let prox = 0; const meio = THREE.DataUtils.toHalfFloat;
  m.userData.solta = () => tex.dispose();
  m.userData.passo = t => { if (t < prox && prox - t < 1) return; prox = t + 0.05; const s = esp.passo(t); for (let i = 0; i < s.length; i++) dados[i] = meio(s[i]); tex.needsUpdate = true; };
  return m;
}

// ---------- Partículas no ar: pólen e poeira levados por um campo de redemoinhos (rotacional), todas na placa de vídeo
function particulas(U, r, total) {
  const g = new THREE.BufferGeometry(), a = new Float32Array(total * 3), s = new Float32Array(total); for (let i = 0; i < total; i++) { a.set([r(), r(), r()], i * 3); s[i] = r(); }
  g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('sorte', new THREE.BufferAttribute(s, 1));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { tempo: U.tempo, sol: { value: U.sol }, tela: U.tela },
    vertexShader: `uniform float tempo, tela; uniform vec3 sol; attribute float sorte; varying float vA;
      void main(){ const vec3 C = vec3(22.0, 9.0, 22.0); vec3 p = position * C + vec3(0.35, -0.05 + sorte * 0.08, 0.2) * tempo;
        for (int i = 0; i < 2; i++) { float f = 0.35 + float(i) * 0.5; vec3 q = p * f + tempo * 0.13; p += vec3(sin(q.y) - cos(q.z), sin(q.z) - cos(q.x), sin(q.x) - cos(q.y)) * 0.55 / (1.0 + float(i)); }
        p = cameraPosition + (fract((p - cameraPosition) / C) - 0.5) * C;
        vec3 v = p - cameraPosition; float d = length(v); vec3 e = abs(v) / (C * 0.5);
        vA = (0.10 + 0.9 * pow(max(dot(v / d, sol), 0.0), 3.0)) * smoothstep(1.0, 0.75, max(e.x, max(e.y, e.z))) * smoothstep(0.5, 1.6, d) * step(0.05, p.y) * (0.5 + 0.5 * sin(tempo * (1.0 + sorte * 2.0) + sorte * 40.0));
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); gl_PointSize = clamp((0.010 + sorte * 0.014) * tela / d, 1.0, 9.0); }`,
    fragmentShader: `varying float vA; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vec3(1.0, 0.88, 0.62) * vA * smoothstep(1.0, 0.1, d) * 0.9, 1.0); }`,
  }));
  m.frustumCulled = false; m.renderOrder = 6; return m;
}

// morros: [{ x, y, z, R, h, s }] vindos de cenario.js; geo: { meia, solo, nivel, costa, agua }
export function montaNatureza(mundo, geo, morros, U, ceu, qual, fontes) {
  const g = new THREE.Group(), r = sorteio('natureza-' + mundo.id), fixos = [serra(mundo, geo), cidade(mundo, geo, r)];
  if (morros.length) fixos.push(...arvores(morros, r, U, qual === 'medio' ? 120 : qual === 'alto' ? 210 : 330));
  fixos.push(capim(mundo, r, U, qual === 'medio' ? 700 : 1800));
  for (const m of fixos) { m.frustumCulled = m.isInstancedMesh ? false : true; m.matrixAutoUpdate = false; g.add(m); }
  const agua = geo.agua ? mar(geo, U, ceu) : null; if (agua) g.add(agua);
  for (const m of montaFontes(fontes, U, ceu)) g.add(m);
  const po = particulas(U, r, { ultra: 900, alto: 500 }[qual] || 150), ar = montaAr(mundo, U, qual); g.add(po, ...ar.malhas);
  return { grupo: g, passo(t, dt, cam, vida) { agua?.userData.passo(t); po.visible = vida; ar.passo(dt, cam, vida); }, solta() { g.traverse(o => { if (o.geometry) { o.geometry.dispose(); o.material.dispose(); o.userData.solta?.(); if (o.isInstancedMesh) o.dispose(); } }); g.removeFromParent(); } };
}
