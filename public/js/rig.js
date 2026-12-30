// Esqueleto do soldado (ossos e animações CC0 da Quaternius); o corpo é modelado por código em characters.js.
// - Pernas: clipes de locomoção sem os ossos do tronco; tronco/braços: pose de mira sem os ossos das pernas.
// - Arma presa ao peito; as duas mãos chegam nela por IK de dois ossos.
import * as THREE from 'three';

const UPPER = /^(spine_0[23]|neck_01|Head|clavicle_[lr]|upperarm_[lr]|lowerarm_[lr]|hand_[lr]|(middle|thumb)_01_[lr])$/;
const DEDOS = /^(index|middle|pinky|ring|thumb)_0\d(_leaf)?_[lr]$|_leaf/;
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
// posição/rotação no mundo lidas da matriz já calculada (getWorldPosition recalcula todos os pais a cada chamada)
export const wp = (o, out = V()) => out.setFromMatrixPosition(o.matrixWorld);
export const wq = (o, out = Q()) => out.setFromRotationMatrix(o.matrixWorld);

function splitClip(clip, upper) {
  const tracks = clip.tracks.filter(t => UPPER.test(t.name.split('.')[0]) === upper);
  return new THREE.AnimationClip(clip.name + (upper ? '_cima' : '_baixo'), clip.duration, tracks);
}
export function prepareTemplate(gltf) {
  const scene = gltf.scene, fora = [];
  // sem a malha original e sem os dedos (a luva é uma peça só): 27 ossos em vez de 65
  scene.traverse(o => { if (o.isSkinnedMesh || (o.isBone && DEDOS.test(o.name) && !/^(middle|thumb)_01_[lr]$/.test(o.name))) fora.push(o); });
  for (const o of fora) o.parent?.remove(o);
  scene.updateMatrixWorld(true);
  const nomes = [], inversas = [];
  scene.traverse(o => { if (o.isBone) { nomes.push(o.name); inversas.push(o.matrixWorld.clone().invert()); } });
  const tem = new Set(nomes), clips = {};
  for (const c of gltf.animations) { c.tracks = c.tracks.filter(t => tem.has(t.name.split('.')[0]) && !t.name.endsWith('.scale')); clips[c.name] = c; }
  const lower = {}, upper = {};
  for (const n of ['Idle_Loop', 'Walk_Loop', 'Jog_Fwd_Loop', 'Sprint_Loop', 'Crouch_Idle_Loop', 'Crouch_Fwd_Loop', 'Jump_Loop']) if (clips[n]) lower[n] = splitClip(clips[n], false);
  if (clips.Pistol_Aim_Neutral) upper.Pistol_Aim_Neutral = splitClip(clips.Pistol_Aim_Neutral, true);
  return { scene, lower, upper, inversas, indice: Object.fromEntries(nomes.map((n, i) => [n, i])) };
}

// cópia independente do esqueleto, vestida com a geometria dada: uma malha por material
export function createRig(T, geometria, materiais) {
  const root = T.scene.clone(true), bones = {}, lista = [];
  root.traverse(o => { if (o.isBone) { bones[o.name] = o; lista[T.indice[o.name]] = o; } });
  const esq = new THREE.Skeleton(lista, T.inversas);
  const meshes = materiais.map(m => { const s = new THREE.SkinnedMesh(geometria, m); s.bind(esq, new THREE.Matrix4()); s.frustumCulled = false; root.add(s); return s; });
  const mixer = new THREE.AnimationMixer(root), lower = {}, upper = {};
  const act = clip => { const a = mixer.clipAction(clip); a.play(); return a; };
  for (const [n, c] of Object.entries(T.lower)) lower[n] = act(c);
  for (const [n, c] of Object.entries(T.upper)) upper[n] = act(c);
  const rig = { root, bones, meshes, mixer, lower, upper, gun: null, lowW: { Idle_Loop: 1 } };
  soParado(rig); mixer.update(0);
  rig.limpo = Object.fromEntries(Object.entries(bones).map(([k, o]) => [k, { q: o.quaternion.clone(), p: o.position.clone() }]));
  return rig;
}
function soParado(rig) { for (const n in rig.lower) { const a = rig.lower[n].reset(); a.enabled = n === 'Idle_Loop'; a.setEffectiveWeight(a.enabled ? 1 : 0); a.play(); } rig.lowW = { Idle_Loop: 1 }; for (const n in rig.upper) rig.upper[n].reset().setEffectiveWeight(1).play(); }
// Volta à pose dos clipes. O mixer só regrava o osso cujo valor MUDOU no clipe: sem isto, o que o tombo ou as correções de mira
// deixaram na coluna e no pescoço viraria a nova pose de base, e o soldado ficaria torto depois de renascer ou trocar de arma.
export function limpaPose(rig) {
  for (const k in rig.limpo) { rig.bones[k].quaternion.copy(rig.limpo[k].q); rig.bones[k].position.copy(rig.limpo[k].p); }
  soParado(rig); rig.mixer.update(0); rig.base = null;
}
// pesos-alvo suavizados (crossfade contínuo); ações com peso zero ficam desligadas e não custam nada
export function blend(rig, targets, dt, speed = 8) {
  const cur = rig.lowW;
  for (const n in rig.lower) {
    const t = targets[n] || 0, c = cur[n] || 0;
    let w = c + (t - c) * Math.min(1, dt * speed); if (w < 0.01 && !t) w = 0;
    cur[n] = w; rig.lower[n].enabled = w > 0; rig.lower[n].setEffectiveWeight(w);
  }
}

