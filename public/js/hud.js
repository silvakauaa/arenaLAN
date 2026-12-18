// HUD militar: bússola, minimapa/radar, munição, sequências, killfeed, XP/medalhas, indicadores, placar, chat, F3.
import * as THREE from 'three';
import { G, on, $, esc, hex, clamp, playerName, rosterEntry, isEnemyId } from './state.js';
import { S, keyName } from './settings.js';
import { WORLD, TEAM_COLORS, TEAM_NAMES, PLAYER_COLORS, rayWorld, rayBox, playerBoxes } from '../shared/map.js';
import { WEAPONS, STREAKS, GRENADES } from '../shared/weapons.js';
import { camera, stats } from './world.js';
import { weaponHud, keys } from './player.js';
import { liveNades } from './fx.js';
import { send } from './net.js';
import { hitSfx, uiSfx } from './audio.js';

// ---------- Ícones de arma desenhados em canvas (silhuetas)
const ICON_SHAPES = {
  fuzil: [[0, 6, 70, 8], [70, 8, 18, 3], [10, 14, 7, 12], [26, 14, 8, 10], [-14, 7, 16, 9], [30, 2, 12, 4]],
  smg: [[0, 6, 46, 9], [46, 8, 10, 3], [8, 15, 6, 12], [20, 15, 5, 13], [-12, 8, 12, 4]],
  escopeta: [[0, 6, 40, 8], [40, 7, 40, 4], [40, 11, 30, 4], [-16, 8, 18, 9], [8, 14, 6, 9]],
  dmr: [[0, 6, 64, 8], [64, 8, 24, 3], [12, 14, 7, 11], [26, 14, 8, 8], [-16, 7, 18, 10], [18, 0, 26, 5]],
  sniper: [[0, 7, 70, 7], [70, 8, 26, 3], [14, 14, 7, 11], [-18, 7, 20, 11], [16, -1, 32, 6]],
  pistola: [[0, 6, 30, 7], [4, 13, 8, 13]],
  coronhada: [[0, 4, 34, 9], [34, 2, 22, 16], [56, 0, 6, 22], [-12, 6, 12, 4]],
  frag: 'circle', morteiro: 'mortar',
};
const iconCache = new Map();
export function weaponIcon(id, color = '#fff') {
  const k = id + color;
  if (iconCache.has(k)) return iconCache.get(k);
  const c = document.createElement('canvas'); c.width = 120; c.height = 34;
  const g = c.getContext('2d');
  g.fillStyle = color; g.translate(20, 4);
  const sh = ICON_SHAPES[id];
  if (sh === 'circle') { g.beginPath(); g.arc(40, 14, 10, 0, 7); g.fill(); g.fillRect(36, 0, 8, 6); }
  else if (sh === 'mortar') { g.beginPath(); g.moveTo(30, 26); g.lineTo(60, 2); g.lineTo(66, 8); g.lineTo(38, 30); g.fill(); g.fillRect(24, 26, 30, 4); }
  else for (const [x, y, w, h] of sh || ICON_SHAPES.fuzil) g.fillRect(x, y, w, h);
  const url = c.toDataURL();
  iconCache.set(k, url);
  return url;
}
const killIconId = w => (w === 100 ? 'frag' : w === 101 ? 'morteiro' : w === 102 ? 'coronhada' : WEAPONS[w]?.id || 'fuzil');

