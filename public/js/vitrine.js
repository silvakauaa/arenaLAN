// Vitrine do menu: o soldado do jogador como miniatura numa bancada de modelismo ao sol.
// Cena própria, desenhada com o mesmo renderer do jogo; gira com o mouse e troca na hora de arma, uniforme e acessório.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as CH from './characters.js';
import { renderer, scene as gameScene, camera as gameCam } from './world.js';
import { KNIFE } from '../shared/weapons.js';
import { damp, clamp } from './state.js';
import { preset } from './settings.js';

export const vitrine = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(26, innerWidth / innerHeight, 0.1, 80);
const std = (color, roughness = 0.6, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
const add = (geo, mat, x, y, z, parent = vitrine) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

// ---------- Bancada
let plate = null;
const pedestal = new THREE.Group();
function build() {   // só na primeira vez, com as fontes já carregadas (o desenho usa as letras do jogo)
  vitrine.background = canvas(4, 512, (g, w, h) => {
    const k = g.createLinearGradient(0, 0, 0, h);
    k.addColorStop(0, '#4fa9e6'); k.addColorStop(0.36, '#a9dcf4'); k.addColorStop(1, '#a9dcf4');   // céu limpo: a arma clara precisa destacar
    g.fillStyle = k; g.fillRect(0, 0, w, h);
  });
  vitrine.fog = new THREE.Fog(0xa9dcf4, 11, 19);
  vitrine.environment = gameScene.environment; vitrine.environmentIntensity = 0.5;
  vitrine.add(new THREE.HemisphereLight(0xcfe6ff, 0xf0c48c, 1.9));
  const sun = new THREE.DirectionalLight(0xffe2b0, 3.2);
  sun.position.set(-4.5, 6.5, 5); sun.castShadow = preset().shadows > 0;
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.02; sun.shadow.radius = 3;
  Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -4, near: 1, far: 22 });
  vitrine.add(sun);

  // mesa e base de corte quadriculada (a malha é a régua do modelista)
  const table = add(new THREE.PlaneGeometry(90, 60), std(0xf0cf9c, 0.8), 0, -0.06, -6); table.rotation.x = -Math.PI / 2; table.castShadow = false;
  const top = canvas(1024, 1024, (g, w) => {
    g.fillStyle = '#17796f'; g.fillRect(0, 0, w, w);
    const m = 44, n = 18, s = (w - 2 * m) / n;
    for (let i = 0; i <= n; i++) {
      g.strokeStyle = i % 3 ? 'rgba(214,245,226,.2)' : 'rgba(226,250,234,.55)'; g.lineWidth = i % 3 ? 1.5 : 3;
      g.beginPath(); g.moveTo(m + i * s, m); g.lineTo(m + i * s, w - m); g.moveTo(m, m + i * s); g.lineTo(w - m, m + i * s); g.stroke();
      if (i % 3 === 0) { g.fillStyle = 'rgba(226,250,234,.8)'; g.font = '700 20px "Sofia Sans"'; g.textAlign = 'center'; g.fillText(i, m + i * s, w - 16); }
    }
  });
  const mat = add(new RoundedBoxGeometry(9.5, 0.06, 9.5, 2, 0.025), [0, 1, 2, 3, 4, 5].map(i => (i === 2 ? std(0xffffff, 0.75, { map: top }) : std(0x0f5a53, 0.8))), 0, -0.03, -0.6);
  mat.rotation.y = -0.22;

  // pedestal com plaqueta
  vitrine.add(pedestal);
  const disc = pts => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), 72);
  add(disc([[0, 0], [1.02, 0], [1.06, 0.03], [1.06, 0.1], [1.02, 0.14], [0, 0.14]]), std(0x23262b, 0.45), 0, 0, 0, pedestal);
  add(disc([[0, 0.14], [0.94, 0.14], [0.93, 0.165], [0, 0.165]]), std(0xe8d9b4, 0.85), 0, 0, 0, pedestal);
  plate = add(new RoundedBoxGeometry(0.92, 0.16, 0.03, 3, 0.012), std(0xf5ecd2, 0.5), 0, 0.1, 1.08, pedestal); plate.rotation.x = -0.28;

  // potes de tinta gigantes: a escala da miniatura
  const pot = (x, z, r, h, color, lid) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); vitrine.add(g);
    add(new THREE.LatheGeometry([[0, 0], [r * 0.94, 0], [r, 0.06], [r, h * 0.66], [r * 0.82, h * 0.74], [r * 0.82, h * 0.76], [0, h * 0.76]].map(p => new THREE.Vector2(...p)), 48), std(color, 0.22), 0, 0, 0, g);
    add(new THREE.CylinderGeometry(r * 0.9, r * 0.9, h * 0.24, 48), std(lid, 0.5), 0, h * 0.88, 0, g);
    const band = add(new THREE.CylinderGeometry(r * 1.004, r * 1.004, h * 0.3, 48, 1, true, -0.9, 1.8), std(0xf7f1df, 0.8), 0, h * 0.34, 0, g); band.castShadow = false;
    return g;
  };
  pot(-4.1, -2.9, 0.78, 1.5, 0xff5a4d, 0xf7f1df); pot(1.95, -3.7, 0.6, 1.05, 0xffc21f, 0x23262b); pot(3.35, -3.1, 0.72, 1.25, 0x2f8cff, 0xf7f1df);   // baixos à direita: ali ficam os painéis
  // pincel largado na base de corte
  const brush = new THREE.Group(); brush.position.set(-2.95, 0.1, -0.3); brush.rotation.set(0, 0.35, Math.PI / 2); vitrine.add(brush);
  add(new THREE.CylinderGeometry(0.06, 0.09, 3, 14), std(0x2b4a8c, 0.35), 0, 0.6, 0, brush);
  add(new THREE.CylinderGeometry(0.1, 0.085, 0.5, 14), std(0xd8dde0, 0.3, { metalness: 0.8 }), 0, -1.1, 0, brush);
  add(new THREE.ConeGeometry(0.1, 0.5, 14).rotateX(Math.PI), std(0x7a3b1e, 0.9), 0, -1.6, 0, brush);

  // molde de peças em pé, com as armas ainda presas
  const sprue = new THREE.Group(); sprue.position.set(-2.05, 0.02, -3.2); sprue.rotation.set(-0.12, 0.3, 0); sprue.scale.setScalar(0.72); vitrine.add(sprue);
  const pl = std(0xc9d1d4, 0.42), R = 0.045;
  const rod = (x0, y0, x1, y1, r = R) => { const L = Math.hypot(x1 - x0, y1 - y0), m = add(new THREE.CapsuleGeometry(r, L, 4, 10), pl, (x0 + x1) / 2, (y0 + y1) / 2, 0, sprue); m.rotation.z = Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2; };
  const X = 1.55, Y = 2.5;
  rod(-X, 0.08, X, 0.08); rod(-X, Y, X, Y); rod(-X, 0.08, -X, Y); rod(X, 0.08, X, Y); rod(-X, 0.9, X, 0.9); rod(-X, 1.7, X, 1.7);
  const piece = (shape, x, y, s) => {
    const geo = new THREE.ExtrudeGeometry(shape.map(p => new THREE.Shape(p.split(' ').map(q => { const [a, b] = q.split(',').map(Number); return new THREE.Vector2((a - 64) * s, (22 - b) * s); }))), { depth: 0.07, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.012, bevelSegments: 1 });
    add(geo, pl, x, y, -0.035, sprue);
  };
  for (const [id, x, y, s] of [['fuzil', -0.2, 2.1, 0.0185], ['escopeta', 0.15, 1.3, 0.0185], ['sniper', -0.05, 0.49, 0.0175]]) {
    piece(SHAPES[id], x, y, s);
    for (const k of [-34, 30]) rod(x + k * s, y + 0.06, x + k * s, y + 0.42, 0.016);
  }
}
// contornos simples das peças do molde (mesmo quadro de 128 x 44 dos ícones)
const SHAPES = {
  fuzil: ['2,15 24,13 24,24 8,31 2,30', '22,12 98,12 98,22 22,22', '96,15 120,15 120,19 96,19', '50,20 61,20 66,38 55,41', '28,20 38,20 34,37 25,36', '34,6 54,6 54,13 34,13'],
  escopeta: ['2,18 32,13 32,23 4,32', '30,11 64,11 64,23 30,23', '62,11 122,11 122,15 62,15', '62,16 112,16 112,21 62,21', '70,14 94,14 94,24 70,24'],
  sniper: ['0,17 36,13 36,22 14,33 0,33', '34,12 68,12 68,21 34,21', '66,14 126,14 126,17 66,17', '30,2 72,2 72,9 30,9', '42,8 46,8 46,13 42,13', '56,8 60,8 60,13 56,13', '50,20 60,20 59,29 51,29'],
};
let plateText = '';
export function setPlate(name, lvl) {
  const k = `${name}|${lvl}`;
  if (!plate) build();
  if (k === plateText) return;
  plateText = k;
  const map = canvas(736, 128, (g, w, h) => {
    g.fillStyle = '#f5ecd2'; g.fillRect(0, 0, w, h); g.fillStyle = '#23262b'; g.textBaseline = 'middle';
    let s = 58; do { g.font = `${s}px "Dela Gothic One"`; s -= 3; } while (g.measureText(name).width > 520 && s > 20);
    g.textAlign = 'left'; g.fillText(name, 30, h / 2 + 4);
    g.font = '800 46px "Sofia Sans"'; g.textAlign = 'right'; g.fillText(`Nv ${lvl}`, w - 30, h / 2 + 4);
  });
  plate.material = [4, 4, 4, 4, 0, 4].map(i => (i ? std(0xf5ecd2, 0.5) : std(0xffffff, 0.5, { map })));
}

