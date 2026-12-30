// Personagens anime: modelos de exemplo do VRoid Studio (CC0, ver CREDITOS.txt) vestidos sobre o esqueleto animado do soldado.
// O soldado continua sendo quem anda, mira e cai (passada.js, rig.js, boneco.js); o modelo anime só copia a pose, osso a osso:
// rotação de cada osso em relação à pose de descanso, com a direção dos ossos alinhada (o soldado descansa em A, o VRoid em T).
// Os braços fecham por IK de dois ossos nas mãos do soldado, para a arma continuar na mão. Sombreamento toon com aro do time.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as clonaEsq } from 'three/addons/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { A } from './assets.js';
import { matContorno } from './skins.js';

// [osso do soldado, osso do VRoid, filho do soldado, filho do VRoid] (o filho dá a direção do osso). Pais antes dos filhos.
const LADOS = s => {
  const S = s.toUpperCase();
  return [
    [`clavicle_${s}`, `J_Bip_${S}_Shoulder`, `upperarm_${s}`, `J_Bip_${S}_UpperArm`],
    [`upperarm_${s}`, `J_Bip_${S}_UpperArm`, `lowerarm_${s}`, `J_Bip_${S}_LowerArm`],
    [`lowerarm_${s}`, `J_Bip_${S}_LowerArm`, `hand_${s}`, `J_Bip_${S}_Hand`],
    [`hand_${s}`, `J_Bip_${S}_Hand`, `middle_01_${s}`, `J_Bip_${S}_Middle1`],
    [`thigh_${s}`, `J_Bip_${S}_UpperLeg`, `calf_${s}`, `J_Bip_${S}_LowerLeg`],
    [`calf_${s}`, `J_Bip_${S}_LowerLeg`, `foot_${s}`, `J_Bip_${S}_Foot`],
    [`foot_${s}`, `J_Bip_${S}_Foot`, `ball_${s}`, `J_Bip_${S}_ToeBase`],
  ];
};
const PARES = [
  ['pelvis', 'J_Bip_C_Hips', 'spine_01', 'J_Bip_C_Spine'],
  ['spine_01', 'J_Bip_C_Spine', 'spine_02', 'J_Bip_C_Chest'],
  ['spine_02', 'J_Bip_C_Chest', 'spine_03', 'J_Bip_C_UpperChest'],
  ['spine_03', 'J_Bip_C_UpperChest', 'neck_01', 'J_Bip_C_Neck'],
  ['neck_01', 'J_Bip_C_Neck', 'Head', 'J_Bip_C_Head'],
  ['Head', 'J_Bip_C_Head', null, null],
  ...LADOS('l'), ...LADOS('r'),
];
// pernas e antebraços esticam até o comprimento do soldado (os pés chegam ao chão e as mãos à arma)
const ESTICA = /LowerLeg|_Foot$|LowerArm|_Hand$/;
const DEDOS = /J_Bip_[LR]_(Index|Middle|Ring|Little|Thumb)[123]$/;

const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), M = () => new THREE.Matrix4();
// rotação de uma matriz que pode ter escala (o modelo anime é escalado)
const _dp = new THREE.Vector3(), _ds = new THREE.Vector3();
const rq = (mat, out = Q()) => { mat.decompose(_dp, out, _ds); return out; };
const GRAD = (() => {
  const t = new THREE.DataTexture(new Uint8Array([90, 90, 90, 255, 175, 175, 175, 255, 255, 255, 255, 255]), 3, 1);
  t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t;
})();

const modelos = new Map();   // id -> Promise<template>
const loader = new GLTFLoader();
function carrega(id) {
  if (!modelos.has(id)) modelos.set(id, loader.loadAsync(`/assets/modelos/anime_${id}.glb`).then(prepara).catch(e => { console.warn('anime', id, e); return null; }));
  return modelos.get(id);
}
export const preCarregaAnime = ids => ids.forEach(carrega);

