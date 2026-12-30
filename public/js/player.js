// Jogador local: entrada, movimento (posturas, corrida tática, deslizar, escalar, inclinar), armas, granadas e câmera.
import * as THREE from 'three';
import { G, on, emit, clamp, damp, lerp, rand } from './state.js';
import { S } from './settings.js';
import { camera, post } from './world.js';
import { send, renderTime } from './net.js';
import { POSTURES, GRAVITY, move, free, findMantle, groundMaterial, rayWorldHit, rayWorld, rayBox, playerBoxes } from '../shared/map.js';
import { WEAPONS, CAMOS, GRENADES, GRENADE_SPEED, MELEE, PERKS, KNIFE, reloadTime, tuned, isQuiet } from '../shared/weapons.js';
import { buildViewmodels, showWeapon, trocaArma, muzzleFlash, updateViewmodel, vmKick, muzzleWorld, portWorld, setFirstPersonLook, ARREMESSO, SACA, VM } from './viewmodel.js';
import * as FX from './fx.js';
import { bala } from './reacao.js';
import * as AU from './audio.js';
import { atinge } from './characters.js';
import { criaFiltro } from './mouse.js';

const me = G.me;
export const keys = {};
export const toque = { f: 0, s: 0 };   // joystick do celular (analógico, -1 a 1)
export const W = {
  slots: [], cur: 0, nextShot: 0, reloadStart: 0, reloadEnd: 0, reloadSlot: -1, reloadEmpty: false, reloadSfx: 0,
  switchStart: -9, switchDur: 0.4, inspectStart: -9, trigger: false, aimHeld: false, adsK: 0, burst: 0, lastFire: -9,
  recP: 0, recY: 0, resP: 0, resY: 0, rola: 0, zoomTiro: 0, shake: 0, clique: -9, rajada: 0, nades: 0, nadeAt: 0, nadeStart: -9, pinoOk: true, meleeStart: -9, meleeHit: false, avail: new Set(), semiReady: true,
  breath: 4, sprintBlock: 0, lookDX: 0, lookDY: 0, hitAt: -9,
};
const slot = () => W.slots[W.cur];
// arma na mão já com os acessórios (a conta é a mesma do servidor)
const ajustadas = new Map();
function arma(w) {
  const a = me.lo.a || [0, 0, 0], k = w + ':' + a;
  if (!ajustadas.has(k)) ajustadas.set(k, tuned(WEAPONS[w], a));
  return ajustadas.get(k);
}
const weapon = () => arma(slot()?.w ?? 0);
const INSPECIONA = 2.6;   // duração da inspeção, em segundos
const naFaca = () => slot()?.w === KNIFE;
const ritmoGolpe = () => (naFaca() ? (W.forte ? MELEE.forteRate : WEAPONS[KNIFE].rate) : MELEE.rate);
const duraGolpe = () => (W.forte ? 0.72 : 0.42);
const tremor = () => S.tremor ?? 1;
const perk = () => PERKS[me.lo.k]?.id;
const t = () => G.nowS;
const active = () => me.alive && G.matchState === 'play' && (G.locked || G.test) && !G.typing && !G.killcam;
const bind = code => Object.keys(S.keys).find(k => S.keys[k] === code);

buildViewmodels();