// ---------- Soldado
let sold = null, look = '', cur = { w: 0, a: '', f: '' };
export function showLoadout(lo, w = lo.p) {
  const k = `${lo.sk}|${lo.cm}`;
  if (k !== look || !sold) {
    if (sold) { CH.removeSoldier(sold); vitrine.remove(sold.root); }
    sold = CH.makeSoldier('', 0, 0, null, lo.sk, lo.cm);   // null: sem contorno de time
    sold.label.visible = false;
    vitrine.add(sold.root);
    look = k; cur = { w: -1, a: '', f: '' };
  }
  const a = JSON.stringify(lo.a), f = `${lo.f | 0}|${lo.fm | 0}`;
  sold.root.scale.setScalar(1);
  if (cur.f !== f) { CH.setKnife?.(sold, lo.f | 0, lo.fm | 0); if (w === KNIFE) { pop = 1; giro = 0; } }
  if (cur.w !== w) { CH.setGun(sold, w); pop = 1; giro = 0; }
  if (cur.w !== w || cur.a !== a) CH.setAttachments?.(sold, w === lo.p ? lo.a : [0, 0, 0]);
  if (cur.a !== a && cur.w === w) pop = 0.6;
  cur = { w, a, f };
}

// gesto rápido na vitrine (perfil e fim de partida); some sozinho
let gestoAte = 0;
export function gesto(qual, dur = 3.4) { if (!sold) return; CH.poseia(sold, qual); gestoAte = performance.now() + dur * 1000; }

