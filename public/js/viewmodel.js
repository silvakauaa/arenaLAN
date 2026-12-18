// Arma em 1ª pessoa: modelos low-poly com mãos e animação procedural (ADS, sway, bob, corrida, recarga, troca, inspeção).
import * as THREE from 'three';
import { vmScene, vmCamera, camera } from './world.js';
import { WEAPONS } from '../shared/weapons.js';
import { clamp, damp, lerp } from './state.js';

const M = {
  metal: new THREE.MeshStandardMaterial({ color: 0x2e3135, roughness: 0.5, metalness: 0.45 }),
  metal2: new THREE.MeshStandardMaterial({ color: 0x45484d, roughness: 0.55, metalness: 0.4 }),
  poly: new THREE.MeshStandardMaterial({ color: 0x34322d, roughness: 0.85, metalness: 0.05 }),
  tan: new THREE.MeshStandardMaterial({ color: 0x8a7a5c, roughness: 0.8 }),
  wood: new THREE.MeshStandardMaterial({ color: 0x6b4a2e, roughness: 0.7 }),
  glove: new THREE.MeshStandardMaterial({ color: 0x2f3129, roughness: 0.9 }),
  sleeve: new THREE.MeshStandardMaterial({ color: 0x55604f, roughness: 0.95 }),
  glass: new THREE.MeshStandardMaterial({ color: 0x6fa0b8, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.12, depthWrite: false }),
  dot: new THREE.MeshBasicMaterial({ color: 0xff2a2a }),
};
function b(parent, w, h, d, x, y, z, m, rx = 0) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  mesh.position.set(x, y, z); mesh.rotation.x = rx; parent.add(mesh); return mesh;
}
function cyl(parent, r, len, x, y, z, m, seg = 12) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), m);
  mesh.rotation.x = Math.PI / 2; mesh.position.set(x, y, z); parent.add(mesh); return mesh;
}
// cada construtor devolve pontos-chave em coordenadas da arma: mira, boca do cano, janela de ejeção
const BUILD = {
  fuzil(g) {
    b(g, 0.058, 0.075, 0.34, 0, 0, -0.05, M.metal);
    b(g, 0.04, 0.018, 0.34, 0, 0.046, -0.06, M.metal2);                 // trilho
    b(g, 0.066, 0.07, 0.27, 0, 0.0, -0.34, M.poly);                     // guarda-mão
    cyl(g, 0.012, 0.26, 0, 0.012, -0.6, M.metal);
    cyl(g, 0.018, 0.06, 0, 0.012, -0.74, M.metal2);                     // quebra-chamas
    b(g, 0.034, 0.1, 0.05, 0, -0.075, 0.07, M.poly, -0.35);             // empunhadura
    b(g, 0.05, 0.07, 0.24, 0, -0.01, 0.25, M.poly);                     // coronha
    b(g, 0.03, 0.018, 0.06, 0, 0.065, -0.02, M.metal);                  // base do red dot
    b(g, 0.044, 0.006, 0.05, 0, 0.112, -0.02, M.metal);                 // moldura vazada (topo e laterais)
    b(g, 0.006, 0.04, 0.05, -0.019, 0.093, -0.02, M.metal);
    b(g, 0.006, 0.04, 0.05, 0.019, 0.093, -0.02, M.metal);
    b(g, 0.032, 0.03, 0.002, 0, 0.093, -0.046, M.glass);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.0022, 6, 4), M.dot); dot.position.set(0, 0.093, -0.06); g.add(dot);
    const mag = new THREE.Group(); mag.position.set(0, -0.06, -0.1); g.add(mag);
    b(mag, 0.045, 0.16, 0.075, 0, -0.07, -0.015, M.metal2, 0.22);
    return { sight: [0, 0.093, -0.02], muzzle: [0, 0.012, -0.78], port: [0.035, 0.02, -0.04], left: [0, -0.04, -0.34], mag };
  },
  smg(g) {
    b(g, 0.056, 0.08, 0.26, 0, 0, -0.04, M.metal);
    b(g, 0.06, 0.06, 0.14, 0, -0.005, -0.23, M.poly);
    cyl(g, 0.014, 0.12, 0, 0.012, -0.36, M.metal);
    b(g, 0.034, 0.1, 0.05, 0, -0.075, 0.06, M.poly, -0.3);
    b(g, 0.025, 0.035, 0.2, 0, 0.0, 0.2, M.metal2);                     // coronha de arame
    b(g, 0.012, 0.03, 0.012, 0, 0.055, -0.15, M.metal);                 // massa de mira
    b(g, 0.03, 0.02, 0.012, 0, 0.052, 0.05, M.metal);                   // alça de mira
    const mag = new THREE.Group(); mag.position.set(0, -0.06, -0.12); g.add(mag);
    b(mag, 0.035, 0.2, 0.05, 0, -0.09, 0, M.metal2, 0.05);
    return { sight: [0, 0.066, 0.05], muzzle: [0, 0.012, -0.43], port: [0.033, 0.02, -0.02], left: [0, -0.1, -0.13], mag };
  },
  escopeta(g) {
    b(g, 0.065, 0.085, 0.3, 0, 0, -0.03, M.metal);
    cyl(g, 0.02, 0.46, 0, 0.022, -0.42, M.metal);
    cyl(g, 0.016, 0.38, 0, -0.022, -0.38, M.metal2);                    // tubo do carregador
    b(g, 0.075, 0.06, 0.18, 0, -0.025, -0.36, M.wood);                  // telha (pump)
    b(g, 0.05, 0.1, 0.26, 0, -0.03, 0.22, M.wood, 0.12);
    b(g, 0.014, 0.014, 0.012, 0, 0.05, -0.62, M.metal2);                // conta de mira
    const mag = new THREE.Group(); mag.position.set(0, -0.04, -0.05); g.add(mag);
    b(mag, 0.03, 0.03, 0.06, 0, -0.02, 0, M.tan);                       // cartucho na mão
    return { sight: [0, 0.058, -0.62], muzzle: [0, 0.022, -0.66], port: [0.036, 0.015, -0.05], left: [0, -0.04, -0.36], mag, pump: true };
  },
  dmr(g) {
    b(g, 0.06, 0.08, 0.38, 0, 0, -0.06, M.poly);
    b(g, 0.064, 0.068, 0.3, 0, 0, -0.38, M.tan);
    cyl(g, 0.013, 0.34, 0, 0.012, -0.69, M.metal);
    b(g, 0.034, 0.1, 0.05, 0, -0.075, 0.08, M.poly, -0.35);
    b(g, 0.055, 0.09, 0.26, 0, -0.015, 0.28, M.tan);
    cyl(g, 0.024, 0.22, 0, 0.088, -0.07, M.metal);                      // luneta
    cyl(g, 0.03, 0.05, 0, 0.088, -0.2, M.metal);
    cyl(g, 0.028, 0.04, 0, 0.088, 0.05, M.metal);
    b(g, 0.02, 0.03, 0.03, 0, 0.055, -0.07, M.metal2);
    const mag = new THREE.Group(); mag.position.set(0, -0.06, -0.12); g.add(mag);
    b(mag, 0.045, 0.11, 0.08, 0, -0.05, 0, M.metal2, 0.1);
    return { sight: [0, 0.088, 0.08], muzzle: [0, 0.012, -0.87], port: [0.035, 0.02, -0.04], left: [0, -0.04, -0.4], mag };
  },
  sniper(g) {
    b(g, 0.06, 0.075, 0.42, 0, 0, -0.06, M.metal);
    cyl(g, 0.014, 0.5, 0, 0.012, -0.5, M.metal);
    cyl(g, 0.022, 0.08, 0, 0.012, -0.77, M.metal2);
    b(g, 0.07, 0.08, 0.5, 0, -0.03, -0.2, M.poly);
    b(g, 0.034, 0.1, 0.05, 0, -0.08, 0.1, M.poly, -0.3);
    b(g, 0.06, 0.1, 0.3, 0, -0.02, 0.32, M.poly);
    cyl(g, 0.028, 0.3, 0, 0.095, -0.08, M.metal);
    cyl(g, 0.036, 0.07, 0, 0.095, -0.25, M.metal);
    cyl(g, 0.032, 0.05, 0, 0.095, 0.09, M.metal);
    const bolt = b(g, 0.07, 0.015, 0.015, 0.05, 0.025, 0.04, M.metal2);  // ferrolho
    const mag = new THREE.Group(); mag.position.set(0, -0.07, -0.08); g.add(mag);
    b(mag, 0.05, 0.06, 0.09, 0, -0.03, 0, M.metal2);
    return { sight: [0, 0.095, 0.1], muzzle: [0, 0.012, -0.82], port: [0.04, 0.03, 0.0], left: [0, -0.05, -0.32], mag, bolt };
  },
  pistola(g) {
    b(g, 0.036, 0.04, 0.2, 0, 0.02, -0.06, M.metal);                    // ferrolho
    b(g, 0.032, 0.03, 0.17, 0, -0.012, -0.05, M.poly);
    b(g, 0.032, 0.11, 0.05, 0, -0.07, 0.03, M.poly, -0.25);
    b(g, 0.006, 0.012, 0.006, 0, 0.047, -0.15, M.metal2);
    b(g, 0.026, 0.012, 0.008, 0, 0.046, 0.02, M.metal2);
    const mag = new THREE.Group(); mag.position.set(0, -0.08, 0.035); g.add(mag);
    b(mag, 0.026, 0.1, 0.04, 0, -0.03, 0, M.metal2, -0.25);
    return { sight: [0, 0.05, 0.02], muzzle: [0, 0.02, -0.17], port: [0.02, 0.03, -0.04], left: [-0.01, -0.06, 0.04], mag, slide: true };
  },
};

