// Soldados em 3ª pessoa: bonecos de maquete modelados por código sobre o esqueleto animado, com estampa, contorno e tombo.
import * as THREE from 'three';
import { scene, camera } from './world.js';
import { PLAYER_COLORS, TEAM_COLORS, WORLD } from '../shared/map.js';
import { WEAPONS, SKINS } from '../shared/weapons.js';
import { hex, G } from './state.js';
import { A } from './assets.js';
import * as R from './rig.js';
import { novoAnim, anima } from './passada.js';
import { Peca, normaisSuaves } from './forma.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { poeCabeca } from './cabecas.js';
import { poeTronco } from './trajes.js';
import { matPintado, matContorno, matAura, TEMPO } from './skins.js';
import { preset } from './settings.js';
import { montaArma, uneArma } from './armas3d.js';
import { efeitoSoldado } from './efeitos.js';
import { iniciaTombo, passoTombo, poseTombo } from './boneco.js';
import { vesteAnime, poseAnime } from './anime.js';
import { vesteCasa, passoCasa, soltaCasa } from './casa.js';

export const COR_INIMIGO = 0xff5a4d, COR_ALIADO = 0x2f8cff;
const UP = new THREE.Vector3(0, 1, 0);

// ---------- Corpo. Zonas: 0 uniforme (estampa) | 1 colete | 2 luvas e botas | 3 cor do lado | 4 lona clara | 5 viseira | 6 capacete | 7 balaclava
const CORPO = new Map(), INTEIRO = new Map();
// alta: malha lisa, com dedos e cantos redondos, para quem está perto; a outra tem a mesma silhueta com menos triângulos
function tronco(alta, traje) {
  const k = traje + alta; if (CORPO.has(k)) return CORPO.get(k);
  const p = new Peca(0.62); poeTronco(p, traje, A.soldier.indice, alta);
  const g = mergeVertices(normaisSuaves(p.junta(true)));   // vértices iguais viram um só: a placa move bem menos pontos por soldado
  CORPO.set(k, g); return g;
}
// corpo inteiro = traje + cabeça da skin
function corpo(alta, { cab = 'capacete', traje = 'tatico' } = {}) {
  const k = cab + traje + alta; if (INTEIRO.has(k)) return INTEIRO.get(k);
  const c = new Peca(0.62); poeCabeca(c, cab, A.soldier.indice.Head, alta);
  const g = mergeGeometries([tronco(alta, traje), mergeVertices(normaisSuaves(c.junta(true)))]); g.computeBoundingSphere(); g.computeBoundingBox();
  INTEIRO.set(k, g); return g;
}

