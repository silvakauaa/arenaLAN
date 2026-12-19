// Soldados em 3ª pessoa: bonecos de maquete modelados por código sobre o esqueleto animado, com estampa, contorno e tombo.
import * as THREE from 'three';
import { scene, camera } from './world.js';
import { PLAYER_COLORS, TEAM_COLORS } from '../shared/map.js';
import { WEAPONS, SKINS } from '../shared/weapons.js';
import { hex, damp } from './state.js';
import { A } from './assets.js';
import * as R from './rig.js';
import { Peca, caixa, torno, tubo, osso, esfera, normaisSuaves } from './forma.js';
import { matPintado, matContorno } from './skins.js';
import { montaArma } from './armas3d.js';
import { iniciaTombo, passoTombo, poseTombo } from './boneco.js';

export const COR_INIMIGO = 0xff5a4d, COR_ALIADO = 0x2f8cff;
const UP = new THREE.Vector3(0, 1, 0);

// ---------- Corpo. Zonas: 0 uniforme (estampa) | 1 colete | 2 luvas e botas | 3 cor do lado | 4 lona clara | 5 viseira | 6 capacete | 7 balaclava
let CORPO = null;
function corpo() {
  if (CORPO) return CORPO;
  const o = A.soldier.indice, p = new Peca(0.62), B = n => o[n], mix = (a, b, k) => [[B(a), k], [B(b), 1 - k]];
  // tronco contínuo: cintura, peito, ombros
  p.add(tubo([
    { c: [0, 0.845, -0.005], rx: 0.115, rz: 0.1, b: [[B('pelvis'), 1]] }, { c: [0, 0.9, -0.01], rx: 0.17, rz: 0.125, ex: 2.6, b: [[B('pelvis'), 1]] },
    { c: [0, 1.0, -0.012], rx: 0.168, rz: 0.12, ex: 2.6, b: [[B('pelvis'), 1]] }, { c: [0, 1.1, -0.008], rx: 0.158, rz: 0.115, ex: 2.4, b: mix('spine_01', 'spine_02', 0.6) },
    { c: [0, 1.24, -0.004], rx: 0.178, rz: 0.125, ex: 2.6, b: mix('spine_02', 'spine_03', 0.4) }, { c: [0, 1.38, -0.012], rx: 0.195, rz: 0.128, ex: 2.8, b: [[B('spine_03'), 1]] },
    { c: [0, 1.455, -0.02], rx: 0.16, rz: 0.1, ex: 2.4, b: [[B('spine_03'), 1]] }, { c: [0, 1.495, -0.014], rx: 0.075, rz: 0.075, b: [[B('neck_01'), 1]] }], 14), 0);
  p.add(osso([0, 1.47, -0.01], [0, 1.56, 0.005], 0.062, 0.06, 10), 7, [0, 0, 0], null, B('neck_01'));
  // colete com placas, bolsos e alças
  const S3 = B('spine_03');
  // lenço no pescoço, na cor do lado: de perto quebra o preto, de longe ajuda a achar a cabeça
  p.add(tubo([{ c: [0, 1.462, -0.012], rx: 0.1, rz: 0.098 }, { c: [0, 1.492, -0.008], rx: 0.108, rz: 0.104 }, { c: [0, 1.53, 0.0], rx: 0.09, rz: 0.09 }, { c: [0, 1.552, 0.004], rx: 0.07, rz: 0.072 }].map(a => ({ ...a, b: [[B('neck_01'), 1]] })), 12), 3);
  p.add(caixa(0.36, 0.31, 0.275, 0.04, [1.06, 0.97]), 1, [0, 1.265, -0.008], null, S3);
  p.add(caixa(0.25, 0.17, 0.03, 0.012), 1, [0, 1.325, 0.137], [-0.06, 0, 0], S3);
  p.add(caixa(0.06, 0.04, 0.012, 0.005), 3, [0.062, 1.365, 0.156], [-0.06, 0, 0], S3);
  for (let i = -1; i <= 1; i++) { p.add(caixa(0.078, 0.095, 0.05, 0.013), 4, [i * 0.092, 1.185, 0.146], [0.03, 0, 0], S3); p.add(caixa(0.08, 0.03, 0.054, 0.009), 2, [i * 0.092, 1.228, 0.147], [0.03, 0, 0], S3); }
  p.par(() => caixa(0.062, 0.05, 0.29, 0.02), 1, [0.112, 1.44, -0.008], [0, 0, 0.12], S3);
  p.add(caixa(0.345, 0.055, 0.26, 0.02), 2, [0, 0.985, -0.01], null, B('pelvis')); p.add(caixa(0.055, 0.045, 0.02, 0.008), 4, [0, 0.985, 0.122], null, B('pelvis'));
  p.add(caixa(0.08, 0.085, 0.06, 0.016), 4, [-0.168, 0.965, 0.01], null, B('pelvis')); p.add(caixa(0.07, 0.085, 0.07, 0.016), 4, [0.165, 0.965, -0.03], null, B('pelvis'));
  // mochila com a estampa (é o que se vê de costas) e rolo em cima
  p.add(caixa(0.285, 0.31, 0.125, 0.036, [0.92, 0.9]), 0, [0, 1.275, -0.21], null, S3);
  p.add(caixa(0.2, 0.12, 0.045, 0.016), 1, [0, 1.2, -0.282], null, S3); p.add(caixa(0.2, 0.035, 0.012, 0.005), 3, [0, 1.36, -0.272], [0.08, 0, 0], S3);
  p.add(osso([-0.125, 1.465, -0.195], [0.125, 1.465, -0.195], 0.05, 0.05, 10), 4, [0, 0, 0], null, S3);
  p.par(() => caixa(0.022, 0.1, 0.1, 0.006), 2, [0.09, 1.465, -0.195], null, S3);
  for (const s of [1, -1]) {
    // braço: manga contínua do ombro ao punho
    const l = s > 0 ? '_l' : '_r', U = B('upperarm' + l), L = B('lowerarm' + l), h = B('hand' + l);
    const an = (x, r, b) => ({ c: [s * x, 1.441, -0.066], rx: r, rz: r, u: [0, 1, 0], w: [0, 0, 1], b });
    p.add(tubo([an(0.135, 0.07, [[U, 0.3], [S3, 0.7]]), an(0.2, 0.082, [[U, 1]]), an(0.3, 0.073, [[U, 1]]), an(0.41, 0.06, [[U, 1]]), an(0.466, 0.058, [[U, 0.5], [L, 0.5]]),
      an(0.53, 0.06, [[L, 1]]), an(0.63, 0.055, [[L, 1]]), an(0.69, 0.05, [[L, 1]]), an(0.7, 0.04, [[L, 1]])], 10), 0);
    p.add(caixa(0.12, 0.062, 0.17, 0.024, [0.8, 0.85]), 3, [s * 0.232, 1.505, -0.066], [0, 0, -s * 0.16], U);   // ombreira na cor do lado
    p.add(caixa(0.085, 0.05, 0.1, 0.02), 2, [s * 0.475, 1.44, -0.112], null, L);
    p.add(tubo([an(0.675, 0.055, [[L, 1]]), an(0.69, 0.058, [[L, 1]]), an(0.735, 0.05, [[L, 0.5], [h, 0.5]]), an(0.75, 0.042, [[h, 1]])], 10), 2);
    p.add(caixa(0.1, 0.048, 0.092, 0.018), 2, [s * 0.795, 1.438, -0.062], null, h); p.add(caixa(0.05, 0.02, 0.08, 0.008), 1, [s * 0.8, 1.462, -0.062], null, h);
    p.add(caixa(0.052, 0.036, 0.088, 0.014), 2, [s * 0.858, 1.424, -0.06], [0, 0, -s * 0.6], h); p.add(caixa(0.036, 0.05, 0.084, 0.013), 2, [s * 0.872, 1.388, -0.06], [0, 0, s * 0.15], h);
    p.add(osso([s * 0.77, 1.432, -0.02], [s * 0.826, 1.412, 0.008], 0.019, 0.016, 7), 2, [0, 0, 0], null, h);
    // perna, joelheira, bolso e bota
    const T = B('thigh' + l), C = B('calf' + l), F = B('foot' + l), P = B('pelvis'), x = s * 0.092;
    const pe = (y, r, r2, z, b) => ({ c: [x, y, z], rx: r, rz: r2, b });
    p.add(tubo([pe(0.94, 0.078, 0.098, 0, [[P, 0.5], [T, 0.5]]), pe(0.86, 0.09, 0.104, 0.002, [[T, 0.85], [P, 0.15]]), pe(0.74, 0.086, 0.096, 0.002, [[T, 1]]), pe(0.6, 0.072, 0.08, 0.002, [[T, 1]]),
      pe(0.532, 0.068, 0.074, 0, [[T, 0.5], [C, 0.5]]), pe(0.46, 0.067, 0.074, -0.006, [[C, 1]]), pe(0.36, 0.07, 0.078, -0.014, [[C, 1]]), pe(0.25, 0.062, 0.066, -0.022, [[C, 1]]), pe(0.22, 0.05, 0.05, -0.026, [[C, 1]])], 10), 0);
    p.add(caixa(0.105, 0.115, 0.05, 0.02, [0.9, 0.8]), 1, [x, 0.53, 0.062], [0.06, 0, 0], C);
    p.add(caixa(0.06, 0.13, 0.1, 0.018), s > 0 ? 4 : 1, [s * 0.186, 0.76, 0], [0, 0, s * 0.06], T);
    p.add(tubo([pe(0.285, 0.066, 0.07, -0.02, [[C, 1]]), pe(0.265, 0.071, 0.076, -0.02, [[C, 1]]), pe(0.16, 0.06, 0.068, -0.028, [[C, 1]]), pe(0.09, 0.058, 0.07, -0.03, [[F, 1]]), pe(0.05, 0.056, 0.07, -0.03, [[F, 1]])], 10), 2);
    p.add(caixa(0.108, 0.085, 0.25, 0.03, [0.82, 0.8]), 2, [x, 0.052, 0.038], null, F); p.add(caixa(0.114, 0.026, 0.262, 0.01), 1, [x, 0.014, 0.038], null, F);
  }
  // cabeça: balaclava, capacete largo, viseira, abafadores
  const H = B('Head');
  p.add(esfera(0.112, 0.94, 1.12, 1.04, 14, 10), 7, [0, 1.67, 0.018], null, H);
  p.add(torno([[0, 0.142], [0.06, 0.135], [0.108, 0.104], [0.136, 0.052], [0.143, 0.0], [0.146, -0.02], [0.134, -0.028], [0.12, -0.02]], 18).scale(1, 1, 1.13), 6, [0, 1.718, 0.006], null, H);
  p.add(caixa(0.2, 0.022, 0.085, 0.01), 6, [0, 1.706, 0.162], [0.16, 0, 0], H);
  p.add(caixa(0.05, 0.028, 0.25, 0.01), 3, [0, 1.853, -0.002], null, H);
  p.add(caixa(0.056, 0.05, 0.02, 0.007), 1, [0, 1.775, 0.153], [-0.5, 0, 0], H);
  p.add(caixa(0.198, 0.068, 0.05, 0.02), 2, [0, 1.668, 0.112], null, H); p.add(caixa(0.176, 0.047, 0.05, 0.016), 5, [0, 1.669, 0.119], null, H);
  p.add(caixa(0.1, 0.052, 0.04, 0.016, [1.1, 1]), 1, [0, 1.602, 0.108], [0.15, 0, 0], H);
  p.par(() => caixa(0.042, 0.085, 0.08, 0.016), 2, [0.122, 1.652, 0.008], null, H); p.par(() => caixa(0.014, 0.05, 0.048, 0.006), 4, [0.146, 1.652, 0.008], null, H);
  return (CORPO = normaisSuaves(p.junta(true)));
}

