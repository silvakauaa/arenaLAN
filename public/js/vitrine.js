// Vitrine do menu: o personagem do jogador, e o esquadrão atrás dele, numa laje ao anoitecer (cenário em laje.js).
// Cena própria, desenhada com o mesmo renderer do jogo; gira com o mouse e troca na hora de arma, uniforme e acessório.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as CH from './characters.js';
import { renderer, scene as gameScene, camera as gameCam } from './world.js';
import { KNIFE, SKINS } from '../shared/weapons.js';
import { damp, clamp, G } from './state.js';
import { criaLaje, criaAcabamento } from './laje.js';
import { preset } from './settings.js';

export const vitrine = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(26, innerWidth / innerHeight, 0.1, 400);
const std = (color, roughness = 0.6, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
const add = (geo, mat, x, y, z, parent = vitrine) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

// ---------- Cenário
let plate = null, laje = null, acab = null;
const pedestal = new THREE.Group();
function build() {   // só na primeira vez, com as fontes já carregadas (o desenho usa as letras do jogo)
  const rico = preset().particles > 0.5 && preset().shadows > 0;
  laje = criaLaje(renderer, vitrine, { rico, tex: canvas }); if (rico) acab = criaAcabamento(renderer);
  vitrine.background = new THREE.Color(0x120c22);
  // reflexos dos metais: o próprio lobby visto do centro
  laje.piso.visible = false; const pm = new THREE.PMREMGenerator(renderer); vitrine.environment = pm.fromScene(vitrine, 0.02, 0.1, 400).texture; pm.dispose(); laje.piso.visible = true; vitrine.environmentIntensity = 0.75;
  // três pontos de luz: principal quente de frente, dois contraluzes (ciano e magenta) recortando a silhueta
  vitrine.add(new THREE.HemisphereLight(0x9fb4ff, 0x5a3a3a, 0.95));
  const sun = new THREE.DirectionalLight(0xffe0bd, 3.1); sun.position.set(-3.2, 5.2, 5.6); sun.castShadow = preset().shadows > 0;
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.015; sun.shadow.radius = 3;
  Object.assign(sun.shadow.camera, { left: -4.5, right: 4.5, top: 4.5, bottom: -3, near: 1, far: 18 }); vitrine.add(sun);
  const c1 = new THREE.DirectionalLight(0x4fc3ff, 3.4), c2 = new THREE.DirectionalLight(0xff4f9a, 2.6); c1.position.set(4.5, 3.2, -4.5); c2.position.set(-4.8, 2.6, -4); vitrine.add(c1, c2);

  // pedestal: disco de metal em degraus, com dois frisos de luz na cor da skin
  vitrine.add(pedestal);
  const disc = pts => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), 96), aro = new THREE.MeshBasicMaterial({ color: 0xffffff }); pedestal.userData.aro = aro;
  add(disc([[0, 0], [1.2, 0], [1.24, 0.02], [1.24, 0.05], [1.2, 0.07], [0, 0.07]]), std(0x14161d, 0.35, { metalness: 0.6 }), 0, 0, 0, pedestal);
  add(disc([[1.1, 0.07], [1.115, 0.07], [1.115, 0.082], [1.1, 0.082]]), aro, 0, 0, 0, pedestal).castShadow = false;
  add(disc([[0, 0.07], [1.0, 0.07], [1.03, 0.09], [1.03, 0.13], [1.0, 0.15], [0, 0.15]]), std(0x2a2d38, 0.3, { metalness: 0.75 }), 0, 0, 0, pedestal);
  add(disc([[1.032, 0.102], [1.036, 0.102], [1.036, 0.118], [1.032, 0.118]]), aro, 0, 0, 0, pedestal).castShadow = false;
  const topo = canvas(1024, 1024, (g, w) => {
    const m = w / 2, arco = (r, l, c, a = 0, b = 6.2832) => { g.strokeStyle = c; g.lineWidth = l; g.beginPath(); g.arc(m, m, r, a, b); g.stroke(); };
    g.fillStyle = '#454a58'; g.fillRect(0, 0, w, w); for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(${i % 2 ? '255,255,255' : '0,0,0'},.03)`; g.fillRect(Math.random() * w, Math.random() * w, 2, 14); }
    arco(470, 26, '#2a2d38'); arco(430, 3, '#c9ced9'); for (let i = 0; i < 72; i++) arco(446, 16, i % 6 ? '#7d8494' : '#f2efe6', i / 72 * 6.2832, i / 72 * 6.2832 + 0.012); arco(300, 2, 'rgba(255,255,255,.35)');
    g.fillStyle = 'rgba(255,255,255,.1)'; for (let y = 0; y < 26; y++) for (let x = 0; x < 26; x++) { const X = x * 24 + (y % 2) * 12 + 206, Y = y * 24 + 206; if (Math.hypot(X - m, Y - m) < 285) g.fillRect(X, Y, 9, 3); }
  });
  const t = add(new THREE.CircleGeometry(0.985, 96).rotateX(-Math.PI / 2), std(0xffffff, 0.42, { metalness: 0.45, map: topo }), 0, 0.1505, 0, pedestal); t.castShadow = false;
  plate = add(new RoundedBoxGeometry(0.92, 0.16, 0.03, 3, 0.012), std(0x14161d, 0.4), 0, 0.09, 1.16, pedestal); plate.rotation.x = -0.32;
}
let plateText = '';
export function setPlate(name, lvl) {
  const k = `${name}|${lvl}`;
  if (!plate) build();
  if (k === plateText) return;
  plateText = k;
  const map = canvas(736, 128, (g, w, h) => {
    g.fillStyle = '#14161d'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffc21f'; g.fillRect(0, h - 8, w, 8); g.fillStyle = '#f7f1df'; g.textBaseline = 'middle';
    let s = 58; do { g.font = `${s}px "Dela Gothic One"`; s -= 3; } while (g.measureText(name).width > 520 && s > 20);
    g.textAlign = 'left'; g.fillText(name, 30, h / 2 + 4);
    g.font = '800 46px "Sofia Sans"'; g.textAlign = 'right'; g.fillText(`Nv ${lvl}`, w - 30, h / 2 + 4);
  });
  plate.material = [4, 4, 4, 4, 0, 4].map(i => (i ? std(0x14161d, 0.4) : new THREE.MeshBasicMaterial({ map })));
}

// ---------- Esquadrão: quem está na sala aparece atrás do jogador; sozinho, dois da Linha da Casa fazem companhia
const VAGAS = [{ x: -1.45, z: -1.35, yaw: 0.34 }, { x: 1.4, z: -1.45, yaw: -0.4 }, { x: -2.75, z: -2.0, yaw: 0.5 }], turma = { chave: '', gente: [] };
function esquadrao(meu) {
  const l = (G.lobby || []).filter(p => p[0] !== G.lobbyEu).slice(0, 3).map(p => ({ sk: p[7] | 0, cm: p[8] | 0, w: p[9] | 0, nome: p[1] }));
  if (!l.length) { const casa = SKINS.map((s, i) => (s.casa && i !== meu && s.casa !== SKINS[meu]?.casa ? i : -1)).filter(i => i >= 0); for (const k of [2, 7]) l.push({ sk: casa[(meu + k) % casa.length], cm: k === 2 ? 21 : 17, w: k === 2 ? 1 : 4 }); }
  const chave = JSON.stringify(l); if (chave === turma.chave) return; turma.chave = chave;
  for (const p of turma.gente) { CH.removeSoldier(p.m); vitrine.remove(p.m.root); }
  turma.gente = l.map((p, i) => { const v = VAGAS[i], m = CH.makeSoldier(p.nome || '', -1, 0, null, p.sk, p.cm); m.label.visible = false; vitrine.add(m.root); CH.setGun(m, p.w); CH.poseia(m, 'relaxa'); return { m, nome: p.nome, st: { x: v.x, y: 0, z: v.z, yaw: Math.PI + v.yaw, pitch: 0, ps: 0, lean: 0, alive: true } }; });
}
const corViva = new THREE.Color(0xff9a3c), _hsl = {};
function corDaSkin(sk) { const s = SKINS[sk] || SKINS[0]; corViva.set(s.tinta ? s.tinta[5] : s.cols?.[1] ?? s.main); corViva.getHSL(_hsl); corViva.setHSL(_hsl.h, Math.max(0.55, _hsl.s), clamp(_hsl.l, 0.42, 0.6)); }

// ---------- Soldado
let sold = null, look = '', cur = { w: 0, a: '', f: '' };
export function showLoadout(lo, w = lo.p) {
  const k = `${lo.sk}|${lo.cm}`;
  if (k !== look || !sold) {
    if (sold) { CH.removeSoldier(sold); vitrine.remove(sold.root); }
    sold = CH.makeSoldier('', 0, 0, null, lo.sk, lo.cm);   // null: sem contorno de time
    sold.label.visible = false;
    vitrine.add(sold.root); corDaSkin(lo.sk); if (laje?.grupo && preset().particles > 0.5) esquadrao(lo.sk);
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
    const lado = std(L.cor, 0.55), b = add(new THREE.BoxGeometry(1.4, L.h, 1.2), [lado, lado, std(0x2a2d38, 0.35, { metalness: 0.6 }), lado, std(0xffffff, 0.5, { map: frente }), lado], L.x, L.h / 2, 0, podio.g);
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
  jogar: { x: 0.04, y: 0.8, d: 6.3, side: 0.027, yaw: 0.62, h: 0.18 },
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
  laje.cor.value.lerp(corViva, 1 - Math.exp(-4 * dt)); pedestal.userData.aro.color.copy(laje.cor.value).multiplyScalar(acab ? 2.6 : 1); laje.passo(calm.matches ? 0 : time);
  const alvo = noPodio ? VIEWS.podio : goal;
  podio.g.visible = noPodio; pedestal.visible = !noPodio;
  if (noPodio && podio.t === 0) view = { ...alvo, d: calm.matches ? alvo.d : 12.2, h: calm.matches ? alvo.h : 1.5 };   // a câmera desce até o pódio
  if (noPodio) podio.t += dt;
  for (const k in view) view[k] = damp(view[k], alvo[k], noPodio ? 2.6 : 7, dt);
  if (!held) { yaw += spin; spin *= Math.exp(-5 * dt); if (idle > 2.5) yaw = damp(yaw, goal.yaw + Math.round((yaw - goal.yaw) / 6.2832) * 6.2832 + (calm.matches ? 0 : Math.sin(time * 0.35) * 0.14), 2.5, dt); }
  const junto = !noPodio && goal === VIEWS.jogar && !!sold && preset().particles > 0.5; if (junto && (!turma.gente.length || (time | 0) !== turma.seg)) { turma.seg = time | 0; esquadrao(+look.split('|')[0]); }
  for (const p of turma.gente) { p.m.root.visible = junto; if (junto) { anima(p.m, p.st, dt); const e = p.m.label; e.visible = !!p.nome; if (!e.userData.menor) { e.userData.menor = true; e.scale.multiplyScalar(0.62); } e.position.y = 1.86; } if (!junto) p.m.root.visible = false; }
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
  if (acab) acab.desenha(vitrine, cam, time); else renderer.render(vitrine, cam);
  renderer.shadowMap.autoUpdate = auto;
}
