// Renderização: renderer, céu, luz/sombras, mapa (geometria mesclada por material), pós-processamento e presets.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { CSM } from 'three/addons/csm/CSM.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { WORLD } from '../shared/map.js';
import { preset, S } from './settings.js';
import { buildDecor } from './decor.js';
import { texture, TEX_SCALE, ROUGHNESS, METALNESS, GROUND_COLOR } from './textures.js';

const P = preset();
export const renderer = new THREE.WebGLRenderer({ antialias: P.aa, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2) * P.pixelRatio);
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.NeutralToneMapping;   // preserva a cor viva das skins
renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = P.shadows > 0;
renderer.shadowMap.type = P.post ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
document.body.prepend(renderer.domElement);

export const scene = new THREE.Scene();
export const camera = new THREE.PerspectiveCamera(S.fov, innerWidth / innerHeight, 0.05, P.drawDist);
camera.rotation.order = 'YXZ';
scene.add(camera);
// cena separada para a arma em 1ª pessoa (não atravessa paredes, FOV próprio)
export const vmScene = new THREE.Scene();
export const vmCamera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.01, 10);
vmScene.add(vmCamera);

// ---------- Céu e luz
export const SUN_DIR = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(48), THREE.MathUtils.degToRad(140));
const HORIZON = new THREE.Color(0xd8d2c0);   // névoa quente de poeira (ver ARTE.md)
scene.fog = new THREE.FogExp2(HORIZON, 0.0062);
// céu em gradiente (zênite, horizonte, chão) com halo do sol; profundidade forçada ao plano distante
function makeSky() {
  return new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x6e97a8) }, horizon: { value: HORIZON.clone() }, bottom: { value: new THREE.Color(0x8a7c62) },
                sun: { value: SUN_DIR.clone() }, sunColor: { value: new THREE.Color(0xfff2d6) } },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: `uniform vec3 top, horizon, bottom, sun, sunColor; varying vec3 vDir;
      void main(){
        float h = vDir.y;
        vec3 c = h > 0.0 ? mix(horizon, top, pow(smoothstep(0.0, 0.65, h), 0.8)) : mix(horizon, bottom, smoothstep(0.0, 0.25, -h));
        float s = max(dot(normalize(vDir), normalize(sun)), 0.0);
        // nuvens em dois tons, sem textura
        if (h > 0.02) {
          vec2 q = vDir.xz / (h + 0.25) * 1.6;
          float n = sin(q.x * 1.7 + sin(q.y * 1.3) * 1.2) * sin(q.y * 2.1 + sin(q.x * 0.9)) + 0.35 * sin(q.x * 5.0 + q.y * 3.0);
          float k = smoothstep(0.5, 0.95, n);
          c = mix(c, vec3(0.93, 0.91, 0.85), k * 0.35 * smoothstep(0.02, 0.2, h));
        }
        c += sunColor * (pow(s, 600.0) * 3.0 + pow(s, 10.0) * 0.18);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
}
const sky = makeSky();
sky.frustumCulled = false;
scene.add(sky);
// iluminação ambiente (IBL) gerada a partir do próprio céu
{
  const pmrem = new THREE.PMREMGenerator(renderer);
  const skyScene = new THREE.Scene();
  skyScene.add(makeSky());
  scene.environment = pmrem.fromScene(skyScene, 0.04).texture;
  scene.environmentIntensity = 0.35;
  pmrem.dispose();
}
const hemi = new THREE.HemisphereLight(0xdde9ee, 0xa39679, 2.3);
scene.add(hemi);

const materials = [];
let csm = null, sun = null;
if (P.csm) {
  try {
    csm = new CSM({ maxFar: 140, cascades: 3, mode: 'practical', parent: scene, shadowMapSize: P.shadowSize,
                    lightDirection: SUN_DIR.clone().negate(), camera, lightIntensity: 2.7, lightMargin: 60 });
    for (const l of csm.lights) { l.color.set(0xffe9c4); l.shadow.bias = -0.0006; l.shadow.normalBias = 0.08; }
  } catch (e) { console.warn('CSM indisponível, usando sombra simples', e); csm = null; }
}
if (!csm) {
  sun = new THREE.DirectionalLight(0xffe9c4, 2.7);
  sun.castShadow = P.shadows > 0;
  if (sun.castShadow) {
    sun.shadow.mapSize.set(P.shadowSize, P.shadowSize);
    Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 200 });
    sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.09;
  }
  scene.add(sun, sun.target);
}
// luzes da cena da arma
vmScene.add(new THREE.HemisphereLight(0xe6eef2, 0x8a7c62, 1.9));
const vmSun = new THREE.DirectionalLight(0xffe9c4, 2.4); vmSun.position.set(-0.5, 0.9, 0.7); vmScene.add(vmSun, vmSun.target);   // de cima e de trás: ilumina o lado que o jogador vê
vmScene.environment = scene.environment;
vmScene.environmentIntensity = 0.45;

// Materiais registrados aqui recebem as sombras em cascata (CSM precisa ajustar o shader).
export function registerMaterial(m) { materials.push(m); if (csm) csm.setupMaterial(m); return m; }
export const shadowsOn = P.shadows > 0;

// ---------- Mapa
export const mapGroup = new THREE.Group();
scene.add(mapGroup);
const matCache = new Map();
function surfaceMaterial(name) {
  if (matCache.has(name)) return matCache.get(name);
  const t = texture(name);
  const m = registerMaterial(new THREE.MeshStandardMaterial({
    map: t.map, vertexColors: true,
    roughness: ROUGHNESS[name] ?? 0.9, metalness: METALNESS[name] ?? 0,
  }));
  matCache.set(name, m);
  return m;
}
// caixa com UV em escala de mundo (textura não estica) e cor por vértice (tom da caixa)
function boxGeometry(b) {
  const w = b[3] - b[0], h = b[4] - b[1], d = b[5] - b[2];
  const g = new THREE.BoxGeometry(w, h, d);
  const sc = TEX_SCALE[b[7]] || 4;
  const uv = g.attributes.uv, nrm = g.attributes.normal, pos = g.attributes.position;
  for (let i = 0; i < uv.count; i++) {
    const nx = Math.abs(nrm.getX(i)), ny = Math.abs(nrm.getY(i));
    const x = pos.getX(i) + (b[0] + b[3]) / 2, y = pos.getY(i) + (b[1] + b[4]) / 2, z = pos.getZ(i) + (b[2] + b[5]) / 2;
    if (nx > 0.5) uv.setXY(i, z / sc, y / sc); else if (ny > 0.5) uv.setXY(i, x / sc, z / sc); else uv.setXY(i, x / sc, y / sc);
  }
  g.translate((b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2);
  // base escurecida e topo mais claro: dá leitura de volume sem oclusão de ambiente
  const c = new THREE.Color(b[6] ?? 0xffffff).lerp(new THREE.Color(0xb9b3a4), 0.22), onFloor = b[1] < 0.05;
  const cols = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const top = pos.getY(i) > b[4] - 0.01, side = Math.abs(nrm.getY(i)) < 0.5;
    const k = side ? (top ? 1.08 : onFloor ? 0.72 : 0.9) : 1.06;
    cols[i * 3] = c.r * k; cols[i * 3 + 1] = c.g * k; cols[i * 3 + 2] = c.b * k;
  }
  g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  return g;
}
const propMats = {};
function propMat(key, opts) { return propMats[key] || (propMats[key] = registerMaterial(new THREE.MeshStandardMaterial(opts))); }
function buildDetail(group) {
  const geos = new Map();
  const push = (key, geo, opts) => { if (!geos.has(key)) geos.set(key, { list: [], opts }); geos.get(key).list.push(geo); };
  for (const d of WORLD.detail) {
    if (d.t === 'barril') {
      const g = new THREE.CylinderGeometry(0.45, 0.45, 1.2, 10); g.translate(d.x, d.y + 0.6, d.z);
      push('barril' + d.c, g, { color: d.c, roughness: 0.6, metalness: 0.4 });
    } else if (d.t === 'poste') {
      const g1 = new THREE.CylinderGeometry(0.08, 0.1, 6, 8); g1.translate(d.x, 3, d.z);
      const g2 = new THREE.BoxGeometry(0.3, 0.12, 1.2); g2.translate(d.x, 5.9, d.z + 0.5);
      push('poste', g1, { color: 0x3a3d42, roughness: 0.5, metalness: 0.6 }); push('poste', g2, { color: 0x3a3d42, roughness: 0.5, metalness: 0.6 });
    } else if (d.t === 'cano') {
      const a = new THREE.Vector3(d.a[0], d.a[1], d.a[2]), b = new THREE.Vector3(d.b[0], d.b[1], d.b[2]);
      const L = a.distanceTo(b), g = new THREE.CylinderGeometry(d.r || 0.15, d.r || 0.15, L, 10);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()));
      g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
      push('cano', g, { color: 0x6f6a5f, roughness: 0.5, metalness: 0.7 });
    } else if (d.t === 'janela') {   // vidro escuro em vãos de parede (decorativo)
      const g = new THREE.PlaneGeometry(d.w, d.h); if (d.rot) g.rotateY(d.rot); g.translate(d.x, d.y, d.z);
      push('vidro', g, { color: 0x1d2a33, roughness: 0.1, metalness: 0.8, transparent: true, opacity: 0.35, side: THREE.DoubleSide });
    } else if (d.t === 'listra') {   // faixa pintada no chão
      const g = new THREE.PlaneGeometry(d.w, d.l); g.rotateX(-Math.PI / 2); if (d.rot) g.rotateY(d.rot); g.translate(d.x, 0.02, d.z);
      push('listra', g, { color: 0xd8c36a, roughness: 0.9 });
    } else if (d.t === 'caixaagua') {
      const t = new THREE.CylinderGeometry(2.2, 2.2, 3, 18); t.translate(d.x, 9.5, d.z);
      push('agua', t, { color: 0x7d8a8f, roughness: 0.5, metalness: 0.6 });
      for (const [ox, oz] of [[1.5, 1.5], [-1.5, 1.5], [1.5, -1.5], [-1.5, -1.5]]) {
        const l = new THREE.CylinderGeometry(0.12, 0.12, 8, 6); l.translate(d.x + ox, 4, d.z + oz); push('agua', l, { color: 0x7d8a8f });
      }
    }
  }
  for (const [, { list, opts }] of geos) {
    const mesh = new THREE.Mesh(mergeGeometries(list), propMat(JSON.stringify(opts), opts));
    mesh.castShadow = !opts.transparent; mesh.receiveShadow = true;
    group.add(mesh);
  }
}
export function buildMap() {
  for (const c of [...mapGroup.children]) { mapGroup.remove(c); if (c.userData.shared) c.dispose(); else c.geometry?.dispose(); }
  const H = WORLD.half;
  // chão: dentro do mapa usa o material do mapa; fora, terra
  const groundGeo = new THREE.PlaneGeometry(H * 2 + 400, H * 2 + 400);
  groundGeo.rotateX(-Math.PI / 2);
  const gsc = TEX_SCALE[WORLD.ground] || 8, uv = groundGeo.attributes.uv, gp = groundGeo.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, gp.getX(i) / gsc, gp.getZ(i) / gsc);
  const gc = new THREE.Color(GROUND_COLOR[WORLD.ground] ?? 0xffffff), cols = new Float32Array(gp.count * 3);
  for (let i = 0; i < gp.count; i++) cols.set([gc.r, gc.g, gc.b], i * 3);
  groundGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  const ground = new THREE.Mesh(groundGeo, surfaceMaterial(WORLD.ground));
  ground.receiveShadow = true;
  mapGroup.add(ground);
  const replaced = buildDecor(mapGroup, registerMaterial);
  // caixas mescladas por material
  const byMat = new Map();
  for (const b of WORLD.boxes) {
    if (b[8] === 'oculta' || replaced.has(b)) continue;
    const m = b[7] || 'concreto';
    if (!byMat.has(m)) byMat.set(m, []);
    byMat.get(m).push(boxGeometry(b));
  }
  for (const [m, list] of byMat) {
    const mesh = new THREE.Mesh(mergeGeometries(list), surfaceMaterial(m));
    mesh.castShadow = mesh.receiveShadow = true;
    mapGroup.add(mesh);
  }
  buildDetail(mapGroup);
  // montanhas distantes para o horizonte não ficar vazio
  const hm = propMat('morro', { color: 0x7d8468, roughness: 1, flatShading: true });
  const ridge = [];
  for (let i = 0; i < 34; i++) {
    const a = i / 34 * Math.PI * 2, r = H + 125 + Math.random() * 55;
    const top = 10 + Math.random() * 22, rad = 26 + Math.random() * 26;
    const g = new THREE.CylinderGeometry(rad * (0.25 + Math.random() * 0.3), rad, top, 7, 1, true); g.rotateY(Math.random() * 6);
    g.translate(Math.cos(a) * r, top / 2 - 1, Math.sin(a) * r); ridge.push(g);
    const cap = new THREE.ConeGeometry(g.parameters.radiusTop, top * 0.25, 7, 1, true); cap.translate(Math.cos(a) * r, top * 1.125 - 1, Math.sin(a) * r); ridge.push(cap);
  }
  mapGroup.add(new THREE.Mesh(mergeGeometries(ridge), hm));
}

// ---------- Pós-processamento
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, vignette: { value: 0.32 }, grain: { value: P.grain ? 0.035 : 0 },
              damage: { value: 0 }, saturation: { value: 1.0 }, flash: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float time, vignette, grain, damage, saturation, flash; varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + time) * 43758.5453); }
    void main(){
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      // correção de cor: leve contraste, tons frios nas sombras e quentes nas luzes
      float l = dot(c, vec3(0.299, 0.587, 0.114));
      c = mix(vec3(l), c, saturation * (1.0 - damage * 0.6));
      c = (c - 0.5) * 1.06 + 0.5;
      c += vec3(-0.008, 0.0, 0.012) * (1.0 - l) + vec3(0.012, 0.006, -0.01) * l;
      vec2 d = vUv - 0.5;
      float v = smoothstep(0.85, 0.2, length(d) * (1.0 + vignette));
      c *= mix(1.0, v, 0.22);
      c = mix(c, vec3(0.55, 0.0, 0.0), damage * smoothstep(0.2, 0.75, length(d)) * 0.7);
      c += (hash(vUv * 731.0) - 0.5) * grain;
      c = mix(c, vec3(1.0), flash);
      gl_FragColor = vec4(c, 1.0);
    }`,
};
let composer = null, grade = null, gtao = null;
const vmPass = new RenderPass(vmScene, vmCamera);
vmPass.clear = false; vmPass.clearDepth = true;
if (P.post) {
  composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  if (P.ao) {
    try {
      gtao = new GTAOPass(scene, camera, innerWidth, innerHeight);
      gtao.updateGtaoMaterial({ radius: 0.6, distanceExponent: 1.5, thickness: 1.5, scale: 1, samples: 12 });
      gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
      gtao.blendIntensity = 0.85;
      composer.addPass(gtao);
    } catch (e) { console.warn('GTAO indisponível', e); gtao = null; }
  }
  composer.addPass(vmPass);
  if (P.bloom) composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.22, 0.45, 0.93));
  composer.addPass(new OutputPass());
  grade = new ShaderPass(GradeShader);
  composer.addPass(grade);
  if (P.smaa) composer.addPass(new SMAAPass());
}
export const post = { damage: 0, flash: 0, saturation: 1 };

