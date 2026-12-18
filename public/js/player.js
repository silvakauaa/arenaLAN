// Jogador local: entrada, movimento (posturas, corrida tática, deslizar, escalar, inclinar), armas, granadas e câmera.
import * as THREE from 'three';
import { G, on, emit, clamp, damp, lerp, rand } from './state.js';
import { S } from './settings.js';
import { camera, post } from './world.js';
import { send, renderTime } from './net.js';
import { POSTURES, GRAVITY, move, free, findMantle, groundMaterial, rayWorldHit, rayWorld, rayBox, playerBoxes } from '../shared/map.js';
import { WEAPONS, GRENADES, GRENADE_SPEED, MELEE, PERKS, reloadTime } from '../shared/weapons.js';
import { buildViewmodels, showWeapon, muzzleFlash, updateViewmodel, vmKick, muzzleWorld, portWorld, setFirstPersonLook } from './viewmodel.js';
import * as FX from './fx.js';
import * as AU from './audio.js';

const me = G.me;
export const keys = {};
export const W = {
  slots: [], cur: 0, nextShot: 0, reloadStart: 0, reloadEnd: 0, reloadSlot: -1, reloadEmpty: false, reloadSfx: 0,
  switchStart: -9, switchDur: 0.4, inspectStart: -9, trigger: false, aimHeld: false, adsK: 0, burst: 0, lastFire: -9,
  recP: 0, recY: 0, camP: 0, camY: 0, shake: 0, nades: 0, nadeAt: 0, meleeStart: -9, meleeHit: false, avail: new Set(), semiReady: true,
  breath: 4, sprintBlock: 0, lookDX: 0, lookDY: 0, hitAt: -9,
};
const slot = () => W.slots[W.cur];
const weapon = () => WEAPONS[slot()?.w ?? 0];
const perk = () => PERKS[me.lo.k]?.id;
const t = () => G.nowS;
const active = () => me.alive && G.matchState === 'play' && (G.locked || G.test) && !G.typing && !G.killcam;
const bind = code => Object.keys(S.keys).find(k => S.keys[k] === code);

buildViewmodels();

// ---------- Entrada
let lastShiftTap = -9, jumpPressed = false;
addEventListener('keydown', e => {
  if (!G.joined || G.typing) return;
  if (e.code === 'Tab' || e.code === 'Space') e.preventDefault();
  if (keys[e.code]) return;   // auto-repetição
  keys[e.code] = true;
  if (!active()) return;
  switch (bind(e.code)) {
    case 'recarregar': reload(); break;
    case 'granada': throwNade(); break;
    case 'coronhada': melee(); break;
    case 'inspecionar': if (!busy()) W.inspectStart = t(); break;
    case 'agachar': onCrouch(); break;
    case 'deitar': onProne(); break;
    case 'pular': jumpPressed = true; break;
    case 'correr':
      if (me.sprint && t() - lastShiftTap < 0.35 && me.tacCool <= 0) { me.tac = 1.8; me.tacCool = 6; }
      lastShiftTap = t(); break;
    case 'radar': useStreak('radar'); break;
    case 'morteiro': useStreak('morteiro'); break;
    case 'drone': useStreak('drone'); break;
  }
  if (e.code === 'Digit1') switchTo(0);
  if (e.code === 'Digit2') switchTo(1);
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; W.trigger = false; W.aimHeld = false; });
addEventListener('mousedown', e => {
  if (!active()) return;
  if (e.button === 0) { W.trigger = true; W.semiReady = true; tryFire(); }
  if (e.button === 2) W.aimHeld = true;
});
addEventListener('mouseup', e => { if (e.button === 0) { W.trigger = false; W.semiReady = true; W.burst = 0; } if (e.button === 2) W.aimHeld = false; });
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('wheel', e => { if (active()) switchTo(W.cur === 0 ? 1 : 0); });
addEventListener('mousemove', e => {
  if (!G.locked || !me.alive || G.killcam) return;
  const zoom = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) / Math.tan(THREE.MathUtils.degToRad(baseVFov()) / 2);
  const k = 0.0022 * S.sens * lerp(1, S.adsSens * zoom, W.adsK);
  me.yaw -= e.movementX * k;
  me.pitch = clamp(me.pitch - e.movementY * k * (S.invertY ? -1 : 1), -1.5, 1.5);
  W.lookDX += e.movementX; W.lookDY += e.movementY;
});
// liberação do pointer lock zera as teclas
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement) { for (const k in keys) keys[k] = false; W.trigger = false; W.aimHeld = false; } });

