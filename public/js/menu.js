// Menu: lobby (fora da partida) e pausa (durante). Aqui ficam a navegação, o loadout e a tela inicial;
// cada página tem seu módulo em ui/ e o lado social (grupo, salas, modo) fica em lobby/social.js.
import { G, $, esc, hex, emit, on } from './state.js';
import { S, saveSettings } from './settings.js';
import { WEAPONS, SECONDARIES, GRENADES, PERKS, SKINS, CAMOS } from '../shared/weapons.js';
import { PLAYER_COLORS } from '../shared/map.js';
import { safeName, cleanText, NAME_MAX } from '../shared/nomes.js';
import { PROG, levelInfo, unlocked, ownsCamo, ownsSkin, MAX_LEVEL } from './progression.js';
import { uiSfx } from './audio.js';
import { send } from './net.js';
import { L, mates, sendProfile, friendsPage, idPage, modePage, toast } from './lobby/social.js';
import { setFigures, setView, spin, screenPoint } from './lobby/scene.js';
import { configPage } from './ui/config.js';
import { classesPage } from './ui/classes.js';

const DEFAULT_CLASSES = [
  { name: 'Assalto', p: 0, s: 5, g: 0, k: 0 },
  { name: 'Infiltrado', p: 1, s: 5, g: 0, k: 2 },
  { name: 'Brecha', p: 2, s: 5, g: 1, k: 1 },
  { name: 'Atirador', p: 3, s: 5, g: 1, k: 0 },
  { name: 'Precisão', p: 4, s: 5, g: 0, k: 1 },
];
if (!Array.isArray(S.classes) || S.classes.length !== 5) S.classes = DEFAULT_CLASSES.map(c => ({ ...c }));
if (!safeName(S.name)) S.name = 'Soldado' + Math.floor(Math.random() * 900 + 100);

// skin equipada em cada arma (antes era uma camuflagem só para todas)
S.gunSkin ||= Object.fromEntries(WEAPONS.map(w => [w.id, S.camo | 0]));
export function gunSkin(w) { const i = S.gunSkin[WEAPONS[w].id] | 0; return ownsCamo(WEAPONS[w].id, CAMOS[i]) ? i : 0; }
// loadout efetivo: troca itens ainda bloqueados pelo padrão
export function currentLoadout() {
  const c = S.classes[S.classIdx] || S.classes[0];
  const p = unlocked(WEAPONS[c.p]) ? c.p : 0, s = SECONDARIES.includes(c.s) ? c.s : 5;
  return {
    p, s,
    g: unlocked(GRENADES[c.g]) ? c.g : 0, k: unlocked(PERKS[c.k]) ? c.k : 0,
    sk: ownsSkin(SKINS[S.skin | 0]) ? S.skin | 0 : 0, cm: gunSkin(p), cs: gunSkin(s),
  };
}
// salva, avisa o servidor (partida e lobby) e troca o personagem em cena
export function loadoutChanged() {
  saveSettings();
  if (G.joined) send({ t: 'lo', lo: currentLoadout() });
  sendProfile(); showFigures();
}
function showFigures() {
  const lo = currentLoadout(), m = mates();
  setFigures([{ sk: lo.sk, w: lo.p, cm: lo.cm }, m[0] || null, m[1] || null]);
}

// ---------- Navegação
const NAV = [['jogar', 'Jogar'], ['classes', 'Classes'], ['inventario', 'Inventário'], ['perfil', 'Perfil']];
const PAGES = {
  classes: el => classesPage(el, render, loadoutChanged), config: el => configPage(el, render), inventario: inventoryPage, perfil: profilePage,
  amigos: friendsPage, id: el => idPage(el, () => menuOpen() && tab === 'id'), modo: el => modePage(el, render),
};
let tab = 'jogar', paused = false;
$('tabs').innerHTML = NAV.map(([id, n]) => `<button data-tab="${id}">${n}</button>`).join('');
export function openTab(t) {
  tab = t; uiSfx('tick'); render();
  if (t !== 'jogar' && t !== 'id') $('page').focus({ preventScroll: true });
  $('page').scrollTop = 0;
}
for (const b of document.querySelectorAll('#menu [data-tab]')) b.onclick = () => openTab(b.dataset.tab);
$('pageClose').onclick = () => openTab('jogar');
$('page').tabIndex = -1;
on('home', () => openTab('jogar'));
export const pageOpen = () => tab !== 'jogar';

