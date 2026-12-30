// Cenário do lobby: uma laje no alto do morro num fim de tarde calmo. Céu claro com nuvens lentas, serra na névoa, casario ao fundo,
// piso de ladrilho, mureta caiada, vasos, banco, varal ao vento e as armas penduradas numa tábua. Nada pisca e nada corre.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { montaArma } from './armas3d.js';

const RUIDO = `float h2(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1,0)), f.x), mix(h2(i + vec2(0,1)), h2(i + vec2(1,1)), f.x), f.y); }`;
const NEVOA = 'vec3(0.6, 0.55, 0.52)';
const std = (color, roughness = 0.8, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...o });

export function criaLaje(renderer, cena, { rico, tex }) {
  const T = { value: 0 }, cor = { value: new THREE.Color(0xc98a4a) }, g = new THREE.Group(); cena.add(g);
  const add = (geo, mat, x = 0, y = 0, z = 0, pai = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; pai.add(m); return m; };
  const sh = (u, vs, fs, o = {}) => new THREE.ShaderMaterial({ uniforms: { T, ...u }, vertexShader: vs, fragmentShader: fs, ...o });
  const FIM = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
  let sd = 11; const al = (a = 0, b = 1) => a + (b - a) * ((sd = (sd * 16807) % 2147483647) / 2147483647);

  // ---------- céu: do creme no horizonte ao azul apagado, com nuvens largas e lentas
  const ceu = add(new THREE.SphereGeometry(300, 40, 20), sh({}, 'varying vec3 d; void main(){ d = normalize(position); gl_Position = (projectionMatrix * modelViewMatrix * vec4(position, 1.0)).xyww; }', `uniform float T; varying vec3 d; ${RUIDO}
    void main(){ vec3 q = normalize(d); float h = q.y; vec3 c = mix(vec3(0.74, 0.64, 0.55), vec3(0.6, 0.56, 0.54), smoothstep(0.0, 0.16, h)); c = mix(c, vec3(0.27, 0.38, 0.5), smoothstep(0.1, 0.55, h)); c = mix(c, vec3(0.16, 0.26, 0.4), smoothstep(0.5, 1.0, h));
      float s = max(0.0, dot(q, normalize(vec3(-0.5, 0.1, -1.0)))); c += vec3(0.24, 0.17, 0.11) * pow(s, 9.0);
      vec2 p = q.xz / (abs(h) + 0.2); float n = n2(p * vec2(0.8, 1.7) + T * 0.004) * 0.55 + n2(p * vec2(1.9, 3.7) + 3.0 + T * 0.006) * 0.3 + n2(p * vec2(4.3, 8.0)) * 0.15; float nu = smoothstep(0.46, 0.78, n) * smoothstep(0.03, 0.16, h);
      c = mix(c, vec3(0.86, 0.75, 0.66), nu * 0.5); gl_FragColor = vec4(c, 1.0); ${FIM} }`, { side: THREE.BackSide, depthWrite: false })); ceu.position.y = 1; ceu.castShadow = ceu.receiveShadow = false; ceu.renderOrder = 10;

  // ---------- serra na névoa: Corcovado, Pão de Açúcar e os morros de perto
  const morro = (z, larg, tom, nevoa, perfil) => {
    const n = 220, pos = [], idx = []; for (let i = 0; i <= n; i++) { const x = (i / n - 0.5) * larg; pos.push(x, -40, 0, x, perfil(x), 0); if (i < n) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx);
    add(geo, sh({ tom: { value: new THREE.Color(tom) }, k: { value: nevoa } }, 'varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', `uniform vec3 tom; uniform float k; varying vec2 p; ${RUIDO}
      void main(){ vec3 c = tom * (0.8 + 0.4 * n2(p * vec2(0.5, 0.35)) + 0.16 * n2(p * 1.7)); c = mix(c, ${NEVOA}, clamp(k + exp(-(p.y + 12.0) * 0.12) * 0.4, 0.0, 0.95)); gl_FragColor = vec4(c, 1.0); ${FIM} }`), 0, 0, z).castShadow = false;
  };
  const sino = (x, c, l, h, e = 2) => h * Math.exp(-(Math.abs((x - c) / l) ** e)), ond = (x, a, b) => Math.sin(x * a + b) * 0.5 + Math.sin(x * a * 2.3 + b * 2) * 0.28 + Math.sin(x * a * 5.1 + b) * 0.13;
  morro(-230, 420, 0x5a7078, 0.6, x => -2 + sino(x, -62, 26, 34, 1.5) + sino(x, -110, 40, 26) + sino(x, 78, 60, 22) + ond(x, 0.06, 1) * 5);
  morro(-175, 340, 0x4a6656, 0.42, x => -7 + sino(x, 34, 9.5, 27, 3.2) + sino(x, 56, 16, 12, 2.6) + sino(x, -120, 40, 20) + ond(x, 0.09, 4) * 2.4);
  morro(-110, 260, 0x44603e, 0.2, x => -12 + sino(x, -62, 30, 15) + sino(x, 84, 34, 17) + ond(x, 0.14, 2) * 1.6);
  { const c = new THREE.MeshBasicMaterial({ color: 0xd9cdbd }), y = 30.6; for (const [w, h, x, yy] of [[0.75, 4.4, -62, y + 2.2], [4.6, 0.62, -62, y + 3.1], [0.8, 0.8, -62, y + 4.8]]) add(new THREE.BoxGeometry(w, h, 0.5), c, x, yy, -229).castShadow = false; }

  // ---------- casario: cores de reboco, telhado e janela, sem luz acesa
  { const N = 260, m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), sh({}, `varying vec3 p, n, e, t; varying float dist; attribute vec3 instanceColor2; void main(){ e = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); p = position * e; n = normal; t = instanceColor2; vec4 v = modelViewMatrix * instanceMatrix * vec4(position, 1.0); dist = -v.z; gl_Position = projectionMatrix * v; }`, `varying vec3 p, n, e, t; varying float dist; ${RUIDO}
      void main(){ vec3 c = t * (0.86 + 0.22 * n2(p.xy * 0.9 + p.z)); if (n.y > 0.5) c = vec3(0.5, 0.27, 0.18); else { vec2 u = vec2(abs(n.x) > 0.5 ? p.z : p.x, e.y - p.y) / vec2(1.7, 2.1), f = fract(u); float j = step(0.3, f.x) * step(f.x, 0.68) * step(0.32, f.y) * step(f.y, 0.74); c = mix(c, vec3(0.2, 0.22, 0.25), j * 0.75); c *= abs(n.x) > 0.5 ? (n.x < 0.0 ? 1.12 : 0.66) : 0.84; c = mix(c, vec3(0.42, 0.22, 0.15), step(e.y - p.y, 0.28)); }
        c = mix(c, ${NEVOA}, smoothstep(20.0, 150.0, dist) * 0.72); gl_FragColor = vec4(c, 1.0); ${FIM} }`), N), M = new THREE.Matrix4(), cs = new Float32Array(N * 3), c = new THREE.Color(), TONS = [0xc98f6a, 0xd8c3a0, 0xb8705a, 0x9fb0ae, 0xd0a868, 0xc9b8a8, 0xa8b89a, 0xe0d4c0];
    for (let i = 0; i < N; i++) { const z = -26 - al() * 88, x = al(-1, 1) * (30 - z * 0.75), h = 5 + al() ** 2.2 * 13 * (Math.abs(x) < 8 ? 0.5 : 1); m.setMatrixAt(i, M.makeScale(3 + al() * 4, h, 3 + al() * 4).setPosition(x, -17 + -z * 0.045 + Math.abs(x) * 0.05, z)); c.set(TONS[i % TONS.length]).toArray(cs, i * 3); }
    m.geometry.setAttribute('instanceColor2', new THREE.InstancedBufferAttribute(cs, 3)); m.frustumCulled = false; g.add(m);
  }

  // ---------- piso de ladrilho hidráulico gasto, em três tons próximos
  const chao = tex(1024, 1024, (c, w) => {
    const n = 8, q = w / n; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { c.fillStyle = ['#a08474', '#9a7e6e', '#a88d7c'][(x * 5 + y * 3 + (x * y) % 4) % 3]; c.fillRect(x * q, y * q, q, q); }
    for (let i = 0; i < 9000; i++) { c.fillStyle = `rgba(${i % 2 ? '255,232,205' : '60,30,18'},${0.02 + Math.random() * 0.04})`; const t = 2 + Math.random() * 9; c.fillRect(Math.random() * w, Math.random() * w, t, t * 0.6); }
    c.strokeStyle = '#7d6a5e'; c.lineWidth = 5; for (let i = 0; i <= n; i++) { c.beginPath(); c.moveTo(i * q, 0); c.lineTo(i * q, w); c.moveTo(0, i * q); c.lineTo(w, i * q); c.stroke(); }
  }); chao.wrapS = chao.wrapT = THREE.RepeatWrapping; chao.repeat.set(26 / 4, 15 / 4);
  const piso = add(new THREE.PlaneGeometry(26, 15), std(0xffffff, 0.88, { map: chao })); piso.rotation.x = -Math.PI / 2; piso.position.set(0, 0, 2.2); piso.castShadow = false;

  // ---------- mureta caiada, com o pé gasto
  const cal = tex(1024, 128, (c, w, h) => { c.fillStyle = '#e3d8c6'; c.fillRect(0, 0, w, h); for (let i = 0; i < 1400; i++) { c.fillStyle = `rgba(${i % 3 ? '150,125,100' : '255,250,240'},.05)`; c.fillRect(Math.random() * w, Math.random() * h, 6 + Math.random() * 40, 2 + Math.random() * 8); } const d = c.createLinearGradient(0, h * 0.6, 0, h); d.addColorStop(0, 'rgba(120,80,60,0)'); d.addColorStop(1, 'rgba(120,80,60,.5)'); c.fillStyle = d; c.fillRect(0, 0, w, h); });
  const muro = std(0xffffff, 0.92, { map: cal }), barro = std(0xa37a66, 0.9), mad = std(0x88705a, 0.85), madE = std(0x5c4b3c, 0.88), ferro = std(0x4a4743, 0.65, { metalness: 0.35 });
  add(new RoundedBoxGeometry(22, 0.86, 0.3, 2, 0.04), muro, 0, 0.43, -5.1); add(new RoundedBoxGeometry(22.2, 0.08, 0.46, 2, 0.02), barro, 0, 0.89, -5.1);

  // ---------- plantas em vaso: espada-de-são-jorge e arbusto; balançam de leve
  const vivas = [], folha = [std(0x66805a, 0.75), std(0x7f9668, 0.75), std(0x506a4a, 0.8)];
  const vaso = (x, z, e, tipo, y = 0) => {
    const p = new THREE.Group(); p.position.set(x, y, z); p.scale.setScalar(e); g.add(p);
    add(new THREE.LatheGeometry([[0, 0], [0.17, 0], [0.24, 0.32], [0.27, 0.33], [0.27, 0.4], [0.23, 0.4], [0.22, 0.36], [0, 0.36]].map(q => new THREE.Vector2(...q)), 24), barro, 0, 0, 0, p);
    const c = new THREE.Group(); c.position.y = 0.36; p.add(c); vivas.push(c); c.userData.f = al(0, 6);
    if (tipo === 'espada') { const f = new THREE.ConeGeometry(0.05, 1, 5).scale(1, 1, 0.3).translate(0, 0.5, 0); for (let i = 0; i < 13; i++) { const o = add(f, folha[i % 3], al(-0.1, 0.1), 0, al(-0.1, 0.1), c); o.scale.set(1, al(0.55, 1), 1); o.rotation.set(al(-0.28, 0.28), al(0, 3), al(-0.28, 0.28)); } }
    else { const f = new THREE.IcosahedronGeometry(0.2, 1); for (let i = 0; i < 9; i++) { const a = i * 2.4, q = Math.sqrt(i / 9) * 0.26, o = add(f, folha[i % 3], Math.cos(a) * q, 0.2 + al(0, 0.3) * (1 - q), Math.sin(a) * q, c); o.scale.setScalar(al(0.7, 1.15)); } if (tipo === 'flor') for (let i = 0; i < 9; i++) add(new THREE.SphereGeometry(0.032, 8, 6), std(0xd0a090, 0.7), al(-0.3, 0.3), al(0.36, 0.62), al(0.0, 0.3), c).castShadow = false; }
  };
  vaso(-1.75, -4.45, 1.15, 'espada'); vaso(-2.5, -4.5, 0.95, 'flor'); vaso(2.05, -4.45, 1.1, 'mato'); vaso(2.85, -4.4, 1.2, 'espada'); vaso(-0.55, -5.08, 0.6, 'flor', 0.93); vaso(0.75, -5.08, 0.55, 'mato', 0.93);

  // ---------- banco, caixotes e a caixa d'água azul de toda laje
  { const b = new THREE.Group(); b.position.set(-3.3, 0, -3.35); b.rotation.y = 0.35; g.add(b); for (const z of [-0.14, 0, 0.14]) add(new RoundedBoxGeometry(1.5, 0.045, 0.12, 1, 0.01), mad, 0, 0.45, z, b); for (const x of [-0.6, 0.6]) add(new RoundedBoxGeometry(0.08, 0.43, 0.38, 1, 0.01), madE, x, 0.215, 0, b); }
  const caixote = (x, y, z, ro, w, h) => { const k = new THREE.Group(); k.position.set(x, y, z); k.rotation.y = ro; g.add(k); add(new THREE.BoxGeometry(w * 0.96, h * 0.96, w * 0.66), madE, 0, h / 2, 0, k); for (let i = 0; i < 4; i++) add(new RoundedBoxGeometry(w, h * 0.21, w * 0.7, 1, 0.008), mad, 0, h * (0.125 + i * 0.25), 0, k); for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.07, h, w * 0.72), madE, s * w * 0.42, h / 2, 0, k); };
  caixote(3.45, 0, -3.5, -0.3, 0.95, 0.55); caixote(3.4, 0.55, -3.52, -0.05, 0.62, 0.38);
  add(new THREE.LatheGeometry([[0, 0], [0.62, 0], [0.7, 0.72], [0.74, 0.74], [0.74, 0.8], [0.66, 0.86], [0.2, 1.0], [0, 1.0]].map(p => new THREE.Vector2(...p)), 36), std(0x4a78a0, 0.6), -5.9, 0.9, -4.2); add(new RoundedBoxGeometry(1.5, 0.9, 1.4, 2, 0.04), muro, -5.9, 0.45, -4.2);
  add(new THREE.CylinderGeometry(0.03, 0.04, 4.2, 8), ferro, 5.6, 2.1, -4.7); for (const [y, w] of [[4.1, 0.5], [3.85, 0.8], [3.6, 1.1]]) add(new THREE.BoxGeometry(w, 0.022, 0.022), ferro, 5.6, y, -4.7);

  // ---------- varal: roupa em cores lavadas, balançando devagar
  const panos = [];
  for (const x of [-3.9, 3.9]) add(new THREE.CylinderGeometry(0.035, 0.045, 2.75, 8), madE, x, 1.37, -4.75);
  { const y = t => 2.66 - Math.sin(t * Math.PI) * 0.2, pt = Array.from({ length: 25 }, (_, i) => new THREE.Vector3(-3.9 + i / 24 * 7.8, y(i / 24), -4.75)); g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pt), new THREE.LineBasicMaterial({ color: 0x6a5a4c })));
    [[0.09, 0.62, 0.72, 0xd9cbb4], [0.185, 0.5, 0.56, 0x8fa3a6], [0.285, 0.42, 0.62, 0xb8998a], [0.70, 0.5, 0.6, 0xcdbfa4], [0.80, 0.66, 0.76, 0xe2d8c8], [0.905, 0.44, 0.55, 0x9aa886]].forEach(([t, w, h, c], i) => {
      const m = add(new THREE.PlaneGeometry(w, h, 8, 8).translate(0, -h / 2, 0), std(c, 0.95, { side: THREE.DoubleSide }), -3.9 + t * 7.8, y(t) + 0.01, -4.75); m.userData = { base: m.geometry.attributes.position.array.slice(), f: i * 1.7, h }; panos.push(m); }); }

  // ---------- armas penduradas em duas tábuas de madeira
  const armas = [['fuzil', 'sniper', 'smg'], ['escopeta', 'metralhadora', 'dmr']];
  for (const s of [-1, 1]) {
    const p = new THREE.Group(); p.position.set(s * 3.55, 0, -2.5); p.rotation.y = -s * 0.42; g.add(p);
    for (let i = 0; i < 7; i++) add(new RoundedBoxGeometry(1.9, 0.3, 0.05, 1, 0.012), i % 2 ? mad : std(0x917a63, 0.85), 0, 0.62 + i * 0.31, 0, p); for (const x of [-0.8, 0.8]) { add(new THREE.BoxGeometry(0.1, 2.7, 0.09), madE, x, 1.35, -0.06, p); add(new THREE.BoxGeometry(0.1, 0.08, 0.7), madE, x, 0.04, 0, p); }
    for (let i = 0; i < 3; i++) { const y = 2.22 - i * 0.66; for (const x of [-0.42, 0.42]) add(new THREE.CylinderGeometry(0.016, 0.016, 0.2, 8).rotateX(Math.PI / 2), madE, x, y - 0.1, 0.12, p);
      try { const a = montaArma(armas[(s + 1) / 2][i], 0, [0, 0, 0]), h = new THREE.Group(), cx = new THREE.Box3().setFromObject(a), ce = cx.getCenter(new THREE.Vector3()), t = cx.getSize(new THREE.Vector3()); a.position.sub(ce); h.add(a); h.rotation.y = s > 0 ? -Math.PI / 2 : Math.PI / 2; h.scale.setScalar(Math.min(1.75, 1.6 / Math.max(t.z, 0.01))); h.position.set(0, y - 0.03, 0.15); h.traverse(o => { if (o.isMesh) o.castShadow = false; }); p.add(h); } catch (e) { console.warn('arma na tábua', e); } }
  }
  const passo = t => {
    T.value = t; for (const c of vivas) c.rotation.set(Math.sin(t * 0.7 + c.userData.f) * 0.018, 0, Math.sin(t * 0.55 + c.userData.f * 2) * 0.028);
    if (rico) for (const m of panos) { const a = m.geometry.attributes.position, { base, f, h } = m.userData; for (let i = 0; i < a.count; i++) { const k = -base[i * 3 + 1] / h; a.setZ(i, k * k * (Math.sin(t * 0.8 + f) * 0.09 + Math.sin(t * 1.5 + f + base[i * 3] * 6) * 0.03)); } a.needsUpdate = true; m.geometry.computeVertexNormals(); }
  };
  passo(0);
  return { grupo: g, cor, piso, passo };
}