// ---------- Pódio: os três melhores da partida sobre blocos do kit
const podio = { g: new THREE.Group(), gente: [], t: 0 };
const LUGAR = [{ x: 0, h: 0.7, cor: 0xffc21f }, { x: -1.5, h: 0.5, cor: 0xdfe6e8 }, { x: 1.5, h: 0.36, cor: 0xff8a5c }];
vitrine.add(podio.g); podio.g.visible = false;
export function montaPodio(top) {   // top: [{ name, feito, eu, sk, cm, a, f, fm, w }], do primeiro ao terceiro
  if (!plate) build();
  desmontaPodio();
  podio.t = 0;
  top.forEach((p, i) => {
    const L = LUGAR[i], frente = canvas(660, Math.round(660 * L.h / 1.4), (g, w, h) => {
      g.fillStyle = '#' + L.cor.toString(16).padStart(6, '0'); g.fillRect(0, 0, w, h);
      g.fillStyle = '#23262b'; g.textBaseline = 'middle';
      g.font = `${Math.min(150, h * 0.8)}px "Dela Gothic One"`; g.textAlign = 'left'; g.fillText(i + 1, 26, h / 2 + 4);
      const x = 46 + g.measureText(i + 1).width;
      let s = 64; do { g.font = `${s}px "Dela Gothic One"`; s -= 3; } while (g.measureText(p.name).width > w - x - 24 && s > 22);
      g.fillText(p.name, x, h / 2 - h * 0.14 + 4); g.font = `800 ${Math.min(50, h * 0.36)}px "Sofia Sans"`; g.fillText(p.feito, x, h / 2 + Math.min(52, h * 0.3));
    });
    const lado = std(L.cor, 0.55), b = add(new THREE.BoxGeometry(1.4, L.h, 1.2), [lado, lado, std(0xe8d9b4, 0.85), lado, std(0xffffff, 0.5, { map: frente }), lado], L.x, L.h / 2, 0, podio.g);
    const m = CH.makeSoldier('', 0, 0, null, p.sk, p.cm);
    m.label.visible = false; podio.g.add(m.root);
    CH.setKnife?.(m, p.f, p.fm);
    const faca = p.w === KNIFE || (i === 0 && !!CH.exibeFaca);   // o campeão mostra a faca
    CH.setGun(m, faca ? KNIFE : p.w); if (!faca) CH.setAttachments?.(m, [p.a % 10, Math.floor(p.a / 10) % 10, Math.floor(p.a / 100)]);
    CH.poseia?.(m, p.gesto || (i ? 'relaxa' : 'vence'));
    podio.gente.push({ m, b, frente, faca, st: { x: L.x, y: L.h, z: 0, yaw: Math.PI + [0.35, 0.55, -0.1][i], pitch: 0, ps: 0, lean: 0, alive: true } });
  });
}
export function desmontaPodio() {
  for (const { m, b, frente } of podio.gente) { CH.removeSoldier(m); podio.g.remove(m.root, b); frente.dispose(); b.geometry.dispose(); b.material.forEach(x => x.dispose()); }
  podio.gente = [];
}