// ---------- Posturas
function canHeight(h) { return free(me.pos.x, me.pos.y, me.pos.z, h); }
function onCrouch() {
  if (me.ps === 0) {
    const sp = Math.hypot(me.vel.x, me.vel.z);
    if (me.sprint && sp > 6.5 && me.ground) { me.slide = 0.8; me.slideDir = { x: me.vel.x / sp, z: me.vel.z / sp }; me.sprint = false; me.tac = 0; AU.footstep(groundMaterial(me.pos.x, me.pos.y, me.pos.z), null, 1, true); }
    me.ps = 1;
  } else if (me.ps === 1) { if (canHeight(POSTURES[0].h)) { me.ps = 0; me.slide = 0; } }
  else if (canHeight(POSTURES[1].h)) me.ps = 1;
  AU.clothSfx();
}
function onProne() {
  if (me.ps === 2) { if (canHeight(POSTURES[1].h)) me.ps = 1; }
  else { me.ps = 2; me.slide = 0; me.proneLock = t() + 0.45; }
  AU.clothSfx();
}

// ---------- Armas
const busy = () => W.reloadEnd > 0 || t() < W.switchStart + W.switchDur || W.nadeAt > 0 || !!me.mantle || t() < W.meleeStart + MELEE.rate;
function reload() {
  const s = slot();
  if (!s || !me.alive || W.reloadEnd || s.res <= 0 || s.mag >= WEAPONS[s.w].mag || W.nadeAt || t() < W.meleeStart + MELEE.rate) return;
  const dur = reloadTime(WEAPONS[s.w], s.mag === 0, perk());
  W.reloadStart = t(); W.reloadEnd = t() + dur; W.reloadEmpty = s.mag === 0; W.reloadSlot = W.cur; W.reloadSfx = 0;
  W.inspectStart = -9;
  send({ t: 'rl', w: s.w });
}
// interrompe a recarga e avisa o servidor, que senão recusaria os próximos tiros desta arma
function cancelReload() {
  if (!W.reloadEnd) return;
  W.reloadEnd = 0;
  send({ t: 'rc', w: W.slots[W.reloadSlot].w });
}
function melee() {
  if (!me.alive || W.nadeAt || me.mantle || t() < W.meleeStart + MELEE.rate) return;
  cancelReload();
  W.meleeStart = t(); W.meleeHit = false; W.inspectStart = -9; W.burst = 0;
  AU.meleeSfx(null);
}
function switchTo(i) {
  if (i === W.cur || !W.slots[i] || !me.alive || W.nadeAt) return;
  cancelReload(); W.cur = i; W.switchStart = t(); W.switchDur = WEAPONS[W.slots[i].w].id === 'pistola' ? 0.3 : 0.42;
  W.inspectStart = -9; W.burst = 0;
  showWeapon(W.slots[i].w);
  AU.clothSfx();
}
function throwNade() {
  if (!me.alive || W.nades <= 0 || W.nadeAt || me.mantle || t() < W.meleeStart + MELEE.rate) return;
  cancelReload(); W.nadeAt = t() + 0.28; W.inspectStart = -9;
  AU.clothSfx();
}
function useStreak(id) {
  if (!W.avail.has(id)) return;
  const m = { t: 'ks', i: id };
  if (id === 'morteiro') {
    const d = aimDir(), o = [camera.position.x, camera.position.y, camera.position.z];
    const dist = Math.min(150, rayWorld(o, d, 150));
    m.x = o[0] + d[0] * dist; m.z = o[2] + d[2] * dist;
  }
  send(m);
}
const _d = new THREE.Vector3(), _r = new THREE.Vector3(), _u = new THREE.Vector3(), _v = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3();
function aimDir() {
  const p = me.pitch + W.recP, y = me.yaw + W.recY;
  return [-Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p)];
}
export function currentSpread() {
  const Wd = weapon(), sp = Math.hypot(me.vel.x, me.vel.z);
  let s = lerp(Wd.spread.hip, Wd.spread.ads, W.adsK);
  s += Wd.spread.move * Math.min(1, sp / 6) * (1 - W.adsK * 0.6);
  if (!me.ground && !me.mantle) s += Wd.spread.air;
  if (me.ps > 0) s *= me.ps === 2 ? 0.6 : 0.8;
  s += Math.min(W.burst, 10) * 0.0012 * (1 - W.adsK * 0.7);
  return s;
}
function tryFire() {
  const s = slot(), Wd = weapon();
  if (!s || !active() || t() < W.nextShot || busy() || me.sprintK > 0.35 || t() < W.sprintBlock) {
    if (me.sprint && W.trigger) { me.sprint = false; me.tac = 0; W.sprintBlock = t() + 0.12; }
    return;
  }
  if (!Wd.auto && !W.semiReady) return;
  if (s.mag <= 0) {
    AU.emptySfx(); W.nextShot = t() + 0.3; W.semiReady = false;
    if (s.res > 0) reload();
    return;
  }
  W.inspectStart = -9;
  // agenda a partir do horário previsto, não de "agora": senão a cadência cai junto com o FPS
  s.mag--; W.nextShot = Math.max(W.nextShot, t() - Math.min(G.dt, Wd.rate * 0.5)) + Wd.rate; W.burst++; W.lastFire = t(); W.semiReady = false;
  const spread = currentSpread();
  const base = aimDir();
  _d.set(...base);
  _r.set(Math.cos(me.yaw + W.recY), 0, -Math.sin(me.yaw + W.recY));
  _u.crossVectors(_r, _d).normalize();
  const o = [camera.position.x, camera.position.y, camera.position.z];
  camera.updateMatrixWorld(true);
  const muzzle = muzzleWorld(new THREE.Vector3());
  const dirs = [];
  for (let p = 0; p < Wd.pellets; p++) {
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * spread;
    _v.copy(_d).addScaledVector(_r, Math.cos(a) * r).addScaledVector(_u, Math.sin(a) * r).normalize();
    const d = [_v.x, _v.y, _v.z];
    dirs.push(d.map(v => Math.round(v * 1e5) / 1e5));
    // traçado local só para o efeito visual; o acerto quem decide é o servidor
    const hit = rayWorldHit(o, d, Wd.range[1] * 3);
    let best = hit.t, flesh = false;
    for (const other of G.others.values()) {
      if (!other.alive || !other.c || other.ally) continue;
      for (const hb of playerBoxes(other.c.x, other.c.y, other.c.z, other.c.ps, other.c.yaw)) {
        const tt = rayBox(o, d, hb.b);
        if (tt !== null && tt < best) { best = tt; flesh = true; }
      }
    }
    const end = [o[0] + d[0] * best, o[1] + d[1] * best, o[2] + d[2] * best];
    if (flesh) FX.blood(end); else if (hit.mat) FX.impact(end, hit.n, hit.mat);
    if (p < 3) FX.tracer(muzzle, _a.set(...end), Wd.tracer);
  }
  send({ t: 'sh', w: s.w, o: o.map(v => Math.round(v * 1000) / 1000), d: dirs, rt: +renderTime().toFixed(4) });
  // recuo: padrão vertical fixo + horizontal aleatório; câmera tem um "soco" visual separado
  const rc = Wd.recoil, idx = Math.min(W.burst - 1, rc.v.length - 1);
  const mul = (1 - W.adsK * 0.15) * (me.ps === 2 ? 0.6 : me.ps === 1 ? 0.85 : 1);
  W.recP += rc.v[idx] * rc.scale * mul;
  W.recY += (rc.drift + (Math.random() - 0.5) * 2 * rc.h) * rc.scale * 0.6 * mul;
  W.camP += rc.scale * 1.4; W.camY += (Math.random() - 0.5) * rc.scale;
  vmKick(Wd); muzzleFlash();
  if (!(Wd.scope && W.adsK > 0.8)) FX.flashLight(muzzle, 4, 0.05, 9);
  AU.shot(Wd.sound, null, true);
  const ejectDelay = Wd.id === 'escopeta' ? 0.35 : Wd.id === 'sniper' ? 0.55 : 0;
  const eject = () => { camera.updateMatrixWorld(true); FX.ejectShell(portWorld(new THREE.Vector3()), _b.set(Math.cos(me.yaw), 0, -Math.sin(me.yaw)), new THREE.Vector3(0, 1, 0), me.pos.y, Wd.id === 'escopeta'); };
  if (ejectDelay) setTimeout(eject, ejectDelay * 1000); else eject();
  if (s.mag === 0 && s.res > 0) setTimeout(reload, 250);
}

