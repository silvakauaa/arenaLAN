// Cenário do lobby: uma laje no alto do morro ao anoitecer. Céu com estrelas, morros e cidade acesa ao fundo, piso molhado que reflete
// a cena de verdade, anel de luz atrás do personagem, arsenal na parede, feixes dos refletores e poeira no ar.
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { montaArma } from './armas3d.js';

const RUIDO = `float h2(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1,0)), f.x), mix(h2(i + vec2(0,1)), h2(i + vec2(1,1)), f.x), f.y); }`;
const FUNDO = `vec3 fundo(vec3 d){ float h = d.y; vec3 c = mix(vec3(1.0, 0.42, 0.2), vec3(0.72, 0.2, 0.42), smoothstep(0.0, 0.13, h)); c = mix(c, vec3(0.2, 0.12, 0.42), smoothstep(0.08, 0.32, h)); c = mix(c, vec3(0.025, 0.035, 0.13), smoothstep(0.26, 0.85, h));
  float s = max(0.0, dot(d, normalize(vec3(0.32, 0.03, -1.0)))); return c * 0.78 + vec3(1.0, 0.5, 0.2) * pow(s, 14.0) * 0.55 + vec3(1.0, 0.72, 0.42) * pow(s, 260.0) * 1.6; }`;
const std = (color, roughness = 0.6, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...o });