// ---------- Câmera por tela: alvo, distância, quanto o soldado sai do centro (fração da tela) e o giro inicial
// (x: desvio lateral do alvo, para centrar a arma quando ela é o assunto)
const VIEWS = {
  jogar: { x: 0.08, y: 0.76, d: 6.1, side: 0.027, yaw: 1.0, h: 0.5 },
  arsenal: { x: 0.08, y: 1.3, d: 3.5, side: 0.2, yaw: 1.12, h: 0.14 },
  skins: { x: 0.05, y: 0.88, d: 5.7, side: 0.195, yaw: 0.7, h: 0.4 },
  arma: { x: 0.31, y: 1.3, d: 2.75, side: 0.272, yaw: 1.4, h: 0.1 },
  faca: { x: 0, y: 1.36, d: 2.6, side: 0.272, yaw: 0.75, h: 0.1 },
  podio: { x: 0, y: 1.3, d: 10, side: 0, yaw: 0, h: 0.3 },
  roleta: { x: 0.05, y: 0.88, d: 6.4, side: 0.3, yaw: 0.7, h: 0.4 },
  missoes: { x: 0, y: 0.9, d: 6.2, side: 0.195, yaw: 0.8, h: 0.5 },
  ajustes: { x: 0, y: 0.9, d: 6.2, side: 0.195, yaw: 0.8, h: 0.5 },
};
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let view = { ...VIEWS.jogar }, goal = VIEWS.jogar, yaw = VIEWS.jogar.yaw, spin = 0, held = false, idle = 0, pop = 0, time = 0, giro = 0;
export function setView(id) { const g = VIEWS[id] || VIEWS.jogar; if (g !== goal) { goal = g; idle = 9; giro = 0; if (calm.matches) { view = { ...g }; yaw = g.yaw; } } }
const el = renderer.domElement;
let dragging = () => false;
export const setDragTest = fn => { dragging = fn; };
el.addEventListener('pointerdown', e => { if (dragging()) { held = true; spin = 0; el.setPointerCapture?.(e.pointerId); } });
el.addEventListener('pointermove', e => { if (held) { spin = e.movementX * 0.008; yaw += spin; idle = 0; } });
for (const t of ['pointerup', 'pointercancel']) el.addEventListener(t, () => { held = false; });