// ---------- Minimapa (mapa pré-desenhado + rotação centrada no jogador)
const mm = $('minimap'), mg = mm.getContext('2d');
let mapImg = null, mapScale = 4;
function prerenderMap() {
  const H = WORLD.half, size = Math.ceil(H * 2 * mapScale);
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d');
  g.fillStyle = '#2b322c'; g.fillRect(0, 0, size, size);
  const sorted = [...WORLD.boxes].sort((a, b) => a[4] - b[4]);
  for (const b of sorted) {
    const h = b[4];
    g.fillStyle = h > 4 ? '#8a9499' : h > 2.2 ? '#6d7679' : h > 1 ? '#565e5f' : '#434a49';
    g.fillRect((b[0] + H) * mapScale, (b[2] + H) * mapScale, (b[3] - b[0]) * mapScale, (b[5] - b[2]) * mapScale);
  }
  mapImg = c;
}
on('mapready', prerenderMap);
function drawMinimap() {
  const W = mm.width, R = W / 2, range = 42, px = R / range;
  mg.save();
  mg.clearRect(0, 0, W, W);
  mg.beginPath(); mg.arc(R, R, R - 2, 0, 7); mg.clip();
  mg.fillStyle = '#1d221e'; mg.fillRect(0, 0, W, W);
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
    mg.fillStyle = f[0] ? hex(TEAM_COLORS[f[0]]) : '#d0d0d0';
    mg.beginPath(); mg.arc(x, y, 7, 0, 7); mg.fill();
    mg.save(); mg.translate(x, y); mg.rotate(-me.yaw); mg.fillStyle = '#111'; mg.font = 'bold 10px sans-serif'; mg.textAlign = 'center'; mg.textBaseline = 'middle'; mg.fillText(F.name, 0, 1); mg.restore();
  });
  for (const tg of G.tags) { const [x, y] = P(tg[1], tg[3]); mg.fillStyle = tg[4] === G.team ? '#7fb2ff' : '#ff8a6a'; mg.fillRect(x - 2.5, y - 2.5, 5, 5); }
  for (const m of mortarMarks) { const [x, y] = P(m.x, m.z); mg.strokeStyle = '#ff3030'; mg.lineWidth = 2; mg.beginPath(); mg.arc(x, y, 6.5 * px, 0, 7); mg.stroke(); }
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
    mg.fillStyle = ally ? '#5aa2ff' : '#ff3b3b';
    if (ally) { mg.beginPath(); mg.moveTo(0, -6); mg.lineTo(4.5, 5); mg.lineTo(-4.5, 5); mg.closePath(); mg.fill(); }
    else { mg.beginPath(); mg.arc(0, 0, 4, 0, 7); mg.fill(); }
    mg.restore();
  }
  mg.restore();
  // eu (seta fixa no centro)
  mg.fillStyle = '#ffd166'; mg.beginPath(); mg.moveTo(R, R - 8); mg.lineTo(R + 6, R + 6); mg.lineTo(R, R + 2); mg.lineTo(R - 6, R + 6); mg.closePath(); mg.fill();
  // campo de visão
  mg.strokeStyle = 'rgba(255,255,255,.12)'; mg.beginPath(); mg.moveTo(R, R); mg.lineTo(R - R * 0.6, 0); mg.moveTo(R, R); mg.lineTo(R + R * 0.6, 0); mg.stroke();
  mg.strokeStyle = 'rgba(255,255,255,.35)'; mg.lineWidth = 2; mg.beginPath(); mg.arc(R, R, R - 2, 0, 7); mg.stroke();
}
const mortarMarks = [];
on('mort', m => { mortarMarks.push({ x: m.x, z: m.z, until: G.nowS + 5 }); });

// ---------- Bússola
const compass = $('compassStrip');
{
  const labels = { 0: 'N', 45: 'NE', 90: 'L', 135: 'SE', 180: 'S', 225: 'SO', 270: 'O', 315: 'NO' };
  let html = '';
  for (let rep = -1; rep <= 1; rep++) for (let d = 0; d < 360; d += 15) {
    const deg = d + rep * 360;
    html += `<span style="left:${deg * 4}px" class="${labels[d] ? 'big' : ''}">${labels[d] || '|'}</span>`;
  }
  compass.innerHTML = html;
}
function drawCompass() {
  let deg = (-G.me.yaw * 180 / Math.PI) % 360; if (deg < 0) deg += 360;   // 0 = norte (-z)
  compass.style.transform = `translateX(${-deg * 4}px)`;
}

// ---------- Indicadores de dano
const dmgArcs = [];
on('dmg', m => {
  dmgArcs.push({ fx: m.fx, fz: m.fz, t: G.nowS });
  if (dmgArcs.length > 4) dmgArcs.shift();
});
function drawDamage() {
  const box = $('dmgArcs');
  let html = '';
  for (let i = dmgArcs.length - 1; i >= 0; i--) {
    const a = dmgArcs[i], age = G.nowS - a.t;
    if (age > 1.6) { dmgArcs.splice(i, 1); continue; }
    const rel = Math.atan2(-(a.fx - G.me.pos.x), -(a.fz - G.me.pos.z)) - G.me.yaw;
    html += `<div class="arc" style="transform:rotate(${-rel}rad);opacity:${1 - age / 1.6}"></div>`;
  }
  box.innerHTML = html;
}
// alerta de granada próxima
function drawNadeWarn() {
  const box = $('nadeWarn');
  let html = '';
  for (const n of liveNades().values()) {
    if (n.k !== 0) continue;
    const d = Math.hypot(n.g.x - G.me.pos.x, n.g.z - G.me.pos.z);
    if (d > 9 || !G.me.alive) continue;
    const rel = Math.atan2(-(n.g.x - G.me.pos.x), -(n.g.z - G.me.pos.z)) - G.me.yaw;
    const r = 120;
    html += `<div class="nade" style="transform:translate(${-Math.sin(rel) * r}px,${-Math.cos(rel) * r}px)">💣<small>${d.toFixed(0)}m</small></div>`;
  }
  box.innerHTML = html;
}