// uma malha por material (o glTF vem com dezenas de pedaços) e uma casca só para o contorno
function prepara(gltf) {
  const cena = gltf.scene, porMat = new Map(), casca = [];
  let esq = null, vroid = false; cena.traverse(o => { vroid ||= /_SKIN|FaceEye/.test(o.material?.name || ''); });
  cena.updateMatrixWorld(true);
  cena.traverse(o => {
    if (!o.isSkinnedMesh) return;
    esq ||= o.skeleton;
    const k = o.material.uuid; if (!porMat.has(k)) porMat.set(k, { mat: o.material, gs: [], dono: o });
    const g = o.geometry.clone(); for (const n of Object.keys(g.morphAttributes)) delete g.morphAttributes[n];
    porMat.get(k).gs.push(g);
    if (!/EYE|FaceMouth|FaceEyeline|FaceEyelash|FaceBrow/.test(o.material.name)) casca.push(g);
  });
  const fora = []; cena.traverse(o => { if (o.isSkinnedMesh) fora.push(o); }); for (const o of fora) o.parent.remove(o);
  const malhas = [];
  for (const { mat, gs, dono } of porMat.values()) {
    const g = gs.length > 1 ? mergeGeometries(gs, false) : gs[0];
    malhas.push({ g, mat, nome: mat.name, sombra: !vroid || /CLOTH|HAIR|Body_00_SKIN/.test(mat.name), bind: dono.bindMatrix.clone() });
  }
  const so = n => casca.map(g => { const c = new THREE.BufferGeometry(); for (const a of ['position', 'normal', 'skinIndex', 'skinWeight']) c.setAttribute(a, g.getAttribute(a)); c.setIndex(g.index); return c; });
  const contorno = mergeGeometries(so(), false); contorno.setAttribute('suave', contorno.getAttribute('normal'));
  const ossos = esq.bones.map(b => b.name);
  return { cena, malhas, contorno, ossos, inversas: esq.boneInverses, vroid, cabeca: vroid ? 0 : tamanhoCabeca(malhas, esq) };
}

// tamanho da cabeça em repouso (o menor entre altura e largura, para orelha e chifre não contarem)
function tamanhoCabeca(malhas, esq) {
  const dela = new Set(), caixa = new THREE.Box3(), v = new THREE.Vector3();
  esq.bones.find(b => b.name === 'J_Bip_C_Head')?.traverse(o => { const i = esq.bones.indexOf(o); if (i >= 0) dela.add(i); });
  for (const { g } of malhas) { const p = g.getAttribute('position'), si = g.getAttribute('skinIndex'), sw = g.getAttribute('skinWeight');
    for (let i = 0; i < p.count; i++) { let w = 0; for (let k = 0; k < 4; k++) if (dela.has(si.getComponent(i, k))) w += sw.getComponent(i, k); if (w > 0.6) caixa.expandByPoint(v.fromBufferAttribute(p, i)); } }
  if (caixa.isEmpty()) return 0;
  caixa.getSize(v); return Math.min(v.x, v.y);
}