// ---------- Entrada
let querImpulso = -9, lastShiftTap = -9, puloEm = -9, noChaoEm = -9, deslizouEm = -9, querDeslizar = -9, degrau = 0;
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
    case 'inspecionar': inspeciona(); break;
    case 'agachar': onCrouch(); break;
    case 'deitar': onProne(); break;
    case 'pular': puloEm = t(); break;
    case 'impulso': querImpulso = t(); break;
    case 'correr':
      if (me.sprint && t() - lastShiftTap < 0.35 && me.tacCool <= 0) { me.tac = 1.8; me.tacCool = 6; }
      lastShiftTap = t(); break;
    case 'radar': useStreak('radar'); break;
    case 'morteiro': useStreak('morteiro'); break;
    case 'drone': useStreak('drone'); break;
  }
  if (e.code === 'Digit1') switchTo(0);
  if (e.code === 'Digit2') switchTo(1);
  if (e.code === 'Digit3') switchTo(2);
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; W.trigger = false; W.aimHeld = false; });
addEventListener('mousedown', e => {
  if (!active()) return;
  if (e.button === 0) { W.trigger = true; W.semiReady = true; W.clique = t(); tryFire(); }
  if (e.button === 2) { if (naFaca()) melee(true); else W.aimHeld = true; }   // na faca o botão direito é o golpe forte
});
addEventListener('mouseup', e => { if (e.button === 0) { W.trigger = false; W.semiReady = true; if (!W.rajada) W.burst = 0; } if (e.button === 2) W.aimHeld = false; });
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('wheel', e => { if (active() && W.slots.length) switchTo((W.cur + (e.deltaY > 0 ? 1 : W.slots.length - 1)) % W.slots.length); });
export const filtro = criaFiltro();
addEventListener('mousemove', e => {
  if (!G.locked) return;
  const [mx, my] = filtro.passa(e.movementX, e.movementY, performance.now(), G.dt * 1000);
  if (!me.alive || G.killcam || (!mx && !my)) return;
  const zoom = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) / Math.tan(THREE.MathUtils.degToRad(baseVFov()) / 2);
  const k = 0.0022 * S.sens * lerp(1, S.adsSens * zoom, W.adsK);
  me.yaw -= mx * k;
  me.pitch = clamp(me.pitch - my * k * (S.invertY ? -1 : 1), -1.5, 1.5);
  W.lookDX += mx; W.lookDY += my;
});
// ações para o controle de toque (toque.js)
export function olhaToque(dx, dy) {
  if (!me.alive || G.killcam) return;
  const zoom = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) / Math.tan(THREE.MathUtils.degToRad(baseVFov()) / 2);
  const k = 0.0042 * S.sens * lerp(1, S.adsSens * zoom, W.adsK);
  me.yaw -= dx * k; me.pitch = clamp(me.pitch - dy * k, -1.5, 1.5);
}
function inspeciona() { if (!busy()) { W.inspectStart = t(); if (naFaca()) for (const [a, som] of (me.lo?.f | 0) === 3 ? [[0.19, 'bate'], [0.4, 'gira'], [0.5, 'gira'], [0.6, 'gira'], [0.72, 'gira']] : [[0.16, 'gira'], [0.27, 'gira'], [0.38, 'gira'], [0.54, 'gira']]) setTimeout(() => { if (naFaca() && t() - W.inspectStart < INSPECIONA) AU.facaSfx(som); }, a * INSPECIONA * 1000); } }
export const acao = {
  inspeciona() { if (active()) inspeciona(); },
  atira(v) { if (v && active()) { W.trigger = true; W.semiReady = true; W.clique = t(); tryFire(); } else if (!v) { W.trigger = false; W.semiReady = true; if (!W.rajada) W.burst = 0; } },
  mira() { if (!active()) return; if (naFaca()) melee(true); else W.aimHeld = !W.aimHeld; },
  pula() { puloEm = t(); }, agacha() { if (active()) onCrouch(); }, recarrega() { if (active()) reload(); },
  granada() { if (active()) throwNade(); }, golpe() { if (active()) melee(); },
  troca() { if (active() && W.slots.length) switchTo((W.cur + 1) % W.slots.length); },
  corre(v) { keys[S.keys.correr] = v; },
};
// liberação do pointer lock zera as teclas
document.addEventListener('pointerlockchange', () => { filtro.prende(performance.now()); if (!document.pointerLockElement) { for (const k in keys) keys[k] = false; W.trigger = false; W.aimHeld = false; } });

// ---------- Posturas
function canHeight(h) { return free(me.pos.x, me.pos.y, me.pos.z, h); }
function onCrouch() {
  if (me.ps === 0) {
    const sp = Math.hypot(me.vel.x, me.vel.z);
    if (sp > 6.2 && me.ground) desliza(sp);
    else if (sp > 6.2) querDeslizar = t();   // no ar: desliza assim que tocar o chão
    me.ps = 1;
  } else if (me.ps === 1) { if (canHeight(POSTURES[0].h)) { me.ps = 0; me.slide = 0; } }
  else if (canHeight(POSTURES[1].h)) me.ps = 1;
  AU.clothSfx();
}
const VEL_MAX = 12.7;   // o servidor recusa acima de MAX_SPEED com folga
function desliza(sp) {
  // o impulso só vem cheio se o último deslize já passou: emendar pulos mantém a velocidade, sem acelerar sem fim
  const v0 = Math.min(VEL_MAX, t() - deslizouEm > 1.1 ? Math.max(sp + 2.6, 11.2) : sp);
  me.slide = 0.8; me.slideV = v0; me.slideDir = { x: me.vel.x / sp, z: me.vel.z / sp }; me.sprint = false; me.tac = 0; deslizouEm = t();
  AU.slideSfx();
}
function onProne() {
  if (me.ps === 2) { if (canHeight(POSTURES[1].h)) me.ps = 1; }
  else { me.ps = 2; me.slide = 0; me.proneLock = t() + 0.45; }
  AU.clothSfx();
}

