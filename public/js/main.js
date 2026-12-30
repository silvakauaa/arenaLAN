// Ponto de entrada do cliente: liga menu, rede, mundo, jogador, HUD e o loop principal.
import * as THREE from 'three';
import { G, on, emit, $ } from './state.js';
import { S, saveSettings } from './settings.js';
import { setMap, rayWorldHit } from '../shared/map.js';
import { WEAPONS, CAMOS } from '../shared/weapons.js';
import { renderer, camera, buildMap, render, scene } from './world.js';
import { loadAssets } from './assets.js';
import { preparaShaders } from './aquece.js';
import { preparaCamadas } from './cenario.js';
import * as FX from './fx.js';
import * as AU from './audio.js';
import { connect, connected, disconnect, entraLobby, send } from './net.js';
import { prendePonteiro } from './mouse.js';
import { updatePlayers } from './players.js';
import './vote.js';
import { updatePlayer, addShake, W, keys } from './player.js';
import { updateHud } from './hud.js';
import { amigosDiretos } from './direto.js';
import { passoRetratos } from './retratos.js';
import { updateObjectives } from './objectives.js';
import { updateKillcam } from './killcam.js';
import { showMenu, hideMenu, currentLoadout, menuOpen } from './menu.js';
import { ehToque, iniciaToque } from './toque.js';
import { VM } from './viewmodel.js';
import './progression.js';
import './passe.js';
import './treino.js';
import { arremessa } from './characters.js';
import { renderVitrine } from './vitrine.js';
import { cenaFinal, updateFinal } from './final.js';
import { escalaTempo } from './destaques.js';
import { updateSprays } from './sprays.js';
import { bala, explodiu, caixoteCaiu, comecaMapa, passa as passaReacao, malhaVidros } from './reacao.js';

// carrega modelos/texturas (com progresso) e monta o mapa de fundo do menu
await loadAssets(p => { $('loadFill').style.transform = `scaleX(${p})`; });
await Promise.all(['40px "Dela Gothic One"', '800 40px "Sofia Sans"'].map(x => document.fonts.load(x)));
$('loadText').textContent = 'Preparando os gráficos';
await Promise.all([preparaShaders(renderer.getContext(), S.preset, p => { $('loadFill').style.transform = `scaleX(${p})`; }), preparaCamadas()]);
$('loadText').textContent = 'Montando a maquete';
setMap('arena'); buildMap(); G.mapId = 'arena'; emit('mapready', { map: 'arena', mode: 'tdm' });
showMenu(false);
renderVitrine(0); $('loading').classList.add('hide');

function applyMap(m) {
  Object.assign(G, { mode: m.mode, modeName: m.modeName, teams: m.teams, lim: m.lim, tn: m.tn || null });
  if (G.mapId !== m.map) { setMap(m.map); buildMap(); FX.limpaMarcas(); G.mapId = m.map; }
  comecaMapa(m.qb || []); G.endInfo = null;
  emit('mapready', m);
}
function lock() {
  if (G.test) return;
  if (ehToque) {   // celular: sem pointer lock; tela cheia deitada e o controle de toque assume
    G.locked = true;
    try { document.documentElement.requestFullscreen?.({ navigationUI: 'hide' })?.then(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {}); } catch { /* navegador sem tela cheia */ }
    return;
  }
  prendePonteiro(renderer.domElement);
}
iniciaToque({ abreMenu: () => { G.locked = false; showMenu(true); } });

on('play', () => {
  AU.initAudio();
  if (!G.joined) { $('err').textContent = ''; connect(); }
  hideMenu(); lock();
});
// Sair volta para o lobby sem recarregar a página. Se quem sai é o dono da sala, a partida acaba para todos.
on('leave', () => {
  if (!G.joined || !connected()) { disconnect(); voltaAoMenu(); entraLobby(); return; }
  send({ t: G.lobbyDono === G.myId ? 'encerra' : 'sai' });
});
on('sai', () => voltaAoMenu());
on('espera', () => voltaAoMenu());
on('vem', () => { if (!G.joined) emit('play'); });   // o dono começou: a turma do lobby entra junto
function voltaAoMenu() {
  $('reconn').classList.add('hide');
  G.joined = false; G.me.alive = false; G.endInfo = null; G.roster = [];
  document.exitPointerLock?.(); if (ehToque) G.locked = false;
  for (const id of ['hud', 'death', 'board']) $(id).classList.add('hide');
  emit('saiu');
  showMenu(false);
}
on('w', m => {
  $('reconn').classList.add('hide');
  G.joined = true;
  applyMap(m);
  hideMenu(); $('hud').classList.remove('hide');
  if (G.test) G.locked = true;
});
on('map', applyMap);
// no primeiro renascimento de cada mapa (a arma já foi montada por player.js) prepara os shaders dos efeitos
let warmMap = '';
on('sp', () => {
  if (warmMap === G.mapId) return;
  warmMap = G.mapId;
  const nv = malhaVidros.count; malhaVidros.count = 1; FX.warmup(() => render(0, G.nowS), [VM.root, VM.flash]); malhaVidros.count = nv;
});
on('err', m => { $('err').textContent = m.m; });
on('reconnecting', m => {
  G.joined = false; G.me.alive = false;
  $('hud').classList.add('hide'); $('death').classList.add('hide'); $('board').classList.add('hide');
  hideMenu(); document.exitPointerLock?.();
  $('reconnN').textContent = `tentativa ${m.n} de ${m.max}`;
  $('reconn').classList.remove('hide');
});
$('reconnQuit').onclick = () => emit('leave');
on('disconnect', ({ was }) => {
  if (!was) return;   // estava só no menu: ele cuida disso
  if (!$('err').textContent) $('err').textContent = 'O servidor não respondeu. Confira se a janela dele continua aberta e clique em JOGAR.';
  voltaAoMenu();
});
renderer.domElement.addEventListener('click', () => { if (G.joined && !G.locked && !menuOpen()) { AU.initAudio(); lock(); } });
document.addEventListener('pointerlockchange', () => {
  G.locked = !!document.pointerLockElement || G.test;
  if (!G.locked && G.joined && !G.typing) showMenu(true);
});
addEventListener('keydown', e => { if (e.code === 'Escape' && menuOpen() && G.joined) { e.preventDefault(); hideMenu(); lock(); } });

