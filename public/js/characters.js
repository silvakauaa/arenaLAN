// Soldados em 3ª pessoa: modelo low-poly montado por código + animação procedural.
import * as THREE from 'three';
import { scene, registerMaterial } from './world.js';
import { PLAYER_COLORS, TEAM_COLORS } from '../shared/map.js';
import { WEAPONS } from '../shared/weapons.js';
import { hex, clamp, damp } from './state.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Para economizar draw calls, as peças de cada articulação são acumuladas e depois mescladas
// numa única malha com cor por vértice (um material só para todos os soldados).
const SHARED = registerMaterial(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.05 }));
const mat = color => ({ color: new THREE.Color(color) });
function part(parent, w, h, d, x, y, z, m) {
  (parent.userData.pending ||= []).push({ w, h, d, x, y, z, c: m.color });
}
function bake(root) {
  const groups = [];
  root.traverse(o => { if (o.userData.pending) groups.push(o); });
  for (const g of groups) {
    const geos = g.userData.pending.map(p => {
      const geo = new THREE.BoxGeometry(p.w, p.h, p.d).toNonIndexed();
      geo.translate(p.x, p.y, p.z);
      const n = geo.attributes.position.count, cols = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { cols[i * 3] = p.c.r; cols[i * 3 + 1] = p.c.g; cols[i * 3 + 2] = p.c.b; }
      geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      geo.deleteAttribute('uv');
      return geo;
    });
    const mesh = new THREE.Mesh(mergeGeometries(geos), SHARED);
    mesh.castShadow = true;
    g.add(mesh);
    delete g.userData.pending;
  }
}
function nameSprite(text, color) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  g.font = 'bold 28px Segoe UI, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 6; g.strokeStyle = 'rgba(0,0,0,.75)'; g.strokeText(text, 128, 32);
  g.fillStyle = hex(color); g.fillText(text, 128, 32);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  s.scale.set(1.8, 0.45, 1); s.position.y = 2.25;
  return s;
}
let markerTex = null;
function markerSprite() {
  if (!markerTex) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d');
    g.fillStyle = '#ff3b3b'; g.strokeStyle = '#000'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(32, 6); g.lineTo(56, 32); g.lineTo(32, 58); g.lineTo(8, 32); g.closePath(); g.fill(); g.stroke();
    markerTex = new THREE.CanvasTexture(c);
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: markerTex, depthTest: false, transparent: true }));
  s.scale.set(0.45, 0.45, 1); s.position.y = 2.35; s.renderOrder = 999; s.visible = false;
  return s;
}

// arma em 3ª pessoa (silhueta simples por tipo)
function gunModel(w) {
  const g = new THREE.Group(), dark = mat(0x22252a, 0.5, 0.5), poly = mat(0x3b3a35, 0.8);
  const id = WEAPONS[w]?.id || 'fuzil';
  const L = { fuzil: 0.75, smg: 0.5, escopeta: 0.8, dmr: 0.95, sniper: 1.1, pistola: 0.22 }[id] ?? 0.7;
  part(g, 0.06, 0.1, L * 0.55, 0, 0, -L * 0.2, dark);
  part(g, 0.035, 0.035, L * 0.45, 0, 0.02, -L * 0.62, dark);
  if (id !== 'pistola') { part(g, 0.05, 0.08, 0.22, 0, -0.01, L * 0.18, poly); part(g, 0.04, 0.12, 0.05, 0, -0.1, -L * 0.1, dark); }
  if (id === 'sniper' || id === 'dmr') part(g, 0.05, 0.05, 0.25, 0, 0.08, -L * 0.15, dark);
  const tip = new THREE.Object3D(); tip.position.set(0, 0.02, -L * 0.85); g.add(tip); bake(g);
  return { g, tip };
}

