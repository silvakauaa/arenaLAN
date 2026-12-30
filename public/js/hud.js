// HUD da partida: placar, minimapa, vida, munição, acertos, medalhas, morte, fim de partida e chat.
// Regra: só aparece o que ajuda agora (atalhos, sequências e ping surgem quando importam).
import * as THREE from 'three';
import { G, on, $, esc, hex, clamp, playerName, rosterEntry, ranking } from './state.js';
import { S, keyName, saveSettings } from './settings.js';
import { WORLD, TEAM_NAMES, PLAYER_COLORS, rayWorld, rayBox, playerBoxes } from '../shared/map.js';
import { WEAPONS, STREAKS, GUNGAME, KNIFE, KNIVES, CAMOS, tuned } from '../shared/weapons.js';
import { gunSvg, icon, killIconId, knifeId } from './icones.js';
import { PROG, RUN, iWon, unlocked, level } from './progression.js';
import { retrato } from './retratos.js';
import { camera, stats } from './world.js';
import { weaponHud, keys } from './player.js';
import { liveNades } from './fx.js';
import { send } from './net.js';
import { menuOpen, usarClasse } from './menu.js';
import { hitSfx, uiSfx } from './audio.js';
import { depoisDoLento, jogadaDaPartida, emCameraLenta, locutor } from './destaques.js';
import { mira, aplicaMira } from './mira.js';
aplicaMira($('cross'));
on('settings', () => aplicaMira($('cross')));

// o DOM só é tocado quando o texto muda: este código roda 20 vezes por segundo
const last = new Map();
function put(id, html) { if (last.get(id) !== html) { last.set(id, html); $(id).innerHTML = html; } }
const replay = (el, cls = 'show') => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };
// rosto do personagem: r[19] do elenco é a skin
const foto = (sk, cls = '', cor = '') => `<div class="foto ${cls}"${cor ? ` style="--c:${cor}"` : ''}><img alt=""${retrato(sk)?.url ? ` src="${retrato(sk).url}"` : ''}></div>`;
const ALLY = '#1769d6', FOE = '#e8281a';
const mineTeam = t => t === (G.team || 1);

