// VFX de arma: aura de partículas e adesivos animados para as camuflagens com aura, e o rastro de corte da faca.
// Texturas: "Particle Pack" de Kenney (CC0), juntadas num atlas 4x2 em tons de cinza (assets/vfx/kenney.png):
// 0 corte, 1 corte longo, 2 chama, 3 magia, 4 estrela, 5 redemoinho, 6 faísca, 7 brilho.
// Barato: a aura é um único Points por arma (a placa calcula o movimento) e o adesivo é um quadrado com 4 quadros desenhados por código.
import * as THREE from 'three';
import { renderer } from './world.js';
import { S } from './settings.js';

const atlas = new THREE.TextureLoader().load('/assets/vfx/kenney.png');
atlas.colorSpace = THREE.NoColorSpace; atlas.generateMipmaps = true; atlas.minFilter = THREE.LinearMipmapLinearFilter;
const TEMPO = { value: 0 }, ALTURA = { value: 1080 };
const relogio = () => { TEMPO.value = performance.now() / 1000 % 1000; ALTURA.value = renderer.domElement.height; };
const ligado = () => S.preset !== 'baixo';

// ---------- Aura: partículas que sobem e giram em volta da arma. estilo -> [células do atlas, por arma, altura, raio, vida]
const ESTILO = {
  chama: [[2, 2, 6], 44, 0.09, 0.035, 0.8], raio: [[6, 5, 6], 34, 0.05, 0.05, 0.5], magia: [[3, 5, 4], 38, 0.07, 0.045, 1.2],
  estrelas: [[4, 7, 4], 30, 0.06, 0.05, 1.3], petalas: [[3, 4, 7], 32, 0.06, 0.05, 1.5],
};
function matAura(c1, c2) {
  return new THREE.ShaderMaterial({
    uniforms: { atlas: { value: atlas }, tempo: TEMPO, altura: ALTURA, c1: { value: new THREE.Color(c1) }, c2: { value: new THREE.Color(c2) } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    vertexShader: `attribute vec4 dados; uniform float tempo, altura; varying float vK, vCel, vGiro;
      void main(){
        float vida = dados.y, k = fract(tempo / vida + dados.x), f = dados.x * 6.2831;
        vec3 p = position; float sobe = dados.w;
        p.y += k * sobe; p.x += sin(tempo * 3.1 + f) * 0.012 * (1.0 + k); p.z += cos(tempo * 2.7 + f) * 0.008;
        vK = k; vCel = dados.z; vGiro = f + tempo * (1.5 + dados.x);
        vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
        float s = 0.034 * (0.55 + 0.6 * sin(k * 3.1416));
        gl_PointSize = clamp(s * projectionMatrix[1][1] * altura * 0.5 / -mv.z, 1.0, 90.0);
      }`,
    fragmentShader: `uniform sampler2D atlas; uniform vec3 c1, c2; varying float vK, vCel, vGiro;
      void main(){
        vec2 d = gl_PointCoord - 0.5; float c = cos(vGiro), s = sin(vGiro); d = mat2(c, -s, s, c) * d + 0.5;
        vec2 uv = (vec2(mod(vCel, 4.0), 1.0 - floor(vCel / 4.0)) + clamp(vec2(d.x, 1.0 - d.y), 0.01, 0.99)) / vec2(4.0, 2.0);
        float a = texture2D(atlas, uv).r * sin(vK * 3.1416);
        if (a < 0.02) discard;
        gl_FragColor = vec4(mix(c1, c2, vK) * a * 1.6, a);
      }`,
  });
}
// casca: a peça inchada pela normal, só a borda acende (fresnel) e um ruído sobe por ela como fogo frio
function matCasca(c1, c2) {
  return new THREE.ShaderMaterial({
    uniforms: { tempo: TEMPO, c1: { value: new THREE.Color(c1) }, c2: { value: new THREE.Color(c2) } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.FrontSide,
    vertexShader: `varying vec3 vN, vV, vP; void main(){
        vec3 p = position + normal * 0.0035; vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz + vec3(0.0, 0.0, 1e-4)); vP = position; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float tempo; uniform vec3 c1, c2; varying vec3 vN, vV, vP;
      void main(){
        float fr = pow(1.0 - clamp(abs(dot(normalize(vN), vV)), 0.0, 1.0), 2.2);
        float n = sin(vP.z * 90.0 + tempo * 5.0) * sin(vP.y * 70.0 - tempo * 7.0) * 0.5 + 0.5, onda = 0.5 + 0.5 * sin(tempo * 3.0 + vP.z * 20.0);
        float a = fr * (0.35 + 0.65 * n) * (0.6 + 0.4 * onda);
        gl_FragColor = vec4(mix(c2, c1, n) * a * 1.4, a);
      }`,
  });
}
// caixa do modelo (sem as peças de efeito), no espaço da arma
function caixa(g) {
  const b = new THREE.Box3(); g.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(g.matrixWorld).invert(), m = new THREE.Matrix4();
  g.traverse(o => { if (o.isMesh && !o.userData.fx && o.geometry) { o.geometry.computeBoundingBox(); b.union(o.geometry.boundingBox.clone().applyMatrix4(m.multiplyMatrices(inv, o.matrixWorld))); } });
  return b;
}
// veste a arma g (de montaArma) com a aura e o adesivo da camuflagem def; faca: a lâmina fica para cima (+Y)
export function vesteVfx(g, def) {
  if (!def?.aura || !ligado()) return;
  const E = ESTILO[def.estiloVfx] || ESTILO.magia, b = caixa(g), faca = !!g.userData.posa;
  const n = E[1], pos = new Float32Array(n * 3), dados = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    // nasce ao longo do corpo da arma (ou da lâmina), um pouco para fora da superfície
    const t = Math.random();
    if (faca) { pos[i * 3] = (Math.random() - 0.5) * 0.02; pos[i * 3 + 1] = b.min.y + (b.max.y - b.min.y) * (0.35 + 0.65 * t); pos[i * 3 + 2] = THREE.MathUtils.lerp(b.min.z, b.max.z, Math.random()); }
    else { pos[i * 3] = THREE.MathUtils.lerp(b.min.x, b.max.x, Math.random()) * 1.1; pos[i * 3 + 1] = b.min.y + (b.max.y - b.min.y) * (0.3 + 0.7 * Math.random()); pos[i * 3 + 2] = THREE.MathUtils.lerp(b.min.z, b.max.z, t); }
    dados.set([Math.random(), E[4] * (0.7 + Math.random() * 0.6), E[0][i % E[0].length], E[2] * (0.6 + Math.random() * 0.8)], i * 4);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('dados', new THREE.BufferAttribute(dados, 4));
  const p = new THREE.Points(geo, matAura(def.aura[0], def.aura[1]));
  p.frustumCulled = false; p.renderOrder = 6; p.userData.fx = true; p.onBeforeRender = relogio;
  g.add(p); g.userData.auraFx = p;
  const casca = matCasca(def.aura[0], def.aura[1]);
  for (const o of [...g.children]) if (o.isMesh && !o.userData.fx && o.geometry?.attributes.normal) {
    const s = new THREE.Mesh(o.geometry, casca); s.userData.fx = true; s.renderOrder = 5; s.onBeforeRender = relogio; o.add(s);
  }
  if (def.adesivo) {
    const a = adesivo(def.adesivo, def.aura), w = faca ? 0.022 : 0.058;
    for (const lado of faca ? [-1, 1] : [-1]) {
      const q = new THREE.Mesh(PLACA, a); q.userData.fx = true; q.onBeforeRender = relogio; q.scale.setScalar(w); q.renderOrder = 3;
      if (faca) q.position.set(lado * ((b.max.x - b.min.x) / 2 + 0.0012), b.min.y + (b.max.y - b.min.y) * 0.62, (b.min.z + b.max.z) / 2);
      else q.position.set(b.min.x - 0.0012, b.min.y + (b.max.y - b.min.y) * 0.62, b.min.z + (b.max.z - b.min.z) * 0.58);
      q.rotation.y = lado * Math.PI / 2; g.add(q);
    }
  }
}

// ---------- Adesivos animados: 4 quadros desenhados num canvas, trocados no shader, com brilho que pulsa
const PLACA = new THREE.PlaneGeometry(1, 1);
const adesivos = new Map();
const DESENHO = {
  // caveira com chamas que dançam
  caveira(g, f, c1, c2) {
    for (let i = 0; i < 5; i++) { const x = 18 + i * 23, h = 38 + 18 * Math.sin(f * 1.7 + i * 1.3); g.fillStyle = i % 2 ? c2 : c1; g.beginPath(); g.moveTo(x - 13, 80); g.quadraticCurveTo(x - 6, 80 - h * 0.6, x + Math.sin(f + i) * 6, 80 - h); g.quadraticCurveTo(x + 8, 80 - h * 0.5, x + 13, 80); g.fill(); }
    g.fillStyle = '#f6f1e4'; g.beginPath(); g.arc(64, 70, 34, Math.PI, 0); g.lineTo(98, 92); g.lineTo(82, 104); g.lineTo(46, 104); g.lineTo(30, 92); g.closePath(); g.fill();
    g.fillStyle = '#16121a'; for (const x of [50, 78]) { g.beginPath(); g.ellipse(x, 74, 9, 10 + (f === 2 ? -6 : 0), 0, 0, 7); g.fill(); }
    g.beginPath(); g.moveTo(64, 84); g.lineTo(59, 93); g.lineTo(69, 93); g.fill(); for (let i = 0; i < 4; i++) g.fillRect(50 + i * 8, 98, 5, 6);
    g.fillStyle = c2; for (const x of [50, 78]) { g.beginPath(); g.arc(x, 75, 3 + f, 0, 7); g.fill(); }
  },
  // raio que pisca e se parte
  raio(g, f, c1, c2) {
    g.fillStyle = c1; g.beginPath(); g.arc(64, 64, 48, 0, 7); g.fill(); g.fillStyle = '#10131c'; g.beginPath(); g.arc(64, 64, 42, 0, 7); g.fill();
    g.fillStyle = f % 2 ? '#ffffff' : c2; g.beginPath(); g.moveTo(72, 18); g.lineTo(40, 70); g.lineTo(60, 70); g.lineTo(52, 110); g.lineTo(88, 54); g.lineTo(67, 54); g.closePath(); g.fill();
    if (f === 1 || f === 3) { g.strokeStyle = c2; g.lineWidth = 3; g.beginPath(); g.moveTo(88, 54); g.lineTo(108, 40 + f * 4); g.moveTo(40, 70); g.lineTo(20, 84 - f * 3); g.stroke(); }
  },
  // olho que pisca e olha em volta
  olho(g, f, c1, c2) {
    g.fillStyle = c1; g.beginPath(); g.moveTo(10, 64); g.quadraticCurveTo(64, 8, 118, 64); g.quadraticCurveTo(64, 120, 10, 64); g.fill();
    const ab = [1, 1, 0.15, 1][f], ox = [0, 10, 0, -10][f];
    g.save(); g.beginPath(); g.ellipse(64, 64, 46, 34 * ab, 0, 0, 7); g.clip(); g.fillStyle = '#fbf7ff'; g.fillRect(0, 0, 128, 128);
    g.fillStyle = c2; g.beginPath(); g.arc(64 + ox, 64, 20, 0, 7); g.fill(); g.fillStyle = '#0b0712'; g.beginPath(); g.arc(64 + ox, 64, 9, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(70 + ox, 57, 4, 0, 7); g.fill(); g.restore();
  },
  // coração que bate
  coracao(g, f, c1, c2) {
    const k = [1, 1.14, 0.96, 1.06][f]; g.save(); g.translate(64, 66); g.scale(k, k);
    g.fillStyle = c1; g.beginPath(); g.moveTo(0, 40); g.bezierCurveTo(-60, 0, -40, -50, 0, -18); g.bezierCurveTo(40, -50, 60, 0, 0, 40); g.fill();
    g.fillStyle = c2; g.beginPath(); g.ellipse(-18, -16, 9, 6, -0.6, 0, 7); g.fill(); g.restore();
    g.fillStyle = '#fff'; for (let i = 0; i < 3; i++) { const a = f * 0.8 + i * 2.1; g.beginPath(); g.arc(64 + Math.cos(a) * 52, 64 + Math.sin(a) * 46, 3, 0, 7); g.fill(); }
  },
  // estrela de cinco pontas girando, com o verde e amarelo
  estrela(g, f, c1, c2) {
    g.save(); g.translate(64, 64); g.rotate(f * Math.PI / 10);
    g.fillStyle = c1; g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 22 : 54, a = i * Math.PI / 5 - Math.PI / 2; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill();
    g.fillStyle = c2; g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 12 : 30, a = i * Math.PI / 5 - Math.PI / 2; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); g.restore();
  },
};
function adesivo(tipo, cores) {
  const k = tipo + cores.join(); if (adesivos.has(k)) return adesivos.get(k);
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128; const g = cv.getContext('2d');
  const hx = c => '#' + new THREE.Color(c).getHexString();
  for (let f = 0; f < 4; f++) {
    g.save(); g.translate(f * 128, 0);
    // borda branca de adesivo recortado: o desenho repetido em volta, todo branco
    const borda = document.createElement('canvas'); borda.width = borda.height = 128; const b = borda.getContext('2d');
    (DESENHO[tipo] || DESENHO.estrela)(b, f, '#fff', '#fff'); b.globalCompositeOperation = 'source-in'; b.fillStyle = '#fff'; b.fillRect(0, 0, 128, 128);
    for (const [dx, dy] of [[-4, 0], [4, 0], [0, -4], [0, 4], [-3, -3], [3, 3], [3, -3], [-3, 3]]) g.drawImage(borda, dx, dy);
    (DESENHO[tipo] || DESENHO.estrela)(g, f, hx(cores[1]), hx(cores[0]));
    g.restore();
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = new THREE.ShaderMaterial({
    uniforms: { mapa: { value: t }, tempo: TEMPO, brilho: { value: new THREE.Color(cores[0]) } }, transparent: true, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -2, toneMapped: false,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform sampler2D mapa; uniform float tempo; uniform vec3 brilho; varying vec2 vUv;
      void main(){
        float q = floor(mod(tempo * 7.0, 4.0)); vec4 c = texture2D(mapa, vec2((vUv.x + q) / 4.0, vUv.y));
        if (c.a < 0.4) discard;
        float pulso = 0.5 + 0.5 * sin(tempo * 4.0), varre = smoothstep(0.08, 0.0, abs(fract(tempo * 0.45) * 1.6 - 0.3 - vUv.x - vUv.y * 0.3));
        gl_FragColor = vec4(c.rgb * (1.0 + 0.25 * pulso) + brilho * 0.35 * pulso + vec3(varre * 0.8), 1.0);
        #include <colorspace_fragment>
      }`,
  });
  adesivos.set(k, m); return m;
}

// ---------- Rastro de corte da faca (1ª pessoa): uma lâmina de luz que varre a tela na direção do golpe
let cortes = null;
const matCorte = cor => new THREE.ShaderMaterial({
  uniforms: { atlas: { value: atlas }, cor: { value: new THREE.Color(cor) }, k: { value: 0 }, cel: { value: 0 } },
  transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform sampler2D atlas; uniform vec3 cor; uniform float k, cel; varying vec2 vUv;
    void main(){
      vec2 uv = (vec2(mod(cel, 4.0), 1.0 - floor(cel / 4.0)) + clamp(vUv, 0.01, 0.99)) / vec2(4.0, 2.0);
      float a = texture2D(atlas, uv).r;
      float frente = smoothstep(k * 1.4 - 0.4, k * 1.4, vUv.x) * (1.0 - smoothstep(k * 1.4, k * 1.4 + 0.15, vUv.x));   // a borda do corte anda
      a *= (0.25 + frente * 1.0) * (1.0 - smoothstep(0.5, 1.0, k)) * 0.8;
      if (a < 0.01) discard;
      gl_FragColor = vec4(mix(cor, vec3(1.0), a * 0.3) * a * 1.1, a);
    }`,
});
// cena: a do braço em 1ª pessoa; lado: 1 ou -1; tipo: 0 corte, 1 contragolpe, 2 estocada, 3 golpe forte
export function corteFaca(cena, tipo, cor = 0xdff6ff) {
  if (!ligado()) return;
  cortes ||= [];
  let c = cortes.find(x => x.t >= x.dur);
  if (!c) { c = { m: new THREE.Mesh(PLACA, matCorte(cor)), t: 0, dur: 0.24 }; c.m.renderOrder = 50; c.m.frustumCulled = false; cena.add(c.m); cortes.push(c); }
  const u = c.m.material.uniforms; u.cor.value.set(cor); u.cel.value = tipo >= 2 ? 1 : 0;
  c.t = 0; c.dur = tipo === 3 ? 0.3 : 0.22; c.tipo = tipo; c.m.visible = true;
  // o rastro fica no espaço da câmera do braço (olha para -Z)
  const R = [[-0.35, 0.05, 0.56, -0.62], [0.9 + Math.PI, -0.02, 0.56, 0.55], [Math.PI / 2 + 0.15, 0.06, 0.42, 0.18], [0.4, -0.04, 0.5, -0.3]][tipo];
  c.rot = R[0]; c.y = R[1]; c.w = R[2]; c.gira = R[3];
  return c;
}
export function passoVfx(dt) {
  if (!cortes) return;
  for (const c of cortes) {
    if (c.t >= c.dur) { c.m.visible = false; continue; }
    c.t += dt; const k = Math.min(1, c.t / c.dur);
    c.m.material.uniforms.k.value = k;
    const est = c.tipo === 2 ? 0.3 + k * 0.4 : 0.85 + k * 0.3;
    c.m.position.set(0.04, c.y - 0.02, -0.42 - (c.tipo === 2 ? k * 0.1 : 0));
    c.m.rotation.set(0, 0, c.rot + c.gira * k);
    c.m.scale.set(c.w * est * (c.tipo === 2 ? 1.6 : 1), c.w * est * (c.tipo === 2 ? 0.35 : 0.7), 1);
  }
}

// ---------- Rastro do giro (facas presas no dedo): um leque de luz atrás de cada ponta, do tamanho da velocidade
const LEQUE = new THREE.PlaneGeometry(1, 1, 40, 1);
const matLeque = () => new THREE.ShaderMaterial({
  uniforms: { cor: { value: new THREE.Color() }, len: { value: 0 }, forca: { value: 0 }, r: { value: new THREE.Vector2() }, ang: { value: 0 } },
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false,
  vertexShader: `uniform float len, ang; uniform vec2 r; varying vec2 vK; void main(){ float k = position.x + 0.5, q = position.y + 0.5, a = ang - len * k, R = mix(r.x, r.y, q); vK = vec2(k, q);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(0.0, sin(a) * R, -cos(a) * R, 1.0); }`,
  fragmentShader: `uniform vec3 cor; uniform float forca; varying vec2 vK; void main(){ float c = 1.0 - vK.x, fio = smoothstep(0.80, 0.97, vK.y) * (1.0 - smoothstep(0.985, 1.0, vK.y)), corpo = smoothstep(0.1, 1.0, vK.y) * 0.3;
    float a = (fio * (0.35 + 0.65 * c) + corpo * c) * c * forca; gl_FragColor = vec4(mix(cor, vec3(1.0), fio * c * 0.6) * a * 1.5, a); }`,
});
export function rastroGiro(u, dt, cor) {
  const d = (u.giro || 0) - (u.giroAntes ?? u.giro ?? 0); u.giroAntes = u.giro; const w = Math.abs(d) < 3 ? d / Math.max(dt, 1e-3) : 0;
  u.wGiro = (u.wGiro || 0) + (w - (u.wGiro || 0)) * Math.min(1, dt * 18); const v = Math.abs(u.wGiro), on = ligado() && v > 5;
  if (!on && !u.leques) return;
  u.leques ||= u.rastro.ang.map((a, i) => { const o = new THREE.Mesh(LEQUE, matLeque()), q = o.material.uniforms; q.ang.value = a; q.r.value.set(u.rastro.r0, u.rastro.r1 * (i ? 0.96 : 1)); o.frustumCulled = false; o.renderOrder = 7; o.userData.fx = true; u.eixo.add(o); return o; });
  u.leques.forEach((o, i) => { o.visible = on; const q = o.material.uniforms; q.cor.value.set(cor); q.len.value = Math.sign(u.wGiro) * Math.min(3.4, v * 0.11); q.forca.value = Math.min(1, (v - 5) / 14) * (i ? 0.6 : 1); });
}