// O soldado decide sozinho quando atualizar a pose, olhando a câmera do jogo: aqui ela empresta o lugar para a da vitrine.
function anima(m, st, dt) {
  const keep = gameScene.userData.camPos, p = gameCam.projectionMatrix, v = gameCam.matrixWorldInverse, pos = gameCam.position.clone();
  gameScene.userData.camPos = cam.position;
  gameCam.projectionMatrix = cam.projectionMatrix; gameCam.matrixWorldInverse = cam.matrixWorldInverse; gameCam.position.copy(cam.position);
  m.root.scale.setScalar(1);   // a cinemática dos braços só vale sem escala: com ela, o erro cresce a cada quadro
  CH.animateSoldier(m, st, 0, dt);
  gameCam.projectionMatrix = p; gameCam.matrixWorldInverse = v; gameCam.position.copy(pos); gameScene.userData.camPos = keep;
}
// Manobra da faca: uma volta de 1,6 s, com pausa para ver o modelo parado
function mostraFaca(m, t) { CH.exibeFaca?.(m, calm.matches ? 0 : clamp(((t % 4.2) - 0.5) / 1.6, 0, 1)); }
export function renderVitrine(dt, noPodio = false) {
  if (!plate) build();
  time += dt; idle += dt;
  const aspect = innerWidth / innerHeight;
  const alvo = noPodio ? VIEWS.podio : goal;
  podio.g.visible = noPodio; pedestal.visible = !noPodio;
  if (noPodio && podio.t === 0) view = { ...alvo, d: calm.matches ? alvo.d : 12.2, h: calm.matches ? alvo.h : 1.5 };   // a câmera desce até o pódio
  if (noPodio) podio.t += dt;
  for (const k in view) view[k] = damp(view[k], alvo[k], noPodio ? 2.6 : 7, dt);
  if (!held) { yaw += spin; spin *= Math.exp(-5 * dt); if (idle > 2.5) yaw = damp(yaw, goal.yaw + Math.round((yaw - goal.yaw) / 6.2832) * 6.2832 + (calm.matches ? 0 : Math.sin(time * 0.35) * 0.14), 2.5, dt); }
  if (noPodio) {
    if (sold) sold.root.visible = false;
    for (const p of podio.gente) { anima(p.m, p.st, dt); if (p.faca) mostraFaca(p.m, podio.t); }
  } else if (sold) {
    const st = { x: 0, y: 0.165, z: 0, yaw: yaw + Math.PI, pitch: 0, ps: 0, lean: 0, alive: true };
    if (gestoAte && performance.now() > gestoAte) { gestoAte = 0; CH.poseia(sold, null); }
    anima(sold, st, dt);
    if (cur.w === KNIFE) mostraFaca(sold, giro += dt);
    pop = Math.max(0, pop - dt * 3.2);   // a peça "encaixa" quando troca
    sold.root.scale.setScalar(1 + (calm.matches ? 0 : Math.sin(pop * Math.PI) * 0.025));
  }
  const tight = clamp(1.6 / aspect, 1, 1.5);
  cam.aspect = aspect; cam.updateProjectionMatrix();
  cam.position.set(view.x, view.y + view.h, view.d * tight); cam.lookAt(view.x, view.y, 0);
  cam.setViewOffset(innerWidth, innerHeight, -innerWidth * view.side, 0, innerWidth, innerHeight);
  const auto = renderer.shadowMap.autoUpdate;
  renderer.shadowMap.needsUpdate = true;
  renderer.setRenderTarget(null);
  renderer.render(vitrine, cam);
  renderer.shadowMap.autoUpdate = auto;
}
