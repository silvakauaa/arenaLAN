// Cena 3D do lobby: sala de depósito, personagem do jogador no centro e até dois amigos do grupo ao lado.
// Usa o mesmo renderer do jogo, mas com cena, câmera e luzes próprias. Desenha direto na tela, sem pós-processamento.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { renderer, scene as world, shadowsOn } from '../world.js';
import { makeFigure, setGun, animateSoldier, removeSoldier } from '../characters.js';
import { texture } from '../textures.js';
import { damp } from '../state.js';

export const lobby = new THREE.Scene();
const BACK = 0x25303a;
lobby.background = new THREE.Color(BACK);
lobby.fog = new THREE.Fog(BACK, 7, 17);
lobby.environment = world.environment; lobby.environmentIntensity = 0.25;
const cam = new THREE.PerspectiveCamera(32, innerWidth / innerHeight, 0.1, 40);
// câmera um pouco abaixo do peito, olhando de leve para cima: o personagem parece maior
const VIEW = { home: { p: [0, 0.82, 5.6], t: [0, 1.06, 0] }, perto: { p: [1.3, 0.86, 5.2], t: [1.3, 1.02, 0] } };
const eye = new THREE.Vector3(...VIEW.home.p), look = new THREE.Vector3(...VIEW.home.t);

// ---------- Sala
{
  const geos = [];
  const box = (x, y, z, w, h, d, color, ry = 0, rz = 0) => {
    const g = new THREE.BoxGeometry(w, h, d), c = new THREE.Color(color), n = g.attributes.position.count, cols = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const k = g.attributes.position.getY(i) < 0 ? 0.78 : 1; cols.set([c.r * k, c.g * k, c.b * k], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3)); g.deleteAttribute('uv');
    if (rz) g.rotateZ(rz); if (ry) g.rotateY(ry);
    g.translate(x, y, z); geos.push(g);
  };
  // parede do fundo: chapa ondulada, rodapé e faixa de sinalização
  for (let i = 0; i < 44; i++) box(-8.6 + i * 0.4, 3, -5 + (i % 2) * 0.07, 0.4, 6, 0.14, i % 2 ? 0x53636b : 0x46545c);
  box(0, 0.35, -4.88, 18, 0.7, 0.12, 0x2d373d); box(0, 0.76, -4.86, 18, 0.1, 0.14, 0xf0b323);
  for (const x of [-5.4, 5.4]) box(x, 3, -4.75, 0.35, 6, 0.4, 0x35424a);
  // porta de enrolar ao centro
  for (let i = 0; i < 12; i++) box(0, 0.15 + i * 0.3, -4.82, 3.6, 0.27, 0.1, i % 2 ? 0x7c8a90 : 0x6d7b82);
  for (const s of [-1, 1]) for (let k = 0; k < 7; k++) box(s * 1.95, 0.26 + k * 0.52, -4.76, 0.3, 0.52, 0.22, k % 2 ? 0x23282b : 0xf0b323);
  box(0, 3.78, -4.72, 4.2, 0.36, 0.3, 0x35424a);
  // prateleiras dos dois lados
  for (const s of [-1, 1]) {
    for (const x of [2.75, 4.9]) for (const z of [-4.35, -3.55]) box(s * x, 1.7, z, 0.1, 3.4, 0.1, 0x2f5f95);
    for (const y of [0.15, 1.2, 2.25, 3.3]) box(s * 3.82, y, -3.95, 2.3, 0.08, 0.9, 0xd0772a);
    const kinds = [0xb9925f, 0x8f9a72, 0xc9b183, 0x7c8d99, 0xa8784a];
    for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) box(s * (3.1 + k * 0.72), 0.2 + r * 1.05 + 0.32, -3.95, 0.62, 0.58 + ((k + r) % 2) * 0.14, 0.7, kinds[(r * 2 + k + (s > 0 ? 1 : 0)) % 5]);
  }
  // caixotes com armação
  const crate = (x, y, z, s, ry) => {
    const c = Math.cos(ry), n = Math.sin(ry), at = (dx, dy, dz, w, h, d, col) => box(x + dx * c + dz * n, y + s / 2 + dy, z - dx * n + dz * c, w, h, d, col, ry);
    at(0, 0, 0, s * 0.94, s * 0.94, s * 0.94, 0x86643f);
    for (const a of [-1, 1]) for (const b of [-1, 1]) { const o = s / 2 - 0.04; at(a * o, 0, b * o, 0.1, s, 0.1, 0xb08a5a); at(0, a * o, b * o, s, 0.1, 0.1, 0xb08a5a); at(a * o, b * o, 0, 0.1, 0.1, s, 0xb08a5a); }
  };
  crate(-3.1, 0, -1.9, 1.0, 0.3); crate(-3.0, 1.0, -2.0, 0.7, -0.2); crate(-4.3, 0, -1.4, 0.9, -0.15);
  crate(3.3, 0, -2.0, 1.1, -0.35); crate(4.5, 0, -1.3, 0.85, 0.2);
  // vigas do teto e luminárias
  for (const z of [-3.6, -1.6]) box(0, 4.6, z, 18, 0.22, 0.22, 0x2d373d);
  for (const x of [-2.6, 2.6]) { box(x, 4.15, -1.6, 0.04, 0.8, 0.04, 0x1a1f22); box(x, 3.74, -1.6, 0.9, 0.1, 0.3, 0x2a3136); }
  const mesh = new THREE.Mesh(mergeGeometries(geos), new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85 }));
  mesh.receiveShadow = true; lobby.add(mesh);
  const lamp = new THREE.MeshBasicMaterial({ color: 0xfff0cc });
  for (const x of [-2.6, 2.6]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.03, 0.2), lamp); l.position.set(x, 3.68, -1.6); lobby.add(l); }
  // chão
  const map = texture('concreto').map.clone(); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(5, 4); map.needsUpdate = true;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(18, 14).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map, color: 0x7d868a, roughness: 0.8 }));
  floor.position.z = 1.5; floor.receiveShadow = true; lobby.add(floor);
}
// plataformas: a do jogador, acesa, e a dos amigos
const padMat = new THREE.MeshStandardMaterial({ color: 0x2a3238, roughness: 0.6, metalness: 0.3, flatShading: true });
const ringOn = new THREE.MeshBasicMaterial({ color: 0xffb21a }), ringOff = new THREE.MeshBasicMaterial({ color: 0x55636a });
const PLACES = [[0, 0], [-1.55, -0.75], [1.55, -0.75]];   // jogador, amigo à esquerda, amigo à direita
const rings = PLACES.map(([x, z], i) => {
  const r = i ? 0.5 : 0.68;
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(r, r + 0.06, 0.08, 24), padMat); pad.position.set(x, 0.04, z); pad.receiveShadow = true;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(r + 0.02, 0.018, 6, 40).rotateX(Math.PI / 2), i ? ringOff : ringOn); ring.position.set(x, 0.08, z);
  lobby.add(pad, ring);
  return ring;
});
// ---------- Luz: principal quente de cima, contorno frio por trás e preenchimento
lobby.add(new THREE.HemisphereLight(0xcfe0ea, 0x6c5f4c, 2.1));
const key = new THREE.SpotLight(0xffe6bd, 90, 14, 0.5, 0.65, 1.6); key.position.set(-2.4, 4.6, 4.2); key.target.position.set(0, 0.9, 0);
key.castShadow = shadowsOn; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0005; key.shadow.normalBias = 0.03; key.shadow.camera.near = 1.5; key.shadow.camera.far = 12;
const rim = new THREE.DirectionalLight(0x8fd0ff, 2.4); rim.position.set(2.5, 3, -4);
const warm = new THREE.PointLight(0xffa640, 10, 7, 1.8); warm.position.set(2.6, 1.6, 1.4);
lobby.add(key, key.target, rim, warm);