addEventListener('resize', () => {
  for (const c of [camera, vmCamera]) { c.aspect = innerWidth / innerHeight; c.updateProjectionMatrix(); }
  renderer.setSize(innerWidth, innerHeight);
  composer?.setSize(innerWidth, innerHeight);
  gtao?.setSize(innerWidth, innerHeight);
});

// ---------- Resolução automática (só sem pós-processamento): baixa a escala quando o FPS cai e sobe devagar quando sobra
export const res = { scale: 1, t: 0, n: 0, good: 0, cap: 1 };
function autoResolution(dt) {
  if (!S.autoRes || composer || document.hidden) return;
  res.t += dt; res.n++;
  if (res.t < 1) return;
  const fps = res.n / res.t; res.t = 0; res.n = 0;
  let s = res.scale;
  if (fps < 52) { res.good = 0; res.cap = Math.max(0.6, s - 0.05); s = Math.max(0.6, s - 0.1); }
  else if (fps > 57 && ++res.good >= 6 && s < res.cap) { res.good = 0; s = Math.min(res.cap, s + 0.05); }
  if (s !== res.scale) { res.scale = s; renderer.setPixelRatio(Math.min(devicePixelRatio, 2) * P.pixelRatio * s); }
}
const damageEl = document.getElementById('damageFx');
let damageShown = -1;
// soma as chamadas das duas cenas (mundo e arma) no contador do F3
renderer.info.autoReset = false;