// ---------- Acabamento do lobby: brilho leve em quatro níveis e uma vinheta suave
export function criaAcabamento(renderer) {
  const alvo = (o = {}) => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false, ...o }), cena = alvo({ depthBuffer: true, samples: 2 }), niv = [0, 1, 2, 3, 4].map(() => alvo());
  const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', mk = (u, f, o = {}) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: f, depthTest: false, depthWrite: false, toneMapped: false, ...o });
  const desce = mk({ t: { value: null }, px: { value: new THREE.Vector2() }, corte: { value: 0 } }, `uniform sampler2D t; uniform vec2 px; uniform float corte; varying vec2 vUv; vec3 a(vec2 o){ vec3 c = min(texture2D(t, vUv + o * px).rgb, vec3(12.0)); if (corte > 0.0) { float l = max(c.r, max(c.g, c.b)); c *= max(0.0, l - corte) / max(l, 1e-4); } return c; } void main(){ gl_FragColor = vec4(a(vec2(0.0)) * 0.25 + (a(vec2(1.0, 1.0)) + a(vec2(-1.0, 1.0)) + a(vec2(1.0, -1.0)) + a(vec2(-1.0, -1.0))) * 0.125 + (a(vec2(2.0, 0.0)) + a(vec2(-2.0, 0.0)) + a(vec2(0.0, 2.0)) + a(vec2(0.0, -2.0))) * 0.0625, 1.0); }`);
  const sobe = mk({ t: { value: null }, px: { value: new THREE.Vector2() } }, 'uniform sampler2D t; uniform vec2 px; varying vec2 vUv; void main(){ vec3 c = vec3(0.0); for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) c += texture2D(t, vUv + vec2(float(x), float(y)) * px).rgb * float((2 - abs(x)) * (2 - abs(y))); gl_FragColor = vec4(c / 16.0 * 0.85, 1.0); }', { blending: THREE.AdditiveBlending, transparent: true });
  const fim = mk({ t: { value: cena.texture }, b: { value: niv[0].texture }, T: { value: 0 } }, `uniform sampler2D t, b; uniform float T; varying vec2 vUv; void main(){ vec2 d = vUv - 0.5; float r = dot(d, d); vec3 c = texture2D(t, vUv).rgb + texture2D(b, vUv).rgb * 0.1; c *= 1.0 - r * 0.42;
    gl_FragColor = vec4(c, 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy + T * 60.0, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.008; }`, { toneMapped: true });
  const q = new FullScreenQuad(), t = new THREE.Vector2(), passe = (m, a) => { q.material = m; renderer.setRenderTarget(a); q.render(renderer); };
  return { desenha(cenaV, cam, tempo) {
    renderer.getDrawingBufferSize(t); if (cena.width !== t.x || cena.height !== t.y) { cena.setSize(t.x, t.y); niv.forEach((n, i) => n.setSize(Math.max(2, t.x >> (i + 1)), Math.max(2, t.y >> (i + 1)))); }
    const auto = renderer.autoClear; renderer.autoClear = true; renderer.setRenderTarget(cena); renderer.render(cenaV, cam); renderer.autoClear = false;
    let de = cena; niv.forEach((n, i) => { desce.uniforms.t.value = de.texture; desce.uniforms.px.value.set(1 / de.width, 1 / de.height); desce.uniforms.corte.value = i ? 0 : 0.95; passe(desce, n); de = n; });
    for (let i = 4; i > 0; i--) { sobe.uniforms.t.value = niv[i].texture; sobe.uniforms.px.value.set(1 / niv[i].width, 1 / niv[i].height); passe(sobe, niv[i - 1]); }
    fim.uniforms.T.value = tempo % 10; passe(fim, null); renderer.autoClear = auto;
  } };
}