// ---------- Minimapa (mapa pré-desenhado + rotação centrada no jogador)
const mm = $('minimap'), mg = mm.getContext('2d');
let mapImg = null, mapScale = 4;
function prerenderMap() {
  const H = WORLD.half, size = Math.ceil(H * 2 * mapScale);
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d');
  g.fillStyle = '#d9cfb4'; g.fillRect(0, 0, size, size);
  const sorted = [...WORLD.boxes].sort((a, b) => a[4] - b[4]);
  for (const b of sorted) {
    const h = b[4];
    g.fillStyle = h > 4 ? '#4a4f57' : h > 2.2 ? '#6c7177' : h > 1 ? '#96958c' : '#bdb59f';
    g.fillRect((b[0] + H) * mapScale, (b[2] + H) * mapScale, (b[3] - b[0]) * mapScale, (b[5] - b[2]) * mapScale);
  }
  mapImg = c;
}
on('mapready', prerenderMap);
function drawMinimap() {
  const W = mm.width, R = W / 2, range = Math.min(42, WORLD.half * 1.35), px = R / range;
  mg.save();
  mg.clearRect(0, 0, W, W);
  mg.beginPath(); mg.arc(R, R, R - 9, 0, 7); mg.clip();
  mg.fillStyle = '#a89f88'; mg.fillRect(0, 0, W, W);
  const me = G.me, H = WORLD.half;
  mg.translate(R, R);
  mg.rotate(me.yaw);           // mapa gira; "para cima" é para onde o jogador olha
  if (mapImg) {
    const s = px / mapScale;
    mg.drawImage(mapImg, (-me.pos.x - H) * px, (-me.pos.z - H) * px, mapImg.width * s, mapImg.height * s);
  }
  const P = (x, z) => [(x - me.pos.x) * px, (z - me.pos.z) * px];
  // objetivos
  if (G.mode === 'dom') WORLD.flags.forEach((F, i) => {
    const f = G.flags[i] || [0], [x, y] = P(F.x, F.z);
    mg.fillStyle = f[0] ? (mineTeam(f[0]) ? '#8cc3ff' : '#ff8e84') : '#fffaf0';
    mg.beginPath(); mg.arc(x, y, 7, 0, 7); mg.fill();
    mg.save(); mg.translate(x, y); mg.rotate(-me.yaw); mg.fillStyle = '#111'; mg.font = '800 12px "Sofia Sans"'; mg.textAlign = 'center'; mg.textBaseline = 'middle'; mg.fillText(F.name, 0, 1); mg.restore();
  });
  for (const tg of G.tags) { const [x, y] = P(tg[1], tg[3]); mg.fillStyle = tg[4] === G.team ? ALLY : FOE; mg.fillRect(x - 2.5, y - 2.5, 5, 5); }
  for (const m of mortarMarks) { const [x, y] = P(m.x, m.z); mg.strokeStyle = FOE; mg.lineWidth = 2; mg.beginPath(); mg.arc(x, y, 6.5 * px, 0, 7); mg.stroke(); }
  // jogadores
  const radar = G.reveals.some(r => (r[1] === G.myId || (G.teams && r[2] === G.team)));
  for (const r of G.roster) {
    if (r[0] === G.myId || !r[8]) continue;
    const ally = G.teams && r[14] === G.team;
    const fired = !!(r[18] & 2);
    if (!ally && !radar && !fired) continue;
    const o = G.others.get(r[0]);
    const x0 = o?.c ? o.c.x : r[3], z0 = o?.c ? o.c.z : r[5];
    const [x, y] = P(x0, z0);
    mg.save(); mg.translate(x, y); mg.rotate(-(o?.c?.yaw ?? r[6]));
    mg.fillStyle = ally ? ALLY : FOE;
    if (ally) { mg.beginPath(); mg.moveTo(0, -6); mg.lineTo(4.5, 5); mg.lineTo(-4.5, 5); mg.closePath(); mg.fill(); }
    else { mg.beginPath(); mg.arc(0, 0, 4, 0, 7); mg.fill(); }
    mg.restore();
  }
  mg.restore();
  // eu (seta fixa no centro)
  mg.strokeStyle = '#23262b'; mg.lineWidth = 4; mg.beginPath(); mg.moveTo(R, R - 9); mg.lineTo(R + 6, R + 6); mg.lineTo(R, R + 2); mg.lineTo(R - 6, R + 6); mg.closePath(); mg.stroke(); mg.fillStyle = '#ffc21f'; mg.fill();
  // aro com marcas e o norte
  mg.strokeStyle = '#23262b'; mg.lineWidth = 13; mg.beginPath(); mg.arc(R, R, R - 8, 0, 7); mg.stroke();
  for (let i = 0; i < 24; i++) { const a = me.yaw + i * Math.PI / 12, f = i % 6 === 0; mg.strokeStyle = f ? '#fffaf0' : 'rgba(255,250,240,.4)'; mg.lineWidth = f ? 3 : 1.5; mg.beginPath(); mg.moveTo(R + Math.sin(a) * (R - 12), R - Math.cos(a) * (R - 12)); mg.lineTo(R + Math.sin(a) * (R - 5), R - Math.cos(a) * (R - 5)); mg.stroke(); }
  const nx = R + Math.sin(me.yaw) * (R - 9), ny = R - Math.cos(me.yaw) * (R - 9); mg.fillStyle = '#ff5a4d'; mg.beginPath(); mg.arc(nx, ny, 8.5, 0, 7); mg.fill(); mg.fillStyle = '#fffaf0'; mg.font = '900 12px "Sofia Sans"'; mg.textAlign = 'center'; mg.textBaseline = 'middle'; mg.fillText('N', nx, ny + 1);
}
const mortarMarks = [];
on('mort', m => { mortarMarks.push({ x: m.x, z: m.z, until: G.nowS + 5 }); });

// ---------- Indicadores de dano
const dmgArcs = [];
on('dmg', m => {
  dmgArcs.push({ fx: m.fx, fz: m.fz, t: G.nowS });
  if (dmgArcs.length > 4) dmgArcs.shift();
});
function drawDamage() {
  let html = '';
  for (let i = dmgArcs.length - 1; i >= 0; i--) {
    const a = dmgArcs[i], age = G.nowS - a.t;
    if (age > 1.6) { dmgArcs.splice(i, 1); continue; }
    const rel = Math.atan2(-(a.fx - G.me.pos.x), -(a.fz - G.me.pos.z)) - G.me.yaw;
    html += `<div class="arc" style="transform:rotate(${-rel}rad);opacity:${1 - age / 1.6}"></div>`;
  }
  put('dmgArcs', html);
}
// alerta de granada próxima
function drawNadeWarn() {
  let html = '';
  for (const n of liveNades().values()) {
    if (n.k !== 0) continue;
    const d = Math.hypot(n.g.x - G.me.pos.x, n.g.z - G.me.pos.z);
    if (d > 9 || !G.me.alive) continue;
    const rel = Math.atan2(-(n.g.x - G.me.pos.x), -(n.g.z - G.me.pos.z)) - G.me.yaw;
    const r = 120;
    html += `<div class="nade" style="transform:translate(${-Math.sin(rel) * r}px,${-Math.cos(rel) * r}px)">${gunSvg('frag')}${d.toFixed(0)}m</div>`;
  }
  put('nadeWarn', html);
}