// ---------- Hitmarker, XP, medalhas, killfeed
let hitT = -9;
on('hm', m => {
  const h = $('hit');
  h.className = m.k ? 'kill show' : m.p === 'head' ? 'head show' : 'show';
  hitT = G.nowS;
  hitSfx(m.k ? 'kill' : m.p === 'head' ? 'head' : 'body');
  if (S.dmgNumbers) {
    const d = document.createElement('div');
    d.className = 'dmgnum' + (m.p === 'head' ? ' head' : '');
    d.textContent = m.d;
    d.style.left = `calc(50% + ${20 + Math.random() * 30}px)`; d.style.top = `calc(50% - ${20 + Math.random() * 25}px)`;
    $('hud').appendChild(d); setTimeout(() => d.remove(), 700);
  }
});
on('xp', m => {
  const d = document.createElement('div');
  d.className = 'xp' + (m.md ? ' medalxp' : '');
  d.innerHTML = `<b>+${m.a}</b> ${esc(m.r)}`;
  $('xpList').prepend(d);
  while ($('xpList').children.length > 5) $('xpList').lastChild.remove();
  setTimeout(() => d.remove(), 2600);
  if (m.md) {
    const md = $('medal');
    md.innerHTML = `<div class="medalIcon">★</div><div>${esc(m.r)}</div>`;
    md.classList.remove('show'); void md.offsetWidth; md.classList.add('show');
    uiSfx('chime');
  }
});
export function feed(html, cls = '') {
  const d = document.createElement('div');
  d.innerHTML = html; d.className = cls;
  $('feed').prepend(d);
  while ($('feed').children.length > 6) $('feed').lastChild.remove();
  setTimeout(() => d.remove(), 6500);
}
const colorOf = id => {
  const r = rosterEntry(id);
  if (!r) return '#fff';
  if (G.teams) return r[14] === G.team ? '#7fb2ff' : '#ff7a5c';
  return id === G.myId ? '#ffd166' : hex(PLAYER_COLORS[r[2]]);
};
on('kill', m => {
  const icon = weaponIcon(killIconId(m.w), '#e8e8e8');
  const self = m.k === m.v;
  feed(`${self ? '' : `<span style="color:${colorOf(m.k)}">${esc(playerName(m.k))}</span>`}<img src="${icon}">${m.hd ? '<span class="hs">◎</span>' : ''}` +
       `<span style="color:${colorOf(m.v)}">${esc(playerName(m.v))}</span>`, m.k === G.myId || m.v === G.myId ? 'me' : '');
  if (m.k === G.myId && !self) {
    const k = $('killNote');
    k.innerHTML = `ELIMINADO <b>${esc(playerName(m.v))}</b>`;
    k.classList.remove('show'); void k.offsetWidth; k.classList.add('show');
  }
  if (m.v === G.myId) {
    $('deathby').innerHTML = self ? 'Você se eliminou' : `Eliminado por <b style="color:${colorOf(m.k)}">${esc(playerName(m.k))}</b> <img src="${weaponIcon(killIconId(m.w), '#fff')}">`;
  }
});
on('msg', m => feed(esc(m.m), 'info'));
on('tagx', m => { if (m.by === G.myId) feed(m.ok ? 'Abate confirmado' : 'Abate negado', 'info'); });

// ---------- Chat
const chatLog = $('chatLog'), chatIn = $('chatInput');
on('ch', m => {
  const d = document.createElement('div');
  const col = G.teams ? (m.tm === G.team ? '#7fb2ff' : '#ff7a5c') : '#ffd166';
  d.innerHTML = `${m.eq ? '<i>[EQUIPE]</i> ' : ''}<b style="color:${col}">${esc(m.n)}:</b> ${esc(m.m)}`;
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
    G.typing = true; $('chatBox').classList.add('open'); $('chatMode').textContent = chatTeam ? 'EQUIPE:' : 'TODOS:';
    setTimeout(() => { chatIn.value = ''; chatIn.focus(); }, 0);
    e.preventDefault();
  }
  if (e.code === 'F3') { S.showFps = !S.showFps; e.preventDefault(); }
}, true);
function closeChat() { G.typing = false; chatIn.blur(); $('chatBox').classList.remove('open'); }