function toon(mat, u, rosto) {
  const m = new THREE.MeshToonMaterial({
    map: mat.map, color: mat.color, gradientMap: GRAD, transparent: mat.transparent, alphaTest: mat.alphaTest || 0,
    side: mat.side, depthWrite: mat.depthWrite,
    ...(mat.emissiveMap ? { emissive: mat.emissive, emissiveMap: mat.emissiveMap, emissiveIntensity: 1.6 } : {}),
  });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 aroCor; uniform float aroForca, clarao;')
      .replace('#include <opaque_fragment>', `
        { vec3 base = max(diffuseColor.rgb, vec3(0.02)), luz = (outgoingLight - totalEmissiveRadiance) / base;   // sol forte não estoura nem amarela a pintura
          float k = dot(luz, vec3(0.2126, 0.7152, 0.0722)), kk = k < 0.7 ? k : 0.7 + (k - 0.7) * 0.22;
          outgoingLight = base * mix(vec3(kk), luz * (kk / max(k, 1e-4)), 0.4) + totalEmissiveRadiance; }
        float aroK = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);
        outgoingLight = mix(outgoingLight, vec3(1.0), clarao) + aroCor * aroK * aroForca * ${rosto ? '0.15' : '0.6'};
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'anime-toon' + (rosto ? '-rosto' : '');
  return m;
}

// modelo parado, sem soldado por baixo, para o retrato: { grupo, topo, solta } com os pés em y = 0 e olhando para +z
export async function modeloParado(id) {
  const T = await carrega(id); if (!T) return null;
  const raiz = clonaEsq(T.cena), ossos = {}; raiz.traverse(o => { if (o.isBone) ossos[o.name] = o; });
  const esq = new THREE.Skeleton(T.ossos.map(n => ossos[n]), T.inversas), u = { aroCor: { value: new THREE.Color(0xffffff) }, aroForca: { value: 0.25 }, clarao: { value: 0 } };
  const mats = T.malhas.map(x => { const s = new THREE.SkinnedMesh(x.g, toon(x.mat, u, /FACE|EYE|_SKIN/.test(x.nome))); s.bind(esq, x.bind); s.frustumCulled = false; raiz.add(s); return s.material; });
  raiz.updateMatrixWorld(true);
  const p = n => V().setFromMatrixPosition(ossos[n].matrixWorld);
  if (p('J_Bip_L_Hand').x < 0) { raiz.rotation.y = Math.PI; raiz.updateMatrixWorld(true); }
  for (const s of ['L', 'R']) {   // braços soltos ao lado do corpo, em vez de abertos em T
    const de = p(`J_Bip_${s}_LowerArm`).sub(p(`J_Bip_${s}_UpperArm`)).normalize();
    gira(ossos[`J_Bip_${s}_UpperArm`], de, V().set(Math.sign(de.x) * 0.45, -1, 0.05).normalize());
  }
  const cabeca = p('J_Bip_C_Head'), pescoco = p('J_Bip_C_Neck'), caixa = new THREE.Box3(), v = V();
  // tamanho real da cabeça: pontos presos ao osso dela ou aos filhos dele
  const daCabeca = new Set(); ossos.J_Bip_C_Head.traverse(o => { const i = T.ossos.indexOf(o.name); if (i >= 0) daCabeca.add(i); });
  for (const s of raiz.children) if (s.isSkinnedMesh) { const g = s.geometry, si = g.getAttribute('skinIndex'), sw = g.getAttribute('skinWeight');
    for (let i = 0; i < si.count; i += 3) { let w = 0; for (let k = 0; k < 4; k++) if (daCabeca.has(si.getComponent(i, k))) w += sw.getComponent(i, k); if (w > 0.6) caixa.expandByPoint(s.applyBoneTransform(i, v.fromBufferAttribute(g.getAttribute('position'), i)).applyMatrix4(s.matrixWorld)); } }
  const min = Math.max(0.1, cabeca.y) * 0.3; if (!caixa.isEmpty() && caixa.max.y - caixa.min.y < min) { caixa.min.y = cabeca.y - min * 0.35; caixa.max.y = Math.max(caixa.max.y, cabeca.y + min * 0.9); }
  if (caixa.isEmpty()) caixa.setFromCenterAndSize(cabeca, v.setScalar(0.3));
  return { raiz, caixa, pescoco, solta() { for (const m of mats) m.dispose(); esq.dispose(); } };
}
// veste o soldado m (de characters.js) com o modelo anime id; lado: cor do time para o aro e o contorno
export function vesteAnime(m, id, lado) {
  m.animeId = id;
  carrega(id).then(T => { if (T && m.animeId === id && m.rig) monta(m, T, lado); });
}
function monta(m, T, lado) {
  const rig = m.rig, S = A.soldier;
  const raiz = clonaEsq(T.cena), ossos = {};
  raiz.traverse(o => { if (o.isBone) ossos[o.name] = o; });
  const lista = T.ossos.map(n => ossos[n]), esq = new THREE.Skeleton(lista, T.inversas);
  const u = { aroCor: { value: new THREE.Color(lado) }, aroForca: { value: m.ally === null ? 0 : 0.85 }, clarao: { value: 0 } };
  const malhas = T.malhas.map(x => {
    const s = new THREE.SkinnedMesh(x.g, toon(x.mat, u, /FACE|EYE|_SKIN/.test(x.nome))); s.bind(esq, x.bind); s.frustumCulled = false;
    s.castShadow = x.sombra; s.receiveShadow = true; raiz.add(s); return s;
  });
  let casca = null;
  if (m.ally !== null) { casca = new THREE.SkinnedMesh(T.contorno, matContorno(lado)); casca.bind(esq, T.malhas[0].bind); casca.frustumCulled = false; raiz.add(casca); }

  // pose de descanso do soldado, no espaço da raiz do esqueleto (rig.root)
  const restS = n => new THREE.Matrix4().copy(S.inversas[S.indice[n]]).invert();
  const posS = n => V().setFromMatrixPosition(restS(n)), quatS = n => rq(restS(n));
  // escala: o quadril do anime na altura da pelve do soldado
  raiz.updateMatrixWorld(true);
  const quadril0 = V().setFromMatrixPosition(ossos.J_Bip_C_Hips.matrixWorld);
  const esc = posS('pelvis').y / Math.max(0.3, quadril0.y);
  raiz.scale.setScalar(esc); rig.root.add(raiz); rig.root.updateMatrixWorld(true);
  const invRaiz = M().copy(rig.root.matrixWorld).invert();
  const rel = (o, out = M()) => out.multiplyMatrices(invRaiz, o.matrixWorld);
  // lado trocado? (o eixo X do VRoid pode vir espelhado em relação ao do soldado)
  if (Math.sign(V().setFromMatrixPosition(rel(ossos.J_Bip_L_Hand)).x) !== Math.sign(posS('hand_l').x)) { raiz.rotation.y = Math.PI; rig.root.updateMatrixWorld(true); }
  // antebraços e pernas no comprimento do soldado
  for (const [s, v, fs, fv] of PARES) {
    if (!fv || !ESTICA.test(fv)) continue;
    const ls = posS(fs).distanceTo(posS(s)), lv = V().setFromMatrixPosition(rel(ossos[fv])).distanceTo(V().setFromMatrixPosition(rel(ossos[v])));
    ossos[fv].position.multiplyScalar(THREE.MathUtils.clamp(ls / Math.max(lv, 1e-4), 0.8, 1.35));
  }
  // criaturas e robôs têm proporções muito diferentes: tronco no comprimento do soldado e cabeça com tamanho máximo,
  // para o que se vê bater com a área de acerto, que é igual para todos
  if (!T.vroid) {
    rig.root.updateMatrixWorld(true);
    const alt = n => V().setFromMatrixPosition(rel(ossos[n])).y, k = THREE.MathUtils.clamp((posS('Head').y - posS('pelvis').y) / Math.max(0.1, alt('J_Bip_C_Head') - alt('J_Bip_C_Hips')), 0.5, 1.4);
    for (const n of ['Spine', 'Chest', 'UpperChest', 'Neck', 'Head']) ossos['J_Bip_C_' + n].position.multiplyScalar(k);
    if (T.cabeca) ossos.J_Bip_C_Head.scale.setScalar(Math.min(1, posS('Head').y * 0.26 / (T.cabeca * esc)));
  }
  rig.root.updateMatrixWorld(true);
  // dedos fechados na empunhadura (o VRoid descansa de mão aberta, palma para baixo)
  const baixo = V().set(0, -1, 0);
  for (const n in ossos) {
    if (!DEDOS.test(n)) continue;
    const b = ossos[n], f = b.children.find(c => c.isBone); if (!f) continue;
    const dir = V().setFromMatrixPosition(rel(f)).sub(V().setFromMatrixPosition(rel(b))).normalize();
    const eixo = V().crossVectors(dir, baixo); if (eixo.lengthSq() < 1e-6) continue; eixo.normalize();
    const qb = rq(rel(b)), local = eixo.applyQuaternion(qb.invert());
    b.quaternion.multiply(Q().setFromAxisAngle(local, /Thumb/.test(n) ? 0.35 : /1$/.test(n) ? 0.9 : 1.1));
  }
  rig.root.updateMatrixWorld(true);
  // descanso dos dois lados e o ajuste de direção de cada par
  const pares = [];
  let ajPescoco = null;
  for (const [s, v, fs, fv] of PARES) {
    const bs = rig.bones[s], bv = ossos[v]; if (!bs || !bv) continue;
    const qv0 = rq(rel(bv)), qs0 = quatS(s);
    let aj;
    if (fs && fv && ossos[fv] && S.indice[fs] !== undefined) {
      const ds = posS(fs).sub(posS(s)).normalize(), dv = V().setFromMatrixPosition(rel(ossos[fv])).sub(V().setFromMatrixPosition(rel(bv))).normalize();
      aj = Q().setFromUnitVectors(dv, ds);
    } else aj = T.vroid && ajPescoco ? Q().setFromAxisAngle(V().set(1, 0, 0), -0.2).multiply(ajPescoco) : Q();   // queixo um pouco erguido: o rosto aparece por cima da arma
    if (v === 'J_Bip_C_Neck') ajPescoco = aj.clone();   // cópia: a linha de baixo multiplica aj no lugar (sem isto a cabeça sai virada para trás)
    pares.push({ bs, bv, base: aj.multiply(qv0), invS0: qs0.invert(), pai: null, q: Q() });
  }
  for (const p of pares) p.pai = pares.find(o => o.bv === p.bv.parent) || null;
  const quadril = pares[0], paiQuadril = quadril.bv.parent;
  const qPaiQuadril = rq(rel(paiQuadril)), invPaiQuadril = rel(paiQuadril).clone().invert();
  const braco = s => ({ ombro: ossos[`J_Bip_${s}_UpperArm`], cotovelo: ossos[`J_Bip_${s}_LowerArm`], mao: ossos[`J_Bip_${s}_Hand`],
    alvo: rig.bones[`hand_${s.toLowerCase()}`], polo: rig.bones[`lowerarm_${s.toLowerCase()}`], parMao: pares.find(p => p.bv === ossos[`J_Bip_${s}_Hand`]) });
  m.anime = { raiz, malhas, casca, u, pares, quadril, qPaiQuadril, invPaiQuadril, invRaiz, bracos: [braco('L'), braco('R')] };
  // o boneco de maquete some; contorno e aura passam a ser os do anime
  for (const x of rig.meshes) x.visible = false;
  m.contorno = casca; if (m.aura) { m.aura.visible = false; m.aura = null; }
  poseAnime(m);
}

const _q = Q(), _qr = Q(), _p = V(), _a = V(), _b = V(), _c = V(), _t = V(), _po = V(), _e = V(), _d = V(), _m = M(), _qw = Q();
// copia a pose do soldado (chamado depois de animar o esqueleto do soldado, a cada quadro em que ele foi animado)
export function poseAnime(m) {
  const an = m.anime; if (!an) return;
  const rig = m.rig;
  rig.root.updateMatrixWorld(true);
  an.invRaiz.copy(rig.root.matrixWorld).invert();
  rq(an.invRaiz, _qr);
  for (const p of an.pares) {
    rq(p.bs.matrixWorld, _q).premultiply(_qr);   // soldado, no espaço da raiz
    p.q.copy(_q).multiply(p.invS0).multiply(p.base);                 // alvo do osso anime, no espaço da raiz
    const qp = p.pai ? p.pai.q : an.qPaiQuadril;
    p.bv.quaternion.copy(qp).invert().multiply(p.q);
  }
  // o quadril acompanha a posição da pelve
  _p.setFromMatrixPosition(an.quadril.bs.matrixWorld).applyMatrix4(an.invRaiz).applyMatrix4(an.invPaiQuadril);
  an.quadril.bv.position.copy(_p);
  an.raiz.updateMatrixWorld(true);
  for (const b of an.bracos) ik(b);
  // brilho de acerto e aro do time, lidos do material do soldado
  const u = m.mat.userData.u; an.u.clarao.value = u.clarao.value; an.u.aroForca.value = u.aroForca.value > 0.01 ? u.aroForca.value : 0;
}
// IK de dois ossos: a mão do anime vai até a mão do soldado, com o cotovelo para o lado do cotovelo dele
function ik(b) {
  const { ombro, cotovelo, mao, alvo, polo } = b;
  _a.setFromMatrixPosition(ombro.matrixWorld); _b.setFromMatrixPosition(cotovelo.matrixWorld); _c.setFromMatrixPosition(mao.matrixWorld);
  _t.setFromMatrixPosition(alvo.matrixWorld); _po.setFromMatrixPosition(polo.matrixWorld);
  const l1 = _a.distanceTo(_b), l2 = _b.distanceTo(_c), dt = _d.subVectors(_t, _a).length();
  if (dt < 1e-4) return;
  const L = THREE.MathUtils.clamp(dt, Math.abs(l1 - l2) + 1e-3, l1 + l2 - 1e-3);
  _d.divideScalar(dt);
  _po.sub(_a); _po.addScaledVector(_d, -_po.dot(_d)); if (_po.lengthSq() < 1e-8) return; _po.normalize();
  const cosA = THREE.MathUtils.clamp((l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), -1, 1), sinA = Math.sqrt(1 - cosA * cosA);
  _e.copy(_a).addScaledVector(_d, l1 * cosA).addScaledVector(_po, l1 * sinA);   // cotovelo desejado
  gira(ombro, _b.sub(_a).normalize(), _e.clone().sub(_a).normalize());
  _b.setFromMatrixPosition(cotovelo.matrixWorld); _c.setFromMatrixPosition(mao.matrixWorld);
  gira(cotovelo, _c.sub(_b).normalize(), _t.clone().sub(_b).normalize());
  // a mão mantém a rotação copiada do soldado (no mundo)
  if (b.parMao) {
    rq(b.parMao.bv.parent.matrixWorld, _q).invert();
    // alvo do mundo = rotação da raiz * alvo no espaço da raiz
    _qw.copy(_qr).invert().multiply(b.parMao.q);
    mao.quaternion.copy(_q.multiply(_qw)); mao.updateMatrixWorld(true);
  }
}
// gira o osso no mundo de "de" para "para" e atualiza a cadeia abaixo dele
function gira(osso, de, para) {
  const qd = Q().setFromUnitVectors(de, para);
  const qw = rq(osso.matrixWorld), qPai = rq(osso.parent.matrixWorld);
  osso.quaternion.copy(qPai.invert().multiply(qd.multiply(qw)));
  osso.updateMatrixWorld(true);
}