// ---------- Eventos do servidor
on('sp', m => {
  Object.assign(me.pos, { x: m.x, y: m.y, z: m.z }); Object.assign(me.vel, { x: 0, y: 0, z: 0 });
  me.yaw = m.yaw; me.pitch = 0; me.alive = true; me.hp = 100; me.ps = 0; me.slide = 0; me.mantle = null; me.tac = 0; me.lean = 0;
  me.lo = m.lo;
  W.slots = m.guns.map(([w, mag, res]) => ({ w, mag, res }));
  W.cur = 0; W.nades = m.nd; W.reloadEnd = 0; W.nadeAt = 0; W.meleeStart = -9; W.nextShot = 0; W.recP = W.recY = 0; W.burst = 0; W.switchStart = t();
  setFirstPersonLook(m.lo.sk | 0, m.lo.cm | 0);
  showWeapon(W.slots[0].w);
  AU.setLowHealth(false);
  post.damage = 0;
});
on('cor', m => { Object.assign(me.pos, { x: m.x, y: m.y, z: m.z }); Object.assign(me.vel, { x: 0, y: 0, z: 0 }); me.mantle = null; });
on('dmg', m => {
  me.hp = m.hp; me.hurtAt = t();
  addShake(m.ex ? 0.06 : 0.012);
  AU.hurtSfx();
});
on('kill', m => {
  if (m.v === G.myId) { me.alive = false; me.deadAt = t(); W.trigger = false; W.aimHeld = false; AU.setLowHealth(false); }
});
on('stk', m => { if (m.on) { W.avail.add(m.i); AU.uiSfx('chime'); } else W.avail.delete(m.i); });
on('end', () => { me.alive = false; W.trigger = false; });
export function addShake(a) { W.shake = Math.min(0.12, W.shake + a); }