// ---------- Placar
export function renderBoard(title) {
  $('boardTitle').innerHTML = title;
  const rows = [...G.roster].sort((a, b) => b[17] - a[17] || b[10] - a[10]);
  const table = list => `<table><tr><th>Jogador</th><th>Pontos</th><th>Abates</th><th>Mortes</th><th>Ping</th></tr>${list.map(r =>
    `<tr class="${r[0] === G.myId ? 'me' : ''}"><td><span class="dot" style="background:${G.teams ? hex(TEAM_COLORS[r[14]]) : hex(PLAYER_COLORS[r[2]])}"></span>${esc(r[1])}${r[12] ? ' <small>BOT</small>' : ''}${r[8] ? '' : ' <small>☠</small>'}</td>` +
    `<td>${r[17]}</td><td>${r[10]}</td><td>${r[11]}</td><td>${r[12] ? '—' : r[21] | 0}</td></tr>`).join('')}</table>`;
  if (G.teams) {
    $('boardBody').innerHTML = [1, 2].map(tm => `<div class="teamcol"><h3 style="color:${hex(TEAM_COLORS[tm])}">${TEAM_NAMES[tm]} — ${G.teamScore[tm]}</h3>${table(rows.filter(r => r[14] === tm))}</div>`).join('');
  } else $('boardBody').innerHTML = `<div class="teamcol">${table(rows)}</div>`;
}