// ---------- Rótulo e marcador
function nameSprite(text, color) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), fonte = '700 30px Segoe UI, sans-serif';
  g.font = fonte; const L = Math.max(64, Math.ceil(g.measureText(text).width) + 22); c.width = L; c.height = 64;   // a placa tem a largura do nome: nada sai cortado
  g.font = fonte; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.lineWidth = 7; g.strokeStyle = 'rgba(20,30,45,.7)'; g.strokeText(text, L / 2, 32);
  g.fillStyle = hex(color); g.fillText(text, L / 2, 32);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, fog: false }));
  s.scale.set(0.425 * L / 64, 0.425, 1); s.position.y = 2.22;
  return s;
}
let markerMat = null;
function markerSprite() {
  if (!markerMat) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d');
    g.fillStyle = '#ff5a4d'; g.strokeStyle = '#fff'; g.lineWidth = 5; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(32, 8); g.lineTo(54, 32); g.lineTo(32, 56); g.lineTo(10, 32); g.closePath(); g.fill(); g.stroke();
    markerMat = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, transparent: true, toneMapped: false, fog: false });
  }
  const s = new THREE.Sprite(markerMat);
  s.scale.set(0.45, 0.45, 1); s.position.y = 2.35; s.renderOrder = 999; s.visible = false;
  return s;
}
const PELES = [0xe2b08a, 0xc68b62, 0x9a6440, 0x6e4529, 0xf0c9a6];
function roupa(skin, lado, vitrine) {
  const escuro = new THREE.Color(skin.joints).lerp(new THREE.Color(0x7d8896), 0.22), casco = new THREE.Color(skin.joints).lerp(new THREE.Color(skin.main), 0.35);
  // zona 7 (rosto e pescoço): pele, com tom variado por skin; antes era uma balaclava cinza e o boneco ficava sem rosto
  const pele = skin.pele ?? PELES[[...skin.id].reduce((a, c) => a + c.charCodeAt(0), 0) % PELES.length];
  const paleta = [[escuro, 0.75], [0x3d4653, 0.8], [lado, 0.55, 0, vitrine ? 0 : 0.2], [0xd8c49c, 0.85], [0x6fc3df, 0.12, 0.2, 0.15], [casco, 0.5], [pele, 0.62]];
  for (const z in skin.tom) paleta[z - 1][0] = skin.tom[z];   // cores próprias da skin por zona
  return matPintado(skin, paleta, { aspereza: 0.78, ruido: 9, aro: lado, aroForca: vitrine ? 0 : 0.85 });
}
// boneco sem esqueleto, para o retrato
export function bonecoParado(sk) {
  const skin = SKINS[sk] || SKINS[0];
  return new THREE.Mesh(corpo(true, skin), roupa(skin, skin.cols[2] ?? skin.cols[1] ?? 0xffb52e, true));
}
const COR_ZUMBI = 0x6dff3a, AURA_ZUMBI = [0xe2ff8a, 0x2fd94f];
// ally: true = aliado (azul), false = inimigo (coral), null = vitrine do menu (sem contorno nem nome)
export function makeSoldier(name, colorIdx, team, ally, sk = 0, cm = 0) {
  const skin = SKINS[sk] || SKINS[0], vitrine = ally === null;
  const zumbi = !vitrine && G.mode === 'inf' && team === 2;   // Infectado: zumbi brilha verde, com aura de gosma, qualquer que seja a skin
  const lado = vitrine ? skin.cols[2] ?? skin.cols[1] ?? 0xffb52e : zumbi ? COR_ZUMBI : ally ? COR_ALIADO : COR_INIMIGO;
  const mat = roupa(skin, lado, vitrine);
  const auraCor = zumbi ? AURA_ZUMBI : skin.aura, comAura = auraCor && preset().particles > 0.5 && !skin.anime && !skin.casa;   // no Baixo não há aura
  const rig = R.createRig(A.soldier, corpo(vitrine, skin), [mat, ...(vitrine ? [] : [matContorno(lado)]), ...(comAura ? [matAura(auraCor, zumbi ? 'gosma' : skin.estiloAura)] : [])]);
  corpo(!vitrine, skin);   // a outra versão já fica pronta: aproximar-se de alguém não engasga
  const aura = comAura ? rig.meshes.at(-1) : null, contorno = vitrine ? null : rig.meshes[1]; if (aura) aura.renderOrder = 4;
  rig.meshes[0].castShadow = rig.meshes[0].receiveShadow = true;
  // proporção de personagem: cabeça um pouco maior e luvas menos quadradas (o esqueleto não anima escala)
  if (!skin.anime && !skin.casa) { rig.bones.Head?.scale.setScalar(1.12); for (const s of ['hand_l', 'hand_r']) rig.bones[s]?.scale.setScalar(0.88); }
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body); body.add(rig.root);
  const label = nameSprite(name || '', team ? (ally ? 0x9cc9ff : TEAM_COLORS[team]) : PLAYER_COLORS[colorIdx] ?? 0xffffff); label.visible = !!ally; root.add(label);
  const marker = markerSprite(); root.add(marker);
  scene.add(root);
  const m = { kind: 'rig', aura, contorno, alta: vitrine, root, body, rig, mat, label, marker, gunId: -1, gun: null, at: [0, 0, 0], faca: 0, facaCm: 0, saque: 1, camo: cm, skin: sk, ally, deadT: 0, far: Math.random() * 0.05, an: novoAnim(), flash: 0, vel: { x: 0, y: 0, z: 0 } };
  if (skin.anime) vesteAnime(m, skin.anime, lado);   // personagem anime por cima do mesmo esqueleto
  if (skin.casa) vesteCasa(m, skin, lado);
  return m;
}
export function setGun(m, w) {
  if (m.gunId === w) return;
  if (m.gunId >= 0) { m.an.troca = 1; m.an.recT = m.an.recDur = 0; }   // saque: a arma nova sobe do quadril
  soltaArma(m);
  const g = montaArma(WEAPONS[w]?.id || 'fuzil', WEAPONS[w]?.id === 'faca' ? m.facaCm : m.camo, WEAPONS[w]?.slot === 0 ? m.at : null, m.faca, !m.alta);
  if (!g.userData.posa) uneArma(g, w + '_' + (WEAPONS[w]?.slot === 0 ? m.at : ''));
  if (g.userData.posa) { g.userData.inclina = [-0.55, -0.35, -0.5, -0.45][g.userData.faca]; g.scale.setScalar(1.3); g.userData.posa(1); m.saque = m.gunId >= 0 ? 0 : 1; }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  R.attachGun(m.rig, g);
  m.gun = { g: m.rig.gun, tip: m.rig.gun.userData.muzzle, modelo: g };
  m.gunId = w;
}
// poses de vitrine e pódio: 'vence' (arma erguida e punho no ar), 'relaxa' (arma baixa, atravessada) ou null
export function poseia(m, qual) { m.pose = qual; m.an.pose = qual; }
// modelo e pintura da faca
export function setKnife(m, f, fm) {
  f |= 0; fm |= 0; if (f === m.faca && fm === m.facaCm) return;
  m.faca = f; m.facaCm = fm;
  if (WEAPONS[m.gunId]?.id === 'faca') { const w = m.gunId; m.gunId = -1; setGun(m, w); }
}
// giro de exibição na vitrine e no pódio: k de 0 a 1
export function exibeFaca(m, k) { m.saque = 1; m.gun?.modelo.userData.posa?.(k >= 1 ? 1 : k, 'mostra'); }
// acessórios da primária [mira, cano, pente]; usado também pela vitrine do menu
export function setAttachments(m, a) {
  const n = [0, 1, 2].map(i => a?.[i] | 0);
  if (n.every((v, i) => v === m.at[i])) return;
  m.at = n;
  if (m.gunId >= 0) { const w = m.gunId; m.gunId = -1; setGun(m, w); }
}
export function removeSoldier(m) {
  soltaArma(m); scene.remove(m.root);
  m.label.material.map.dispose(); m.label.material.dispose(); m.mat.dispose(); m.rig.meshes[0].skeleton.dispose();
  soltaCasa(m); m.animeId = null; if (m.anime) { for (const x of m.anime.malhas) x.material.dispose(); m.anime.malhas[0].skeleton.dispose(); m.anime = null; }   // a malha e as texturas ficam (são do modelo)
}
// reação ao tiro: o tronco cede na direção da bala e o corpo pisca claro
export function atinge(m, dir, forte = 1) { m.an.dor = Math.min(1.4, m.an.dor * 0.5 + forte); m.an.dorDir = dir; m.flash = 1; }
// gestos: coice do tiro, recarga (segundos) e golpe
export const atira = m => { m.an.coice = Math.min(1.5, m.an.coice + 1); };
export const recarrega = (m, dur) => { m.an.recT = m.an.recDur = dur; };
// arremesso de granada: de = instante da animação (0 = arma o braço; 0,36 = já está soltando)
export const arremessa = (m, de = 0, k = 0) => { const a = m.an; if (!(a.joga >= 0) || a.joga < de) { if (de > 0 && a.joga >= 0) return; a.joga = de; a.jogaK = k; } };
export const golpeia = m => { m.an.golpe = 1; };
// guarda de onde veio o tiro que eliminou, para o tombo
export function preparaTombo(m, dir, forca, cabeca) { m.golpe = { dir, forca, cabeca, t: performance.now() }; }