// ---------- Arma (montaArma de armas3d.js: cano para -Z, origem na empunhadura)
export function attachGun(rig, modelo) {
  rig.gun?.parent?.remove(rig.gun);
  const holder = new THREE.Group();
  modelo.position.set(0, 0, 0); modelo.rotation.set(0, Math.PI, 0);   // o esqueleto olha para +Z
  holder.add(modelo);
  rig.gun = holder; rig.pistola = !!modelo.userData.pistola; rig.faca = modelo.userData.faca != null; rig.facaTipo = modelo.userData.faca | 0;
  rig.par = modelo.userData.par || null; if (rig.par) { rig.par.rotation.set(0, Math.PI, 0); rig.par.scale.copy(modelo.scale); holder.add(rig.par); }   // Presas Gêmeas: a segunda lâmina
  for (const k of ['fore', 'muzzle', 'sight', 'mag']) holder.userData[k] = modelo.userData[k];
  calibrate(rig);
  return holder;
}
function calibrate(rig) {
  const r = rig.root, b = rig.bones, spine = b.spine_03;
  limpaPose(rig);
  r.updateWorldMatrix(true, true);
  const rootQ = wq(r);
  const palm = side => wp(b['hand_' + side]).lerp(wp(b['middle_01_' + side]), 0.7);
  // fuzis: empunhadura ~0,27 m à frente do ombro direito (coronha no ombro); pistola: onde a pose deixa a palma
  const grip = rig.faca ? wp(b.upperarm_r).add(V().set(0.03, -0.25, 0.33).applyQuaternion(rootQ)) : rig.pistola ? palm('r') : wp(b.upperarm_r).add(V().set(0.07, -0.13, 0.27).applyQuaternion(rootQ));
  spine.add(rig.gun);
  rig.gun.position.copy(spine.worldToLocal(grip.clone()));
  rig.gun.quaternion.copy(wq(spine).invert().multiply(rootQ));
  rig.ombro = spine.worldToLocal(wp(b.upperarm_r).lerp(wp(b.upperarm_l), 0.3));
  rig.gunP = rig.gun.position.clone(); rig.gunQ = rig.gun.quaternion.clone();
  const inv = rootQ.clone().invert();
  rig.peitoRel = inv.clone().multiply(wq(spine));   // orientação do peito na pose de mira, em relação ao corpo
  rig.base = null;
  rig.handRel = {}; rig.wristOff = {};
  for (const side of ['r', 'l']) {
    rig.handRel[side] = inv.clone().multiply(wq(b['hand_' + side]));
    rig.wristOff[side] = wp(b['hand_' + side]).sub(palm(side)).applyQuaternion(inv);
  }
  rig.leftOnGrip = rig.pistola ? palm('l').sub(grip).applyQuaternion(inv) : null;
  const hlq = wq(b.hand_l).invert(), hp = wp(b.hand_l);
  const loc = { f: wp(b.middle_01_l).sub(hp).normalize().applyQuaternion(hlq), t: wp(b.thumb_01_l).sub(hp).normalize().applyQuaternion(hlq) };
  // orientação fixa da mão esquerda sob o guarda-mão, no referencial da arma
  // dedos seguem a linha do antebraço (vem de trás e de baixo) e a palma apoia por baixo e pelo lado: o punho fica reto
  const fE = V().set(-0.5, 0.28, 0.82).normalize(), nE = V().set(-0.6, 0.75, 0).addScaledVector(fE, -fE.dot(V().set(-0.6, 0.75, 0))).normalize(), tE = V().crossVectors(nE, fE);
  rig.leftRel = basisQuat(loc, fE, tE); rig.apoioE = fE.clone().multiplyScalar(-palm('l').distanceTo(hp)).addScaledVector(nE, -0.026);
  if (rig.par) {   // cada mão com a sua lâmina: a esquerda é o espelho da direita
    const rp = wp(b.hand_r), esp = n => { const v = wp(b[n]).sub(rp).normalize().applyQuaternion(inv); v.x *= -1; return v; };
    rig.leftRel = basisQuat(loc, esp('middle_01_r'), esp('thumb_01_r')); rig.leftOnGrip = null; rig.palmaL = palm('l').sub(hp).applyQuaternion(hlq);
  }
}
// rotação que leva as direções locais (dedos f, polegar t) às desejadas
function basisQuat(loc, fW, tW) {
  const mk = (f, t) => { const x = f.clone().normalize(), z = V().crossVectors(x, t).normalize(), y = V().crossVectors(z, x); return Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); };
  return mk(fW, tW).multiply(mk(loc.f, loc.t).invert());
}
// Leva as mãos até a arma (chamar com as matrizes em dia). Reusa vetores: roda para cada soldado a cada quadro.
const JOGA = [[0, -0.05, -0.2, 0.3], [0.1, -0.02, -0.35, 0.18], [0.22, -0.02, 0.02, 0.32], [0.34, 0.16, 0.42, -0.14], [0.45, 0, 0.36, 0.46], [0.6, -0.16, -0.14, 0.46], [0.95, -0.1, -0.2, 0.35]];   // [t, lado, altura, frente] a partir do ombro
const _gq = Q(), _rq = Q(), _side = V(), _t = V(), _sh = V(), _q = Q(), _v4 = V(), _v5 = V(), liso = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
export function handsToGun(rig, an) {
  if (!rig.gun) return;
  rig.gun.updateMatrixWorld(true);
  wq(rig.gun, _gq); wq(rig.root, _rq);
  _side.set(1, 0, 0).applyQuaternion(_rq);
  wp(rig.gun, _t).add(_v4.copy(rig.wristOff.r).applyQuaternion(_gq));
  wp(rig.bones.upperarm_r, _sh); _sh.y -= 0.6; _sh.addScaledVector(_side, -0.35);
  solveArm(rig, 'r', _t, _sh);
  setHandWorld(rig.bones.hand_r, _q.copy(_gq).multiply(rig.handRel.r));
  if (rig.leftOnGrip) wp(rig.gun, _t).add(_v4.copy(rig.leftOnGrip).add(rig.wristOff.l).applyQuaternion(_gq));
  else wp(rig.gun.userData.fore, _t).add(_v4.copy(rig.apoioE).applyQuaternion(_gq));
  if (rig.faca) {   // mão livre em guarda; correndo, o braço balança
    const bal = an ? Math.sin(an.fase * Math.PI * 2) * (an.mov || 0) * Math.min(1, (an.sv || 0) / 6) : 0;
    wp(rig.bones.upperarm_l, _t).add(_v4.set(-0.03, -0.2 - Math.abs(bal) * 0.06, 0.3 + bal * 0.16).applyQuaternion(_rq));
    if (rig.par) {   // guarda com as duas à frente; no golpe a esquerda entra logo depois da direita
      const g = an ? an.golpe : 0, s = g > 0 ? Math.sin(Math.max(0, Math.min(1, (1 - g) * 1.35 - 0.3)) * Math.PI) : 0;
      wp(rig.bones.upperarm_l, _t).add(_v4.set(-0.05 - s * 0.16, -0.21 + s * 0.05 - Math.abs(bal) * 0.05, 0.33 + bal * 0.14 + s * 0.2).applyQuaternion(_rq));
    }
  }
  if (an?.pose === 'acena') wp(rig.bones.upperarm_l, _t).add(_v4.set(-0.06 + Math.sin(an.t * 8) * 0.13, 0.42, 0.14).applyQuaternion(_rq));
  else if (an?.pose === 'continencia') wp(rig.bones.Head, _t).add(_v4.set(-0.06, 0.09, 0.13).applyQuaternion(_rq));
  else if (an?.pose === 'aponta') wp(rig.bones.upperarm_l, _t).add(_v4.set(-0.04, 0.18 + Math.sin(an.t * 2) * 0.02, 0.62).applyQuaternion(_rq));
  else if (an?.pose === 'danca') { const s = Math.sin(an.t * 5.2); wp(rig.bones.upperarm_l, _t).add(_v4.set(0.1 + s * 0.08, 0.15 + Math.abs(s) * 0.34, 0.25).applyQuaternion(_rq)); }
  if (an?.pose === 'vence') wp(rig.bones.upperarm_l, _t).add(_v4.set(0.14, 0.44 + Math.abs(Math.sin(an.t * 2.1)) * 0.07, 0.1).applyQuaternion(_rq));
  if (an?.recDur) {   // recarga: a mão esquerda vai ao pente, desce ao bolso, volta com o novo
    const r = an.recarga, k = liso(r / 0.16) * (1 - liso((r - 0.74) / 0.18)), q = liso((r - 0.2) / 0.16) * (1 - liso((r - 0.42) / 0.18));
    _v5.setFromMatrixPosition((rig.gun.userData.mag || rig.gun).matrixWorld).add(_v4.set(0.06, -0.14, -0.04).applyQuaternion(_gq));
    wp(rig.bones.pelvis, _v4).addScaledVector(_side, 0.2); _v5.lerp(_v4, q); _t.lerp(_v5, k);
  }
  if (an?.joga >= 0) {   // granada: colete, atrás da cabeça, à frente e volta para a arma
    const t = an.joga; let i = 0; while (i < JOGA.length - 2 && t >= JOGA[i + 1][0]) i++;
    const a = JOGA[i], b = JOGA[i + 1], k = liso((t - a[0]) / (b[0] - a[0])), peso = liso(t / 0.1) * (1 - liso((t - 0.62) / 0.3));
    wp(rig.bones.upperarm_l, _v5).add(_v4.set(a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, a[3] + (b[3] - a[3]) * k).applyQuaternion(_rq)); _t.lerp(_v5, peso);
  }
  wp(rig.bones.upperarm_l, _sh); _sh.y -= 0.6; _sh.addScaledVector(_side, 0.35);
  solveArm(rig, 'l', _t, _sh);
  setHandWorld(rig.bones.hand_l, _q.copy(_gq).multiply(rig.leftOnGrip ? rig.handRel.l : rig.leftRel));
  if (rig.par) { rig.gun.worldToLocal(_t.copy(rig.palmaL).applyQuaternion(wq(rig.bones.hand_l, _q)).add(wp(rig.bones.hand_l, _v4))); rig.par.position.copy(_t); rig.par.updateMatrixWorld(true); }
}
const _pq = Q();
function setHandWorld(bone, q) { bone.quaternion.copy(wq(bone.parent, _pq).invert().multiply(q)).normalize(); bone.updateMatrixWorld(true); }
// gira o osso para que a direção osso→de aponte para osso→para (pontos no mundo)
const _p = V(), _a = V(), _b = V(), _d = Q(), _w = Q();
export function rotateToward(bone, fromW, toW) {
  wp(bone, _p);
  _d.setFromUnitVectors(_a.copy(fromW).sub(_p).normalize(), _b.copy(toW).sub(_p).normalize());
  bone.quaternion.copy(wq(bone.parent, _pq).invert().multiply(_d.multiply(wq(bone, _w)))).normalize();   // sem isto o erro se acumula quadro a quadro
  bone.updateMatrixWorld(true);
}
export function rotateBoneWorld(bone, axisW, ang) {
  _d.setFromAxisAngle(axisW, ang);
  bone.quaternion.copy(wq(bone.parent, _pq).invert().multiply(_d.multiply(wq(bone, _w)))).normalize();   // sem isto o erro se acumula quadro a quadro
  bone.updateMatrixWorld(true);
}
// IK de dois ossos: leva o punho até "target", cotovelo para o lado de "pole" (tudo no mundo)
const _A = V(), _B = V(), _C = V(), _dir = V(), _bend = V(), _elb = V(), _fim = V();
function solveArm(rig, side, target, pole) {
  const up = rig.bones['upperarm_' + side], lo = rig.bones['lowerarm_' + side], ha = rig.bones['hand_' + side];
  wp(up, _A); wp(lo, _B); wp(ha, _C);
  const l1 = _A.distanceTo(_B), l2 = _B.distanceTo(_C);
  _dir.copy(target).sub(_A);
  const dist = Math.min(Math.max(_dir.length(), 0.05), l1 + l2 - 1e-3); _dir.normalize();
  const ang = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist))));
  _bend.copy(pole).sub(_A); _bend.addScaledVector(_dir, -_bend.dot(_dir)).normalize();
  _elb.copy(_A).addScaledVector(_dir, Math.cos(ang) * l1).addScaledVector(_bend, Math.sin(ang) * l1);
  _fim.copy(_A).addScaledVector(_dir, dist);
  rotateToward(up, _B, _elb);
  rotateToward(lo, wp(ha, _C), _fim);
}
