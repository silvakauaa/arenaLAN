// Menu principal / pausa: jogar (com salas da LAN), classes, configurações (inclusive teclas) e progresso.
import { G, $, esc, hex, emit, on } from './state.js';
import { S, saveSettings, PRESETS, KEY_LABELS, keyName, DEFAULT_KEYS } from './settings.js';
import { WEAPONS, PRIMARIES, SECONDARIES, GRENADES, PERKS, SKINS, CAMOS } from '../shared/weapons.js';
import { PLAYER_COLORS } from '../shared/map.js';
import { PROG, levelInfo, level, unlocked, ownsCamo, ownsSkin, MAX_LEVEL } from './progression.js';
import { setVolumes, uiSfx } from './audio.js';
import { send } from './net.js';

const DEFAULT_CLASSES = [
  { name: 'Assalto', p: 0, s: 5, g: 0, k: 0 },
  { name: 'Infiltrado', p: 1, s: 5, g: 0, k: 2 },
  { name: 'Brecha', p: 2, s: 5, g: 1, k: 1 },
  { name: 'Atirador', p: 3, s: 5, g: 1, k: 0 },
  { name: 'Precisão', p: 4, s: 5, g: 0, k: 1 },
];
if (!Array.isArray(S.classes) || S.classes.length !== 5) S.classes = DEFAULT_CLASSES.map(c => ({ ...c }));
if (!S.name) S.name = 'Soldado' + Math.floor(Math.random() * 900 + 100);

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

let tab = 'jogar', paused = false;
export function showMenu(pause) {
  paused = !!pause;
  $('menu').classList.remove('hide');
  $('play').textContent = paused ? 'VOLTAR AO JOGO' : 'JOGAR';
  $('leave').classList.toggle('hide', !paused);
  render();
}
export function hideMenu() { $('menu').classList.add('hide'); }
export const menuOpen = () => !$('menu').classList.contains('hide');

for (const b of document.querySelectorAll('#tabs button')) b.onclick = () => { tab = b.dataset.tab; uiSfx('tick'); render(); };
$('play').onclick = () => { saveSettings(); emit('play', paused); };
$('leave').onclick = () => emit('leave');

function stat(label, v) { return `<div class="stat"><span>${label}</span><div class="bar"><i style="width:${Math.round(Math.max(0.04, Math.min(1, v)) * 100)}%"></i></div></div>`; }
function weaponStats(W) {
  return stat('Dano', W.dmg[0] * W.pellets / 120) + stat('Cadência', 0.09 / W.rate) + stat('Alcance', W.range[1] / 160) +
         stat('Mobilidade', (W.mobility - 0.8) / 0.35) + stat('Controle', 1 - W.recoil.v[0] * W.recoil.scale / 0.07) + stat('Mira', 0.12 / W.ads);
}
const opt = (list, sel, label) => list.map(i => {
  const it = label(i);
  const lock = !unlocked(it.item);
  return `<option value="${i}" ${i === sel ? 'selected' : ''} ${lock ? 'disabled' : ''}>${esc(it.name)}${lock ? ` 🔒 nível ${it.item.unlock}` : ''}</option>`;
}).join('');

