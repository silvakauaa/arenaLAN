// Rig do soldado (manequim CC0 da Quaternius) usado em 3ª pessoa e nos braços em 1ª pessoa.
// - Pernas: clipes de locomoção sem os ossos do tronco; tronco/braços: pose de mira sem os ossos das pernas.
// - Arma presa à mão direita, encaixe calculado a partir da própria pose de mira (sem números mágicos por arma além da empunhadura).
// - Mão esquerda vai ao guarda-mão por IK analítica de dois ossos.
import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { soldierGeometry, soldierMaterial, armsMaterial } from './soldier.js';

const UPPER = /^(spine_0[23]|neck_01|Head|clavicle_[lr]|upperarm_[lr]|lowerarm_[lr]|hand_[lr]|(index|middle|pinky|ring|thumb)_0\d(_leaf)?_[lr])$/;
const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3();
const _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion();

// Separa os clipes em "parte de baixo" (locomoção) e "parte de cima" (mira), para não brigarem pelos mesmos ossos.
function splitClip(clip, upper) {
  const tracks = clip.tracks.filter(t => UPPER.test(t.name.split('.')[0]) === upper);
  return new THREE.AnimationClip(clip.name + (upper ? '_cima' : '_baixo'), clip.duration, tracks);
}
export function prepareTemplate(gltf) {
  const clips = {};
  for (const c of gltf.animations) clips[c.name] = c;
  const lower = {}, upper = {};
  for (const n of ['Idle_Loop', 'Walk_Loop', 'Jog_Fwd_Loop', 'Sprint_Loop', 'Crouch_Idle_Loop', 'Crouch_Fwd_Loop', 'Jump_Loop'])
    if (clips[n]) lower[n] = splitClip(clips[n], false);
  for (const n of ['Pistol_Aim_Neutral', 'Pistol_Idle_Loop', 'Pistol_Reload', 'Sprint_Loop'])
    if (clips[n]) upper[n] = splitClip(clips[n], true);
  return { scene: gltf.scene, clips, lower, upper };
}

// cria uma cópia independente (esqueleto próprio) vestida com a malha gerada em soldier.js
// look: { main, joints, accent }; part: 'corpo' ou 'bracos' (1ª pessoa)
export function createRig(T, look, part = 'corpo') {
  const root = SkeletonUtils.clone(T.scene);
  const bones = {};
  const meshes = [];
  root.traverse(o => {
    if (o.isBone) bones[o.name] = o;
    if (o.isSkinnedMesh) meshes.push(o);
  });
  // a malha do manequim sai: fica uma só, com a geometria do soldado presa ao mesmo esqueleto
  for (const extra of meshes.splice(1)) extra.parent.remove(extra);
  const body = meshes[0];
  body.geometry = soldierGeometry(body.skeleton, look, part);
  body.material = part === 'corpo' ? soldierMaterial : armsMaterial;
  body.castShadow = true; body.receiveShadow = false;
  body.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 1.9);
  const mixer = new THREE.AnimationMixer(root);
  const act = (clip, w = 0) => { const a = mixer.clipAction(clip); a.setEffectiveWeight(w); a.play(); return a; };
  const lower = {}, upper = {};
  for (const [n, c] of Object.entries(T.lower)) lower[n] = act(c, n === 'Idle_Loop' ? 1 : 0);
  for (const [n, c] of Object.entries(T.upper)) upper[n] = act(c, n === 'Pistol_Aim_Neutral' ? 1 : 0);
  return { root, bones, meshes, mixer, lower, upper, gun: null, gunSpec: null, lowW: { Idle_Loop: 1 }, upW: { Pistol_Aim_Neutral: 1 } };
}

// O mixer só regrava um osso quando o valor da animação muda. Como mira, inclinação e IK giram ossos por cima da
// animação, é preciso devolver a pose original antes de cada atualização; senão o giro se acumula a cada quadro.
const TOUCHED = ['Head', 'pelvis', 'spine_01', 'spine_02', 'spine_03', 'upperarm_l', 'upperarm_r', 'lowerarm_l', 'lowerarm_r', 'hand_l', 'hand_r'];
export function updateMixer(rig, dt) {
  if (rig.pose) for (const n of TOUCHED) rig.bones[n].quaternion.copy(rig.pose[n]);
  rig.mixer.update(dt);
  rig.pose ||= {};
  for (const n of TOUCHED) (rig.pose[n] ||= new THREE.Quaternion()).copy(rig.bones[n].quaternion);
}
// pesos-alvo suavizados (crossfade contínuo)
export function blend(rig, group, targets, dt, speed = 8) {
  const actions = rig[group], cur = group === 'lower' ? rig.lowW : rig.upW;
  for (const n of Object.keys(actions)) {
    const t = targets[n] || 0, c = cur[n] || 0;
    cur[n] = c + (t - c) * Math.min(1, dt * speed);
    actions[n].setEffectiveWeight(cur[n]);
  }
}