const SKIN = 0xc99a78;
function makeBoxSoldier(name, colorIdx, team, ally) {
  const tc = team ? TEAM_COLORS[team] : PLAYER_COLORS[colorIdx] ?? 0xcccccc;
  // uniforme: camuflagem por time (cinza-azulado x areia) e colete escuro
  const uni = mat(team === 2 ? 0x7a6c52 : team === 1 ? 0x56605f : 0x5d6152);
  const vest = mat(team === 2 ? 0x4f4433 : team === 1 ? 0x3a4240 : 0x3e4236);
  const accent = mat(tc, 0.7);
  const dark = mat(0x22232a, 0.7), skin = mat(SKIN, 0.75), boots = mat(0x2a2622, 0.9);

  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);              // gira inteiro (deitado/morte)
  const hips = new THREE.Group(); hips.position.y = 0.95; body.add(hips);
  const leg = side => {
    const hip = new THREE.Group(); hip.position.set(side * 0.12, 0, 0); hips.add(hip);
    part(hip, 0.17, 0.46, 0.2, 0, -0.23, 0, uni);
    const knee = new THREE.Group(); knee.position.y = -0.46; hip.add(knee);
    part(knee, 0.15, 0.44, 0.17, 0, -0.22, 0, uni);
    part(knee, 0.17, 0.08, 0.17, 0, -0.06, -0.05, dark);        // joelheira
    part(knee, 0.16, 0.1, 0.27, 0, -0.44, -0.04, boots);
    return { hip, knee };
  };
  const L = leg(-1), R = leg(1);
  const spine = new THREE.Group(); hips.add(spine);
  part(spine, 0.42, 0.55, 0.24, 0, 0.3, 0, uni);                // tronco
  part(spine, 0.46, 0.42, 0.3, 0, 0.32, 0, vest);               // colete
  part(spine, 0.12, 0.1, 0.04, -0.12, 0.38, -0.16, dark);        // bolsos
  part(spine, 0.12, 0.1, 0.04, 0.12, 0.38, -0.16, dark);
  part(spine, 0.44, 0.06, 0.32, 0, 0.12, 0, dark);               // cinto
  const head = new THREE.Group(); head.position.y = 0.62; spine.add(head);
  part(head, 0.2, 0.22, 0.22, 0, 0.12, 0, skin);
  part(head, 0.27, 0.13, 0.29, 0, 0.25, 0.01, uni);              // capacete
  part(head, 0.29, 0.03, 0.31, 0, 0.19, 0.01, uni);
  part(head, 0.2, 0.05, 0.03, 0, 0.14, -0.115, dark);           // óculos
  part(head, 0.06, 0.05, 0.03, 0.12, 0.27, 0.0, accent);         // faixa do time
  part(head, 0.06, 0.05, 0.03, -0.12, 0.27, 0.0, accent);
  // braços apontando a arma
  const arms = new THREE.Group(); arms.position.y = 0.48; spine.add(arms);
  const armR = new THREE.Group(); armR.position.set(0.25, 0, 0); arms.add(armR);
  part(armR, 0.12, 0.12, 0.32, 0, -0.06, -0.12, uni);
  part(armR, 0.1, 0.1, 0.28, -0.05, -0.1, -0.38, uni);
  part(armR, 0.1, 0.1, 0.1, -0.08, -0.1, -0.52, dark);
  const armL = new THREE.Group(); armL.position.set(-0.25, 0, 0); arms.add(armL);
  part(armL, 0.12, 0.12, 0.32, 0.03, -0.06, -0.14, uni);
  part(armL, 0.1, 0.1, 0.32, 0.12, -0.08, -0.42, uni);
  part(armL, 0.1, 0.1, 0.1, 0.18, -0.08, -0.6, dark);
  part(spine, 0.08, 0.06, 0.1, 0.26, 0.5, 0, accent);           // braçadeira
  part(spine, 0.08, 0.06, 0.1, -0.26, 0.5, 0, accent);
  const gunHolder = new THREE.Group(); gunHolder.position.set(0.06, -0.08, -0.3); arms.add(gunHolder);

  const label = nameSprite(name, tc); label.visible = !!ally; root.add(label);
  const marker = markerSprite(); root.add(marker);
  bake(root);
  scene.add(root);
  return { root, body, hips, spine, head, arms, gunHolder, L, R, label, marker, gunId: -1, gun: null,
           phase: 0, ps: 0, deadT: 0, speed: 0, lean: 0 };
}
function setBoxGun(m, w) {
  if (m.gunId === w) return;
  if (m.gun) m.gunHolder.remove(m.gun.g);
  m.gun = gunModel(w); m.gun.g.traverse(o => { o.castShadow = true; });
  m.gunHolder.add(m.gun.g); m.gunId = w;
}
export function removeSoldier(m) { m.root.parent?.remove(m.root); }