export function showMenu(pause) {
  paused = !!pause; tab = 'jogar';
  $('menu').classList.remove('hide');
  $('menu').classList.toggle('pause', paused);
  $('play').textContent = paused ? 'VOLTAR' : 'JOGAR';
  $('leave').classList.toggle('hide', !paused); $('enterId').classList.toggle('hide', paused);
  showFigures(); render();
}
export function hideMenu() { $('menu').classList.add('hide'); }
export const menuOpen = () => !$('menu').classList.contains('hide');
$('play').onclick = () => { saveSettings(); emit('play', paused); };
$('leave').onclick = () => emit('leave');
on('lobby', () => { if (!menuOpen()) return; showFigures(); roomBar(); if (tab === 'amigos' || (tab === 'modo' && !L) || (tab === 'modo' && !$('page').querySelector('.mode'))) render(); });

// arrastar o fundo gira o personagem
let dragX = null;
$('menu').addEventListener('pointerdown', e => { if (e.target === $('menu') && !paused) { dragX = e.clientX; $('menu').setPointerCapture(e.pointerId); } });
$('menu').addEventListener('pointermove', e => { if (dragX !== null) { spin(e.clientX - dragX); dragX = e.clientX; } });
for (const t of ['pointerup', 'pointercancel']) $('menu').addEventListener(t, () => { dragX = null; });

function render() {
  for (const b of document.querySelectorAll('#menu [data-tab]')) b.setAttribute('aria-current', b.dataset.tab === tab);
  wallet(); roomBar();
  const home = tab === 'jogar';
  $('page').classList.toggle('hide', home); $('home').classList.toggle('hide', !home);
  $('menu').classList.toggle('paged', !home);
  setView(home ? 'home' : 'perto');
  if (home) renderHome(); else { $('tabBody').innerHTML = ''; $('tabBody').className = 'p-' + tab; PAGES[tab]($('tabBody')); }
}
export function wallet() {
  const i = levelInfo();
  $('wallet').innerHTML = `<div class="lvl" title="${i.cur} de ${i.need} XP"><b>${i.lvl}</b><div><span>Nível</span><div class="xpbar"><i style="width:${(i.cur / i.need * 100).toFixed(1)}%"></i></div></div></div>`;
}
// código da sala, modo e botões que dependem da conexão
function roomBar() {
  $('inviteDot').classList.toggle('hide', !L?.inv.length);
  $('pickMode').innerHTML = `<small>Selecionar modo</small>${esc(L ? L.room.mn : 'Sem conexão')}`;
  const box = $('roomBox');
  if (!box) return;
  box.innerHTML = L ? `<div><small>Sala de ${esc(L.room.nome)}</small><b class="code">${esc(L.room.cod)}</b></div><button class="btn" id="copyCode">Copiar</button>
    <p>${esc(L.room.mapan)} · ${L.room.hum} ${L.room.hum === 1 ? 'jogador' : 'jogadores'} e ${L.room.bots} bots na partida</p>` : '<p>Conectando na sala…</p>';
  if ($('copyCode')) $('copyCode').onclick = () => copy(L.room.cod);
}
function copy(text) {   // navigator.clipboard só existe em localhost/https; na LAN usa o jeito antigo
  const done = () => toast(`Código <b>${esc(text)}</b> copiado`);
  if (navigator.clipboard) { navigator.clipboard.writeText(text).then(done, () => toast(`Código da sala: <b>${esc(text)}</b>`)); return; }
  const t = document.createElement('textarea'); t.value = text; document.body.append(t); t.select();
  const ok = document.execCommand('copy'); t.remove();
  if (ok) done(); else toast(`Código da sala: <b>${esc(text)}</b>`);
}
function renderHome() {
  $('home').innerHTML = `
    ${paused ? '' : `<label class="nameBox"><span>Seu nome</span><input id="name" maxlength="${NAME_MAX}" autocomplete="off" spellcheck="false" value="${esc(S.name)}"></label><p id="nameMsg" class="bad" role="alert"></p>`}
    <h2>Classe</h2>
    <div class="classPick">${S.classes.map((c, i) => `<button class="cls" data-i="${i}" aria-pressed="${i === S.classIdx}"><b>${esc(c.name)}</b><small>${esc(WEAPONS[unlocked(WEAPONS[c.p]) ? c.p : 0].name)}</small></button>`).join('')}</div>
    ${paused ? '<p class="muted">A classe nova vale no próximo renascimento.</p>' : '<div id="roomBox"></div>'}`;
  for (const b of $('home').querySelectorAll('.cls')) b.onclick = () => { S.classIdx = +b.dataset.i; uiSfx('tick'); loadoutChanged(); renderHome(); };
  roomBar();
  if (paused) return;
  $('name').oninput = e => {
    const v = cleanText(e.target.value, NAME_MAX), ok = safeName(v);
    $('nameMsg').textContent = ok ? '' : v ? 'Esse nome não pode ser usado. Escolha outro.' : 'Digite um nome.';
    if (ok) { S.name = ok; saveSettings(); }
  };
  $('name').onchange = () => { if (!safeName($('name').value)) { $('name').value = S.name; $('nameMsg').textContent = ''; } sendProfile(); };
}
function inventoryPage(el) {
  const chip = (k, i, it, color, open) => `<button class="opt" data-k="${k}" data-i="${i}" aria-pressed="${(k === 'skin' ? S.skin | 0 : S.camo | 0) === i}" ${open ? '' : 'disabled'}><i class="dot" style="background:${hex(color)}"></i>${esc(it.name)}${open ? '' : `<small>Nível ${it.unlock}</small>`}</button>`;
  el.innerHTML = `<h2>Inventário</h2><h3>Uniforme</h3><div class="opts">${SKINS.map((s, i) => (s.unlock ? chip('skin', i, s, s.main, unlocked(s)) : '')).join('')}</div>
    <h3>Skin das armas</h3><div class="opts">${CAMOS.map((c, i) => (c.unlock ? chip('camo', i, c, c.colors[0], unlocked(c)) : '')).join('')}</div>
    <h3>Cor no todos contra todos</h3><div class="opts">${PLAYER_COLORS.map((c, i) => `<button class="sw" data-c="${i}" aria-label="Cor ${i + 1}" aria-pressed="${i === S.color}" style="background:${hex(c)}"></button>`).join('')}</div>`;
  for (const b of el.querySelectorAll('[data-k]')) b.onclick = () => { S[b.dataset.k] = +b.dataset.i; if (b.dataset.k === 'camo') for (const w of WEAPONS) S.gunSkin[w.id] = S.camo; loadoutChanged(); render(); };
  for (const b of el.querySelectorAll('[data-c]')) b.onclick = () => { S.color = +b.dataset.c; loadoutChanged(); render(); };
}
function profilePage(el) {
  const I = levelInfo(), medals = Object.entries(PROG.medals).sort((a, b) => b[1] - a[1]);
  const next = [...WEAPONS, ...GRENADES, ...PERKS].filter(i => i.unlock > I.lvl).sort((a, b) => a.unlock - b.unlock).slice(0, 4);
  const n = (v, t) => `<div><b>${v}</b>${t}</div>`;
  el.innerHTML = `<h2>${esc(S.name)}</h2><p>Nível ${I.lvl}${I.lvl >= MAX_LEVEL ? ', o máximo' : `. Faltam ${I.need - I.cur} XP para o próximo`}.</p><div class="xpbar wide"><i style="width:${(I.cur / I.need * 100).toFixed(1)}%"></i></div>
    <div class="nums">${n(PROG.kills, 'abates')}${n(PROG.deaths, 'mortes')}${n((PROG.kills / Math.max(1, PROG.deaths)).toFixed(2).replace('.', ','), 'A/M')}${n(PROG.headshots, 'na cabeça')}${n(PROG.matches, 'partidas')}${n(PROG.wins, 'vitórias')}</div>
    <h3>Próximos desbloqueios</h3>${next.length ? `<ul class="plain">${next.map(i => `<li>Nível ${i.unlock}: <b>${esc(i.name)}</b></li>`).join('')}</ul>` : '<p class="muted">Tudo desbloqueado.</p>'}
    <h3>Medalhas</h3><div class="medals">${medals.length ? medals.map(([m, c]) => `<span>${esc(m)} <b>${c}</b></span>`).join('') : '<p class="muted">Nenhuma ainda.</p>'}</div>`;
}