const _snap = new THREE.Vector3();
export function render(dt, time) {
  autoResolution(dt);
  renderer.info.reset();
  // sem pós-processamento, o vermelho de dano é uma camada de CSS (custa quase nada)
  if (!composer && damageEl) { const v = Math.round(post.damage * 50) / 50; if (v !== damageShown) { damageShown = v; damageEl.style.opacity = v; } }
  // sombra simples acompanha o jogador (com "snap" ao texel para não tremer)
  if (sun) {
    const step = 90 / (P.shadowSize || 1024);
    _snap.set(Math.round(camera.position.x / step) * step, 0, Math.round(camera.position.z / step) * step);
    sun.position.copy(_snap).addScaledVector(SUN_DIR, 80);
    sun.target.position.copy(_snap);
  }
  csm?.update();
  sky.position.copy(camera.position);
  if (composer) {
    grade.uniforms.time.value = time % 100;
    grade.uniforms.damage.value = post.damage;
    grade.uniforms.flash.value = post.flash;
    grade.uniforms.saturation.value = post.saturation;
    composer.render(dt);
  } else {
    renderer.autoClear = true;
    renderer.render(scene, camera);
    renderer.autoClear = false;
    renderer.clearDepth();
    renderer.render(vmScene, vmCamera);
  }
}
export function stats() { return renderer.info.render; }