function render() {
  for (const b of document.querySelectorAll('#tabs button')) b.classList.toggle('on', b.dataset.tab === tab);
  const L = levelInfo();
  $('lvlBadge').innerHTML = `Nível <b>${L.lvl}</b><div class="xpbar"><i style="width:${(L.cur / L.need * 100).toFixed(1)}%"></i></div>`;
  const body = $('tabBody');
  if (tab === 'jogar') {
    body.innerHTML = `
      <label>Seu nome</label><input id="name" maxlength="16" value="${esc(S.name)}">
      <label>Cor (modo todos contra todos)</label><div id="swatches">${PLAYER_COLORS.map((c, i) => `<button class="sw ${i === S.color ? 'on' : ''}" data-i="${i}" aria-label="Cor ${i + 1}" aria-pressed="${i === S.color}" style="background:${hex(c)}"></button>`).join('')}</div>
      <label>Uniforme</label><div class="classPick">${SKINS.map((k, i) => (k.unlock ? chip('skin', i, k.name, k.main, !unlocked(k) && k.unlock) : '')).join('')}</div>
      <label>Camuflagem das armas</label><div class="classPick">${CAMOS.map((k, i) => (k.unlock ? chip('camo', i, k.name, k.colors[0], !unlocked(k) && k.unlock) : '')).join('')}</div>
      <label>Classe</label><div class="classPick">${S.classes.map((c, i) => `<button class="cls ${i === S.classIdx ? 'on' : ''}" data-i="${i}">${esc(c.name)}<small>${esc(WEAPONS[currentLoadoutOf(c).p].name)}</small></button>`).join('')}</div>
      <label>Salas na rede local</label><div id="servers"><small>Procurando...</small></div>
      <div class="keys">WASD mover · Shift correr (2x: corrida tática) · C agachar/deslizar · Z deitar · Espaço pular/escalar · Q/E inclinar<br>
      Botão direito mirar · R recarregar · G granada · 1/2 armas · 4/5/6 sequências · I inspecionar · Tab placar · T/Y chat · F3 desempenho</div>`;
    $('name').oninput = e => { S.name = e.target.value.trim().slice(0, 16); };
    for (const d of body.querySelectorAll('.sw')) d.onclick = () => { S.color = +d.dataset.i; render(); };
    for (const d of body.querySelectorAll('.chip:not(.lock)')) d.onclick = () => { S[d.dataset.k] = +d.dataset.i; if (d.dataset.k === 'camo') for (const w of WEAPONS) S.gunSkin[w.id] = S.camo; saveSettings(); sendLoadout(); render(); };
    for (const d of body.querySelectorAll('.cls')) d.onclick = () => { S.classIdx = +d.dataset.i; saveSettings(); sendLoadout(); render(); };
    loadServers();
  } else if (tab === 'classes') {
    const c = S.classes[S.classIdx];
    body.innerHTML = `
      <div class="classPick">${S.classes.map((k, i) => `<button class="cls ${i === S.classIdx ? 'on' : ''}" data-i="${i}">${esc(k.name)}</button>`).join('')}</div>
      <div class="classEdit">
        <div><label>Nome da classe</label><input id="cname" maxlength="14" value="${esc(c.name)}">
        <label>Primária</label><select id="cp">${opt(PRIMARIES, c.p, i => ({ name: `${WEAPONS[i].name} — ${WEAPONS[i].cls}`, item: WEAPONS[i] }))}</select>
        <label>Secundária</label><select id="cs">${opt(SECONDARIES, c.s, i => ({ name: WEAPONS[i].name, item: WEAPONS[i] }))}</select>
        <label>Granada</label><select id="cg">${opt(GRENADES.map((_, i) => i), c.g, i => ({ name: `${GRENADES[i].name} (x${GRENADES[i].count})`, item: GRENADES[i] }))}</select>
        <label>Vantagem</label><select id="ck">${opt(PERKS.map((_, i) => i), c.k, i => ({ name: `${PERKS[i].name} — ${PERKS[i].desc}`, item: PERKS[i] }))}</select></div>
        <div class="stats"><h4>${esc(WEAPONS[c.p].name)}</h4>${weaponStats(WEAPONS[c.p])}<p class="muted">Dano ${WEAPONS[c.p].dmg[0]}→${WEAPONS[c.p].dmg[1]} (${WEAPONS[c.p].range[0]}–${WEAPONS[c.p].range[1]} m) · cabeça x${WEAPONS[c.p].head} · pente ${WEAPONS[c.p].mag}</p></div>
      </div><p class="muted">A classe vale a partir do próximo renascimento.</p>`;
    for (const d of body.querySelectorAll('.cls')) d.onclick = () => { S.classIdx = +d.dataset.i; saveSettings(); sendLoadout(); render(); };
    $('cname').oninput = e => { c.name = e.target.value.slice(0, 14) || 'Classe'; saveSettings(); };
    for (const [id, k] of [['cp', 'p'], ['cs', 's'], ['cg', 'g'], ['ck', 'k']]) $(id).onchange = e => { c[k] = +e.target.value; saveSettings(); sendLoadout(); render(); };
  } else if (tab === 'config') {
    body.innerHTML = `
      <div class="cfgGrid">
        ${slider('sens', 'Sensibilidade', 0.1, 4, 0.05)}${slider('adsSens', 'Sensibilidade mirando', 0.2, 2, 0.05)}
        ${slider('fov', 'Campo de visão (FOV)', 70, 110, 1)}
        <div><label>Qualidade gráfica</label><select id="preset">${Object.entries(PRESETS).map(([k, p]) => `<option value="${k}" ${k === S.preset ? 'selected' : ''}>${p.label}</option>`).join('')}</select>
        <small class="muted">Mudar a qualidade recarrega a página.</small></div>
        ${slider('volMaster', 'Volume geral', 0, 1, 0.05)}${slider('volFx', 'Volume dos efeitos', 0, 1, 0.05)}
        ${slider('volUi', 'Volume da interface', 0, 1, 0.05)}${slider('volAmb', 'Volume do ambiente', 0, 1, 0.05)}
        ${check('invertY', 'Inverter eixo Y')}${check('showFps', 'Mostrar desempenho (F3)')}${check('dmgNumbers', 'Números de dano')}
      </div>
      <h4>Teclas <button id="resetKeys" class="small">restaurar padrão</button></h4>
      <div class="keyGrid">${Object.keys(KEY_LABELS).map(k => `<div><span>${KEY_LABELS[k]}</span><button class="keyBtn" data-k="${k}">${keyName(S.keys[k])}</button></div>`).join('')}</div>`;
    for (const el of body.querySelectorAll('input[type=range]')) el.oninput = e => {
      S[e.target.id] = +e.target.value; $(e.target.id + 'V').textContent = (+e.target.value).toFixed(e.target.step < 1 ? 2 : 0);
      setVolumes(); emit('settings'); saveSettings();
    };
    for (const el of body.querySelectorAll('input[type=checkbox]')) el.onchange = e => { S[e.target.id] = e.target.checked; saveSettings(); };
    $('preset').onchange = e => { S.preset = e.target.value; saveSettings(); location.reload(); };
    $('resetKeys').onclick = () => { S.keys = { ...DEFAULT_KEYS }; saveSettings(); render(); };
    for (const b of body.querySelectorAll('.keyBtn')) b.onclick = () => {
      b.textContent = 'pressione...'; b.classList.add('wait');
      const h = e => { e.preventDefault(); e.stopPropagation(); if (e.code !== 'Escape') S.keys[b.dataset.k] = e.code; saveSettings(); removeEventListener('keydown', h, true); render(); };
      addEventListener('keydown', h, true);
    };
  } else if (tab === 'progresso') {
    const medals = Object.entries(PROG.medals).sort((a, b) => b[1] - a[1]);
    const next = [...WEAPONS, ...GRENADES, ...PERKS].filter(i => i.unlock > L.lvl).sort((a, b) => a.unlock - b.unlock).slice(0, 4);
    body.innerHTML = `
      <div class="progGrid">
        <div class="big">Nível ${L.lvl}${L.lvl >= MAX_LEVEL ? ' (máximo)' : ''}</div><div>${L.cur} / ${L.need} XP para o próximo nível · total ${PROG.xp} XP</div>
        <div class="xpbar wide"><i style="width:${(L.cur / L.need * 100).toFixed(1)}%"></i></div>
        <div class="statsRow"><div><b>${PROG.kills}</b>abates</div><div><b>${PROG.deaths}</b>mortes</div><div><b>${(PROG.kills / Math.max(1, PROG.deaths)).toFixed(2)}</b>A/M</div>
          <div><b>${PROG.headshots}</b>tiros na cabeça</div><div><b>${PROG.matches}</b>partidas</div><div><b>${PROG.wins}</b>vitórias</div></div>
        <h4>Próximos desbloqueios</h4>${next.length ? next.map(i => `<div class="unlock">Nível ${i.unlock}: <b>${esc(i.name)}</b></div>`).join('') : '<div class="muted">Tudo desbloqueado!</div>'}
        <h4>Medalhas</h4><div class="medals">${medals.length ? medals.map(([n, c]) => `<span>${esc(n)} <b>×${c}</b></span>`).join('') : '<span class="muted">Nenhuma ainda.</span>'}</div>
      </div>`;
  }
}
function chip(k, i, name, color, lockLvl) {
  const on = (S[k] | 0) === i;
  return `<button class="cls chip ${on ? 'on' : ''} ${lockLvl ? 'lock' : ''}" data-k="${k}" data-i="${i}"><span class="dot" style="background:${hex(color)}"></span>${esc(name)}${lockLvl ? ` <small>🔒 nível ${lockLvl}</small>` : ''}</button>`;
}
function currentLoadoutOf(c) { return { p: unlocked(WEAPONS[c.p]) ? c.p : 0 }; }
function slider(id, label, min, max, step) {
  return `<div><label>${label}: <span id="${id}V">${(+S[id]).toFixed(step < 1 ? 2 : 0)}</span></label><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${S[id]}"></div>`;
}
function check(id, label) { return `<div><label class="chk"><input type="checkbox" id="${id}" ${S[id] ? 'checked' : ''}> ${label}</label></div>`; }
export function sendLoadout() { if (G.joined) send({ t: 'lo', lo: currentLoadout() }); }

let serverTimer = null;
async function loadServers() {
  clearTimeout(serverTimer);
  const box = $('servers');
  if (!box || tab !== 'jogar' || !menuOpen()) return;
  try {
    const list = await (await fetch('/api/servidores')).json();
    box.innerHTML = `<div class="srv here">Esta sala: <b>${esc(location.host)}</b></div>` + (list.length ? list.map(s =>
      `<a class="srv" href="http://${esc(s.host)}:${s.porta}/">${esc(s.nome)} · ${esc(s.mapa)} · ${esc(s.modo)} · ${s.jogadores} jogador(es)</a>`).join('') : '<small class="muted">Nenhuma outra sala encontrada na rede.</small>');
  } catch { box.innerHTML = '<small class="muted">Não foi possível procurar salas.</small>'; }
  serverTimer = setTimeout(loadServers, 3000);
}
on('levelup', lvl => {
  const d = $('medal');
  d.innerHTML = `<div class="medalIcon">▲</div><div>NÍVEL ${lvl}!</div>`;
  d.classList.remove('show'); void d.offsetWidth; d.classList.add('show');
});
render();