// st: {x,y,z,yaw,pitch,ps,lean,alive}, speed em m/s
function animateBoxSoldier(m, st, speed, dt) {
  m.root.position.set(st.x, st.y, st.z);
  m.root.rotation.y = st.yaw;
  m.ps = damp(m.ps, st.ps, 10, dt);
  m.lean = damp(m.lean, st.lean || 0, 10, dt);
  m.speed = damp(m.speed, speed, 8, dt);
  const crouch = clamp(m.ps, 0, 1), prone = clamp(m.ps - 1, 0, 1);
  if (!st.alive) {
    m.deadT += dt;
    const k = Math.min(1, m.deadT / 0.45);
    m.body.rotation.x = k * k * 1.45; m.body.position.y = -k * 0.1;
    m.hips.position.y = 0.95 - k * 0.65;
    m.root.visible = m.deadT < 3.2;
    return;
  }
  m.deadT = 0; m.root.visible = true;
  const run = Math.min(1, m.speed / 7);
  m.phase += dt * (2 + m.speed * 1.35) * (prone ? 0.5 : 1);
  const sw = Math.sin(m.phase) * (0.25 + run * 0.55) * Math.min(1, m.speed / 1.5);
  // pernas
  const hipBase = -crouch * 1.15, kneeBase = crouch * 1.7;
  m.L.hip.rotation.x = hipBase + sw; m.R.hip.rotation.x = hipBase - sw;
  m.L.knee.rotation.x = kneeBase + Math.max(0, -sw) * 1.1; m.R.knee.rotation.x = kneeBase + Math.max(0, sw) * 1.1;
  m.hips.position.y = 0.95 - crouch * 0.38 + Math.abs(Math.cos(m.phase)) * 0.04 * run;
  // tronco: inclina para frente correndo, mira acompanha o pitch
  m.spine.rotation.x = -run * 0.2 + crouch * 0.15;
  m.arms.rotation.x = clamp(st.pitch, -1.2, 1.2) + run * 0.25;
  m.head.rotation.x = clamp(st.pitch * 0.6, -0.6, 0.6);
  m.spine.rotation.z = -m.lean * 0.3;
  // deitado: corpo inteiro tomba para frente
  m.body.rotation.x = -prone * 1.42;
  m.body.position.y = prone * 0.12;
  m.body.position.z = prone * 0.95;   // o corpo gira pelos pés; recua para centralizar como as hitboxes
  if (prone > 0.5) { m.L.hip.rotation.x = sw * 0.3; m.R.hip.rotation.x = -sw * 0.3; m.L.knee.rotation.x = 0; m.R.knee.rotation.x = 0; m.arms.rotation.x = 1.3 + st.pitch * 0.5; }
}

// ======================================================================
// Soldado com o rig animado (manequim CC0) — usado quando os assets carregaram.
import { A } from './assets.js';
import { buildGun } from './gunskins.js';
import * as R from './rig.js';
import { GUN_SPECS } from './gunspecs.js';
import { SKINS } from '../shared/weapons.js';
import { soldierMaterial, armsMaterial } from './soldier.js';
registerMaterial(soldierMaterial);