// mãos e antebraços
function arms(g, spec) {
  const right = new THREE.Group(); g.add(right);
  b(right, 0.07, 0.085, 0.1, 0.012, -0.075, 0.075, M.glove);
  const ra = b(right, 0.085, 0.085, 0.34, 0.06, -0.13, 0.27, M.sleeve); ra.rotation.set(0.35, -0.25, 0);
  const left = new THREE.Group(); left.position.set(...spec.left); g.add(left);
  b(left, 0.075, 0.06, 0.11, -0.012, -0.025, 0, M.glove);
  const la = b(left, 0.085, 0.085, 0.36, -0.08, -0.1, 0.16, M.sleeve); la.rotation.set(0.45, 0.45, 0);
  return { right, left, leftBase: left.position.clone() };
}

export const VM = {
  root: new THREE.Group(),     // sway/posição global
  guns: new Map(),             // índice da arma -> {g, spec, hands}
  cur: -1,
  flash: null, flashT: 0,
};
vmCamera.add(VM.root);
// clarão da boca do cano (sprite aditivo)
{
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d');
  const grd = x.createRadialGradient(64, 64, 2, 64, 64, 60);
  grd.addColorStop(0, 'rgba(255,240,180,1)'); grd.addColorStop(0.5, 'rgba(255,178,40,0.95)'); grd.addColorStop(1, 'rgba(255,90,10,0.35)');
  x.fillStyle = grd;
  x.beginPath(); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, r = i % 2 ? 20 : i % 4 ? 44 : 63; x.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); } x.fill();
  x.fillStyle = '#fffbe6'; x.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, r = i % 2 ? 11 : 24; x.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); } x.fill();
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; VM.flashTex = tex;
  VM.flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  VM.flash.visible = false;
}
function buildBoxViewmodels() {
  for (let i = 0; i < WEAPONS.length; i++) {
    const g = new THREE.Group();
    const spec = BUILD[WEAPONS[i].id](g);
    const hands = arms(g, spec);
    spec.magBase = spec.mag.position.clone();
    g.traverse(o => { if (o.isMesh) { o.castShadow = false; o.frustumCulled = false; } });
    g.visible = false;
    VM.root.add(g);
    VM.guns.set(i, { g, spec, hands });
  }
}
function showBoxWeapon(i) {
  for (const [k, v] of VM.guns) v.g.visible = k === i;
  VM.cur = i;
  const v = VM.guns.get(i);
  if (v && VM.flash.parent !== v.g) { v.g.add(VM.flash); VM.flash.position.set(...v.spec.muzzle); }
}
function boxMuzzleFlash() {
  VM.flashT = 0.045;
  VM.flash.visible = true;
  VM.flash.material.rotation = Math.random() * Math.PI;
  const s = 0.12 + Math.random() * 0.08;
  VM.flash.scale.set(s, s, s);
}
// posição da boca do cano / janela de ejeção no mundo (o vmCamera "coincide" com a câmera principal)
const _v = new THREE.Vector3();
function boxVmToWorld(local, out = new THREE.Vector3()) {
  const v = VM.guns.get(VM.cur);
  if (!v) return out.copy(camera.position);
  v.g.updateWorldMatrix(true, false);
  _v.set(...local).applyMatrix4(v.g.matrixWorld);   // coordenadas da cena da arma (= espaço da câmera)
  return out.copy(_v).applyMatrix4(camera.matrixWorld);
}
const boxMuzzleWorld = out => boxVmToWorld(VM.guns.get(VM.cur)?.spec.muzzle || [0, 0, -0.5], out);
const boxPortWorld = out => boxVmToWorld(VM.guns.get(VM.cur)?.spec.port || [0, 0, 0], out);