// ---------- Arma
// spec: { grip, fore, muzzle, sight, mag: [x,y,z] no modelo (cano para +X, cima +Y, origem = empunhadura); len: metros; pistol: bool }
// A arma fica presa ao peito (spine_03). Fuzis: empunhadura ~0,27 m à frente do ombro direito (coronha no ombro).
// Pistola: empunhadura onde a pose de mira deixa a palma direita. As mãos vão até a arma por IK a cada quadro.
export function attachGun(rig, gunScene, spec) {
  if (rig.gun) rig.gun.parent?.remove(rig.gun);
  const holder = new THREE.Group();
  const model = gunScene.clone(true);
  holder.userData.magMesh = gunScene.userData.magMesh ? model.children[gunScene.children.indexOf(gunScene.userData.magMesh)] : null;
  const box = new THREE.Box3().setFromObject(model);
  const s = spec.len / (box.max.x - box.min.x);
  model.scale.setScalar(s);
  model.rotation.y = -Math.PI / 2;           // +X do modelo -> +Z (frente do rig)
  // rotação Y de -90°: (x, y, z) do modelo vira (-z, y, x); a empunhadura vai para a origem do holder
  model.position.set(spec.grip[2] * s, -spec.grip[1] * s, -spec.grip[0] * s);
  holder.add(model);
  rig.gun = holder; rig.gunModel = model; rig.gunSpec = spec;
  for (const k of ['fore', 'muzzle', 'sight', 'mag']) {
    if (!spec[k]) continue;
    const o = new THREE.Object3D(); o.position.set(...spec[k]); model.add(o); holder.userData[k] = o;
  }
  calibrate(rig);
  return holder;
}
function calibrate(rig) {
  const r = rig.root, b = rig.bones, spine = b.spine_03;
  for (const a of Object.values(rig.lower)) a.setEffectiveWeight(0);
  for (const a of Object.values(rig.upper)) a.setEffectiveWeight(0);
  rig.lower.Idle_Loop?.setEffectiveWeight(1); rig.lowW = { Idle_Loop: 1 };
  rig.upper.Pistol_Aim_Neutral?.setEffectiveWeight(1); rig.upW = { Pistol_Aim_Neutral: 1 };
  updateMixer(rig, 0);
  r.updateMatrixWorld(true);
  const rootQ = r.getWorldQuaternion(new THREE.Quaternion());
  const palm = side => b['hand_' + side].getWorldPosition(new THREE.Vector3()).lerp(b['middle_01_' + side].getWorldPosition(new THREE.Vector3()), 0.7);
  let grip;
  if (rig.gunSpec.pistol) grip = palm('r');
  else grip = b.upperarm_r.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0.07, -0.13, 0.27).applyQuaternion(rootQ));
  // pose de repouso da arma no espaço do peito
  spine.add(rig.gun);
  rig.gun.position.copy(spine.worldToLocal(grip.clone()));
  rig.gun.quaternion.copy(spine.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(rootQ));
  rig.holdPos = rig.gun.position.clone(); rig.holdQuat = rig.gun.quaternion.clone();
  // orientação de cada mão relativa à arma, e do punho em relação à palma (no referencial da arma)
  const inv = rootQ.clone().invert();
  rig.handRel = {}; rig.wristOff = {};
  for (const side of ['r', 'l']) {
    rig.handRel[side] = inv.clone().multiply(b['hand_' + side].getWorldQuaternion(new THREE.Quaternion()));
    rig.wristOff[side] = b['hand_' + side].getWorldPosition(new THREE.Vector3()).sub(palm(side)).applyQuaternion(inv);
  }
  // na pistola a mão esquerda envolve a direita: alvo = palma esquerda relativa à empunhadura
  rig.leftOnGrip = rig.gunSpec.pistol ? palm('l').sub(grip).applyQuaternion(inv) : null;
  const hl = b.hand_l, hlq = hl.getWorldQuaternion(new THREE.Quaternion()).invert(), hp = hl.getWorldPosition(new THREE.Vector3());
  rig.lhLocal = {
    f: b.middle_01_l.getWorldPosition(new THREE.Vector3()).sub(hp).normalize().applyQuaternion(hlq),
    t: b.thumb_01_l.getWorldPosition(new THREE.Vector3()).sub(hp).normalize().applyQuaternion(hlq),
  };
}
// Leva as mãos até a arma (chamar depois do mixer e de mexer no holder). w = peso da mão esquerda (0 solta).
export function handsToGun(rig, wLeft = 1, leftExtra = null) {
  if (!rig.gun) return;
  rig.root.updateMatrixWorld(true);
  const gq = rig.gun.getWorldQuaternion(new THREE.Quaternion());
  const rq = rig.root.getWorldQuaternion(new THREE.Quaternion());
  const grip = rig.gun.getWorldPosition(new THREE.Vector3());
  const side = new THREE.Vector3(1, 0, 0).applyQuaternion(rq), down = new THREE.Vector3(0, -1, 0);
  // mão direita
  const wr = grip.clone().add(rig.wristOff.r.clone().applyQuaternion(gq));
  const shR = rig.bones.upperarm_r.getWorldPosition(new THREE.Vector3());
  solveArm(rig, 'r', wr, shR.clone().addScaledVector(down, 0.6).addScaledVector(side, -0.35));
  setHandWorld(rig.bones.hand_r, gq.clone().multiply(rig.handRel.r));
  // mão esquerda
  if (wLeft > 0) {
    let target;
    if (rig.leftOnGrip) target = grip.clone().add(rig.leftOnGrip.clone().applyQuaternion(gq));
    else target = rig.gun.userData.fore.getWorldPosition(new THREE.Vector3());
    if (leftExtra) target.add(leftExtra);
    // fuzil: punho esquerdo abaixo e um pouco à esquerda/atrás do guarda-mão (palma sobe e envolve)
    const wl = target.add((rig.leftOnGrip ? rig.wristOff.l.clone() : new THREE.Vector3(0.05, -0.09, -0.06)).applyQuaternion(gq));
    if (wLeft < 1) wl.lerp(rig.bones.hand_l.getWorldPosition(new THREE.Vector3()), 1 - wLeft);
    const shL = rig.bones.upperarm_l.getWorldPosition(new THREE.Vector3());
    solveArm(rig, 'l', wl, shL.clone().addScaledVector(down, 0.6).addScaledVector(side, 0.35));
    if (rig.leftOnGrip) setHandWorld(rig.bones.hand_l, gq.clone().multiply(rig.handRel.l));
    else setHandWorld(rig.bones.hand_l, basisQuat(rig.lhLocal, new THREE.Vector3(-1, 0.35, 0.1).normalize().applyQuaternion(gq),
                                                     new THREE.Vector3(-0.3, 0.2, 1).normalize().applyQuaternion(gq)));
  }
}
// rotação (mundo) que leva as direções locais (dedos f, polegar t) às direções desejadas fW, tW
function basisQuat(loc, fW, tW) {
  const mk = (f, t) => { const x = f.clone().normalize(), z = new THREE.Vector3().crossVectors(x, t).normalize(), y = new THREE.Vector3().crossVectors(z, x);
                         return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); };
  return mk(fW, tW).multiply(mk(loc.f, loc.t).invert());
}
function setHandWorld(bone, q) {
  const pq = bone.parent.getWorldQuaternion(new THREE.Quaternion());
  bone.quaternion.copy(pq.invert().multiply(q));
  bone.updateMatrixWorld(true);
}
// ---------- IK de dois ossos (braço): leva o punho até "target" (mundo), cotovelo para o lado de "pole" (mundo)
function rotateToward(bone, fromW, toW) {
  const p = bone.getWorldPosition(_v3);
  const a = _v1.copy(fromW).sub(p).normalize(), b = _v2.copy(toW).sub(p).normalize();
  const d = _q1.setFromUnitVectors(a, b);
  const wq = bone.getWorldQuaternion(_q2);
  const pq = bone.parent.getWorldQuaternion(new THREE.Quaternion());
  bone.quaternion.copy(pq.invert().multiply(d.multiply(wq)));
  bone.updateMatrixWorld(true);
}
export function solveArm(rig, side, target, pole) {
  const up = rig.bones['upperarm_' + side], lo = rig.bones['lowerarm_' + side], ha = rig.bones['hand_' + side];
  up.updateMatrixWorld(true);
  const A = up.getWorldPosition(new THREE.Vector3()), B = lo.getWorldPosition(new THREE.Vector3()), C = ha.getWorldPosition(new THREE.Vector3());
  const l1 = A.distanceTo(B), l2 = B.distanceTo(C);
  const toT = target.clone().sub(A), dist = Math.min(Math.max(toT.length(), 0.05), l1 + l2 - 1e-3);
  const dir = toT.normalize();
  const cosA = (l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist);
  const angA = Math.acos(Math.max(-1, Math.min(1, cosA)));
  const pd = pole.clone().sub(A);
  const bend = pd.sub(dir.clone().multiplyScalar(pd.dot(dir))).normalize();
  const elbow = A.clone().addScaledVector(dir, Math.cos(angA) * l1).addScaledVector(bend, Math.sin(angA) * l1);
  rotateToward(up, B, elbow);
  const C2 = ha.getWorldPosition(new THREE.Vector3());
  rotateToward(lo, C2, A.clone().addScaledVector(dir, dist));
}
export const pointOf = (rig, k, out = new THREE.Vector3()) => (rig.gun?.userData[k] ? rig.gun.userData[k].getWorldPosition(out) : out);