// ---------- Etiquetas sobre os personagens (seguem a câmera do lobby)
const tag = $('heroTag'), slots = [...document.querySelectorAll('.slot')];
for (const s of slots) s.onclick = () => openTab('amigos');
let tagKey = '';
export function updateTags() {
  const show = tab === 'jogar' && !paused;
  tag.classList.toggle('hide', !show); $('slots').classList.toggle('hide', !show);
  if (!show) return;
  const m = mates(), key = JSON.stringify([S.name, levelInfo().lvl, m.map(p => [p.name, p.lv, p.playing])]);
  if (key !== tagKey) {
    tagKey = key;
    tag.innerHTML = `<b>${levelInfo().lvl}</b>${esc(S.name)}`;
    slots.forEach((s, i) => {
      s.className = 'slot' + (m[i] ? ' full' : '');
      s.innerHTML = m[i] ? `<b>${m[i].lv}</b>${esc(m[i].name)}${m[i].playing ? '<small>Na partida</small>' : ''}` : '<i>+</i>Adicionar amigo';
    });
  }
  const put = (el, [x, y]) => { el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`; };
  put(tag, screenPoint(0, 2.12));
  slots.forEach((s, i) => put(s, screenPoint(i + 1, m[i] ? 2.12 : 0.95)));
}
on('levelup', lvl => {
  const d = $('medal');
  d.innerHTML = `<div class="medalIcon">▲</div><div>NÍVEL ${lvl}!</div>`;
  d.classList.remove('show'); void d.offsetWidth; d.classList.add('show');
});