// ---------- Arma largada no tombo
const largadas = [];
function soltaArma(m) { const i = largadas.findIndex(l => l.m === m); if (i >= 0) { scene.remove(largadas[i].o); largadas.splice(i, 1); } }
function largaArma(m, dir) {
  if (!m.gun) return;
  const o = m.gun.modelo, mw = o.matrixWorld.clone(), r = k => (Math.random() - 0.5) * k;
  m.gun.g.visible = false; scene.add(o); mw.decompose(o.position, o.quaternion, o.scale);
  largadas.push({ m, o, v: new THREE.Vector3(dir[0] * 1.6 + r(2), 2.4, dir[2] * 1.6 + r(2)), w: new THREE.Vector3(r(8), r(6), r(10)), chao: m.root.position.y + 0.035 });
}
const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _r = new THREE.Vector3(), _f = new THREE.Vector3();
function andaArma(l, dt) {
  l.v.y -= 20 * dt; l.o.position.addScaledVector(l.v, dt);
  l.o.quaternion.premultiply(_q.setFromEuler(_e.set(l.w.x * dt, l.w.y * dt, l.w.z * dt, 'XYZ'))).normalize();
  if (l.o.position.y < l.chao) {   // assenta deitada de lado
    l.o.position.y = l.chao; l.v.set(l.v.x * 0.5, l.v.y < -1.5 ? -l.v.y * 0.25 : 0, l.v.z * 0.5); l.w.multiplyScalar(0.5);
    _v.set(0, 0, -1).applyQuaternion(l.o.quaternion); l.o.quaternion.slerp(_q.setFromEuler(_e.set(0, Math.atan2(-_v.x, -_v.z), Math.PI / 2, 'YXZ')), Math.min(1, dt * 14));
  }
}