// ---------- Personagens
const figs = [null, null, null];
let turn = 0.5, turnTo = 0.5, view = 'home', clock = 0;
// looks: [{sk,w,cm}, amigo|null, amigo|null]
export function setFigures(looks) {
  looks.forEach((l, i) => {
    let f = figs[i];
    if (f && (!l || f.sk !== l.sk)) { removeSoldier(f.m); f = figs[i] = null; }
    if (l && !f) {
      const m = makeFigure(lobby, l.sk, i ? 0x4fa3ff : 0xffb21a);
      f = figs[i] = { m, sk: l.sk };
    }
    if (l) setGun(f.m, l.w, l.cm);
    rings[i].material = l ? ringOn : ringOff;
  });
}
export function setView(v) { view = v; if (v !== 'home') turnTo = 0.7; }
export function spin(dx) { turnTo += dx * 0.008; }
export function resetSpin() { turnTo = 0.5; }

const st = { x: 0, y: 0.08, z: 0, yaw: 0, pitch: -0.12, ps: 0, lean: 0, alive: true, aim: false, firing: false, reloading: false };
export function renderLobby(dt) {
  clock += dt;
  const V = VIEW[view];
  eye.lerp(_t.set(...V.p), 1 - Math.exp(-6 * dt)); look.lerp(_t.set(...V.t), 1 - Math.exp(-6 * dt));
  if (cam.aspect !== innerWidth / innerHeight) { cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }
  cam.position.copy(eye); cam.position.x += Math.sin(clock * 0.35) * 0.03; cam.lookAt(look); cam.updateMatrixWorld();
  world.userData.camPos = cam.position;
  turn = damp(turn, turnTo, 8, dt);
  figs.forEach((f, i) => {
    if (!f) return;
    f.m.root.visible = !(i && view !== 'home');
    st.x = PLACES[i][0]; st.z = PLACES[i][1];
    st.yaw = Math.PI + (i === 0 ? turn : i === 1 ? -0.1 : 0.55);   // o jogo olha para -Z; o lobby é visto de +Z
    animateSoldier(f.m, st, 0, dt);
    f.m.marker.visible = false;
  });
  renderer.info.reset();
  renderer.autoClear = true;
  renderer.render(lobby, cam);
}
const _t = new THREE.Vector3(), _p = new THREE.Vector3();
// posição na tela (px) de um ponto acima do lugar i; h = altura em metros
export function screenPoint(i, h) {
  _p.set(PLACES[i][0], h, PLACES[i][1]).project(cam);
  return [(_p.x + 1) / 2 * innerWidth, (1 - _p.y) / 2 * innerHeight];
}