// ---------- Armas
const jogando = () => W.nadeAt > 0 || t() < W.nadeStart + ARREMESSO.arma;   // braço ocupado com a granada
const busy = () => W.reloadEnd > 0 || t() < W.switchStart + W.switchDur || jogando() || !!me.mantle || t() < W.meleeStart + ritmoGolpe();
function reload() {
  const s = slot();
  if (!s || !me.alive || W.reloadEnd || s.res <= 0 || s.mag >= arma(s.w).mag || jogando() || t() < W.meleeStart + ritmoGolpe()) return;
  const dur = reloadTime(arma(s.w), s.mag === 0, perk());
  W.reloadStart = t(); W.reloadEnd = t() + dur; W.reloadEmpty = s.mag === 0; W.reloadSlot = W.cur; W.reloadSfx = 0;
  W.inspectStart = -9; W.rajada = 0;
  send({ t: 'rl', w: s.w });
}
// interrompe a recarga e avisa o servidor, que senão recusaria os próximos tiros desta arma
function cancelReload() {
  if (!W.reloadEnd) return;
  W.reloadEnd = 0;
  send({ t: 'rc', w: W.slots[W.reloadSlot].w });
}
function melee(forte = false) {
  if (!me.alive || jogando() || me.mantle || t() < W.meleeStart + ritmoGolpe()) return;
  cancelReload();
  W.meleeStart = t(); W.meleeHit = false; W.inspectStart = -9; W.burst = W.rajada = 0; W.forte = forte && naFaca();
  if (naFaca()) AU.facaSfx(W.forte ? 'saca' : 'corte'); else AU.meleeSfx(null);
}
const SOM_SAQUE = [[[0.3, 'gira']], [[0.14, 'gira'], [0.32, 'gira'], [0.52, 'gira']], [[0.12, 'gira'], [0.3, 'gira'], [0.48, 'gira'], [0.72, 'gira']], [[0.18, 'bate'], [0.36, 'gira'], [0.54, 'gira']], [[0.1, 'gira'], [0.24, 'gira'], [0.4, 'gira'], [0.6, 'gira']]];
function switchTo(i) {
  if (i === W.cur || !W.slots[i] || !me.alive || jogando()) return;
  cancelReload(); W.cur = i; W.switchStart = t(); W.switchDur = WEAPONS[W.slots[i].w].slot ? 0.24 : 0.34;
  W.inspectStart = -9; W.burst = W.rajada = 0; W.clique = -9;
  trocaArma(W.slots[i].w);
  if (naFaca()) {   // o som acompanha a manobra do saque; golpe, troca ou morte no meio cala o resto
    const f = me.lo?.f | 0, t0 = W.switchStart; AU.facaSfx('saca');
    for (const [a, som] of SOM_SAQUE[f] || []) setTimeout(() => { if (naFaca() && me.alive && W.switchStart === t0 && W.meleeStart < t0 && W.inspectStart < t0) AU.facaSfx(som); }, a * (SACA[f] || 1) * 1000);
  } else AU.clothSfx();
}
function throwNade() {
  if (!me.alive || W.nades <= 0 || jogando() || me.mantle || t() < W.meleeStart + ritmoGolpe()) return;
  cancelReload(); W.nadeAt = t() + ARREMESSO.solta; W.nadeStart = t(); W.pinoOk = false; W.inspectStart = -9; W.adsK *= 0.5; me.sprint = false; me.tac = 0;
  send({ t: 'gp' });   // os outros já veem o braço armar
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
  const p = me.pitch + W.recP + W.resP, y = me.yaw + W.recY + W.resY;   // igual ao centro da tela: a bala vai sempre aonde a mira aponta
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
  if (!s || !active()) return;
  if (me.sprint) { me.sprint = false; me.tac = 0; W.sprintBlock = t() + 0.25; }   // atirar corta a corrida na hora
  if (Wd.melee) { W.clique = -9; melee(); return; }
  if (t() < W.nextShot || busy() || me.sprintK > 0.4) return;
  if (!Wd.auto && !W.semiReady && !W.rajada) return;
  W.clique = -9;
  if (s.mag <= 0) {
    AU.emptySfx(); W.nextShot = t() + 0.3; W.semiReady = false; W.rajada = 0;
    if (s.res > 0) reload();
    return;
  }
  W.inspectStart = -9;
  // agenda a partir do horário previsto, não de "agora": senão a cadência cai junto com o FPS
  s.mag--; W.nextShot = Math.max(W.nextShot, t() - Math.min(G.dt, Wd.rate * 0.5)) + Wd.rate; W.burst++; W.lastFire = t(); W.semiReady = false;
  if (Wd.burst) {   // rajada: um aperto dispara a série inteira
    W.rajada = (W.rajada || Wd.burst) - 1; if (s.mag <= 0) W.rajada = 0;
    if (!W.rajada) W.nextShot += Wd.burstGap - Wd.rate + 0.01;
  }
  const spread = currentSpread();
  const base = aimDir();
  _d.set(...base);
  _r.set(Math.cos(me.yaw + W.recY + W.resY), 0, -Math.sin(me.yaw + W.recY + W.resY));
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
    let best = hit.t, flesh = false, alvo = null;
    for (const other of G.others.values()) {
      if (!other.alive || !other.c || other.ally) continue;
      for (const hb of playerBoxes(other.c.x, other.c.y, other.c.z, other.c.ps, other.c.yaw)) {
        const tt = rayBox(o, d, hb.b);
        if (tt !== null && tt < best) { best = tt; flesh = true; alvo = other; }
      }
    }
    const end = [o[0] + d[0] * best, o[1] + d[1] * best, o[2] + d[2] * best];
    if (flesh) { FX.blood(end, d); atinge(alvo.model, d, Math.min(1.2, Wd.dmg[0] / 32)); } else if (bala(o, end, hit.n, hit.mat, !p)) { /* água ou vidro: reacao.js já mostrou */ } else if (hit.mat) { FX.impact(end, hit.n, hit.mat); if (!p && hit.mat !== 'ar') AU.impactSfx(hit.mat, end); }
    if (p < 3) FX.tracer(muzzle, _a.set(...end), CAMOS[me.lo.cm]?.tiro ?? Wd.tracer);
  }
  send({ t: 'sh', w: s.w, o: o.map(v => Math.round(v * 1000) / 1000), d: dirs, rt: +renderTime().toFixed(4) });
  emit('disparo', { yaw: me.yaw + W.recY + W.resY, pitch: me.pitch + W.recP + W.resP, w: s.w });
  // recuo: padrão vertical fixo + horizontal aleatório; câmera tem um "soco" visual separado
  const rc = Wd.recoil, idx = Math.min(W.burst - 1, rc.v.length - 1);
  const mul = (1 - W.adsK * 0.15) * (me.ps === 2 ? 0.6 : me.ps === 1 ? 0.85 : 1);
  W.recP += rc.v[idx] * rc.scale * mul;
  W.recY += (rc.drift + (Math.random() - 0.5) * 2 * rc.h) * rc.scale * 0.6 * mul;
  // o "soco" é só rolagem e um respiro no campo de visão: o centro da tela não sai do lugar
  W.rola += (Math.random() < 0.5 ? -1 : 1) * rc.scale * 0.55; W.zoomTiro = Math.min(0.03, W.zoomTiro + rc.scale * rc.v[idx] * 0.55);
  const abafado = Wd.slot === 0 && isQuiet(me.lo.a);
  vmKick(Wd); muzzleFlash();
  if (!abafado && !(Wd.scope && W.adsK > 0.8)) FX.flashLight(muzzle, 5, 0.06, 9);
  AU.shot(Wd.sound, null, true, abafado, s.mag / Wd.mag);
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
  W.cur = 0; W.nades = m.nd; W.reloadEnd = 0; W.nadeAt = 0; W.nadeStart = -9; W.meleeStart = -9; W.nextShot = 0; W.recP = W.recY = 0; W.burst = 0; W.switchStart = t();
  W.rajada = 0; W.clique = -9; degrau = 0; W.shake = W.rola = 0;
  setFirstPersonLook(m.lo.sk | 0, m.lo.cm | 0, m.lo.a || [0, 0, 0], m.lo.f | 0, m.lo.fm | 0);
  showWeapon(W.slots[0].w);
  AU.setLowHealth(false);
  post.damage = 0;
});
// Corrida Armada: o servidor troca as armas na hora, sem mexer em posição nem vida
on('gun', m => {
  const w0 = slot()?.w;
  W.slots = m.guns.map(([w, mag, res]) => ({ w, mag, res }));
  W.cur = Math.min(W.cur, W.slots.length - 1); if (naFaca() && W.slots.length > 1) W.cur = 0;
  W.reloadEnd = 0; W.rajada = W.burst = 0; W.clique = -9; W.inspectStart = -9;
  if (slot().w !== w0) { W.switchStart = t(); W.switchDur = 0.3; showWeapon(slot().w); AU.clothSfx(); }
});
on('cor', m => { Object.assign(me.pos, { x: m.x, y: m.y, z: m.z }); Object.assign(me.vel, { x: 0, y: 0, z: 0 }); me.mantle = null; });
on('dmg', m => {
  me.hp = m.hp; me.hurtAt = t();
  addShake(m.ex ? 0.06 : 0.02);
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
  const f = act ? clamp((keys[S.keys.frente] ? 1 : 0) - (keys[S.keys.tras] ? 1 : 0) + toque.f, -1, 1) : 0;
  const s = act ? clamp((keys[S.keys.direita] ? 1 : 0) - (keys[S.keys.esquerda] ? 1 : 0) + toque.s, -1, 1) : 0;
  const sy = Math.sin(me.yaw), cy = Math.cos(me.yaw);
  let wx = -sy * f + cy * s, wz = -cy * f - sy * s;
  const L = Math.hypot(wx, wz); if (L > 1) { wx /= L; wz /= L; }
  // impulso: arrancada curta para onde as teclas apontam (ou para a frente), uma vez a cada 3,5 s; também vale no ar
  if (now - querImpulso < 0.12 && act && me.alive && !me.mantle && me.ps !== 2 && now >= (me.impulsoCool || 0)) {
    querImpulso = -9; me.impulso = 0.17; me.impulsoCool = now + 3.5; me.impulsoDir = L > 0 ? { x: wx, z: wz } : { x: -sy, z: -cy };
    me.slide = 0; if (me.ps === 1 && canHeight(POSTURES[0].h)) me.ps = 0; AU.slideSfx(); W.shake = Math.max(W.shake, 0.04);
  }
  W.adsK = damp(W.adsK, act && W.aimHeld && !Wd.melee && !me.sprint && !busyHard() && now >= W.meleeStart + MELEE.rate ? 1 : 0, 1 / Math.max(0.05, Wd.ads) * 2.3, dt);
  const wantSprint = act && keys[S.keys.correr] && f > 0 && me.ps !== 2 && !W.aimHeld && !me.slide && now >= W.sprintBlock && !(W.trigger && slot()?.mag > 0);
  if (wantSprint && me.ps === 1 && canHeight(POSTURES[0].h)) me.ps = 0;
  me.sprint = wantSprint && me.ps === 0;
  if (!me.sprint) me.tac = 0;
  me.tac = Math.max(0, me.tac - dt); me.tacCool = Math.max(0, me.tacCool - dt);
  me.sprintK = damp(me.sprintK || 0, me.sprint ? 1 : 0, me.sprint ? 10 : 24, dt);   // entra macio, sai rápido: pronto para atirar em ~40 ms
  let speed = 6.2 * Wd.mobility;
  if (me.sprint) speed = me.tac > 0 ? 10.4 : 8.8;
  if (G.mode === 'inf' && G.team === 2) speed *= 1.12;   // zumbi corre um pouco mais
  if (me.ps === 1) speed = 3.4; if (me.ps === 2) speed = now < (me.proneLock || 0) ? 0 : 1.1;
  speed *= lerp(1, Wd.adsMove, W.adsK);

  // --- escalada (mantle) e pulo
  // o pulo vale por um instante antes de tocar o chão e logo depois de sair da borda
  if (me.ground) noChaoEm = now;
  if (now - puloEm < 0.13 && act && !me.mantle) {
    const ledge = findMantle(me.pos, L > 0 ? wx : -sy, L > 0 ? wz : -cy, POSTURES[0].h);
    if (ledge && me.ps !== 2) {
      puloEm = -9; me.mantle = { t: 0, from: { ...me.pos }, to: ledge }; me.ps = 0; me.slide = 0; cancelReload(); AU.clothSfx();
    } else if (me.slide > 0 && now - noChaoEm < 0.1 && canHeight(POSTURES[0].h)) {   // pulo no meio do deslize leva a velocidade junto
      puloEm = noChaoEm = -9; me.slide = 0; me.ps = 0; me.vel.y = 7.4; me.ground = false; AU.clothSfx();
    } else if (me.ps > 0) { puloEm = -9; if (canHeight(POSTURES[me.ps - 1].h)) me.ps = me.ps === 2 ? 1 : 0; }
    else if (now - noChaoEm < 0.1) { puloEm = noChaoEm = -9; me.vel.y = 7.6; me.ground = false; }
  }
  if (me.ground && now - querDeslizar < 0.9) { const sp = Math.hypot(me.vel.x, me.vel.z); querDeslizar = -9; if (sp > 5.5) { desliza(sp); me.ps = 1; } }
  if (me.mantle) {
    const mt = me.mantle; mt.t += dt / 0.38;
    const k = Math.min(1, mt.t);
    me.pos.y = lerp(mt.from.y, mt.to.y + 0.02, Math.min(1, k * 1.6));
    const kk = clamp((k - 0.45) / 0.55, 0, 1);
    me.pos.x = lerp(mt.from.x, mt.to.x, kk); me.pos.z = lerp(mt.from.z, mt.to.z, kk);
    me.vel.x = me.vel.z = me.vel.y = 0;
    if (k >= 1) { me.mantle = null; me.ground = true; }
  } else {
    if (me.impulso > 0) {   // arrancada: velocidade cheia por um instante; depois o embalo do ar ou o atrito do chão cuidam do resto
      me.impulso -= dt; me.vel.x = me.impulsoDir.x * 12.4; me.vel.z = me.impulsoDir.z * 12.4; if (me.vel.y < 0 && !me.ground) me.vel.y *= 0.5;
    } else
    // --- deslizar
    if (me.slide > 0) {
      me.slide -= dt;
      const v = 4 + (me.slideV - 4) * Math.pow(Math.max(0, me.slide / 0.8), 0.8);
      // dá para curvar um pouco o deslize com as teclas
      if (L > 0) { const x = me.slideDir.x + wx * dt * 1.6, z = me.slideDir.z + wz * dt * 1.6, n = Math.hypot(x, z) || 1; me.slideDir = { x: x / n, z: z / n }; }
      me.vel.x = me.slideDir.x * v; me.vel.z = me.slideDir.z * v;
      if (me.slide <= 0) me.slide = 0;
    } else {
      const hv = Math.hypot(me.vel.x, me.vel.z), embalo = !me.ground && hv > speed;   // embalado no ar: as teclas só curvam, sem frear
      const alvoV = embalo ? Math.min(VEL_MAX, hv * Math.exp(-dt * 0.25)) : speed, k = 1 - Math.exp(-dt * (me.ground ? 17 : L > 0 ? 3 : 0.6));
      me.vel.x += (wx * alvoV - me.vel.x) * k; me.vel.z += (wz * alvoV - me.vel.z) * k;
      if (embalo && L > 0) { const n = Math.hypot(me.vel.x, me.vel.z); if (n > 1 && (me.vel.x * wx + me.vel.z * wz) / n > 0.3) { me.vel.x *= alvoV / n; me.vel.z *= alvoV / n; } }
    }
    if (!me.alive) { me.vel.x = me.vel.z = 0; }
    lastVy = me.vel.y;
    const h = POSTURES[me.ps].h, y0 = me.pos.y, g0 = me.ground;
    for (let i = 0; i < 2; i++) { me.vel.y -= GRAVITY * dt / 2; me.ground = move(me.pos, me.vel, dt / 2, h); }
    // ninguém atravessa ninguém: empurra de leve para fora de quem está colado (sem entrar na parede)
    if (me.alive) for (const o of G.others.values()) {
      if (!o.alive || !o.c || Math.abs(o.c.y - me.pos.y) > 1.6) continue;
      const dx = me.pos.x - o.c.x, dz = me.pos.z - o.c.z, d = Math.hypot(dx, dz), R = 0.62;
      if (d >= R) continue;
      const ux = d > 1e-3 ? dx / d : Math.cos(me.yaw), uz = d > 1e-3 ? dz / d : -Math.sin(me.yaw), k = Math.min(R - d, 6 * dt);
      const nx = me.pos.x + ux * k, nz = me.pos.z + uz * k;
      if (free(nx, me.pos.y + 0.05, nz, h)) { me.pos.x = nx; me.pos.z = nz; }
    }
    const sobe = me.pos.y - y0; if (g0 && me.ground && Math.abs(sobe) > 0.06 && Math.abs(sobe) < 0.7) degrau = clamp(degrau - sobe, -0.7, 0.7);   // escada: o olho sobe macio
  }
  // aterrissagem
  let caiu = 0;
  if (me.ground && !wasGround && lastVy < -5) {
    me.landKick = Math.min(0.12, -lastVy * 0.008); caiu = me.landKick;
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
  me.eye = damp(me.eye ?? 1.6, POSTURES[me.ps].eye - (me.slide > 0 ? 0.15 : 0), 14, dt);
  degrau = damp(degrau, 0, 15, dt);

  // --- armas
  const sl = slot();
  if (W.reloadEnd && sl) {
    const r = (now - W.reloadStart) / (W.reloadEnd - W.reloadStart);
    if (W.reloadSfx === 0 && r > 0.12) { AU.reloadSfx('magOut', WEAPONS[slot().w]?.sound); W.reloadSfx = 1; }
    if (W.reloadSfx === 1 && r > 0.6) { AU.reloadSfx('magIn', WEAPONS[slot().w]?.sound); W.reloadSfx = 2; }
    if (W.reloadSfx === 2 && W.reloadEmpty && r > 0.85) { AU.reloadSfx('rack', WEAPONS[slot().w]?.sound); W.reloadSfx = 3; }
    if (now >= W.reloadEnd) {
      const s2 = W.slots[W.reloadSlot], take = Math.min(arma(s2.w).mag - s2.mag, s2.res);
      s2.mag += take; s2.res -= take; W.reloadEnd = 0;
    }
  }
  // o golpe conecta um instante depois da tecla; quem decide o acerto é o servidor
  if (!W.meleeHit && now - W.meleeStart >= (W.forte ? MELEE.forteHitAt : MELEE.hitAt) && now - W.meleeStart < 1.2) {
    W.meleeHit = true;
    if (me.alive) send({ t: 'ml', rt: +renderTime().toFixed(4), ...(W.forte ? { f: 1 } : {}) });
    if (W.forte) AU.facaSfx('corte');
  }
  if (!W.pinoOk && now >= W.nadeStart + ARREMESSO.pino) { W.pinoOk = true; if (me.alive && W.nadeAt) AU.reloadSfx('tick'); }
  if (W.nadeAt && now >= W.nadeAt) {
    W.nadeAt = 0;
    if (me.alive && W.nades > 0) {
      W.nades--;
      const d = aimDir(), up = 0.22;
      const v = [d[0] * GRENADE_SPEED + me.vel.x * 0.4, (d[1] + up) * GRENADE_SPEED, d[2] * GRENADE_SPEED + me.vel.z * 0.4];
      const o = [camera.position.x - Math.cos(me.yaw) * 0.12, camera.position.y + 0.02, camera.position.z + Math.sin(me.yaw) * 0.12];
      AU.meleeSfx();
      send({ t: 'gr', o: o.map(x => +x.toFixed(3)), v: v.map(x => +x.toFixed(3)) });
    }
  }
  // gatilho: automático seguro, rajada em andamento, ou clique feito um instante antes da hora (ninguém perde o tiro)
  if ((W.trigger && (Wd.auto || Wd.melee)) || W.rajada > 0 || now - W.clique < 0.16) tryFire();
  // respiração da sniper: segurar "correr" mirando prende o fôlego
  const scoped = Wd.scope && W.adsK > 0.85 && me.alive;
  const holding = scoped && keys[S.keys.correr] && W.breath > 0;
  W.breath = holding ? W.breath - dt : Math.min(4, W.breath + dt * 0.8);
  const breathAmp = scoped ? (holding ? 0.1 : W.breath <= 0 ? 2 : 1) : 0;
  // recuo se recupera quando para de atirar
  if (now - W.lastFire > Wd.rate * 1.6) { W.recP = damp(W.recP, 0, Wd.recoil.recover * 0.5, dt); W.recY = damp(W.recY, 0, Wd.recoil.recover * 0.5, dt); W.burst = 0; }
  W.rola = damp(W.rola, 0, 16, dt); W.zoomTiro = damp(W.zoomTiro, 0, 15, dt);
  W.shake = damp(W.shake, 0, 6, dt);

  // --- câmera
  // tremor só em rolagem, contínuo (sem chuvisco), e a respiração da luneta entra também em aimDir()
  const balanco = (Math.sin(now * 47) + Math.sin(now * 71 + 1.3)) * 0.5 * W.shake;
  W.resP = Math.sin(now * 1.1) * 0.004 * breathAmp; W.resY = Math.sin(now * 0.55) * 0.006 * breathAmp;
  camera.position.set(me.pos.x + Math.cos(me.yaw) * me.lean * 0.38, me.pos.y + me.eye + degrau - (me.landKick || 0) * 0.5 * tremor(), me.pos.z - Math.sin(me.yaw) * me.lean * 0.38);
  me.landKick = damp(me.landKick || 0, 0, 8, dt);
  if (!G.killcam) camera.rotation.set(me.pitch + W.recP + W.resP, me.yaw + W.recY + W.resY, -me.lean * 0.09 + (W.rola + balanco) * tremor() + (me.rolaSlide || 0)), camera.rotation.x += VM.cabeca.x * tremor(), camera.rotation.y += VM.cabeca.y * tremor(), camera.rotation.z += VM.cabeca.z * tremor();
  me.rolaSlide = damp(me.rolaSlide || 0, me.slide > 0 ? 0.035 * tremor() : 0, 10, dt);
  const zoom = lerp(1, 75 / Wd.fov, W.adsK);
  const vf = 2 * THREE.MathUtils.radToDeg(Math.atan(Math.tan(THREE.MathUtils.degToRad(baseVFov()) / 2) / zoom));
  camera.fov = damp(camera.fov, vf * (1 + me.sprintK * (me.tac > 0 ? 0.09 : 0.045) + (me.slide > 0 ? 0.06 : 0) + (me.impulso > 0 ? 0.09 : 0)), 18, dt);
  const fov0 = camera.fov; camera.fov = fov0 * (1 + W.zoomTiro * tremor() * (1 - W.adsK * 0.6)); camera.updateProjectionMatrix();

  updateViewmodel(dt, {
    ads: W.adsK, sprint: me.sprintK, speed: hs, ground: me.ground, lookDX: W.lookDX, lookDY: W.lookDY,
    reload: W.reloadEnd ? clamp((now - W.reloadStart) / (W.reloadEnd - W.reloadStart), 0, 1) : -1, reloadEmpty: W.reloadEmpty,
    switching: now < W.switchStart + W.switchDur ? Math.max(0.001, (now - W.switchStart) / W.switchDur) : 0,
    baixa: me.mantle, nade: now - W.nadeStart < ARREMESSO.fim ? now - W.nadeStart : -1, nadeK: me.lo.g | 0, escala: me.mantle ? clamp(me.mantle.t, 0, 1) : -1, tatica: me.tac > 0, slide: me.slide > 0, melee: now - W.meleeStart < duraGolpe() ? (now - W.meleeStart) / duraGolpe() : 0, forte: W.forte,
    inspect: now - W.inspectStart < INSPECIONA ? (now - W.inspectStart) / INSPECIONA : -1, land: caiu,
    strafe: me.vel.x * Math.cos(me.yaw) - me.vel.z * Math.sin(me.yaw), vy: me.vel.y,
    lean: me.lean, crouch: me.ps, scoped: scoped && W.adsK > 0.92, visible: me.alive && !G.killcam,
  }, now);
  post.foco = me.alive && !G.killcam && !scoped ? W.adsK : 0;
  camera.fov = fov0;   // a projeção já foi calculada; a suavização segue do valor sem o soco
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
  return { s, slots: W.slots, cur: W.cur, reloadEnd: W.reloadEnd, agora: t(), Wd: weapon(), faca: naFaca(), reloading: W.reloadEnd > 0, nades: W.nades, nadeType: GRENADES[me.lo.g], avail: W.avail, adsK: W.adsK, spread: currentSpread() };
}