const UP = new THREE.Vector3(0, 1, 0);
function rotateBoneWorld(bone, axisW, ang) {
  const pq = bone.parent.getWorldQuaternion(new THREE.Quaternion());
  const q = new THREE.Quaternion().setFromAxisAngle(axisW, ang);
  const wq = bone.getWorldQuaternion(new THREE.Quaternion());
  bone.quaternion.copy(pq.invert().multiply(q.multiply(wq)));
  bone.updateMatrixWorld(true);
}
function makeRigSoldier(name, colorIdx, team, ally, sk = 0, cm = 0, accent = null) {
  const skin = SKINS[sk] || SKINS[0];
  const tc = accent ?? (team ? TEAM_COLORS[team] : PLAYER_COLORS[colorIdx] ?? 0xcccccc);
  const rig = R.createRig(A.soldier, { main: skin.main, joints: skin.joints, accent: tc });
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body); body.add(rig.root);
  const label = nameSprite(name, tc); label.visible = !!ally; root.add(label);
  const marker = markerSprite(); root.add(marker);
  const death = rig.mixer.clipAction(A.soldier.clips.Death01);
  death.setLoop(THREE.LoopOnce, 1); death.clampWhenFinished = true; death.setEffectiveWeight(0);
  scene.add(root);
  return { kind: 'rig', root, body, rig, label, marker, death, gunId: -1, gun: null, camo: cm, skin: sk, deadT: 0, ps: 0, lean: 0, speed: 0, far: 0,
           vy: 0, air: 0, kick: 0, ready: 1, reload: -1, breath: Math.random() * 6 };
}
function setRigGun(m, w, cm = m.camo) {
  if (m.gunId === w && m.camo === cm) return;
  m.camo = cm;
  const id = WEAPONS[w]?.id || 'fuzil';
  const g = buildGun(id, m.camo, !!m.fp);
  if (!g) return;
  R.attachGun(m.rig, g, GUN_SPECS[id]);
  m.gun = { g: m.rig.gun, tip: m.rig.gun.userData.muzzle };
  m.gunId = w;
}
const REF = { Walk_Loop: 1.5, Jog_Fwd_Loop: 4.2, Sprint_Loop: 7.5, Crouch_Fwd_Loop: 1.6 };
function animateRigSoldier(m, st, speed, dt) {
  const rig = m.rig;
  m.root.position.set(st.x, st.y, st.z);
  m.root.rotation.y = st.yaw + Math.PI;           // o rig olha para +Z; o jogo usa -Z como frente
  m.ps = damp(m.ps, st.ps, 10, dt);
  m.lean = damp(m.lean, st.lean || 0, 10, dt);
  m.speed = damp(m.speed, speed, 8, dt);
  // morte: clipe completo uma vez
  if (!st.alive) {
    if (m.deadT === 0) {
      for (const a of [...Object.values(rig.lower), ...Object.values(rig.upper)]) a.setEffectiveWeight(0);
      m.death.reset(); m.death.setEffectiveWeight(1); m.death.play();
      if (m.gun) m.gun.g.visible = false;
    }
    m.deadT += dt;
    m.body.rotation.x = 0; m.body.position.set(0, 0, 0);
    R.updateMixer(rig, dt);
    m.root.visible = m.deadT < 3.2;
    return;
  }
  if (m.deadT > 0) { m.deadT = 0; m.death.stop(); m.death.setEffectiveWeight(0); if (m.gun) m.gun.g.visible = true; rig.lowW = {}; rig.upW = {}; }
  m.root.visible = true;
  // distante: atualiza a animação com menos frequência
  const camD = m.root.position.distanceTo(scene.userData.camPos || m.root.position);
  m.far += dt;
  if (camD > 55 && m.far < 0.1) return;
  const step = m.far; m.far = 0;
  // direção do movimento em relação ao olhar (strafe: quadril vira, tronco continua mirando)
  const prev = m.prevPos || { x: st.x, z: st.z };
  const mvx = st.x - prev.x, mvz = st.z - prev.z; m.prevPos = { x: st.x, z: st.z };
  let rel = 0, back = false;
  if (m.speed > 0.6 && Math.hypot(mvx, mvz) > 1e-4) {
    const ang = Math.atan2(-mvx, -mvz);              // yaw do movimento (mesma convenção do jogo)
    rel = ((ang - st.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    if (Math.abs(rel) > Math.PI * 0.6) { back = true; rel = ((rel + Math.PI * 2) % (Math.PI * 2)) - Math.PI; rel = rel > 0 ? rel - Math.PI : rel + Math.PI; }
    rel = Math.max(-1.1, Math.min(1.1, rel));
  }
  m.hip = damp(m.hip || 0, rel, 8, step);
  const crouch = m.ps > 0.5, prone = m.ps > 1.5;
  const sp = m.speed;
  // no ar: a altura muda rápido sem degrau (o snapshot não traz essa informação)
  const vy = (st.y - (m.prevY ?? st.y)) / Math.max(step, 1e-3); m.prevY = st.y;
  m.vy = damp(m.vy, vy, 14, step);
  m.air = Math.abs(m.vy) > 2.2 ? 0.16 : Math.max(0, m.air - step);
  let clip = crouch ? (sp > 0.5 ? 'Crouch_Fwd_Loop' : 'Crouch_Idle_Loop') : sp < 0.5 ? 'Idle_Loop' : sp < 3 ? 'Walk_Loop' : sp < 6.4 ? 'Jog_Fwd_Loop' : 'Sprint_Loop';
  if (prone) clip = 'Idle_Loop';
  else if (m.air > 0 && rig.lower.Jump_Loop) clip = 'Jump_Loop';
  R.blend(rig, 'lower', { [clip]: 1 }, step, 10);
  if (REF[clip]) rig.lower[clip].timeScale = (back ? -1 : 1) * Math.max(0.6, Math.min(1.7, sp / REF[clip]));
  R.blend(rig, 'upper', { Pistol_Aim_Neutral: 1 }, step, 10);
  R.updateMixer(rig, step);
  rig.root.updateMatrixWorld(true);
  const rq = rig.root.getWorldQuaternion(new THREE.Quaternion());
  const right = new THREE.Vector3(-1, 0, 0).applyQuaternion(rq), fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(rq);
  // quadril gira para a direção do passo; o tronco desfaz o giro para continuar mirando
  if (Math.abs(m.hip) > 0.01) { rotateBoneWorld(rig.bones.pelvis, UP, m.hip); rotateBoneWorld(rig.bones.spine_01, UP, -m.hip); }
  // mira para cima/baixo e inclinação pelo tronco
  // arma baixa quando anda sem mirar; sobe ao mirar ou atirar. Respiração parado e tranco do tiro.
  m.ready = damp(m.ready, st.aim || st.firing ? 1 : sp > 6.4 ? -0.35 : 0.35, 9, step);
  m.kick = damp(m.kick, 0, 16, step); m.breath += step;
  const breathe = Math.sin(m.breath * 1.7) * 0.018 * Math.max(0, 1 - sp / 3);
  const pr = Math.max(0, Math.min(1, m.ps - 1));   // 0 de pé/agachado, 1 deitado
  const aim = Math.max(-1.1, Math.min(1.1, (st.pitch || 0) + breathe + m.kick * 0.09));
  m.run = damp(m.run || 0, clip === 'Sprint_Loop' ? 1 : 0, 8, step);   // a corrida dobra demais o tronco: endireita para a cabeça ficar na área de acerto
  const pitch = aim * (1 - pr) - 0.45 * pr + m.run * 0.5;        // deitado, o peito só arqueia um pouco
  rotateBoneWorld(rig.bones.spine_02, right, pitch * 0.5);   // positivo = para cima, como a câmera
  rotateBoneWorld(rig.bones.spine_03, right, pitch * 0.5);
  if (Math.abs(m.lean) > 0.01) rotateBoneWorld(rig.bones.spine_02, fwd, m.lean * 0.35);
  // deitado: corpo inteiro tomba para a frente; arma e cabeça continuam apontando para a mira
  m.body.rotation.x = pr * 1.45; m.body.position.set(0, pr * 0.14, -pr * 0.95);
  if (m.rig.gun && rig.holdPos) {
    const gun = m.rig.gun;
    gun.position.copy(rig.holdPos); gun.quaternion.copy(rig.holdQuat);
    const low = (1 - m.ready) * 0.45 * (1 - pr) + m.run * 0.3;   // arma baixa: só ela desce, o corpo fica
    if (low > 0.01) { gun.position.y -= low * 0.12; m.root.updateMatrixWorld(true); rotateBoneWorld(gun, right, -low); }
    if (pr > 0.01) {
      m.root.updateMatrixWorld(true);
      rotateBoneWorld(rig.bones.Head, right, pr * 0.8);
      const yawQ = m.root.getWorldQuaternion(new THREE.Quaternion()), spine = rig.bones.spine_03;
      const wantQ = yawQ.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -aim));
      const wantP = rig.bones.upperarm_r.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0.1, 0.02, 0.3).applyQuaternion(yawQ));
      wantP.y = Math.max(wantP.y, st.y + 0.24);
      const localQ = spine.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(wantQ);
      gun.quaternion.slerp(localQ, pr); gun.position.lerp(spine.worldToLocal(wantP), pr);
    }
  }
  // recarga: a mão esquerda desce ao carregador, some para baixo e volta
  let extra = null;
  if (st.reloading) m.reload = m.reload < 0 ? 0 : m.reload + step; else m.reload = -1;
  if (m.reload >= 0 && m.rig.gun?.userData.mag) {
    const k = Math.min(1, m.reload / 0.25), dip = Math.max(0, Math.sin(Math.min(1, m.reload / 1.7) * Math.PI));
    extra = m.rig.gun.userData.mag.getWorldPosition(new THREE.Vector3()).sub(m.rig.gun.userData.fore.getWorldPosition(new THREE.Vector3())).multiplyScalar(k);
    extra.y -= dip * 0.22;
  }
  R.handsToGun(rig, 1, extra);
}
// ---------- Dispatchers: rig quando disponível, caixas como reserva
export function makeSoldier(name, colorIdx, team, ally, sk = 0, cm = 0) {
  return A.ok ? makeRigSoldier(name, colorIdx, team, ally, sk, cm) : makeBoxSoldier(name, colorIdx, team, ally);
}
// Soldado para o lobby e o inventário: vai para outra cena e usa materiais fora das sombras em cascata do mapa.
export function makeFigure(parent, sk, accent = 0xffb21a) {
  if (!A.ok) { const m = makeBoxSoldier('', 0, 0, false); parent.add(m.root); return m; }
  const m = makeRigSoldier('', 0, 0, false, sk, 0, accent);
  m.fp = true; m.rig.meshes[0].material = armsMaterial;
  parent.add(m.root);
  return m;
}
export function setGun(m, w, cm) { return m.kind === 'rig' ? setRigGun(m, w, cm) : setBoxGun(m, w); }
export function animateSoldier(m, st, speed, dt) { return m.kind === 'rig' ? animateRigSoldier(m, st, speed, dt) : animateBoxSoldier(m, st, speed, dt); }