// ---------- Animação
// altura do piso sob um ponto
export function chaoEm(x, y, z) {
  let h = 0;
  for (const b of WORLD.boxes) if (b[4] > h && b[4] <= y + 0.12 && x > b[0] && x < b[3] && z > b[2] && z < b[5]) h = b[4];
  return h;
}
const _fr = new THREE.Frustum(), _pm = new THREE.Matrix4(), _esf = new THREE.Sphere(new THREE.Vector3(), 1.4);
// st: {x,y,z,yaw,pitch,ps,lean,alive}, speed em m/s
export function animateSoldier(m, st, speed, dt) {
  const rig = m.rig, u = m.mat.userData.u;
  TEMPO.value = performance.now() / 1000 % 1000;   // no menu ninguém mais move o relógio das estampas
  m.flash = Math.max(0, m.flash - dt * 11); u.clarao.value = Math.max(m.flash * 0.75, m.protegido ? 0.16 + 0.14 * Math.sin(performance.now() * 0.012) : 0);   // protegido ao renascer: pulsa claro, sem mexer no contorno
  if (!st.alive) return cai(m, st, dt);
  if (m.deadT > 0) {   // renasceu: devolve a arma e a pose
    m.deadT = 0; m.tombo = m.golpe = m.prevPos = null; m.an = novoAnim(); m.an.pose = m.pose; R.limpaPose(rig); soltaArma(m);
    const w = m.gunId; m.gunId = -1; if (w >= 0) setGun(m, w);
    m.label.visible = !!m.ally; if (m.contorno) m.contorno.visible = true; u.aroForca.value = m.ally === null ? 0 : 0.85;
  }
  // câmera dentro ou colada no boneco (alguém atravessou você): o contorno é uma casca virada para dentro e,
  // visto por dentro, pinta a tela inteira de preto. Perto some o contorno; dentro, o boneco todo.
  const cx = camera.position.x - st.x, cz = camera.position.z - st.z, cy = camera.position.y - st.y, dh = Math.hypot(cx, cz), noCorpo = cy > -0.3 && cy < 2.1 && m.ally !== null;
  const dentro = noCorpo && dh < 0.42, colado = noCorpo && dh < 0.85;
  m.root.visible = !dentro;
  if (m.contorno) m.contorno.visible = !colado;
  if (m.aura && colado) m.aura.visible = false;
  // fora da tela ou distante: a pose é refeita com menos frequência; a posição anda em todo quadro
  m.far += dt;
  _fr.setFromProjectionMatrix(_pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  _esf.center.set(st.x, st.y + 0.9, st.z);
  const d = _esf.center.distanceTo(camera.position);
  if (m.prevPos && m.far < (!_fr.intersectsSphere(_esf) ? 0.1 : d > 45 ? 0.03 : 0)) { m.root.position.set(st.x, st.y, st.z); return; }
  const perto = d < 14 || m.ally === null; if (m.gun && m.gun.sombra !== perto) { m.gun.sombra = perto; m.gun.modelo.traverse(o => { if (o.isMesh) o.castShadow = perto; }); }   // de longe, a sombra do corpo basta
  const alta = d < (m.alta ? 13 : 11) || m.ally === null; if (alta !== m.alta) { m.alta = alta; const g = corpo(alta, SKINS[m.skin]); for (const x of rig.meshes) if (x !== m.aura || m.ally === null) x.geometry = g; }   // de longe, corpo com menos triângulos
  if (m.aura) m.aura.visible = (d < 18 && !colado) || m.ally === null;
  const step = m.far, prev = m.prevPos || st; m.far = 0;
  if (step > 0) { m.vel.x = (st.x - prev.x) / step; m.vel.y = (st.y - prev.y) / step; m.vel.z = (st.z - prev.z) / step; if (Math.hypot(m.vel.x, m.vel.z) > 14) m.vel.x = m.vel.y = m.vel.z = 0; }
  m.prevPos = { x: st.x, y: st.y, z: st.z };
  if (m.saque < 1) { m.saque = Math.min(1, m.saque + step / 0.8); if (m.an.golpe > 0) m.saque = 1; m.gun?.modelo.userData.posa?.(m.saque, 'saca'); }
  anima(m.an, rig, m.root, m.body, A.soldier, st, step, m.ally === null ? () => st.y : chaoEm);   // na vitrine o piso é o pedestal, não o mapa
  if (m.anime) poseAnime(m);
  if (m.casa) passoCasa(m);
  efeitoSoldado(m, step);
}
function cai(m, st, dt) {
  const u = m.mat.userData.u;
  if (m.deadT === 0) {
    const g = m.golpe && performance.now() - m.golpe.t < 1500 ? m.golpe : { dir: [Math.sin(st.yaw), 0, Math.cos(st.yaw)], forca: 2.6 };
    if (!m.prevPos) { m.root.position.set(st.x, st.y, st.z); m.root.rotation.y = st.yaw + Math.PI; }
    m.label.visible = false; if (m.contorno) m.contorno.visible = false; if (m.aura) m.aura.visible = false; u.aroForca.value = 0.001;
    m.tombo = iniciaTombo(m.rig, m.vel, g.dir, g.forca, g.cabeca); largaArma(m, g.dir);
  }
  m.deadT += dt; if (m.casa) passoCasa(m);
  m.root.visible = m.deadT < 3.4;
  for (const l of largadas) if (l.m === m) { andaArma(l, dt); l.o.visible = m.root.visible; }
  if (!m.root.visible) return;
  const some = m.deadT > 2.8;
  if (some) m.tombo.p.forEach(p => { p.y -= dt * 0.75; });   // afunda no chão e some
  else passoTombo(m.tombo, dt);
  if (some || !m.tombo.feito) { poseTombo(m.tombo); m.tombo.feito = m.tombo.parado; if (m.anime) poseAnime(m); }
}