// ---------- Acerto, XP, medalhas e registro de abates
let hitT = -9;
on('hm', m => {
  const h = $('hit');
  h.className = m.k ? 'kill show' : m.p === 'head' ? 'head show' : 'show';
  hitT = G.nowS + (m.k ? 0.16 : 0);
  hitSfx(m.k ? 'kill' : m.p === 'head' ? 'head' : 'body', m.k ? 1 + Math.min(4, G.nowS - abateEm < 4.5 ? seguidos : 0) * 0.07 : 1);   // abates seguidos sobem o tom
  if (m.k) { const p = $('killPulse'); p.className = m.p === 'head' ? 'head' : ''; replay(p); }
  if (S.dmgNumbers) somaDano(m);
});
// números de dano: os acertos seguidos no mesmo alvo viram um número só, que cresce e pula a cada acerto
let danoAlvo = null;
function somaDano(m) {
  const agora = G.nowS;
  if (!danoAlvo || danoAlvo.v !== m.v || agora - danoAlvo.t > 0.9 || !danoAlvo.el.isConnected) {
    const d = document.createElement('div');
    d.style.left = `calc(50% + ${30 + Math.random() * 26}px)`; d.style.top = `calc(50% - ${30 + Math.random() * 20}px)`;
    $('hud').appendChild(d); danoAlvo = { v: m.v, soma: 0, el: d, cab: false };
  }
  const a = danoAlvo; a.soma += m.d; a.t = agora; a.cab ||= m.p === 'head';
  a.el.textContent = a.soma; a.el.className = 'dmgnum' + (a.cab ? ' head' : '') + (m.k ? ' kill' : '') + (a.soma >= 100 ? ' grande' : '');
  replay(a.el); clearTimeout(a.fim); a.fim = setTimeout(() => a.el.remove(), 900);
}
// XP: uma soma só, que cresce enquanto os pontos chegam juntos
let xpSum = 0, xpAt = -9;
on('xp', m => {
  if (G.endInfo) return;
  if (G.nowS - xpAt > 1.6) xpSum = 0;
  xpSum += m.a; xpAt = G.nowS;
  $('xpPop').firstElementChild.textContent = '+' + xpSum; $('xpPop').lastElementChild.textContent = m.r;
  $('xpPop').classList.add('show');
  if (m.md) sticker(m.r);
});
// Adesivos (medalhas, nível, missão): um por vez, em fila
const queue = [];
let stickerEnd = 0;
function sticker(title, sub = '', big = false) {
  if (big) queue.unshift([title, sub, big]); else queue.push([title, sub, big]);
  if (queue.length > 5) queue.length = 5;
}
function nextSticker() {
  if (G.nowS < stickerEnd || !queue.length || G.endInfo) return;
  const [title, sub, big] = queue.shift(), el = $('medal');
  stickerEnd = G.nowS + (big ? 3.4 : queue.length ? 0.9 : 1.6);
  el.innerHTML = `<b>${esc(title)}</b><span>${esc(sub)}</span>`;
  el.classList.toggle('big', big); replay(el);
  uiSfx('chime');
}
on('levelup', m => sticker(`Nível ${m.lvl}`, m.items.length ? 'Liberou ' + m.items.map(u => u.item.name).slice(0, 3).join(', ') : '', true));
on('missao', m => sticker('Missão cumprida', `${m.name}, +${m.xp} XP`, true));
on('passe', m => sticker(`Passe nível ${m.n}`, m.nomes.join(', '), true));
on('colecao', m => sticker(`${m.col.name}: nível ${m.nivel}`, m.nivel >= 4 ? 'Coleção completa. Variantes de cor liberadas!' : `${m.desc} Equipe o novo nível em Skins > Coleções.`, true));
on('maestria', m => sticker(`Maestria ${m.lvl}`, `${m.W.name}${m.camo ? `: pintura ${m.camo.name}` : ''}, +${m.xp} XP`, true));
// Ao começar, diz em uma linha o que fazer para vencer
const OBJETIVO = { ffa: n => `Primeiro a ${n} abates vence`, tdm: n => `Primeira equipe a ${n} abates vence`, dom: n => `Fique nas bandeiras A, B e C até somar ${n}`, kc: n => `Pegue a plaqueta de quem cair, até somar ${n}`, gg: () => 'Cada abate troca a sua arma', inf: () => (G.team === 2 ? 'Você é zumbi: pegue todo mundo na faca' : 'Sobreviva até o tempo acabar. Zumbi pega na faca!'), faca: n => `Só faca. Primeiro a ${n} abates vence. Botão direito: golpe forte` };
on('mapready', () => { queue.length = 0; stickerEnd = 0; if (G.joined) sticker(G.modeName, OBJETIVO[G.mode]?.(G.lim) || '', true); });