// ---------- Rótulo e marcador
function nameSprite(text, color) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  g.font = '700 30px Segoe UI, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.lineWidth = 7; g.strokeStyle = 'rgba(20,30,45,.7)'; g.strokeText(text, 128, 32);
  g.fillStyle = hex(color); g.fillText(text, 128, 32);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, fog: false }));
  s.scale.set(1.7, 0.425, 1); s.position.y = 2.22;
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
// ally: true = aliado (azul), false = inimigo (coral), null = vitrine do menu (sem contorno nem nome)
export function makeSoldier(name, colorIdx, team, ally, sk = 0, cm = 0) {
  const skin = SKINS[sk] || SKINS[0], vitrine = ally === null;
  const lado = vitrine ? skin.cols[2] ?? skin.cols[1] ?? 0xffb52e : ally ? COR_ALIADO : COR_INIMIGO;
  const escuro = new THREE.Color(skin.joints).lerp(new THREE.Color(0x7d8896), 0.22), casco = new THREE.Color(skin.joints).lerp(new THREE.Color(skin.main), 0.35);
  const mat = matPintado(skin, [[escuro, 0.75], [0x3d4653, 0.8], [lado, 0.55, 0, vitrine ? 0 : 0.35], [0xd8c49c, 0.85], [0x6fc3df, 0.12, 0.2, 0.15], [casco, 0.5], [0x55606c, 0.85]],
    { aspereza: 0.78, aro: lado, aroForca: vitrine ? 0 : 0.85 });
  const rig = R.createRig(A.soldier, corpo(), vitrine ? [mat] : [mat, matContorno(lado)]);
  rig.meshes[0].castShadow = rig.meshes[0].receiveShadow = true;
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body); body.add(rig.root);
  const label = nameSprite(name || '', team ? (ally ? 0x9cc9ff : TEAM_COLORS[team]) : PLAYER_COLORS[colorIdx] ?? 0xffffff); label.visible = !!ally; root.add(label);
  const marker = markerSprite(); root.add(marker);
  scene.add(root);
  return { kind: 'rig', root, body, rig, mat, label, marker, gunId: -1, gun: null, at: [0, 0, 0], camo: cm, skin: sk, ally, deadT: 0, ps: 0, lean: 0, speed: 0, far: Math.random() * 0.05,
           dor: 0, dorDir: [0, 0, 0], flash: 0, vel: { x: 0, y: 0, z: 0 } };
}
export function setGun(m, w) {
  if (m.gunId === w) return;
  soltaArma(m);
  const g = montaArma(WEAPONS[w]?.id || 'fuzil', m.camo, WEAPONS[w]?.slot === 0 ? m.at : null);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  R.attachGun(m.rig, g);
  m.gun = { g: m.rig.gun, tip: m.rig.gun.userData.muzzle, modelo: g };
  m.gunId = w;
}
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
}
// reação ao tiro: o tronco cede na direção da bala e o corpo pisca claro
export function atinge(m, dir, forte = 1) { m.dor = Math.min(1.6, m.dor * 0.5 + forte); m.dorDir = dir; m.flash = 1; }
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
const REF = { Walk_Loop: 1.5, Jog_Fwd_Loop: 4.2, Sprint_Loop: 7.5, Crouch_Fwd_Loop: 1.6 };
const _fr = new THREE.Frustum(), _pm = new THREE.Matrix4(), _esf = new THREE.Sphere(new THREE.Vector3(), 1.4);
// st: {x,y,z,yaw,pitch,ps,lean,alive}, speed em m/s
export function animateSoldier(m, st, speed, dt) {
  const rig = m.rig, u = m.mat.userData.u;
  m.flash = Math.max(0, m.flash - dt * 11); u.clarao.value = m.flash * 0.75;
  if (!st.alive) return cai(m, st, dt);
  if (m.deadT > 0) {   // renasceu: devolve a arma e a pose
    m.deadT = 0; m.tombo = m.golpe = m.prevPos = null; soltaArma(m);
    const w = m.gunId; m.gunId = -1; if (w >= 0) setGun(m, w);
    m.label.visible = !!m.ally; if (rig.meshes[1]) rig.meshes[1].visible = true; u.aroForca.value = m.ally === null ? 0 : 0.85;
  }
  m.root.visible = true;
  m.root.position.set(st.x, st.y, st.z);
  m.root.rotation.y = st.yaw + Math.PI;           // o rig olha para +Z; o jogo usa -Z como frente
  m.ps = damp(m.ps, st.ps, 10, dt);
  m.lean = damp(m.lean, st.lean || 0, 10, dt);
  m.speed = damp(m.speed, speed, 10, dt);
  m.dor = damp(m.dor, 0, 9, dt);
  // fora da tela ou distante: atualiza a pose com menos frequência
  m.far += dt;
  _fr.setFromProjectionMatrix(_pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  _esf.center.set(st.x, st.y + 0.9, st.z);
  const d = _esf.center.distanceTo(camera.position);
  if (m.prevPos && m.far < (!_fr.intersectsSphere(_esf) ? 0.12 : d > 45 ? 0.05 : d > 25 ? 0.022 : 0)) return;
  const step = m.far; m.far = 0;
  // direção do movimento em relação ao olhar (strafe: quadril vira, tronco continua mirando)
  const prev = m.prevPos || st, mvx = st.x - prev.x, mvz = st.z - prev.z;
  if (step > 0) { m.vel.x = mvx / step; m.vel.y = (st.y - prev.y) / step; m.vel.z = mvz / step; if (Math.hypot(m.vel.x, m.vel.z) > 14) m.vel.x = m.vel.y = m.vel.z = 0; }
  m.prevPos = { x: st.x, y: st.y, z: st.z };
  let rel = 0, back = false;
  if (m.speed > 0.6 && Math.hypot(mvx, mvz) > 1e-4) {
    const v = Math.atan2(-mvx, -mvz) - st.yaw; rel = Math.atan2(Math.sin(v), Math.cos(v));
    if (Math.abs(rel) > Math.PI * 0.6) { back = true; rel += rel > 0 ? -Math.PI : Math.PI; }
    rel = Math.max(-1.1, Math.min(1.1, rel));
  }
  m.hip = damp(m.hip || 0, rel, 8, step);
  const crouch = m.ps > 0.5, sp = m.speed, ar = Math.abs(m.vel.y) > 2.6;
  const clip = ar ? 'Jump_Loop' : m.ps > 1.5 ? 'Crouch_Idle_Loop' : crouch ? (sp > 0.5 ? 'Crouch_Fwd_Loop' : 'Crouch_Idle_Loop') : sp < 0.5 ? 'Idle_Loop' : sp < 3 ? 'Walk_Loop' : sp < 6.4 ? 'Jog_Fwd_Loop' : 'Sprint_Loop';
  R.blend(rig, { [clip]: 1 }, step, 12);
  if (REF[clip]) rig.lower[clip].timeScale = (back ? -1 : 1) * Math.max(0.6, Math.min(1.9, sp / REF[clip]));
  rig.mixer.update(step);
  const pr = Math.max(0, Math.min(1, m.ps - 1));   // deitado: corpo inteiro tomba para a frente
  m.body.rotation.x = pr * 1.35; m.body.position.set(0, pr * 0.1, -pr * 0.9);
  m.root.updateMatrixWorld(true);
  R.wq(rig.root, _q); _r.set(-1, 0, 0).applyQuaternion(_q); _f.set(0, 0, 1).applyQuaternion(_q);
  if (Math.abs(m.hip) > 0.01) { R.rotateBoneWorld(rig.bones.pelvis, UP, m.hip); R.rotateBoneWorld(rig.bones.spine_01, UP, -m.hip); }
  const pitch = Math.max(-1.1, Math.min(1.1, st.pitch || 0));
  R.rotateBoneWorld(rig.bones.spine_02, _r, -pitch * 0.5 - (crouch || ar ? 0 : Math.min(1, sp / 8) * 0.1));
  R.rotateBoneWorld(rig.bones.spine_03, _r, -pitch * 0.5);
  if (Math.abs(m.lean) > 0.01) R.rotateBoneWorld(rig.bones.spine_02, _f, m.lean * 0.35);
  if (m.dor > 0.02 && _v.set(m.dorDir[2], 0, -m.dorDir[0]).lengthSq() > 0.01) {   // dobra no sentido do tiro
    _v.normalize(); R.rotateBoneWorld(rig.bones.spine_02, _v, m.dor * 0.3); R.rotateBoneWorld(rig.bones.neck_01, _v, m.dor * 0.25);
  }
  R.handsToGun(rig);
}
function cai(m, st, dt) {
  const u = m.mat.userData.u;
  if (m.deadT === 0) {
    const g = m.golpe && performance.now() - m.golpe.t < 1500 ? m.golpe : { dir: [Math.sin(st.yaw), 0, Math.cos(st.yaw)], forca: 2.6 };
    if (!m.prevPos) { m.root.position.set(st.x, st.y, st.z); m.root.rotation.y = st.yaw + Math.PI; }
    m.label.visible = false; if (m.rig.meshes[1]) m.rig.meshes[1].visible = false; u.aroForca.value = 0;
    m.tombo = iniciaTombo(m.rig, m.vel, g.dir, g.forca, g.cabeca); largaArma(m, g.dir);
  }
  m.deadT += dt;
  m.root.visible = m.deadT < 3.4;
  for (const l of largadas) if (l.m === m) { andaArma(l, dt); l.o.visible = m.root.visible; }
  if (!m.root.visible) return;
  const some = m.deadT > 2.8;
  if (some) m.tombo.p.forEach(p => { p.y -= dt * 0.75; });   // afunda no chão e some
  else passoTombo(m.tombo, dt);
  if (some || !m.tombo.feito) { poseTombo(m.tombo); m.tombo.feito = m.tombo.parado; }
}