// ---------- Atualização por quadro
let fpsAcc = 0, fpsN = 0, fpsShow = 0, lastHud = 0;
const fmt = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const _o = [0, 0, 0];
export function updateHud(dt) {
  fpsAcc += dt; fpsN++;
  if (fpsAcc > 0.5) { fpsShow = fpsN / fpsAcc; fpsAcc = 0; fpsN = 0; }
  if (!G.joined) return;
  const me = G.me, wh = weaponHud();
  // mira dinâmica
  const spreadPx = Math.tan(wh.spread) / Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * innerHeight / 2;
  const cross = $('cross');
  cross.style.setProperty('--gap', `${Math.max(4, spreadPx)}px`);
  cross.style.opacity = me.alive && !G.killcam ? Math.max(0, 1 - wh.adsK * 2.2) * (me.sprintK > 0.5 ? 0.2 : 1) : 0;
  $('scope').classList.toggle('hide', !(wh.Wd.scope && wh.adsK > 0.92 && me.alive && !G.killcam));
  if (G.nowS - hitT > 0.12) $('hit').classList.remove('show');
  drawDamage(); drawNadeWarn();
  for (let i = mortarMarks.length - 1; i >= 0; i--) if (mortarMarks[i].until < G.nowS) mortarMarks.splice(i, 1);
  // nome do inimigo na mira
  let aimName = '';
  if (me.alive) {
    _o[0] = camera.position.x; _o[1] = camera.position.y; _o[2] = camera.position.z;
    const d = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    const dd = [d.x, d.y, d.z], wall = rayWorld(_o, dd, 80);
    let best = wall;
    for (const o of G.others.values()) {
      if (!o.alive || !o.c) continue;
      for (const hb of playerBoxes(o.c.x, o.c.y, o.c.z, o.c.ps, o.c.yaw)) {
        const t = rayBox(_o, dd, hb.b);
        if (t !== null && t < best) { best = t; aimName = `<span style="color:${o.ally ? '#7fb2ff' : '#ff6b5c'}">${esc(o.name)}</span>`; }
      }
    }
  }
  $('aimName').innerHTML = aimName;
  // o resto do HUD atualiza a ~20 Hz
  if (G.nowS - lastHud < 0.05) return;
  lastHud = G.nowS;
  drawMinimap(); drawCompass();
  const s = wh.s;
  if (s) {
    $('ammoMag').textContent = s.mag; $('ammoRes').textContent = s.res;
    $('ammoMag').classList.toggle('low', s.mag <= Math.ceil(wh.Wd.mag * 0.25));
    $('wName').textContent = wh.Wd.name;
    $('wIcon').src = weaponIcon(wh.Wd.id, '#fff');
  }
  $('nades').innerHTML = `${wh.nadeType?.id === 'fumaca' ? '☁' : '💣'} × ${wh.nades}`;
  $('reloadHint').classList.toggle('hide', !(s && s.mag <= Math.ceil(wh.Wd.mag * 0.25) && !wh.reloading && me.alive));
  $('reloadHint').textContent = s && s.mag === 0 && s.res === 0 ? 'SEM MUNIÇÃO' : `[${keyName(S.keys.recarregar)}] RECARREGAR`;
  $('hpFill').style.width = clamp(me.hp, 0, 100) + '%';
  $('hpFill').className = me.hp < 35 ? 'low' : '';
  // sequências
  const mine = rosterEntry(G.myId);
  $('streaks').innerHTML = STREAKS.map(st => {
    const on = wh.avail.has(st.id);
    const key = keyName(S.keys[st.id]);
    return `<div class="stk ${on ? 'on' : ''}" title="${esc(st.desc)}"><b>${st.kills}</b><span>${st.name}</span><i>${on ? `[${key}]` : ''}</i></div>`;
  }).join('');
  // placar do topo
  const md = G.mode;
  let top = '';
  if (G.teams) {
    const my = G.team || 1, en = my === 1 ? 2 : 1;
    top = `<div class="sc mine" style="--c:${hex(TEAM_COLORS[my])}"><span>${TEAM_NAMES[my]}</span><b>${G.teamScore[my]}</b></div>` +
          `<div class="mid"><div class="timer">${G.matchState === 'play' ? fmt(G.timeLeft) : 'FIM'}</div><small>${esc(G.modeName)} · ${G.lim}</small></div>` +
          `<div class="sc" style="--c:${hex(TEAM_COLORS[en])}"><b>${G.teamScore[en]}</b><span>${TEAM_NAMES[en]}</span></div>`;
  } else {
    const lead = [...G.roster].sort((a, b) => b[10] - a[10])[0];
    top = `<div class="sc mine"><span>Você</span><b>${mine ? mine[10] : 0}</b></div>` +
          `<div class="mid"><div class="timer">${G.matchState === 'play' ? fmt(G.timeLeft) : 'FIM'}</div><small>${esc(G.modeName)} · ${G.lim}</small></div>` +
          `<div class="sc"><b>${lead ? lead[10] : 0}</b><span>Líder</span></div>`;
  }
  $('topScore').innerHTML = top;
  // bandeiras da Dominação
  $('flagsHud').innerHTML = md === 'dom' ? WORLD.flags.map((F, i) => {
    const f = G.flags[i] || [0, 0, 0, 0];
    const col = f[0] ? hex(TEAM_COLORS[f[0]]) : '#bbb', capCol = f[1] ? hex(TEAM_COLORS[f[1]]) : 'transparent';
    return `<div class="flag ${f[3] ? 'contest' : ''}" style="--c:${col};--cap:${capCol};--p:${f[2]}%">${F.name}</div>`;
  }).join('') : '';
  // tela de morte
  $('death').classList.toggle('hide', me.alive || !!G.endInfo || !!G.killcam || G.matchState !== 'play');
  $('killcamBar').classList.toggle('hide', !G.killcam);
  // placar com Tab / fim de partida
  if (G.endInfo) { $('board').classList.remove('hide'); }
  else if (keys[S.keys.placar]) { $('board').classList.remove('hide'); renderBoard(`${esc(G.modeName)} — ${esc(WORLD.name)}`); }
  else $('board').classList.add('hide');
  $('net').textContent = `${G.ping} ms`;
  // F3
  $('fps').classList.toggle('hide', !S.showFps);
  if (S.showFps) {
    const r = stats();
    $('fps').textContent = `${fpsShow.toFixed(0)} FPS · ${(1000 / Math.max(1, fpsShow)).toFixed(1)} ms · ${r.calls} draws · ${(r.triangles / 1000).toFixed(0)}k tris · ping ${G.ping}`;
  }
}
// fim de partida
on('end', m => {
  G.endInfo = m;
  const mvp = m.mvp;
  renderBoard(`<div class="endTitle">${m.team ? (m.team === G.team ? 'VITÓRIA' : 'DERROTA') : (m.win === playerName(G.myId) ? 'VITÓRIA' : 'FIM DE PARTIDA')}</div>` +
              `<div class="endSub">Vencedor: ${esc(m.win)}${mvp ? ` · MVP: <b>${esc(mvp.name)}</b> (${mvp.k}/${mvp.d}, ${mvp.s} pts)` : ''}</div>` +
              (m.vote ? '' : `<div class="endSub">Próxima: ${esc(m.next?.mode || '')} em ${esc(m.next?.map || '')}</div>`));
});
on('mapready', () => { G.endInfo = null; });