export function feed(html, cls = '') {
  const d = document.createElement('div');
  d.innerHTML = html; d.className = cls;
  $('feed').prepend(d);
  while ($('feed').children.length > 5) $('feed').lastChild.remove();
  setTimeout(() => d.remove(), 6000);
}
function nameTag(id) {
  const r = rosterEntry(id), n = esc(playerName(id));
  if (id === G.myId) return `<span class="eu">${n}</span>`;
  if (G.teams) return `<span class="${r && r[14] === G.team ? 'al' : 'in'}">${n}</span>`;
  return `<span class="tm" style="--c:${hex(PLAYER_COLORS[r?.[2] ?? 0])}">${n}</span>`;
}
let killerId = 0, killedAt = 0, seguidos = 0, abateEm = -9, sequencia = 0, hpAntes = 100, recIni = 0, recFim = 0;
on('kill', m => {
  if (m.pz) { if (m.v === G.myId) { killerId = 0; killedAt = G.nowS; $('deathby').innerHTML = '<span><small>Infectado!</small> Você é o paciente zero</span>'; } return; }
  const self = m.k === m.v, gun = gunSvg(killIconId(m.w, WEAPONS, rosterEntry(m.k)?.[24]));
  feed(`${self ? '' : nameTag(m.k)}${gun}${m.hd ? icon('mira', 'hs') : ''}${nameTag(m.v)}`, m.k === G.myId || m.v === G.myId ? 'me' : '');
  if (m.k === G.myId && !self) {
    seguidos = G.nowS - abateEm < 4.5 ? seguidos + 1 : 1; abateEm = G.nowS; sequencia++;
    $('killNote').innerHTML = `${foto(rosterEntry(m.v)?.[19])}<p>${m.hd ? 'Na cabeça!' : 'Eliminou'}<b>${esc(playerName(m.v))}</b></p>${seguidos > 1 ? `<em>x${seguidos}</em>` : '<em></em>'}`; replay($('killNote'));
  }
  if (m.v === G.myId) sequencia = 0;
  if (m.v === G.myId) {
    voltaJa = false;
    killerId = self ? 0 : m.k; killedAt = G.nowS;
    $('deathby').innerHTML = self ? 'Você se eliminou' : `<span><small>Eliminado por</small> ${esc(playerName(m.k))}</span>${gun}`;
  }
});
on('msg', m => feed(esc(m.m), 'info'));
on('tagx', m => { if (m.by === G.myId) feed(m.ok ? 'Abate confirmado' : 'Abate negado', 'info'); });

// ---------- Chat
const chatLog = $('chatLog'), chatIn = $('chatInput');
on('ch', m => {
  const d = document.createElement('div');
  const col = G.teams ? (m.tm === G.team ? '#8cc3ff' : '#ff9b92') : '#ffc21f';
  d.innerHTML = `${m.eq ? '<i>(equipe)</i> ' : ''}<b style="color:${col}">${esc(m.n)}:</b> ${esc(m.m)}`;
  chatLog.appendChild(d);
  while (chatLog.children.length > 8) chatLog.firstChild.remove();
  setTimeout(() => d.classList.add('old'), 9000);
});
let chatTeam = false;
addEventListener('keydown', e => {
  if (!G.joined) return;
  if (G.typing) {
    if (e.code === 'Enter') { const v = chatIn.value.trim(); if (v) send({ t: 'ch', m: v, eq: chatTeam ? 1 : 0 }); closeChat(); }
    else if (e.code === 'Escape') closeChat();
    e.stopPropagation();
    return;
  }
  if ((e.code === S.keys.chat || e.code === S.keys.chatEquipe) && G.locked) {
    chatTeam = e.code === S.keys.chatEquipe;
    G.typing = true; $('chatBox').classList.add('open'); $('chatMode').textContent = chatTeam ? 'Equipe' : 'Todos';
    setTimeout(() => { chatIn.value = ''; chatIn.focus(); }, 0);
    e.preventDefault();
  }
  if (e.code === S.keys.atalhos && G.locked && !e.repeat) { S.atalhos = !S.atalhos; saveSettings(); }
  if (e.code === 'F3') { S.showFps = !S.showFps; e.preventDefault(); }
}, true);
function closeChat() { G.typing = false; chatIn.blur(); $('chatBox').classList.remove('open'); }