export function criaLaje(renderer, cena, { rico, tex }) {
  const T = { value: 0 }, cor = { value: new THREE.Color(0xff9a3c) }, g = new THREE.Group(); cena.add(g);
  const add = (geo, mat, x = 0, y = 0, z = 0, pai = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; pai.add(m); return m; };
  const luz = (hex, k = 2.2) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(rico ? k : 1) });
  const sh = (u, vs, fs, o = {}) => new THREE.ShaderMaterial({ uniforms: { T, cor, ...u }, vertexShader: vs, fragmentShader: fs + '', ...o });
  const FIM = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

  // ---------- céu: faixas do poente, estrelas que piscam e nuvens altas
  const ceu = add(new THREE.SphereGeometry(300, 48, 24), sh({}, 'varying vec3 d; void main(){ d = normalize(position); gl_Position = (projectionMatrix * modelViewMatrix * vec4(position, 1.0)).xyww; }', `uniform float T; varying vec3 d; ${RUIDO} ${FUNDO}
    void main(){ vec3 q = normalize(d), c = fundo(q); vec2 p = q.xz / (abs(q.y) + 0.12);
      float n = n2(p * vec2(0.9, 2.6) + T * 0.006) * 0.55 + n2(p * vec2(2.1, 5.7) + 3.0 + T * 0.01) * 0.3 + n2(p * vec2(5.0, 12.0)) * 0.15; float nu = smoothstep(0.52, 0.8, n) * smoothstep(0.02, 0.14, q.y) * (1.0 - smoothstep(0.4, 0.8, q.y));
      c = mix(c, mix(vec3(1.0, 0.5, 0.36), vec3(0.42, 0.22, 0.5), smoothstep(0.05, 0.34, q.y)), nu * 0.62);
      vec2 e = vec2(atan(q.x, -q.z) * 90.0, q.y * 120.0), i = floor(e); float r = h2(i); vec2 o = fract(e) - 0.5 - (vec2(h2(i + 3.1), h2(i + 9.7)) - 0.5) * 0.7;
      c += step(0.955, r) * smoothstep(0.16, 0.0, length(o)) * smoothstep(0.2, 0.5, q.y) * (0.5 + 0.5 * sin(T * (1.0 + r * 3.0) + r * 90.0)) * (1.0 - nu) * 1.3;
      gl_FragColor = vec4(c, 1.0); ${FIM} }`, { side: THREE.BackSide, depthWrite: false }), 0, 1, 0); ceu.castShadow = ceu.receiveShadow = false; ceu.renderOrder = 10;   // por último: só pinta o que ficou descoberto

  // ---------- morros em silhueta: Pão de Açúcar, Corcovado e a serra, com as luzes das casas
  const morro = (z, larg, base, tom, perfil, luzes) => {
    const n = 260, pos = [], uv = [], idx = []; for (let i = 0; i <= n; i++) { const t = i / n, x = (t - 0.5) * larg; pos.push(x, base, 0, x, perfil(x), 0); uv.push(x, 0, x, 1); if (i < n) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
    const m = add(geo, sh({ tom: { value: new THREE.Color(tom) }, q: { value: luzes } }, 'varying vec2 p; varying float k; void main(){ p = position.xy; k = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', `uniform vec3 tom; uniform float T, q; varying vec2 p; varying float k; ${RUIDO}
      void main(){ vec3 c = tom * (0.75 + 0.5 * n2(p * 0.35)) + vec3(0.55, 0.17, 0.2) * exp(-(p.y + 9.0) * 0.12) * 0.42; vec2 e = p * vec2(1.15, 1.5), i = floor(e); float r = h2(i); vec2 o = fract(e) - 0.5 - (vec2(h2(i + 1.7), h2(i + 5.1)) - 0.5) * 0.6;
        float l = step(1.0 - q * smoothstep(0.82, 0.12, k + n2(p * 0.12) * 0.4 - 0.15), r) * smoothstep(0.24, 0.04, length(o)); c += l * mix(vec3(1.0, 0.62, 0.25), vec3(0.75, 0.9, 1.0), step(0.75, h2(i + 8.0))) * (0.85 + 0.3 * sin(T * 2.0 + r * 80.0)); gl_FragColor = vec4(c, 1.0); ${FIM} }`), 0, 0, z); m.castShadow = false; return m;
  };
  const sino = (x, c, l, h, e = 2) => h * Math.exp(-(Math.abs((x - c) / l) ** e)), ond = (x, a, b) => Math.sin(x * a + b) * 0.5 + Math.sin(x * a * 2.3 + b * 2) * 0.28 + Math.sin(x * a * 5.1 + b) * 0.13;
  morro(-230, 420, -40, 0x3a2052, x => -2 + sino(x, -62, 26, 34, 1.5) + sino(x, -110, 40, 26) + sino(x, 78, 60, 22) + ond(x, 0.06, 1) * 5, 0.05);
  morro(-175, 340, -40, 0x25163f, x => -7 + sino(x, 34, 9.5, 27, 3.2) + sino(x, 56, 16, 12, 2.6) + sino(x, -120, 40, 20) + ond(x, 0.09, 4) * 2.4, 0.12);
  morro(-110, 260, -40, 0x170f2c, x => -12 + sino(x, -62, 30, 15) + sino(x, 84, 34, 17) + ond(x, 0.14, 2) * 1.6, 0.42);
  { const c = new THREE.MeshBasicMaterial({ color: rico ? 0xfff0cc : 0xfff0cc }), y = 30.6, z = -229; const e = (w, h, x, yy) => { const m = add(new THREE.BoxGeometry(w, h, 0.5), c, x, yy, z); m.castShadow = false; }; e(0.75, 4.4, -62, y + 2.2); e(4.6, 0.62, -62, y + 3.1); e(0.8, 0.8, -62, y + 4.8); }   // braços abertos no alto do Corcovado

  // ---------- cidade: prédios com janelas acesas e luz vermelha nos mais altos
  { const N = 230, geo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), m = new THREE.InstancedMesh(geo, sh({}, `varying vec3 p; varying vec3 n; varying float s, dist; void main(){ vec3 e = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); p = position * e; n = normal; s = fract(instanceMatrix[3].x * 0.137 + instanceMatrix[3].z * 0.731); vec4 v = modelViewMatrix * instanceMatrix * vec4(position, 1.0); dist = -v.z; gl_Position = projectionMatrix * v; }`, `uniform float T; varying vec3 p, n; varying float s, dist; ${RUIDO}
      void main(){ vec3 c = mix(vec3(0.045, 0.035, 0.09), vec3(0.09, 0.06, 0.14), s); if (abs(n.y) < 0.5) { vec2 u = vec2(abs(n.x) > 0.5 ? p.z : p.x, p.y) * vec2(1.15, 0.95), i = floor(u), f = fract(u); float r = h2(i + s * 91.0), on = step(0.56 - s * 0.16, r) * step(0.16, f.x) * step(f.x, 0.84) * step(0.24, f.y) * step(f.y, 0.8);
          vec3 l = mix(vec3(1.0, 0.6, 0.24), vec3(0.6, 0.85, 1.0), step(0.8, h2(i * 1.7 + 4.0))); c += on * l * (0.35 + 0.8 * h2(i + 2.0)) * (0.9 + 0.1 * sin(T * 0.7 + r * 60.0)); c += vec3(0.5, 0.2, 0.14) * exp(-p.y * 0.09) * 0.12; }
        c = mix(c, vec3(0.36, 0.13, 0.25), smoothstep(40.0, 190.0, dist) * 0.62); gl_FragColor = vec4(c, 1.0); ${FIM} }`), N), M = new THREE.Matrix4(); let sd = 7; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    const topo = []; for (let i = 0; i < N; i++) { const z = -34 - r() * 92, larg = 34 - z * 0.75, x = (r() * 2 - 1) * larg, h = 7 + r() ** 2.6 * 27 * (Math.abs(x) < 7 ? 0.42 : 1), w = 3 + r() * 5; M.makeScale(w, h, 3 + r() * 5).setPosition(x, -24, z); m.setMatrixAt(i, M); if (h > 23) topo.push(x, -24 + h + 0.4, z); }
    m.frustumCulled = false; g.add(m);
    const pt = new THREE.BufferGeometry(); pt.setAttribute('position', new THREE.Float32BufferAttribute(topo, 3)); const pm = new THREE.Points(pt, sh({}, 'uniform float T; varying float a; void main(){ a = step(0.5, fract(T * 0.55 + position.x * 0.13)); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_PointSize = 5.0; }', 'varying float a; void main(){ gl_FragColor = vec4(3.0, 0.25, 0.15, a * smoothstep(0.5, 0.1, length(gl_PointCoord - 0.5))); }', { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); pm.frustumCulled = false; g.add(pm);
  }

  // ---------- piso: placas de concreto escuro molhadas, com reflexo de verdade borrado pela água
  const pisoFS = `uniform vec3 cor; uniform float T; uniform sampler2D tDiffuse; varying vec4 vR; varying vec3 vW; ${RUIDO}
    void main(){ vec2 p = vW.xz; float r = length(p), agua = smoothstep(0.42, 0.62, n2(p * 0.75 + 4.0) * 0.7 + n2(p * 2.1) * 0.3), gr = n2(p * 14.0) * 0.5 + n2(p * 43.0) * 0.5;
      vec2 k = abs(fract(p / 1.6) - 0.5) * 1.6; float junta = smoothstep(0.012, 0.0, 0.8 - max(k.x, k.y)); float nr = junta * 0.0 + (gr - 0.5);
      vec3 c = vec3(0.032, 0.034, 0.05) * (0.7 + gr * 0.7); c *= 1.0 - junta * 0.7;
      float faixa = smoothstep(0.03, 0.0, abs(r - 2.55)) + smoothstep(0.012, 0.0, abs(r - 2.72)) * 0.6; float tr = step(0.12, fract(atan(p.x, p.y) * 3.8197)); c = mix(c, vec3(0.62, 0.6, 0.55) * (0.5 + gr * 0.5), faixa * tr * 0.5);
      c += cor * (0.32 / (1.0 + pow(max(0.0, r - 1.2) * 1.7, 2.0))) * (0.4 + gr * 0.3);
      vec3 v = normalize(cameraPosition - vW); float fr = 0.12 + 0.88 * pow(1.0 - max(v.y, 0.0), 3.6);
      ${rico ? `vec2 u = vR.xy / vR.w, d = vec2(nr * 0.006 + (n2(p * 6.0 + T * 0.25) - 0.5) * 0.008 * agua, 0.0); float b = mix(0.0085, 0.0018, agua); vec3 s = vec3(0.0); for (int i = -2; i <= 2; i++) { s += texture2D(tDiffuse, u + d + vec2(float(i) * b * 0.4, float(i) * b)).rgb; s += texture2D(tDiffuse, u + d + vec2(-float(i) * b * 0.5, float(i) * b * 2.1)).rgb * 0.6; } s /= 8.0;
      c = c * (1.0 - fr * 0.5) + min(s, vec3(4.0)) * fr * mix(0.55, 1.05, agua) * (1.0 - junta * 0.6);` : 'c += vec3(0.4, 0.2, 0.28) * fr * 0.35;'}
      float some = smoothstep(7.5, 9.5, abs(vW.x)) ; c = mix(c, c * 0.35, some); gl_FragColor = vec4(c, 1.0); ${rico ? '' : FIM} }`;
  const geoP = new THREE.PlaneGeometry(26, 15), VS = 'uniform mat4 textureMatrix; varying vec4 vR; varying vec3 vW; void main(){ vR = textureMatrix * vec4(position, 1.0); vW = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
  let piso;
  if (rico) { piso = new Reflector(geoP, { textureWidth: 800, textureHeight: 450, clipBias: 0.002, multisample: 0, shader: { name: 'laje', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, T: { value: 0 }, cor: { value: new THREE.Color() } }, vertexShader: VS, fragmentShader: pisoFS } }); piso.material.uniforms.T = T; piso.material.uniforms.cor = cor;
    const reflete = piso.onBeforeRender; let par = 0; piso.onBeforeRender = (...a) => { if (par++ % 2 === 0) reflete.apply(piso, a); }; }   // reflexo quadro sim, quadro não
  else piso = new THREE.Mesh(geoP, sh({ tDiffuse: { value: null }, textureMatrix: { value: new THREE.Matrix4() } }, VS, pisoFS));
  piso.rotation.x = -Math.PI / 2; piso.position.set(0, 0, 2.2); g.add(piso);

  // ---------- mureta, guarda-corpo de vidro e a fita de LED com o letreiro correndo
  const conc = std(0x3b3a46, 0.85), ferro = std(0x20222b, 0.4, { metalness: 0.7 }), claro = std(0x8b91a0, 0.35, { metalness: 0.8 });
  add(new RoundedBoxGeometry(22, 0.62, 0.36, 2, 0.04), conc, 0, 0.31, -5.1); add(new RoundedBoxGeometry(22.2, 0.07, 0.5, 2, 0.02), std(0x575664, 0.7), 0, 0.65, -5.1);
  const fita = tex(2048, 64, (c, w, h) => { c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.font = '46px "Dela Gothic One"'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; const s = 'ARENA LAN  ///  ESQUADRÃO NA LAJE  ///  '; let x = 0; while (x < w - 40) { c.fillText(s, x, h / 2 + 3); x += c.measureText(s).width; } }); fita.wrapS = THREE.RepeatWrapping;
  const led = add(new THREE.PlaneGeometry(22, 0.26), sh({ m: { value: fita } }, 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', `uniform sampler2D m; uniform float T; uniform vec3 cor; varying vec2 u; void main(){ vec2 g = vec2(u.x * 1000.0, u.y * 13.0); float t = texture2D(m, vec2(floor(g.x) / 1000.0 * 2.6 + T * 0.02, (floor(g.y) + 0.5) / 13.0)).r, p = smoothstep(0.5, 0.25, length(fract(g) - 0.5)); gl_FragColor = vec4(cor * (0.05 + 2.3 * t * p), 1.0); ${FIM} }`), 0, 0.33, -4.915); led.castShadow = false;
  for (let i = -7; i <= 7; i++) add(new THREE.CylinderGeometry(0.022, 0.022, 0.62, 8), claro, i * 1.5, 0.98, -5.1); add(new THREE.CylinderGeometry(0.026, 0.026, 22, 8).rotateZ(Math.PI / 2), claro, 0, 1.29, -5.1);
  const vidro = add(new THREE.PlaneGeometry(22, 0.5), new THREE.MeshStandardMaterial({ color: 0x9fc4ff, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.09, depthWrite: false }), 0, 0.98, -5.08); vidro.castShadow = false;

  // ---------- anel de luz e pórtico atrás do personagem
  const anel = new THREE.Group(); anel.position.set(0, 1.72, -2.9); g.add(anel);
  add(new THREE.TorusGeometry(2.02, 0.085, 14, 96), ferro, 0, 0, 0, anel);
  const luzAnel = add(new THREE.TorusGeometry(2.02, 0.03, 8, 128), sh({}, 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', `uniform vec3 cor; uniform float T; varying vec2 u; void main(){ float a = fract(u.x * 2.0 - T * 0.12), k = 0.55 + 1.9 * pow(a, 6.0); gl_FragColor = vec4(mix(cor, vec3(1.0), pow(a, 14.0) * 0.6) * k * ${rico ? '1.9' : '1.0'}, 1.0); ${FIM} }`), 0, 0, 0.075, anel); luzAnel.castShadow = false;
  for (let i = 0; i < 12; i++) { const a = i / 12 * 6.2832, b = add(new RoundedBoxGeometry(0.16, 0.34, 0.2, 2, 0.02), i % 3 ? ferro : claro, Math.cos(a) * 2.06, Math.sin(a) * 2.06, -0.01, anel); b.rotation.z = a - Math.PI / 2; b.rotation.z += Math.PI / 2; }
  for (const s of [-1, 1]) add(new RoundedBoxGeometry(0.34, 0.5, 0.7, 2, 0.05), ferro, s * 0.95, 0.1, -2.9);

  // ---------- arsenal: dois painéis com as armas de verdade
  const armas = [['fuzil', 'sniper', 'smg'], ['escopeta', 'metralhadora', 'dmr']];
  for (const s of [-1, 1]) {
    const p = new THREE.Group(); p.position.set(s * 3.35, 0, -2.6); p.rotation.y = -s * 0.42; g.add(p);
    add(new RoundedBoxGeometry(1.95, 2.5, 0.1, 2, 0.03), std(0x191b25, 0.5, { metalness: 0.35 }), 0, 1.42, 0, p); for (const x of [-0.99, 0.99]) add(new RoundedBoxGeometry(0.09, 2.7, 0.2, 2, 0.02), ferro, x, 1.37, 0, p); for (const x of [-0.8, 0.8]) add(new RoundedBoxGeometry(0.12, 0.2, 0.7, 2, 0.02), ferro, x, 0.1, 0, p);
    for (let i = 0; i < 3; i++) {
      const y = 2.22 - i * 0.74, l = add(new THREE.BoxGeometry(1.76, 0.014, 0.02), luz(i % 2 ? 0x6fd3ff : 0xffb35c, 2.4), 0, y + 0.31, 0.085, p); l.castShadow = false;
      const br = add(new THREE.PlaneGeometry(1.78, 0.62), sh({ c: { value: new THREE.Color(i % 2 ? 0x2f7fb0 : 0xb0682a) } }, 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', `uniform vec3 c; varying vec2 u; void main(){ gl_FragColor = vec4(c * pow(max(u.y, 0.0), 3.0) * 0.75 * (1.0 - pow(abs(u.x - 0.5) * 2.0, 6.0)), 1.0); ${FIM} }`, { blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }), 0, y, 0.052, p); br.castShadow = false;
      try { const a = montaArma(armas[(s + 1) / 2][i], [6, 20, 21, 17, 8, 24][(s + 1) * 1.5 + i] ?? 0, [0, 0, 0]); const h = new THREE.Group(), cx = new THREE.Box3().setFromObject(a), ce = cx.getCenter(new THREE.Vector3()), t = cx.getSize(new THREE.Vector3()); a.position.sub(ce); h.add(a); h.rotation.y = s > 0 ? -Math.PI / 2 : Math.PI / 2; h.scale.setScalar(Math.min(1.75, 1.6 / Math.max(t.z, 0.01))); h.position.set(0, y - 0.03, 0.17); h.traverse(o => { if (o.isMesh) o.castShadow = false; }); p.add(h); } catch (e) { console.warn('painel', e); }
    }
  }
  // ---------- refletores no alto, com feixe no ar; caixas, tambores e a caixa d'água azul de toda laje
  const feixes = [];
  const viga = add(new THREE.BoxGeometry(12, 0.06, 0.06), ferro, 0, 4.72, -3.6); add(viga.geometry, ferro, 0, 4.42, -3.6); for (let i = -11; i <= 11; i++) { const d = add(new THREE.BoxGeometry(0.03, 0.4, 0.03), ferro, i * 0.52, 4.57, -3.6); d.rotation.z = i % 2 ? 0.8 : -0.8; }
  for (const x of [-6, 6]) add(new THREE.BoxGeometry(0.2, 4.8, 0.2), ferro, x, 2.4, -3.6);
  [[-4.4, 0xff7a3c, 0.5], [-2.2, 0x59c8ff, 0.24], [2.2, 0x59c8ff, -0.24], [4.4, 0xff4d8a, -0.5]].forEach(([x, c, a], i) => {
    const p = new THREE.Group(); p.position.set(x, 4.35, -3.55); p.rotation.set(-0.42, 0, a); g.add(p); add(new THREE.CylinderGeometry(0.13, 0.17, 0.32, 18), ferro, 0, 0, 0, p); const b = add(new THREE.CircleGeometry(0.13, 20).rotateX(Math.PI / 2), luz(c, 5), 0, -0.165, 0, p); b.castShadow = false;
    const f = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.95, 5.4, 28, 1, true).translate(0, -2.86, 0), sh({ c: { value: new THREE.Color(c) }, k: { value: i } }, 'varying vec2 u; varying vec3 n, v; void main(){ u = uv; vec4 p = modelViewMatrix * vec4(position, 1.0); n = normalize(normalMatrix * normal); v = normalize(-p.xyz); gl_Position = projectionMatrix * p; }', `uniform vec3 c; uniform float T, k; varying vec2 u; varying vec3 n, v; ${RUIDO} void main(){ float b = pow(abs(dot(normalize(n), normalize(v))), 2.2), p = 0.6 + 0.55 * n2(vec2(u.x * 9.0 + k * 7.0, u.y * 3.5 + T * 0.12)); gl_FragColor = vec4(c * b * pow(max(u.y, 0.0), 1.7) * p * 0.3, 1.0); ${FIM} }`, { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    p.add(f); feixes.push([p, a, i]);
  });
  const caixote = (x, z, r, w, h, c) => { const k = new THREE.Group(); k.position.set(x, 0, z); k.rotation.y = r; g.add(k); add(new RoundedBoxGeometry(w, h, w * 0.72, 2, 0.035), std(c, 0.55, { metalness: 0.25 }), 0, h / 2, 0, k); for (const y of [0.18, 0.82]) add(new RoundedBoxGeometry(w * 1.015, 0.05, w * 0.735, 1, 0.01), ferro, 0, h * y, 0, k); const l = add(new THREE.PlaneGeometry(w * 0.3, 0.025), luz(0xffc24a, 2), w * 0.24, h * 0.5, w * 0.361, k); l.castShadow = false; return h; };
  caixote(-2.35, -3.9, 0.3, 0.9, 0.55, 0x3c4a3a); const y0 = caixote(2.5, -3.95, -0.25, 1.0, 0.6, 0x5a2f2a); add(new RoundedBoxGeometry(0.62, 0.36, 0.45, 2, 0.03), std(0x2c3550, 0.5, { metalness: 0.3 }), 2.42, y0 + 0.18, -3.95).rotation.y = 0.15;
  const tq = add(new THREE.LatheGeometry([[0, 0], [0.62, 0], [0.7, 0.72], [0.74, 0.74], [0.74, 0.8], [0.66, 0.86], [0.2, 1.0], [0, 1.0]].map(p => new THREE.Vector2(...p)), 40), std(0x1f62b8, 0.42), -5.6, 0.62, -4.0); add(new RoundedBoxGeometry(1.5, 0.62, 1.4, 2, 0.04), conc, -5.6, 0.31, -4.0); tq.castShadow = true;
  for (const x of [5.3]) { add(new THREE.CylinderGeometry(0.035, 0.05, 4.4, 8), claro, x, 2.2, -4.4); for (const [y, w] of [[4.2, 0.5], [3.9, 0.8], [3.6, 1.1]]) add(new THREE.BoxGeometry(w, 0.025, 0.025), claro, x, y, -4.4); }
  // varal de lâmpadas
  { const n = 26, m = new THREE.InstancedMesh(new THREE.SphereGeometry(0.036, 10, 8), luz(0xffb866, 3.2), n), M = new THREE.Matrix4(), pts = []; for (let i = 0; i < n; i++) { const t = i / (n - 1), s = (t * 2) % 1 || (i === n - 1 ? 1 : 0), x = -6 + t * 12, y = 3.62 - Math.sin(s * Math.PI) * 0.42; pts.push(new THREE.Vector3(x, y + 0.05, -4.7)); m.setMatrixAt(i, M.makeTranslation(x, y, -4.7)); } g.add(m); g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x15151c }))); }

  // ---------- poeira e fagulhas no ar
  { const n = rico ? 170 : 50, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { p[i * 3] = (Math.random() - 0.5) * 9; p[i * 3 + 1] = Math.random() * 4; p[i * 3 + 2] = -3 + Math.random() * 6; }
    const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.BufferAttribute(p, 3)); const m = new THREE.Points(ge, sh({}, 'uniform float T; varying float a, q; void main(){ vec3 p = position; float k = fract(p.x * 7.31 + p.z * 3.17); p.y = mod(p.y + T * (0.05 + k * 0.13), 4.0); p.x += sin(T * 0.5 + k * 40.0) * 0.18; vec4 v = modelViewMatrix * vec4(p, 1.0); q = step(0.72, k); a = sin(p.y / 4.0 * 3.1416) * (0.45 + 0.55 * sin(T * (1.0 + k * 2.0) + k * 60.0)); gl_PointSize = (q > 0.5 ? 15.0 : 9.0) / -v.z * 2.2; gl_Position = projectionMatrix * v; }', 'uniform vec3 cor; varying float a, q; void main(){ float d = smoothstep(0.5, 0.0, length(gl_PointCoord - 0.5)); gl_FragColor = vec4(mix(vec3(0.9, 0.75, 0.6), cor * 3.0, q) * d * d * max(a, 0.0) * 0.7, 1.0); }', { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); m.frustumCulled = false; g.add(m); }

  return { grupo: g, cor, piso, passo(t) { T.value = t; for (const [p, a, i] of feixes) p.rotation.z = a + Math.sin(t * 0.35 + i * 1.9) * 0.09; } };
}

// ---------- Acabamento do lobby: brilho em quatro níveis, leve aberração na borda, vinheta e grão
export function criaAcabamento(renderer) {
  const alvo = (o = {}) => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false, ...o }), cena = alvo({ depthBuffer: true, samples: 2 }), niv = [0, 1, 2, 3, 4].map(() => alvo());
  const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', mk = (u, f, o = {}) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: f, depthTest: false, depthWrite: false, toneMapped: false, ...o });
  const desce = mk({ t: { value: null }, px: { value: new THREE.Vector2() }, corte: { value: 0 } }, `uniform sampler2D t; uniform vec2 px; uniform float corte; varying vec2 vUv; vec3 a(vec2 o){ vec3 c = min(texture2D(t, vUv + o * px).rgb, vec3(12.0)); if (corte > 0.0) { float l = max(c.r, max(c.g, c.b)); c *= max(0.0, l - corte) / max(l, 1e-4); } return c; } void main(){ gl_FragColor = vec4(a(vec2(0.0)) * 0.25 + (a(vec2(1.0, 1.0)) + a(vec2(-1.0, 1.0)) + a(vec2(1.0, -1.0)) + a(vec2(-1.0, -1.0))) * 0.125 + (a(vec2(2.0, 0.0)) + a(vec2(-2.0, 0.0)) + a(vec2(0.0, 2.0)) + a(vec2(0.0, -2.0))) * 0.0625, 1.0); }`);
  const sobe = mk({ t: { value: null }, px: { value: new THREE.Vector2() } }, 'uniform sampler2D t; uniform vec2 px; varying vec2 vUv; void main(){ vec3 c = vec3(0.0); for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) c += texture2D(t, vUv + vec2(float(x), float(y)) * px).rgb * float((2 - abs(x)) * (2 - abs(y))); gl_FragColor = vec4(c / 16.0 * 0.85, 1.0); }', { blending: THREE.AdditiveBlending, transparent: true });
  const fim = mk({ t: { value: cena.texture }, b: { value: niv[0].texture }, T: { value: 0 } }, `uniform sampler2D t, b; uniform float T; varying vec2 vUv; void main(){ vec2 d = vUv - 0.5; float r = dot(d, d); vec2 o = d * r * 0.007; vec3 c = vec3(texture2D(t, vUv + o).r, texture2D(t, vUv).g, texture2D(t, vUv - o).b) + texture2D(b, vUv).rgb * 0.34; c *= 1.0 - r * 0.72;
    gl_FragColor = vec4(c, 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy + T * 60.0, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.018; }`, { toneMapped: true });
  const q = new FullScreenQuad(), t = new THREE.Vector2(), passe = (m, a) => { q.material = m; renderer.setRenderTarget(a); q.render(renderer); };
  return { desenha(cenaV, cam, tempo) {
    renderer.getDrawingBufferSize(t); if (cena.width !== t.x || cena.height !== t.y) { cena.setSize(t.x, t.y); niv.forEach((n, i) => n.setSize(Math.max(2, t.x >> (i + 1)), Math.max(2, t.y >> (i + 1)))); }
    const auto = renderer.autoClear; renderer.autoClear = true; renderer.setRenderTarget(cena); renderer.render(cenaV, cam); renderer.autoClear = false;
    let de = cena; niv.forEach((n, i) => { desce.uniforms.t.value = de.texture; desce.uniforms.px.value.set(1 / de.width, 1 / de.height); desce.uniforms.corte.value = i ? 0 : 0.95; passe(desce, n); de = n; });
    for (let i = 4; i > 0; i--) { sobe.uniforms.t.value = niv[i].texture; sobe.uniforms.px.value.set(1 / niv[i].width, 1 / niv[i].height); passe(sobe, niv[i - 1]); }
    fim.uniforms.T.value = tempo % 10; passe(fim, null); renderer.autoClear = auto;
  } };
}