// estado de animação (molas)
const A = { swayX: 0, swayY: 0, bob: 0, kickZ: 0, kickRX: 0, kickRZ: 0, sprint: 0, land: 0, inspect: 0, switchK: 0, leanK: 0, pump: 0 };
const HIP = new THREE.Vector3(0.19, -0.19, -0.52);
// s: { ads, sprint, speed, ground, lookDX, lookDY, reload (0..1 ou -1), reloadEmpty, switching (0..1), inspect (0..1 ou -1),
//      land, lean, crouch, breath, scoped, visible }
function updateBoxViewmodel(dt, s, time) {
  const v = VM.guns.get(VM.cur);
  if (!v) return;
  VM.root.visible = s.visible && !s.scoped;
  if (VM.flashT > 0) { VM.flashT -= dt; if (VM.flashT <= 0) VM.flash.visible = false; }
  const ads = s.ads, hip = 1 - ads;
  // sway: a arma "atrasa" em relação ao mouse
  A.swayX = damp(A.swayX, clamp(-s.lookDX * 0.0016, -0.07, 0.07), 9, dt);
  A.swayY = damp(A.swayY, clamp(-s.lookDY * 0.0016, -0.07, 0.07), 9, dt);
  // balanço ao andar
  if (s.ground) A.bob += dt * (s.speed * 1.35 + 0.5);
  const bobAmp = Math.min(1, s.speed / 6) * (0.2 + 0.8 * hip);
  const bx = Math.sin(A.bob) * 0.012 * bobAmp, by = -Math.abs(Math.cos(A.bob)) * 0.014 * bobAmp;
  const idle = Math.sin(time * 1.4) * 0.002 * (1 - s.speed / 8);
  A.sprint = damp(A.sprint, s.sprint, 10, dt);
  A.land = damp(A.land, 0, 8, dt); if (s.land) A.land = Math.min(A.land + s.land, 0.12);
  A.kickZ = damp(A.kickZ, 0, 16, dt); A.kickRX = damp(A.kickRX, 0, 14, dt); A.kickRZ = damp(A.kickRZ, 0, 12, dt);
  A.leanK = damp(A.leanK, s.lean, 10, dt);
  // posição: interpola quadril -> mira (alinha a mira da arma ao centro da tela)
  const sp = v.spec.sight;
  const adsPos = new THREE.Vector3(-sp[0], -sp[1], -0.2 - sp[2] * 0.2 + (WEAPONS[VM.cur].scope ? 0.05 : 0));
  const pos = HIP.clone().lerp(adsPos, ads);
  pos.x += bx + A.swayX * (0.3 + 0.7 * hip) * 0.6 + A.sprint * 0.04;
  pos.y += by + idle + A.swayY * 0.5 - A.land - A.sprint * 0.05 - s.crouch * 0.008 * hip;
  pos.z += A.kickZ;
  // respiração (mira com luneta)
  if (s.breath) { pos.x += Math.sin(time * 1.1) * 0.0025 * s.breath; pos.y += Math.sin(time * 2.2) * 0.0018 * s.breath; }
  v.g.position.copy(pos);
  let rx = A.kickRX + A.swayY * 1.5 * hip - A.sprint * 0.45, ry = A.swayX * 2 * hip + A.sprint * 0.75, rz = A.kickRZ + A.sprint * 0.35 + A.leanK * 0.25 * hip;
  // troca de arma: abaixa e sobe
  if (s.switching > 0) { const k = Math.sin(s.switching * Math.PI); rx -= k * 1.1; v.g.position.y -= k * 0.25; }
  // inspeção: gira a arma para o lado
  A.inspect = damp(A.inspect, s.inspect > 0 ? Math.sin(Math.min(1, s.inspect) * Math.PI) : 0, 6, dt);
  ry += A.inspect * 0.9; rz += A.inspect * 0.5; v.g.position.x += A.inspect * 0.05;
  // recarga: inclina, carregador sai, mão esquerda busca outro e encaixa; vazia = puxa o ferrolho
  const mag = v.spec.mag, left = v.hands.left;
  mag.position.copy(v.spec.magBase); mag.visible = true; left.position.copy(v.hands.leftBase);
  if (s.reload >= 0) {
    const r = s.reload;
    const tilt = Math.sin(Math.min(1, r * 1.15) * Math.PI);
    rz += tilt * 0.5; rx += tilt * 0.18; v.g.position.y -= tilt * 0.03;
    if (r < 0.3) { const k = r / 0.3; mag.position.y -= k * k * 0.3; mag.visible = k < 0.95; }
    else if (r < 0.62) { const k = (r - 0.3) / 0.32; mag.position.y -= (1 - k) * 0.25; mag.position.x -= (1 - k) * 0.05;
                         left.position.y += (Math.sin(k * Math.PI) * -0.2); left.position.x -= Math.sin(k * Math.PI) * 0.05; }
    else if (r < 0.75) { const k = (r - 0.62) / 0.13; mag.position.y -= (1 - k) * 0.03; left.position.y -= (1 - k) * 0.03; }
    else if (s.reloadEmpty) { const k = (r - 0.75) / 0.25; const pull = Math.sin(k * Math.PI);
                              rz -= pull * 0.15; v.g.position.z += pull * 0.02; left.position.set(0.05, 0.05 - pull * 0.02, 0.05 + pull * 0.08); }
    if (v.spec.pump) { left.position.copy(v.hands.leftBase); left.position.z += Math.sin(r * Math.PI * 6) * 0.03; }
  }
  // escopeta: bombeia depois do tiro
  if (v.spec.pump && A.pump > 0) { A.pump -= dt; const k = Math.sin(clamp(1 - A.pump / 0.45, 0, 1) * Math.PI); left.position.z += k * 0.08; }
  if (v.spec.bolt && A.pump > 0) { A.pump -= dt; const k = Math.sin(clamp(1 - A.pump / 0.6, 0, 1) * Math.PI); v.spec.bolt.position.z = 0.04 + k * 0.08; rz -= k * 0.12; }
  v.g.rotation.set(rx, ry, rz);
  // FOV da arma acompanha levemente a mira
  vmCamera.fov = lerp(54, WEAPONS[VM.cur].scope ? 38 : 44, ads);
  vmCamera.updateProjectionMatrix();
}
function boxVmKick(W) {
  const r = W.recoil;
  A.kickZ += 0.035 + r.scale * 2.2;
  A.kickRX += r.scale * 6 * (0.8 + Math.random() * 0.4);
  A.kickRZ += (Math.random() - 0.5) * r.h * 0.04;
  if (W.id === 'escopeta') A.pump = 0.45;
  if (W.id === 'sniper') A.pump = 0.6;
}