// ---------- efeitos vindos do servidor
const _from = new THREE.Vector3(), _to = new THREE.Vector3();
on('fx', m => {
  const o = G.others.get(m.i), Wd = WEAPONS[m.w] || WEAPONS[0];
  _from.set(...m.o);
  if (o && o.alive && o.model.gun && !G.killcam) o.model.gun.tip.getWorldPosition(_from);
  m.e.forEach((e, i) => {
    if (i < 3) FX.tracer(_from, _to.set(...e), CAMOS[o?.cm]?.tiro ?? Wd.tracer);
    const mat = m.m?.[i];
    if (mat === 'carne') FX.blood(e);
    else if (mat) {
      const d = [e[0] - m.o[0], e[1] - m.o[1], e[2] - m.o[2]], L = Math.hypot(...d) || 1;
      const h = rayWorldHit(m.o, d.map(v => v / L), L + 0.5);
      if (bala(m.o, e, h.n, mat, !i)) return;
      FX.impact(e, h.n, mat); if (!i && mat !== 'ar') AU.impactSfx(mat, e, 0.85);
    }
  });
  if (!m.q) FX.flashLight(_from, 3.4, 0.06, 9);
  if (m.e[0] && !Wd.melee) { _to.set(...m.e[0]).sub(_from).normalize(); FX.claraoTiro(_from, _to.toArray(), Wd.id, CAMOS[o?.cm]?.tiro, !!m.q); }
  AU.shot(Wd.sound, m.o, false, !!m.q);   // q: tiro com silenciador
  // estalo de bala passando perto
  const me = G.me.pos, e0 = m.e[0];
  if (G.me.alive && e0) {
    const a = m.o, b = e0, ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], ap = [me.x - a[0], me.y + 1.5 - a[1], me.z - a[2]];
    const L2 = ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2 || 1, k = Math.max(0, Math.min(1, (ap[0] * ab[0] + ap[1] * ab[1] + ap[2] * ab[2]) / L2));
    const dist = Math.hypot(ap[0] - ab[0] * k, ap[1] - ab[1] * k, ap[2] - ab[2] * k);
    if (dist < 1.6 && k > 0.05 && k < 0.98) { addShake(0.008); AU.balaPerto([a[0] + ab[0] * k, a[1] + ab[1] * k, a[2] + ab[2] * k], 1 - dist * 0.35); }
  }
});
on('ml', m => {
  const o = G.others.get(m.i);
  if (!o?.c) return;
  o.meleeAt = G.nowS;   // players.js inclina o soldado no golpe
  const onde = [o.c.x, o.c.y + 1.3, o.c.z];
  if (WEAPONS[o.w]?.melee) AU.facaSfx('corte', onde); else AU.meleeSfx(onde);
});
on('np', m => { const o = G.others.get(m.i); if (o?.model) arremessa(o.model, 0, 0); });
on('nade', m => { FX.nadeThrown(m); const o = G.others.get(m.by); if (o?.model) arremessa(o.model, 0.36, m.k); });
on('boom', m => {
  FX.nadeGone(m.id);
  const p = [m.x, m.y, m.z];
  if (m.k === 1) { FX.smokeCloud(p, 6.5, 14); AU.bounce(p); return; }
  FX.explosion(p, m.k === 9); explodiu(p);
  AU.explosionSound(p);
  const d = Math.hypot(m.x - G.me.pos.x, m.y - G.me.pos.y, m.z - G.me.pos.z);
  if (d < 30) addShake(0.1 * (1 - d / 30));
});
on('qb', caixoteCaiu);
on('mort', m => { AU.whistle([m.x, 30, m.z]); });

// modo de teste: entra sozinho e expõe o estado para inspeção automatizada
if (G.test) {
  const vmod = await import('./viewmodel.js');
  window.__arena = { G, W, keys, S, camera, renderer, VM, FP: vmod.FP, AJUSTE: vmod.AJUSTE, POSES: (await import('./maos.js')).POSES, vm: vmod, vmCamera: (await import('./world.js')).vmCamera, scene: (await import('./world.js')).scene, vmScene: (await import('./world.js')).vmScene, forca: {} };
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
    if (!G.killcam) updatePlayers(dt * escalaTempo());
    updateKillcam(dt);
    updateObjectives(dt);
  } else {
    VM.root.visible = false;
  }
  scene.userData.camPos = camera.position;
  FX.update(dt * escalaTempo()); if (G.joined) passaReacao(dt); updateSprays();
  // entrou puxado pelo dono: o navegador só prende o mouse depois de um clique
  $('clica').classList.toggle('hide', !(G.joined && !G.locked && !menuOpen() && !G.typing && !cenaFinal()));
  passoRetratos(); updateHud(dt); updateFinal();
  AU.setListener(camera);
  if (menuOpen()) renderVitrine(dt); else if (cenaFinal()) renderVitrine(dt, cenaFinal() !== 'novo'); else render(dt, G.nowS);   // menu e fim de partida: só a vitrine é desenhada
}
frame();
addEventListener('beforeunload', () => saveSettings());