// ---------- Placar
const teamCol = t => (t ? (mineTeam(t) ? '#8cc3ff' : '#ff8e84') : '#fffaf0');
export function renderBoard(title) {
  put('boardTitle', title);
  const gg = G.mode === 'gg';
  const rows = ranking(G.roster, G.mode, G.endInfo?.wid);
  const table = list => `<table><tr><th></th>${gg ? '<th>Arma</th>' : ''}<th>Pontos</th><th>Abates</th><th>Mortes</th><th>Ping</th></tr>${list.map(r =>
    `<tr class="${r[0] === G.myId ? 'me' : ''} ${r[8] || G.endInfo ? '' : 'dead'}"><td>${G.teams ? '' : `<span class="dot" style="--c:${hex(PLAYER_COLORS[r[2]])}"></span>`}${foto(r[19], 'mini', G.teams ? teamCol(r[14]) : hex(PLAYER_COLORS[r[2]]))}${esc(r[1])}</td>` +
    `${gg ? `<td>${Math.min(r[22] + 1, GUNGAME.length)}/${GUNGAME.length}</td>` : ''}<td>${r[17]}</td><td>${r[10]}</td><td>${r[11]}</td><td>${r[12] ? 'bot' : r[21] | 0}</td></tr>`).join('')}</table>`;
  const my = G.team || 1;
  put('boardBody', G.teams ? [my, 3 - my].map(tm => `<div class="teamcol"><h3 style="--c:${teamCol(tm)}"><span>${(G.tn || TEAM_NAMES)[tm]}</span><span>${G.teamScore[tm]}</span></h3>${table(rows.filter(r => r[14] === tm))}</div>`).join('')
    : `<div class="teamcol">${table(rows)}</div>`);
}