// ======================================================================
// 1ª pessoa com os braços do rig (manequim CC0) e armas reais (CC0) — usado quando os assets carregaram.
import { A as AS } from './assets.js';
import { buildGun } from './gunskins.js';
import { S } from './settings.js';
import * as R from './rig.js';
import { GUN_SPECS } from './gunspecs.js';
import { SKINS } from '../shared/weapons.js';

export const FP = { rig: null, holder: null, id: null, sightOff: new THREE.Vector3(), cur: -1, skin: 0, camo: 0, camo2: 0, accent: 0xffb21a, eyeFix: new THREE.Vector3() };
const HIPS = { pistola: [0.13, -0.17, -0.44], smg: [0.16, -0.2, -0.46], fuzil: [0.17, -0.2, -0.42], escopeta: [0.17, -0.2, -0.43], dmr: [0.18, -0.21, -0.48], sniper: [0.18, -0.22, -0.48] };
const S2 = { swayX: 0, swayY: 0, bob: 0, kickZ: 0, kickRX: 0, kickRZ: 0, sprint: 0, land: 0, inspect: 0, lean: 0, pump: 0 };
function fpBuild(skin = 0) {
  if (FP.rig) VM.root.remove(FP.rig.root);
  const sk = SKINS[skin] || SKINS[0];
  FP.rig = R.createRig(AS.soldier, { main: sk.main, joints: sk.joints, accent: FP.accent }, 'bracos');
  for (const m of FP.rig.meshes) { m.castShadow = false; m.frustumCulled = false; }
  FP.rig.root.rotation.y = Math.PI;
  FP.rig.root.scale.setScalar(0.9);
  VM.root.add(FP.rig.root);
  FP.skin = skin; FP.id = null;
}
export function setFirstPersonLook(skin, camo, camo2 = 0) {
  if (!AS.ok) return;
  if (!FP.rig || skin !== FP.skin) fpBuild(skin);
  if (camo !== FP.camo || camo2 !== FP.camo2) { FP.camo = camo; FP.camo2 = camo2; FP.id = null; }
  const i = VM.cur; VM.cur = -1; if (i >= 0) showWeapon(i);
}
function fpShow(i) {
  const id = WEAPONS[i].id;
  if (FP.id === id) return;
  if (!FP.rig) fpBuild(FP.skin);
  const g = buildGun(id, WEAPONS[i].slot === 1 ? FP.camo2 : FP.camo, true);
  R.attachGun(FP.rig, g, GUN_SPECS[id]);
  FP.holder = FP.rig.gun;
  FP.holder.traverse(o => { if (o.isMesh) { o.castShadow = false; o.frustumCulled = false; } });
  // olho na origem: alinha a cabeça do rig (pose de repouso) com a câmera
  FP.rig.root.position.set(0, 0, 0); VM.root.updateMatrixWorld(true);
  const eye = FP.rig.bones.Head.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.08, -0.12));
  const local = VM.root.worldToLocal(eye.clone());
  FP.rig.root.position.sub(local);
  // a arma passa a viver no espaço da câmera
  VM.root.add(FP.holder);
  FP.holder.position.set(0, 0, 0); FP.holder.quaternion.set(0, 1, 0, 0); FP.holder.updateMatrixWorld(true);
  FP.sightOff.copy(FP.holder.worldToLocal(FP.holder.userData.sight.getWorldPosition(new THREE.Vector3())));
  if (VM.flash.parent) VM.flash.parent.remove(VM.flash);
  FP.holder.userData.muzzle.add(VM.flash);
  VM.flash.position.set(0, 0, 0);
  FP.flashK = FP.holder.userData.muzzle.getWorldScale(new THREE.Vector3()).x;
  FP.id = id;
}
function fpUpdate(dt, s, time) {
  if (!FP.holder) return;
  VM.root.visible = s.visible && !s.scoped;
  if (VM.flashT > 0) { VM.flashT -= dt; if (VM.flashT <= 0) VM.flash.visible = false; }
  const id = FP.id, W = WEAPONS[VM.cur];
  const ads = s.ads, hip = 1 - ads;
  S2.swayX = damp(S2.swayX, clamp(-s.lookDX * 0.0016, -0.07, 0.07), 9, dt);
  S2.swayY = damp(S2.swayY, clamp(-s.lookDY * 0.0016, -0.07, 0.07), 9, dt);
  if (s.ground) S2.bob += dt * (s.speed * 1.35 + 0.5);
  const bobAmp = Math.min(1, s.speed / 6) * (0.15 + 0.85 * hip);
  S2.sprint = damp(S2.sprint, s.sprint, 10, dt);
  S2.land = damp(S2.land, 0, 8, dt); if (s.land) S2.land = Math.min(S2.land + s.land, 0.1);
  S2.kickZ = damp(S2.kickZ, 0, 16, dt); S2.kickRX = damp(S2.kickRX, 0, 14, dt); S2.kickRZ = damp(S2.kickRZ, 0, 12, dt);
  S2.lean = damp(S2.lean, s.lean, 10, dt);
  S2.inspect = damp(S2.inspect, s.inspect > 0 ? Math.sin(Math.min(1, s.inspect) * Math.PI) : 0, 6, dt);
  // rotação da arma: frente = -Z (quaternion de 180° em Y) + sway/recuo/corrida/recarga
  let rx = S2.kickRX + S2.swayY * 1.2 * hip - S2.sprint * 0.5, ry = S2.swayX * 1.6 * hip + S2.sprint * 0.7 + S2.inspect * 0.9, rz = S2.kickRZ + S2.sprint * 0.3 + S2.lean * 0.2 * hip + S2.inspect * 0.5;
  let reloadTilt = 0;
  if (s.reload >= 0) { reloadTilt = Math.sin(Math.min(1, s.reload * 1.1) * Math.PI); rz += reloadTilt * 0.55; rx += reloadTilt * 0.25; }
  if (s.switching > 0) rx -= Math.sin(s.switching * Math.PI) * 1.1;
  if (S2.pump > 0) { S2.pump -= dt; const k = Math.sin(Math.max(0, Math.min(1, 1 - S2.pump / 0.5)) * Math.PI); rx += k * 0.12; }
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, Math.PI + ry, rz, 'YXZ'));
  FP.holder.quaternion.copy(q);
  // posição: quadril -> mira (ponto de mira da arma no eixo da câmera)
  const hipP = new THREE.Vector3(...(HIPS[id] || HIPS.fuzil));
  const adsP = new THREE.Vector3(0, 0, -(W.scope ? 0.24 : id === 'pistola' ? 0.3 : 0.22)).sub(FP.sightOff.clone().applyQuaternion(q));
  const pos = hipP.lerp(adsP, ads);
  pos.x += Math.sin(S2.bob) * 0.012 * bobAmp + S2.swayX * 0.4 * hip + S2.sprint * 0.03;
  pos.y += -Math.abs(Math.cos(S2.bob)) * 0.014 * bobAmp + Math.sin(time * 1.4) * 0.002 * hip + S2.swayY * 0.3 * hip - S2.land - S2.sprint * 0.06 - reloadTilt * 0.04;
  pos.z += S2.kickZ;
  if (s.switching > 0) pos.y -= Math.sin(s.switching * Math.PI) * 0.25;
  if (s.breath) { pos.x += Math.sin(time * 1.1) * 0.0025 * s.breath; pos.y += Math.sin(time * 2.2) * 0.0018 * s.breath; }
  FP.holder.position.copy(pos);
  FP.holder.updateMatrixWorld(true);
  // braços: pose base + IK até a arma; na recarga a mão esquerda vai ao carregador e volta
  R.updateMixer(FP.rig, dt);
  let extra = null, magDrop = 0; const wLeft = S2.sprint > 0.6 ? 0.6 : 1;
  if (s.reload >= 0 && FP.holder.userData.mag) {
    const r = s.reload;
    const magW = FP.holder.userData.mag.getWorldPosition(new THREE.Vector3());
    const foreW = FP.holder.userData.fore.getWorldPosition(new THREE.Vector3());
    const toMag = magW.sub(foreW);
    let k = 0, drop = 0;
    if (r < 0.25) k = r / 0.25; else if (r < 0.45) { k = 1; drop = (r - 0.25) / 0.2; } else if (r < 0.65) { k = 1; drop = 1 - (r - 0.45) / 0.2; } else if (r < 0.8) k = 1 - (r - 0.65) / 0.15;
    extra = toMag.multiplyScalar(k).add(new THREE.Vector3(0, -0.22 * Math.sin(drop * Math.PI / 2), 0.05 * drop));
    magDrop = r > 0.22 && r < 0.66 ? Math.sin(drop * Math.PI / 2) : 0;
  }
  // o carregador acompanha a mão: sai, some fora da tela e volta cheio
  const mag = FP.holder.userData.magMesh;
  if (mag) { mag.position.y = -magDrop * 0.3 / (mag.parent.scale.x || 1); mag.rotation.z = -magDrop * 0.4; }
  R.handsToGun(FP.rig, wLeft, extra);
  vmCamera.fov = lerp(64, W.scope ? 38 : 46, ads);
  vmCamera.updateProjectionMatrix();
}
const _w = new THREE.Vector3();
function fpPoint(k, out) {
  const o = FP.holder?.userData[k];
  if (!o) return out.copy(camera.position);
  VM.root.updateMatrixWorld(true);
  return out.copy(o.getWorldPosition(_w)).applyMatrix4(camera.matrixWorld);
}
// ---------- Dispatchers
export function buildViewmodels() { buildBoxViewmodels(); }
export function showWeapon(i) {
  if (AS.ok) {
    for (const [, v] of VM.guns) v.g.visible = false;
    VM.cur = i; fpShow(i); return;
  }
  showBoxWeapon(i);
}
export function muzzleFlash() {
  VM.flashT = 0.05; VM.flash.visible = true; VM.flash.material.rotation = Math.random() * Math.PI;
  VM.flash.material.opacity = S.lessFlash ? 0.3 : 1;
  if (AS.ok) VM.flash.scale.setScalar((0.16 + Math.random() * 0.09) / FP.flashK);
  else { const s = 0.12 + Math.random() * 0.08; VM.flash.scale.set(s, s, s); }
}
export const muzzleWorld = out => (AS.ok ? fpPoint('muzzle', out) : boxMuzzleWorld(out));
export const portWorld = out => (AS.ok ? fpPoint('sight', out) : boxPortWorld(out));
export function updateViewmodel(dt, s, time) { return AS.ok ? fpUpdate(dt, s, time) : updateBoxViewmodel(dt, s, time); }
export function vmKick(W) {
  if (!AS.ok) return boxVmKick(W);
  const r = W.recoil;
  S2.kickZ += 0.03 + r.scale * 2; S2.kickRX += r.scale * 5 * (0.8 + Math.random() * 0.4); S2.kickRZ += (Math.random() - 0.5) * r.h * 0.04;
  if (W.id === 'escopeta' || W.id === 'sniper') S2.pump = 0.5;
}