// ---------- Atualização por quadro
const baseVFov = () => 2 * THREE.MathUtils.radToDeg(Math.atan(Math.tan(THREE.MathUtils.degToRad(S.fov) / 2) / (16 / 9)));
let sendAcc = 0, wasGround = true, lastVy = 0;
export function updatePlayer(dt) {
  const now = t();
  const act = active();
  const Wd = weapon();
  // regeneração (espelho do servidor; o valor oficial chega pelos snapshots)
  if (me.alive && G.me.serverHp !== undefined) me.hp = G.me.serverHp;
  AU.setLowHealth(me.alive && me.hp < 35);
  post.damage = damp(post.damage, me.alive ? clamp((50 - me.hp) / 50, 0, 1) * 0.7 : 0, 3, dt);

  // --- intenção de movimento
  const f = act ? (keys[S.keys.frente] ? 1 : 0) - (keys[S.keys.tras] ? 1 : 0) : 0;
  const s = act ? (keys[S.keys.direita] ? 1 : 0) - (keys[S.keys.esquerda] ? 1 : 0) : 0;
  const sy = Math.sin(me.yaw), cy = Math.cos(me.yaw);
  let wx = -sy * f + cy * s, wz = -cy * f - sy * s;
  const L = Math.hypot(wx, wz); if (L > 0) { wx /= L; wz /= L; }
  W.adsK = damp(W.adsK, act && W.aimHeld && !me.sprint && !busyHard() && now >= W.meleeStart + MELEE.rate ? 1 : 0, 1 / Math.max(0.05, Wd.ads) * 2.3, dt);
  const wantSprint = act && keys[S.keys.correr] && f > 0 && me.ps !== 2 && !W.aimHeld && !me.slide && now >= W.sprintBlock && !(W.trigger && slot()?.mag > 0);
  if (wantSprint && me.ps === 1 && canHeight(POSTURES[0].h)) me.ps = 0;
  me.sprint = wantSprint && me.ps === 0;
  if (!me.sprint) me.tac = 0;
  me.tac = Math.max(0, me.tac - dt); me.tacCool = Math.max(0, me.tacCool - dt);
  me.sprintK = damp(me.sprintK || 0, me.sprint ? 1 : 0, 9, dt);
  if (me.sprint && W.reloadEnd && false) W.reloadEnd = 0;   // (corrida não cancela recarga)
  let speed = 5.4 * Wd.mobility;
  if (me.sprint) speed = me.tac > 0 ? 9.2 : 7.6;
  if (me.ps === 1) speed = 2.9; if (me.ps === 2) speed = now < (me.proneLock || 0) ? 0 : 1.1;
  speed *= lerp(1, Wd.adsMove, W.adsK);

  // --- escalada (mantle) e pulo
  if (jumpPressed && act && !me.mantle) {
    const ledge = findMantle(me.pos, L > 0 ? wx : -sy, L > 0 ? wz : -cy, POSTURES[0].h);
    if (ledge && me.ps !== 2) {
      me.mantle = { t: 0, from: { ...me.pos }, to: ledge }; me.ps = 0; me.slide = 0; cancelReload(); AU.clothSfx();
    } else if (me.ps > 0) { if (canHeight(POSTURES[me.ps - 1].h)) me.ps = me.ps === 2 ? 1 : 0; }
    else if (me.ground) { me.vel.y = 7.6; me.ground = false; }
  }
  jumpPressed = false;
  if (me.mantle) {
    const mt = me.mantle; mt.t += dt / 0.38;
    const k = Math.min(1, mt.t);
    me.pos.y = lerp(mt.from.y, mt.to.y + 0.02, Math.min(1, k * 1.6));
    const kk = clamp((k - 0.45) / 0.55, 0, 1);
    me.pos.x = lerp(mt.from.x, mt.to.x, kk); me.pos.z = lerp(mt.from.z, mt.to.z, kk);
    me.vel.x = me.vel.z = me.vel.y = 0;
    if (k >= 1) { me.mantle = null; me.ground = true; }
  } else {
    // --- deslizar
    if (me.slide > 0) {
      me.slide -= dt;
      const v = 4 + 7.5 * Math.max(0, me.slide / 0.8);
      me.vel.x = me.slideDir.x * v; me.vel.z = me.slideDir.z * v;
      if (me.slide <= 0) me.slide = 0;
    } else {
      const k = 1 - Math.exp(-dt * (me.ground ? 12 : 2));
      me.vel.x += (wx * speed - me.vel.x) * k;
      me.vel.z += (wz * speed - me.vel.z) * k;
    }
    if (!me.alive) { me.vel.x = me.vel.z = 0; }
    lastVy = me.vel.y;
    const h = POSTURES[me.ps].h;
    for (let i = 0; i < 2; i++) { me.vel.y -= GRAVITY * dt / 2; me.ground = move(me.pos, me.vel, dt / 2, h); }
  }
  // aterrissagem
  if (me.ground && !wasGround && lastVy < -5) {
    me.landKick = Math.min(0.12, -lastVy * 0.008);
    AU.footstep(groundMaterial(me.pos.x, me.pos.y, me.pos.z), null, 1.4, true);
  }
  wasGround = me.ground;
  // passos
  const hs = Math.hypot(me.vel.x, me.vel.z);
  if (me.ground && hs > 1 && me.ps < 2 && !me.slide) {
    me.stepDist += hs * dt;
    const len = me.sprint ? 2.1 : 1.6;
    if (me.stepDist > len) { me.stepDist = 0; AU.footstep(groundMaterial(me.pos.x, me.pos.y, me.pos.z), null, (me.sprint ? 1 : 0.6) * (me.ps === 1 ? 0.35 : 1), true); }
  }
  // inclinar
  const leanT = act && !me.sprint && me.ps < 2 ? (keys[S.keys.inclinarD] ? 1 : 0) - (keys[S.keys.inclinarE] ? 1 : 0) : 0;
  me.lean = damp(me.lean, leanT, 10, dt);
  me.eye = damp(me.eye ?? 1.6, POSTURES[me.ps].eye - (me.slide > 0 ? 0.15 : 0), 12, dt);

  // --- armas
  const sl = slot();
  if (W.reloadEnd && sl) {
    const r = (now - W.reloadStart) / (W.reloadEnd - W.reloadStart);
    if (W.reloadSfx === 0 && r > 0.12) { AU.reloadSfx('magOut'); W.reloadSfx = 1; }
    if (W.reloadSfx === 1 && r > 0.6) { AU.reloadSfx('magIn'); W.reloadSfx = 2; }
    if (W.reloadSfx === 2 && W.reloadEmpty && r > 0.85) { AU.reloadSfx('rack'); W.reloadSfx = 3; }
    if (now >= W.reloadEnd) {
      const s2 = W.slots[W.reloadSlot], take = Math.min(WEAPONS[s2.w].mag - s2.mag, s2.res);
      s2.mag += take; s2.res -= take; W.reloadEnd = 0;
    }
  }
  // o golpe conecta um instante depois da tecla; quem decide o acerto é o servidor
  if (!W.meleeHit && now - W.meleeStart >= MELEE.hitAt && now - W.meleeStart < 1) {
    W.meleeHit = true;
    if (me.alive) send({ t: 'ml', rt: +renderTime().toFixed(4) });
  }
  if (W.nadeAt && now >= W.nadeAt) {
    W.nadeAt = 0;
    if (me.alive && W.nades > 0) {
      W.nades--;
      const d = aimDir(), up = 0.22;
      const v = [d[0] * GRENADE_SPEED + me.vel.x * 0.4, (d[1] + up) * GRENADE_SPEED, d[2] * GRENADE_SPEED + me.vel.z * 0.4];
      const o = [camera.position.x + Math.cos(me.yaw) * 0.2, camera.position.y - 0.1, camera.position.z - Math.sin(me.yaw) * 0.2];
      send({ t: 'gr', o: o.map(x => +x.toFixed(3)), v: v.map(x => +x.toFixed(3)) });
    }
  }
  if (W.trigger && Wd.auto) tryFire();
  // respiração da sniper: segurar "correr" mirando prende o fôlego
  const scoped = Wd.scope && W.adsK > 0.85 && me.alive;
  const holding = scoped && keys[S.keys.correr] && W.breath > 0;
  W.breath = holding ? W.breath - dt : Math.min(4, W.breath + dt * 0.8);
  const breathAmp = scoped ? (holding ? 0.1 : W.breath <= 0 ? 2 : 1) : 0;
  // recuo se recupera quando para de atirar
  if (now - W.lastFire > Wd.rate * 1.6) { W.recP = damp(W.recP, 0, Wd.recoil.recover * 0.5, dt); W.recY = damp(W.recY, 0, Wd.recoil.recover * 0.5, dt); W.burst = 0; }
  W.camP = damp(W.camP, 0, 18, dt); W.camY = damp(W.camY, 0, 18, dt);
  W.shake = damp(W.shake, 0, 6, dt);

  // --- câmera
  const shakeP = (Math.random() - 0.5) * W.shake, shakeY = (Math.random() - 0.5) * W.shake;
  const breathP = Math.sin(now * 1.1) * 0.004 * breathAmp, breathY = Math.sin(now * 0.55) * 0.006 * breathAmp;
  camera.position.set(me.pos.x + Math.cos(me.yaw) * me.lean * 0.38, me.pos.y + me.eye - (me.landKick || 0) * 0.5, me.pos.z - Math.sin(me.yaw) * me.lean * 0.38);
  me.landKick = damp(me.landKick || 0, 0, 8, dt);
  if (!G.killcam) camera.rotation.set(me.pitch + W.recP + W.camP + shakeP + breathP, me.yaw + W.recY + W.camY + shakeY + breathY, -me.lean * 0.09 + shakeY * 0.5);
  const zoom = lerp(1, 75 / Wd.fov, W.adsK);
  const vf = 2 * THREE.MathUtils.radToDeg(Math.atan(Math.tan(THREE.MathUtils.degToRad(baseVFov()) / 2) / zoom));
  camera.fov = damp(camera.fov, vf * (1 + me.sprintK * (me.tac > 0 ? 0.09 : 0.045)), 18, dt);
  camera.updateProjectionMatrix();

  updateViewmodel(dt, {
    ads: W.adsK, sprint: me.sprintK, speed: hs, ground: me.ground, lookDX: W.lookDX, lookDY: W.lookDY,
    reload: W.reloadEnd ? clamp((now - W.reloadStart) / (W.reloadEnd - W.reloadStart), 0, 1) : -1, reloadEmpty: W.reloadEmpty,
    switching: now < W.switchStart + W.switchDur ? (now - W.switchStart) / W.switchDur : (W.nadeAt ? 0.5 : (me.mantle ? 0.5 : 0)),
    melee: now - W.meleeStart < 0.45 ? (now - W.meleeStart) / 0.45 : 0,
    inspect: now - W.inspectStart < 2.4 ? (now - W.inspectStart) / 2.4 : -1, land: me.landKick > 0.01 ? me.landKick * 0.15 : 0,
    lean: me.lean, crouch: me.ps, breath: breathAmp, scoped: scoped && W.adsK > 0.92, visible: me.alive && !G.killcam,
  }, now);
  W.lookDX = 0; W.lookDY = 0;

  // --- envia estado (30 Hz)
  sendAcc += dt;
  if (me.alive && sendAcc >= 1 / 30) {
    sendAcc = 0;
    send({ t: 'st', x: +me.pos.x.toFixed(3), y: +me.pos.y.toFixed(3), z: +me.pos.z.toFixed(3), yw: +(me.yaw + W.recY).toFixed(3),
           pt: +(me.pitch + W.recP).toFixed(3), w: sl?.w ?? 0, ps: me.ps, ln: +me.lean.toFixed(2), sp: me.sprint ? 1 : 0 });
  }
}
function busyHard() { return W.reloadEnd > 0 && WEAPONS[slot()?.w]?.scope; }
export function weaponHud() {
  const s = slot();
  return { s, Wd: weapon(), reloading: W.reloadEnd > 0, nades: W.nades, nadeType: GRENADES[me.lo.g], avail: W.avail, adsK: W.adsK, spread: currentSpread() };
}