// ---------- Atualização por quadro
let fpsAcc = 0, fpsN = 0, fpsShow = 0, lastHud = 0, heldGun = -1, heldAt = -9, joinedAt = -9;
const fmt = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const _o = [0, 0, 0], _d = new THREE.Vector3();
on('w', () => { joinedAt = G.nowS; heldGun = -1; });
// Uma dica por vez, a mais urgente primeiro
function hintText(s, Wd, wh) {
  if (!G.me.alive) return null;
  if (!Wd.melee && s.mag === 0 && s.res === 0) return ['Sem munição, troque de arma', true];
  if (!Wd.melee && s.mag <= Math.ceil(Wd.mag * 0.25) && s.res > 0 && !wh.reloading) return [`<kbd>${keyName(S.keys.recarregar)}</kbd> recarregar`, s.mag === 0];
  if (PROG.matches === 0 && G.nowS - joinedAt < 24) {   // primeira partida: os controles principais, aos poucos
    const k = id => `<kbd>${keyName(S.keys[id])}</kbd>`;
    return [[`${k('correr')} correr`, `Correndo, ${k('agachar')} desliza`, `${k('granada')} granada, ${k('coronhada')} golpe`, `${k('placar')} placar`][Math.floor((G.nowS - joinedAt) / 6)], false];
  }
  return null;
}
// atalhos do que dá para fazer agora, com as teclas que a pessoa escolheu; muda com a arma, a corrida e a munição
function atalhos(s, Wd, wh) {
  if (!S.atalhos || !G.me.alive || G.killcam) return '';
  const k = id => keyName(S.keys[id]), l = Wd.melee ? [['Mouse 1', 'Golpe rápido'], ['Mouse 2', 'Golpe forte']] : [['Mouse 2', 'Mirar'], [k('recarregar'), 'Recarregar'], [k('coronhada'), 'Coronhada']];
  if (wh.nades > 0) l.push([k('granada'), 'Granada']);
  l.push([k('agachar'), G.me.sprintK > 0.5 ? 'Deslizar' : 'Agachar'], [k('impulso'), 'Impulso'], [k('inspecionar'), Wd.melee ? 'Inspecionar faca' : 'Inspecionar arma'], [k('atalhos'), 'Esconder atalhos']);
  return l.map(([t, n]) => `<span>${n}</span><kbd>${esc(t)}</kbd>`).join('');
}
export function updateHud(dt) {
  fpsAcc += dt; fpsN++;
  if (fpsAcc > 0.5) { fpsShow = fpsN / fpsAcc; fpsAcc = 0; fpsN = 0; }
  if (!G.joined) return;
  const me = G.me, wh = weaponHud();
  // mira dinâmica
  const spreadPx = Math.tan(wh.spread) / Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * innerHeight / 2;
  const cross = $('cross');
  cross.style.setProperty('--gap', `${Math.max(mira().gap, spreadPx).toFixed(1)}px`);
  cross.style.opacity = me.alive && !G.killcam ? Math.max(0, 1 - wh.adsK * 2.2) * (me.sprintK > 0.5 ? 0.2 : 1) : 0;
  $('scope').classList.toggle('hide', !(wh.Wd.scope && wh.adsK > 0.92 && me.alive && !G.killcam));
  // anel de recarga em volta da mira
  if (wh.reloadEnd !== recFim) { recFim = wh.reloadEnd; recIni = wh.agora; }
  $('recarga').classList.toggle('on', recFim > 0 && me.alive);
  if (recFim > 0) $('recarga').style.setProperty('--k', `${clamp((wh.agora - recIni) / Math.max(0.01, recFim - recIni), 0, 1) * 100}%`);
  if (G.nowS - hitT > 0.12) $('hit').classList.remove('show');
  if (G.nowS - xpAt > 1.6) $('xpPop').classList.remove('show');
  drawDamage(); drawNadeWarn(); nextSticker();
  for (let i = mortarMarks.length - 1; i >= 0; i--) if (mortarMarks[i].until < G.nowS) mortarMarks.splice(i, 1);
  // o resto atualiza a ~20 Hz
  if (G.nowS - lastHud < 0.05) return;
  lastHud = G.nowS;
  // nome de quem está na mira
  let aimed = null;
  if (me.alive && !G.killcam) {
    _o[0] = camera.position.x; _o[1] = camera.position.y; _o[2] = camera.position.z;
    _d.set(0, 0, -1).applyQuaternion(camera.quaternion);
    const dd = [_d.x, _d.y, _d.z];
    let best = rayWorld(_o, dd, 80);
    for (const o of G.others.values()) {
      if (!o.alive || !o.c) continue;
      for (const hb of playerBoxes(o.c.x, o.c.y, o.c.z, o.c.ps, o.c.yaw)) {
        const t = rayBox(_o, dd, hb.b);
        if (t !== null && t < best) { best = t; aimed = o; }
      }
    }
  }
  put('aimName', aimed ? esc(aimed.name) + (rosterEntry(aimed.id)?.[18] & 8 ? ' (protegido)' : '') : ''); $('aimName').className = aimed?.ally ? 'al' : '';
  drawMinimap();
  // arma
  const s = wh.s;
  if (s) {
    const T = s.w === me.lo.p ? tuned(WEAPONS[s.w], me.lo.a) : WEAPONS[s.w];
    if (s.w !== heldGun) { heldGun = s.w; heldAt = G.nowS; $('wName').textContent = T.melee ? KNIVES[me.lo.f | 0].name : T.name; }
    $('wName').classList.toggle('show', G.nowS - heldAt < 2);
    const silhueta = w => gunSvg(WEAPONS[w].melee ? knifeId(me.lo.f | 0) : WEAPONS[w].id);
    put('wSil', silhueta(s.w)); put('ammoMag', String(s.mag));
    const cor = T.melee ? CAMOS[me.lo.fm]?.color : s.w === me.lo.p ? CAMOS[me.lo.cm]?.color : null;
    $('wSil').style.setProperty('--camo', cor == null ? '' : `color-mix(in srgb, ${hex(cor)}, #fff 22%)`);
    const casas = Math.min(40, T.mag), cheias = Math.ceil(s.mag / T.mag * casas); if (!T.melee) put('pente', '<i></i>'.repeat(cheias) + '<i class="x"></i>'.repeat(Math.max(0, casas - cheias)));
    put('armas', (wh.slots.length > 1 ? wh.slots.map((q, i) => (i === wh.cur ? '' : `<div class="placa"><kbd>${i + 1}</kbd>${silhueta(q.w)}</div>`)).join('') : '') + (wh.nades > 0 ? `<div class="placa gra"><kbd>${keyName(S.keys.granada)}</kbd>${gunSvg(wh.nadeType?.id === 'fumaca' ? 'fumaca' : 'frag')}x${wh.nades}</div>` : '')); put('ammoRes', String(s.res));
    $('ammoBox').className = 'placa ' + (s.w === KNIFE ? 'knife' : s.mag <= Math.ceil(T.mag * 0.25) ? 'low' : '');
    put('atalhos', atalhos(s, T, wh)); $('atalhos').classList.toggle('some', wh.adsK > 0.4);
    const h = hintText(s, T, wh);
    $('hint').classList.toggle('hide', !h);
    if (h) { put('hint', h[0]); $('hint').classList.toggle('alert', h[1]); }
  }
  // vida
  const hp = Math.ceil(clamp(me.hp, 0, 100));
  const eu = rosterEntry(G.myId); put('hpNum', String(hp));
  if (hp < hpAntes) levouEm = G.nowS; hpAntes = hp;
  $('hpFill').style.transform = $('hpRastro').style.transform = `scaleX(${hp / 100})`;
  $('hpBox').className = (eu?.[18] & 8 ? 'safe' : hp < 35 ? 'low' : '') + (G.nowS - levouEm < 0.15 ? ' levou' : '');
  put('euNome', esc(eu?.[1] || S.name)); put('euNv', String(level()));
  const meu = retrato(me.lo.sk)?.url, im = $('euFoto').firstElementChild; if (meu && im.src !== meu) im.src = meu;
  // marcas até a próxima recompensa por sequência
  const alvo = STREAKS.map(x => x.kills).sort((a, b) => a - b).find(k => k > sequencia);
  put('seq', G.mode !== 'gg' && sequencia && alvo ? '<i class="ok"></i>'.repeat(sequencia) + '<i></i>'.repeat(alvo - sequencia) + `<span>${esc(STREAKS.find(x => x.kills === alvo).name)}</span>` : '');
  for (const id of ['hpBox', 'bottomRight', 'minimap', 'seq']) $(id).style.visibility = me.alive ? '' : 'hidden';
  // sequências prontas para usar
  put('streaks', STREAKS.filter(st => wh.avail.has(st.id)).map(st => `<div><kbd>${keyName(S.keys[st.id])}</kbd>${esc(st.name)}</div>`).join(''));
  // placar do topo
  const mine = rosterEntry(G.myId), live = G.matchState === 'play', my = G.team || 1;
  const clock = `<div class="timer ${live && G.timeLeft <= 30 ? 'late' : ''}">${live ? fmt(G.timeLeft) : 'Fim'}</div>`;
  const sc = (n, color, label = '', outro = 0) => `<div class="sc ${n > outro ? 'lidera' : ''}" style="--c:${color}">${n}${label ? `<small>${label}</small>` : ''}<u style="width:${Math.min(100, n / G.lim * 100).toFixed(0)}%"></u></div>`;
  const step = mine?.[22] | 0;
  const elenco = (tm, cor) => `<div class="elenco">${G.roster.filter(r => r[14] === tm).slice(0, 5).map(r => foto(r[19], `${r[8] ? '' : 'caiu'} ${r[0] === G.myId ? 'sou' : ''}`, cor)).join('')}</div>`;
  if (G.teams) put('topScore', elenco(my, '#8cc3ff') + sc(G.teamScore[my], '#8cc3ff', '', G.teamScore[3 - my]) + clock + sc(G.teamScore[3 - my], '#ff8e84', '', G.teamScore[my]) + elenco(3 - my, '#ff8e84'));
  else if (G.mode === 'gg') {
    const st = Math.min(step, GUNGAME.length - 1), nx = GUNGAME[st + 1];
    put('topScore', `<div class="race"><b>${st + 1}<small>/${GUNGAME.length}</small></b>${gunSvg(WEAPONS[GUNGAME[st]].id)}${nx === undefined ? '<span>Última arma</span>' : gunSvg(WEAPONS[nx].id, 'next')}</div>${clock}`);
  } else {
    const best = Math.max(0, ...G.roster.filter(r => r[0] !== G.myId).map(r => r[10]));
    put('topScore', sc(mine ? mine[10] : 0, '#ffc21f', 'você', best) + clock + sc(best, '#fffaf0', 'melhor rival', mine ? mine[10] : 0));
  }
  // sem times: os primeiros colocados ficam à vista, e você sempre aparece
  if (G.teams) put('ranking', ''); else {
    const l = ranking(G.roster, G.mode), p = l.map((r, i) => [r, i + 1]), eu = p.find(([r]) => r[0] === G.myId), vis = p.slice(0, 4); if (eu && eu[1] > 4) vis[3] = eu;
    put('ranking', vis.map(([r, i]) => `<div class="placa ${r[0] === G.myId ? 'sou' : ''}">${i}${foto(r[19], '', hex(PLAYER_COLORS[r[2]]))}<span>${esc(r[1])}</span><b>${G.mode === 'gg' ? (r[22] | 0) + 1 : r[10]}</b></div>`).join(''));
  }
  if (G.mode === 'gg') {
    const lead = Math.max(0, ...G.roster.filter(r => r[0] !== G.myId).map(r => r[22] | 0));
    put('flagsHud', `<div id="raceSteps">${GUNGAME.map((_, i) => `<i class="${i < step ? 'ok' : ''} ${i === lead ? 'lead' : ''}"></i>`).join('')}</div>`);
  } else put('flagsHud', G.mode === 'dom' ? WORLD.flags.map((F, i) => {
    const f = G.flags[i] || [0, 0, 0, 0];
    return `<div class="flag ${f[3] ? 'contest' : ''}" style="--c:${teamCol(f[0])};--cap:${f[1] ? teamCol(f[1]) : 'transparent'};--p:${f[2]}%">${F.name}</div>`;
  }).join('') : '');
  // morte
  $('death').classList.toggle('hide', me.alive || !killedAt || !!G.endInfo || !live);
  const kr = killerId && rosterEntry(killerId);
  put('deatht', `${kr && kr[8] ? `Ficou com ${kr[13]} de vida. ` : ''}Você volta em ${Math.max(1, Math.ceil((voltaJa ? 1.6 : killerId ? 4.6 : 3.5) - (G.nowS - killedAt)))} s`);
  put('deathTip', voltaJa ? 'Voltando' : '<kbd>Espaço</kbd> volta já');
  if (!me.alive) put('deathKit', G.mode === 'gg' ? '' : S.classes.map((c, i) => `<div class="${i === S.classIdx ? 'on' : ''}"><kbd>${i + 1}</kbd>${gunSvg(WEAPONS[c.p].id, unlocked(WEAPONS[c.p]) ? '' : 'off')}<span>${esc(c.name)}</span></div>`).join(''));
  // placar com Tab / fim de partida
  const board = $('board'), tab = !!keys[S.keys.placar];
  board.classList.toggle('hide', !((G.endInfo && !emCameraLenta()) || tab));
  if (!G.endInfo && tab) { board.className = ''; renderBoard(`<h2>${esc(G.modeName)}</h2><p>${esc(WORLD.name)}, ${G.mode === 'gg' ? 'passe por todas as armas' : G.mode === 'inf' ? 'sobreviva até o tempo acabar' : `até ${G.lim}`}</p>`); }
  $('net').classList.toggle('hide', G.ping < 90); put('net', `Ping alto: ${G.ping} ms`);
  // F3
  $('fps').classList.toggle('hide', !S.showFps);
  if (S.showFps) {
    const r = stats();
    put('fps', `${fpsShow.toFixed(0)} FPS, ${(1000 / Math.max(1, fpsShow)).toFixed(1)} ms, ${r.calls} chamadas, ${(r.triangles / 1000).toFixed(0)} mil triângulos, ping ${G.ping}`);
  }
}
// Enquanto espera renascer: Espaço pula a repetição e volta já; 1 a 5 trocam a classe
let voltaJa = false, levouEm = -9;
on('sp', () => { voltaJa = false; });
addEventListener('keydown', e => {
  if (!G.joined || G.me.alive || G.typing || G.endInfo || e.repeat || menuOpen() || !killedAt || G.nowS - killedAt < 0.35) return;
  if (e.code === 'Space' && !voltaJa) { voltaJa = true; send({ t: 'rs' }); }
  const i = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5'].indexOf(e.code);
  if (i >= 0 && G.mode !== 'gg') usarClasse(i);
});
// ---------- Fim de partida
on('end', m => {
  G.endInfo = m; $('medal').classList.remove('show'); $('xpPop').classList.remove('show');
  depoisDoLento(m, () => telaFim(m));
});
function telaFim(m) {
  const won = iWon(m), tie = G.teams && !m.team, mvp = m.mvp;
  if (!tie && G.mode !== 'treino') locutor(won ? 'vitoria' : 'derrota', '', true);
  $('board').className = 'end cena ' + (tie ? '' : won ? 'win' : 'loss');
  renderBoard(`<h2>${tie ? 'Empate' : won ? 'Vitória!' : G.teams ? 'Derrota' : 'Fim de jogo'}</h2><p>${tie || (won && !G.teams) ? '' : `${esc(m.win)} ${G.teams ? 'venceram' : 'venceu'}. `}${mvp?.k && mvp.id !== m.wid ? `Destaque: ${esc(mvp.name)}, ${mvp.k} abates` : ''}` +
              `${m.vote ? '' : `<br>A seguir: ${esc(m.next?.mode || '')} em ${esc(m.next?.map || '')}`}</p>${jogadaDaPartida()}`);
  queueMicrotask(() => put('runSum', `<b>+${RUN.xp} XP</b>${RUN.goals.slice(0, 5).map(g => `<span>${esc(g)}</span>`).join('')}`));   // depois de somar as missões deste fim
}
on('mapready', () => { G.endInfo = null; killedAt = 0; });
