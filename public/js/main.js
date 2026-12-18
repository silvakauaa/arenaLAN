// Ponto de entrada do cliente: liga menu, rede, mundo, jogador, HUD e o loop principal.
import * as THREE from 'three';
import { G, on, emit, $ } from './state.js';
import { S, saveSettings } from './settings.js';
import { setMap, rayWorldHit } from '../shared/map.js';
import { WEAPONS } from '../shared/weapons.js';
import { renderer, camera, buildMap, render, scene } from './world.js';
import { loadAssets } from './assets.js';
import * as FX from './fx.js';
import * as AU from './audio.js';
import { connect, disconnect } from './net.js';
import { updatePlayers } from './players.js';
import { updatePlayer, addShake, W, keys } from './player.js';
import { updateHud } from './hud.js';
import { updateObjectives } from './objectives.js';
import { updateKillcam } from './killcam.js';
import { showMenu, hideMenu, currentLoadout, menuOpen } from './menu.js';
import { VM } from './viewmodel.js';
import './progression.js';

// carrega modelos/texturas (com progresso) e monta o mapa de fundo do menu
const assets = await loadAssets(p => {
  $('ldFill').style.width = Math.round(p * 100) + '%';
  $('ldText').textContent = 'Carregando soldados e armas… ' + Math.round(p * 100) + '%';
});
$('ldText').textContent = 'Montando o mapa…';
if (!assets.ok) { $('notice').textContent = 'Alguns modelos não carregaram — usando o visual simplificado. O jogo funciona normalmente.'; $('notice').classList.remove('hide'); }
setMap('arena'); buildMap(); G.mapId = 'arena'; emit('mapready', { map: 'arena', mode: 'tdm' });
$('loading').classList.add('hide');

function applyMap(m) {
  Object.assign(G, { mode: m.mode, modeName: m.modeName, teams: m.teams, lim: m.lim });
  if (G.mapId !== m.map) { setMap(m.map); buildMap(); G.mapId = m.map; }
  G.endInfo = null;
  emit('mapready', m);
}
function lock() {
  if (G.test) return;
  try { const p = renderer.domElement.requestPointerLock?.(); p?.catch?.(() => {}); } catch { /* o navegador pode recusar (ex.: logo após Esc) */ }
}

on('play', () => {
  AU.initAudio();
  if (!G.joined) { $('err').textContent = ''; setConnecting(true); connect(S.name || 'Soldado', S.color, currentLoadout()); }
  hideMenu(); lock();
});
on('leave', () => { disconnect(); setTimeout(() => location.reload(), 100); });
on('w', m => {
  G.joined = true; setConnecting(false);
  applyMap(m);
  hideMenu(); $('hud').classList.remove('hide');
  if (G.test) G.locked = true;
});
on('map', applyMap);
on('err', m => { $('err').textContent = m.m; setConnecting(false); });
function setConnecting(on) { const b = $('play'); b.disabled = on; b.classList.toggle('busy', on); if (on) b.textContent = 'CONECTANDO…'; else if (!G.joined) b.textContent = 'JOGAR'; }
on('disconnect', () => {
  const was = G.joined;
  G.joined = false; G.me.alive = false;
  document.exitPointerLock?.();
  $('hud').classList.add('hide');
  setConnecting(false);
  if (!$('err').textContent) $('err').textContent = was ? 'Conexão com o servidor perdida. Verifique se o servidor está aberto e clique em JOGAR para voltar.'
    : `Não foi possível conectar ao servidor em ${location.host}. Confira se a janela do servidor está aberta e se o Firewall libera a porta.`;
  showMenu(false);
});
renderer.domElement.addEventListener('click', () => { if (G.joined && !G.locked && !menuOpen()) lock(); });
document.addEventListener('pointerlockchange', () => {
  G.locked = !!document.pointerLockElement || G.test;
  if (!G.locked && G.joined && !G.typing) showMenu(true);
});
addEventListener('keydown', e => { if (e.code === 'Escape' && menuOpen() && G.joined) { e.preventDefault(); hideMenu(); lock(); } });

// ---------- efeitos vindos do servidor
const _from = new THREE.Vector3(), _to = new THREE.Vector3();
on('fx', m => {
  const o = G.others.get(m.i), Wd = WEAPONS[m.w] || WEAPONS[0];
  if (o) o.model.kick = 1;
  _from.set(...m.o);
  if (o && o.alive && o.model.gun && !G.killcam) o.model.gun.tip.getWorldPosition(_from);
  m.e.forEach((e, i) => {
    if (i < 3) FX.tracer(_from, _to.set(...e), Wd.tracer);
    const mat = m.m?.[i];
    if (mat === 'carne') FX.blood(e);
    else if (mat) {
      const d = [e[0] - m.o[0], e[1] - m.o[1], e[2] - m.o[2]], L = Math.hypot(...d) || 1;
      const h = rayWorldHit(m.o, d.map(v => v / L), L + 0.5);
      FX.impact(e, h.n, mat);
    }
  });
  FX.muzzleSprite(_from, VM.flashTex, S.lessFlash);
  FX.flashLight(_from, S.lessFlash ? 1 : 3, 0.05, 8);
  AU.shot(Wd.sound, m.o, false);
  // estalo de bala passando perto
  const me = G.me.pos, e0 = m.e[0];
  if (G.me.alive && e0) {
    const a = m.o, b = e0, ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], ap = [me.x - a[0], me.y + 1.5 - a[1], me.z - a[2]];
    const L2 = ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2 || 1, k = Math.max(0, Math.min(1, (ap[0] * ab[0] + ap[1] * ab[1] + ap[2] * ab[2]) / L2));
    const dist = Math.hypot(ap[0] - ab[0] * k, ap[1] - ab[1] * k, ap[2] - ab[2] * k);
    if (dist < 1.6 && k > 0.05 && k < 0.98) { addShake(0.008); AU.reloadSfx('tick'); }
  }
});
on('nade', m => FX.nadeThrown(m));
on('boom', m => {
  FX.nadeGone(m.id);
  const p = [m.x, m.y, m.z];
  if (m.k === 1) { FX.smokeCloud(p, 6.5, 14); AU.bounce(p); return; }
  FX.explosion(p, m.k === 9);
  AU.explosionSound(p);
  const d = Math.hypot(m.x - G.me.pos.x, m.y - G.me.pos.y, m.z - G.me.pos.z);
  if (d < 30) addShake(0.1 * (1 - d / 30));
});
on('mort', m => { AU.whistle([m.x, 30, m.z]); });

// modo de teste: entra sozinho e expõe o estado para inspeção automatizada
if (G.test) {
  window.__arena = { G, W, keys, S, camera, renderer, VM, FP: (await import('./viewmodel.js')).FP };
  setTimeout(() => emit('play'), 300);
}

// ---------- loop
let last = performance.now();
function frame() {
  requestAnimationFrame(frame);
  const now = performance.now();
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now; G.nowS = now / 1000; G.dt = dt;
  if (G.joined) {
    updatePlayer(dt);
    if (!G.killcam) updatePlayers(dt);
    updateKillcam(dt);
    updateObjectives(dt);
    if (!G.me.alive) $('deatht').textContent = 'Renascendo...';
  } else {
    VM.root.visible = false;
    const a = G.nowS * 0.04;
    camera.position.set(Math.sin(a) * 38, 16, Math.cos(a) * 38); camera.lookAt(0, 2, 0);
  }
  scene.userData.camPos = camera.position;
  FX.update(dt);
  updateHud(dt);
  AU.setListener(camera);
  render(dt, G.nowS);
}
frame();
addEventListener('beforeunload', () => saveSettings());
