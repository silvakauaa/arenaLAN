// Menu: a vitrine 3D ocupa a tela e cada assunto tem a sua folha (arsenal, skins, missões, ajustes). JOGAR está sempre à mão.
import { G, $, esc, hex, emit, on, clamp } from './state.js';
import { S, saveSettings, PRESETS, KEY_LABELS, keyName, DEFAULT_KEYS } from './settings.js';
import { WEAPONS, PRIMARIES, SECONDARIES, GRENADES, PERKS, SKINS, CAMOS, ATTACHMENTS, tuned } from '../shared/weapons.js';
import { PLAYER_COLORS } from '../shared/map.js';
import { PROG, levelInfo, unlocked, MAX_LEVEL, UNLOCKS, RARITY, MASTERY, masteryOf, camoUnlocked } from './progression.js';
import { today, ALL_BONUS } from './missoes.js';
import { showLoadout, setView, setPlate, setDragTest } from './vitrine.js';
import { gunSvg, icon } from './icones.js';
import { setVolumes, uiSfx } from './audio.js';
import { send } from './net.js';

const DEFAULT_CLASSES = [
  { name: 'Assalto', p: 0, s: 5, g: 0, k: 0, a: [0, 0, 0] },
  { name: 'Infiltrado', p: 1, s: 5, g: 0, k: 2, a: [0, 0, 0] },
  { name: 'Brecha', p: 2, s: 5, g: 1, k: 1, a: [0, 0, 0] },
  { name: 'Atirador', p: 3, s: 5, g: 1, k: 0, a: [0, 0, 0] },
  { name: 'Precisão', p: 4, s: 5, g: 0, k: 1, a: [0, 0, 0] },
];
if (!Array.isArray(S.classes) || S.classes.length !== 5) S.classes = DEFAULT_CLASSES.map(c => ({ ...c, a: [...c.a] }));
for (const c of S.classes) if (!Array.isArray(c.a) || c.a.length !== 3) c.a = [0, 0, 0];   // classes salvas antes dos acessórios
if (!S.name) S.name = 'Soldado' + Math.floor(Math.random() * 900 + 100);

const cls = () => S.classes[S.classIdx] || S.classes[0];
const camoOf = id => { const i = S.camos[id] ?? (S.camo | 0); return camoUnlocked(i, id) ? i : 0; };
// Classe como vale agora: troca itens ainda bloqueados pelo padrão
function resolve(c) {
  const p = PRIMARIES.includes(c.p) && unlocked(WEAPONS[c.p]) ? c.p : 0;
  return {
    p, s: SECONDARIES.includes(c.s) && unlocked(WEAPONS[c.s]) ? c.s : SECONDARIES[0],
    g: unlocked(GRENADES[c.g]) ? c.g : 0, k: unlocked(PERKS[c.k]) ? c.k : 0,
    a: ATTACHMENTS.map((l, i) => (l[c.a[i]] && unlocked(l[c.a[i]]) ? c.a[i] : 0)),
    sk: unlocked(SKINS[S.skin | 0]) ? S.skin | 0 : 0, cm: camoOf(WEAPONS[p].id),
  };
}
export const currentLoadout = () => resolve(cls());
export function sendLoadout() { if (G.joined) send({ t: 'lo', lo: currentLoadout() }); }

let tab = 'jogar', paused = false, slot = 'p', skinTab = 'skin';
let trial = {};   // item bloqueado que está só sendo provado na vitrine: { p, s, a, sk, cm }
export function showMenu(pause) {
  paused = !!pause; trial = {};
  $('menu').classList.remove('hide');
  $('play').firstElementChild.textContent = paused ? 'VOLTAR' : 'JOGAR';
  $('leave').classList.toggle('hide', !paused);
  open(paused ? tab : 'jogar');
}
export function hideMenu() { $('menu').classList.add('hide'); trial = {}; }
export const menuOpen = () => !$('menu').classList.contains('hide');
setDragTest(menuOpen);
$('play').onclick = () => { saveSettings(); emit('play'); };
$('leave').onclick = () => { saveSettings(); emit('leave'); };
for (const b of document.querySelectorAll('#tabs button')) b.onclick = () => { uiSfx('tick'); trial = {}; open(b.dataset.tab); };
function open(id) { tab = id; render(); $('sheet').scrollTop = 0; }
function changed() { saveSettings(); sendLoadout(); uiSfx('tick'); render(); }

// O que a vitrine mostra: a classe atual, com o que estiver sendo provado por cima
function stage() {
  const lo = { ...currentLoadout() };
  for (const k of ['p', 'a', 'sk', 'cm']) if (trial[k] !== undefined) lo[k] = trial[k];
  if (trial.p !== undefined && trial.cm === undefined) lo.cm = camoOf(WEAPONS[trial.p].id);
  const w = tab === 'arsenal' && slot === 's' ? trial.s ?? lo.s : lo.p;
  showLoadout(lo, w);
  setPlate(S.name || 'Soldado', levelInfo().lvl);
  return { lo, w };
}
const need = item => `<span class="need">${icon('cadeado')}Nv ${item.unlock}</span>`;
const pips = (lvl, n = MASTERY.length) => `<span class="pips" title="Maestria ${lvl} de ${n}">${Array.from({ length: n }, (_, i) => `<i class="${i < lvl ? 'on' : ''}"></i>`).join('')}</span>`;
const bar = k => `<div class="bar"><i style="transform:scaleX(${clamp(k, 0, 1).toFixed(3)})"></i></div>`;

const SCREENS = { arsenal, skins, missoes, ajustes };
function render() {
  $('menu').dataset.tab = tab;
  setView((tab === 'skins' && skinTab === 'camo') || (tab === 'arsenal' && slot === 'a') ? 'arma' : tab);
  const focus = focusKey();
  const missions = today(), left = missions.filter(m => !m.done).length;
  for (const b of document.querySelectorAll('#tabs button')) {
    const on = b.dataset.tab === tab;
    b.classList.toggle('on', on); b.setAttribute('aria-current', on ? 'page' : 'false');
    if (b.dataset.tab === 'missoes') b.innerHTML = `Missões${left ? ` <em>${left}</em>` : ''}`;
  }
  const L = levelInfo();
  const next = UNLOCKS.find(u => u.item.unlock > L.lvl);
  $('side').innerHTML = `<div class="lvl"><b>${L.lvl}</b><div><span>${L.lvl >= MAX_LEVEL ? 'Nível máximo' : `${L.need - L.cur} XP para o nível ${L.lvl + 1}`}</span>${bar(L.cur / L.need)}` +
    `${next ? `<small>No nível ${next.item.unlock}: ${next.kind === 'Arma' ? esc(short(next.item)) : `${next.kind.toLowerCase()} ${esc(next.item.name)}`}</small>` : ''}</div></div>` +
    (tab === 'jogar' ? `<ul class="daily">${missions.map(m => `<li class="${m.done ? 'done' : ''}"><span>${esc(m.name)}</span>${m.done ? icon('certo') : `<b>${m.got}<small>/${m.n}</small></b>`}${bar(m.got / m.n)}</li>`).join('')}</ul>` : '');
  $('kit').innerHTML = tab === 'jogar' ? S.classes.map((c, i) => `<button data-i="${i}" class="${i === S.classIdx ? 'on' : ''}" aria-pressed="${i === S.classIdx}">${gunSvg(WEAPONS[c.p].id, unlocked(WEAPONS[c.p]) ? '' : 'off')}<span>${esc(c.name)}</span>${unlocked(WEAPONS[c.p]) ? '' : need(WEAPONS[c.p])}</button>`).join('') : '';
  for (const b of $('kit').children) b.onclick = () => { S.classIdx = +b.dataset.i; changed(); };
  const sheet = $('sheet'), fn = SCREENS[tab], keep = sheet.scrollTop;
  sheet.classList.toggle('hide', !fn);
  const at = stage();
  if (fn) { fn(sheet, at); sheet.scrollTop = keep; } else sheet.innerHTML = '';
  renderRooms();
  if (focus) document.querySelector(focus)?.focus({ preventScroll: true });   // a folha é refeita a cada troca: devolve o foco a quem usa o teclado
}
function focusKey() {
  const el = document.activeElement, box = el?.closest?.('#tabs, #kit, #sheet');
  if (!box) return '';
  if (el.id) return '#' + CSS.escape(el.id);
  const d = [...el.attributes].find(a => a.name.startsWith('data-'));
  return d ? `#${box.id} ${el.parentElement.classList[0] ? '.' + el.parentElement.classList[0] + ' ' : ''}[${d.name}="${CSS.escape(d.value)}"]` : '';
}
const each = (root, sel, fn) => { for (const el of root.querySelectorAll(sel)) fn(el); };

// ---------- Arsenal
const SLOTS = [['p', 'Primária'], ['a', 'Acessórios'], ['s', 'Secundária'], ['g', 'Extras']];
// números que importam para quem joga, de 0 a 1 (recuo e abertura menores = barra maior)
const STAT = [
  ['Dano', W => W.dmg[0] * W.pellets / 120], ['Cadência', W => (W.burst ? W.burst / ((W.burst - 1) * W.rate + W.burstGap) : 1 / W.rate) / 20],
  ['Alcance', W => W.range[0] / 60], ['Controle', W => 1 - W.recoil.v[0] * W.recoil.scale * (1 + W.recoil.h * 0.3) / 0.075],
  ['Mobilidade', W => (W.mobility - 0.72) / 0.42], ['Mira rápida', W => 1 - (W.ads - 0.08) / 0.42], ['Pente', W => W.mag / 75],
];
function statTable(W, T) {
  return `<div class="stats">${STAT.map(([n, f]) => {
    const a = clamp(f(W), 0.03, 1), b = clamp(f(T), 0.03, 1), d = b - a, up = d > 0.004, down = d < -0.004;
    return `<div class="${up ? 'up' : down ? 'down' : ''}"><span>${n}</span><div class="bar"><i style="transform:scaleX(${Math.min(a, b).toFixed(3)})"></i>${up || down ? `<u style="left:${(Math.min(a, b) * 100).toFixed(1)}%;width:${(Math.abs(d) * 100).toFixed(1)}%"></u>` : ''}</div></div>`;
  }).join('')}</div>`;
}
function rack(list, on) {   // peças presas no molde
  return `<div class="rack">${list.map(i => { const W = WEAPONS[i], ok = unlocked(W); return `<button data-w="${i}" class="${i === on ? 'on' : ''} ${ok ? '' : 'lock'}" aria-pressed="${i === on}">${gunSvg(W.id)}<span>${esc(short(W))}</span>${ok ? pips(masteryOf(W.id).lvl) : need(W)}</button>`; }).join('')}</div>`;
}
const short = W => W.name.replace(/^.*"(.+)".*$/, '$1');
function arsenal(root, { lo, w }) {
  const c = cls(), W = WEAPONS[w], T = w === lo.p ? tuned(W, lo.a) : W, locked = trial.p !== undefined || trial.s !== undefined;
  root.innerHTML = `
    <div class="classes">${S.classes.map((k, i) => `<button data-i="${i}" class="${i === S.classIdx ? 'on' : ''}">${esc(k.name)}</button>`).join('')}</div>
    <div class="slots">${SLOTS.map(([k, n]) => `<button data-s="${k}" class="${k === slot ? 'on' : ''}">${n}</button>`).join('')}</div>
    ${slot === 'p' ? rack(PRIMARIES, lo.p) : slot === 's' ? rack(SECONDARIES, w) : slot === 'a' ? attachments(lo) : extras(lo)}
    ${slot === 'g' ? '' : `<div class="gunInfo"><h2>${esc(short(W))}</h2><p>${esc(W.cls)}. Dano ${W.dmg[0]}${W.pellets > 1 ? ` por chumbo, ${W.pellets} por tiro` : ''}, ${T.mag} no pente${locked ? `. Libera no nível ${W.unlock}` : ''}</p>${statTable(W, T)}</div>`}
    <label class="rename">Nome da classe <input id="cname" maxlength="14" value="${esc(c.name)}"></label>`;
  each(root, '.classes button', b => { b.onclick = () => { S.classIdx = +b.dataset.i; trial = {}; changed(); }; });
  each(root, '.slots button', b => { b.onclick = () => { slot = b.dataset.s; trial = {}; uiSfx('tick'); render(); }; });
  each(root, '.rack button', b => { b.onclick = () => {
    const i = +b.dataset.w;
    trial = {};
    if (unlocked(WEAPONS[i])) { c[slot] = i; changed(); } else { trial[slot] = i; uiSfx('tick'); render(); }
  }; });
  each(root, '[data-a]', b => { b.onclick = () => {
    const [k, i] = b.dataset.a.split(',').map(Number), a = [...lo.a]; a[k] = i;
    trial = {};
    if (unlocked(ATTACHMENTS[k][i])) { c.a[k] = i; changed(); } else { trial.a = a; uiSfx('tick'); render(); }
  }; });
  each(root, '[data-x]', b => { b.onclick = () => { const [k, i] = b.dataset.x.split(','); c[k] = +i; changed(); }; });
  $('cname').oninput = e => { c.name = e.target.value.slice(0, 14) || 'Classe'; saveSettings(); root.querySelector('.classes .on').textContent = c.name; };
}
function attachments(lo) {
  return ['Mira', 'Cano', 'Carregador'].map((n, k) => `<div class="att"><h3>${n}</h3><div>${ATTACHMENTS[k].map((x, i) => {
    const ok = unlocked(x), on = lo.a[k] === i;
    return `<button data-a="${k},${i}" class="${on ? 'on' : ''} ${ok ? '' : 'lock'}" aria-pressed="${on}"><b>${esc(i ? x.name : 'Original')}</b>${x.pro ? `<span class="pro">${icon('mais')}${esc(x.pro)}</span><span class="con">${icon('menos')}${esc(x.con)}</span>` : '<span>Sem mudança</span>'}${ok ? '' : need(x)}</button>`;
  }).join('')}</div></div>`).join('');
}
function extras(lo) {
  const row = (k, list, desc) => `<div class="opts">${list.map((x, i) => `<button data-x="${k},${i}" class="${lo[k] === i ? 'on' : ''}" ${unlocked(x) ? '' : 'disabled'} aria-pressed="${lo[k] === i}"><b>${esc(x.name)}</b><span>${esc(desc(x))}</span>${unlocked(x) ? '' : need(x)}</button>`).join('')}</div>`;
  return `<h3>Granada</h3>${row('g', GRENADES, x => (x.id === 'frag' ? `${x.count} por vida, explode em ${String(x.fuse).replace('.', ',')} s` : `${x.count} por vida, cobre por ${x.dur} s`))}<h3>Vantagem</h3>${row('k', PERKS, x => x.desc)}`;
}

// ---------- Skins
// A amostra usa o mesmo desenho aplicado na arma e no uniforme (skins.js); sem ele, cai nas cores da paleta.
let estampa = null;
import('./skins.js').then(m => { estampa = m.estampa; if (tab === 'skins' && menuOpen()) render(); }).catch(() => {});
function paintSwatch(cv, def) {
  const g = cv.getContext('2d'), w = cv.width, h = cv.height;
  const cols = def.cols?.length ? def.cols : [def.main ?? def.color ?? 0x8d979c];
  g.fillStyle = hex(cols[0]); g.fillRect(0, 0, w, h);
  const img = estampa && cols.length > 1 ? estampa(def)?.image : null;
  if (img) { const s = Math.min(w * 0.9, 260); for (let y = h - s; y < h; y += s) for (let x = 0; x < w; x += s) g.drawImage(img, x, y, s, s); }
  else cols.slice(1).forEach((c, i) => { g.fillStyle = hex(c); g.beginPath(); g.moveTo(w * (0.45 + i * 0.28), 0); g.lineTo(w, 0); g.lineTo(w, h); g.lineTo(w * (0.2 + i * 0.28), h); g.fill(); });
}
function skins(root, { lo }) {
  const gun = WEAPONS[lo.p], isGun = skinTab === 'camo', list = isGun ? CAMOS : SKINS, sel = isGun ? lo.cm : lo.sk;
  const can = i => (isGun ? camoUnlocked(i, gun.id) : unlocked(list[i]));
  const it = list[sel], byM = isGun ? MASTERY.findIndex(m => m.camo === it.id) + 1 : 0;
  root.innerHTML = `
    <div class="slots"><button data-k="skin" class="${isGun ? '' : 'on'}">Uniforme</button><button data-k="camo" class="${isGun ? 'on' : ''}">Pintura da arma</button></div>
    <div class="decals">${list.map((x, i) => `<button data-i="${i}" style="--n:${6 / list.filter(y => y.rar === x.rar).length}" class="r-${x.rar} ${i === sel ? 'on' : ''} ${can(i) ? '' : 'lock'}" aria-pressed="${i === sel}"><canvas width="${Math.round(636 / list.filter(y => y.rar === x.rar).length)}" height="${x.rar === 'comum' ? 84 : 104}"></canvas><b>${esc(x.name)}</b>${can(i) ? '' : need(x)}</button>`).join('')}</div>
    <div class="gunInfo"><h2>${esc(it.name)}</h2><p><span class="rar r-${it.rar}">${RARITY[it.rar]}</span> ${can(sel) ? (isGun ? `Em uso na ${esc(short(gun))}. Cada arma guarda a sua pintura.` : 'Em uso.') : `<span class="lockTag">${icon('cadeado')}Libera no nível ${it.unlock}</span> ${byM ? `Ou com maestria ${byM} da ${esc(short(gun))}. ` : ''}Você está só provando.`}</p></div>
    ${isGun ? '' : `<h3>Sua cor quando não há times</h3><div class="colors">${PLAYER_COLORS.map((c, i) => `<button data-c="${i}" class="${i === S.color ? 'on' : ''}" style="--c:${hex(c)}" aria-label="Cor ${i + 1}" aria-pressed="${i === S.color}"></button>`).join('')}</div>`}`;
  each(root, '.decals button', b => {
    const i = +b.dataset.i;
    paintSwatch(b.querySelector('canvas'), list[i]);
    b.onclick = () => {
      trial = {};
      if (!can(i)) { trial[isGun ? 'cm' : 'sk'] = i; uiSfx('tick'); render(); return; }
      if (isGun) S.camos[gun.id] = i; else S.skin = i;
      changed();
    };
  });
  each(root, '.slots button', b => { b.onclick = () => { skinTab = b.dataset.k; trial = {}; uiSfx('tick'); render(); }; });
  each(root, '.colors button', b => { b.onclick = () => { S.color = +b.dataset.c; changed(); }; });
}

// ---------- Missões e progresso
function missoes(root) {
  const L = levelInfo(), list = today(), next = UNLOCKS.filter(u => u.item.unlock > L.lvl).slice(0, 6);
  const guns = WEAPONS.map(W => ({ W, m: masteryOf(W.id) })).sort((a, b) => b.m.kills - a.m.kills);
  const reward = m => (m.next ? (m.next.camo ? `pintura ${CAMOS.find(c => c.id === m.next.camo).name}` : `+${m.next.xp} XP`) : 'completa');
  const medals = Object.entries(PROG.medals).sort((a, b) => b[1] - a[1]).slice(0, 8);
  root.innerHTML = `
    <h2>Missões de hoje</h2>
    <ul class="daily big">${list.map(m => `<li class="${m.done ? 'done' : ''}"><span>${esc(m.name)}</span><b>${m.done ? icon('certo') : `${m.got}<small>/${m.n}</small>`}</b>${bar(m.got / m.n)}<em>+${m.xp} XP</em></li>`).join('')}</ul>
    <p class="note">As três juntas dão mais ${ALL_BONUS} XP. Amanhã tem outras.</p>
    ${next.length ? `<h2>A seguir</h2><ol class="track">${next.map(u => `<li><b>${u.item.unlock}</b><span>${esc(u.item.name)}<small>${u.kind}</small></span></li>`).join('')}</ol>` : ''}
    <h2>Maestria das armas</h2>
    <div class="mastery">${guns.map(({ W, m }) => `<div class="${m.kills ? '' : 'zero'}">${gunSvg(W.id)}<span>${esc(short(W))}</span>${pips(m.lvl)}<small>${m.next ? `${m.kills}/${m.next.kills} abates: ${esc(reward(m))}` : `${m.kills} abates`}</small></div>`).join('')}</div>
    <h2>Seus números</h2>
    <dl class="nums"><div><dd>${PROG.kills}</dd><dt>abates</dt></div><div><dd>${PROG.deaths}</dd><dt>mortes</dt></div><div><dd>${PROG.headshots}</dd><dt>na cabeça</dt></div><div><dd>${PROG.wins}<small>/${PROG.matches}</small></dd><dt>vitórias</dt></div></dl>
    ${medals.length ? `<p class="medals">${medals.map(([n, c]) => `<span>${esc(n)} <b>${c}</b></span>`).join('')}</p>` : ''}`;
}

// ---------- Ajustes
const slider = (id, label, min, max, step, show = v => v.toFixed(step < 1 ? 2 : 0)) => `<label class="sl" for="${id}"><span>${label}</span><output id="${id}V">${show(+S[id])}</output><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${S[id]}"></label>`;
const pct = v => `${Math.round(v * 100)}%`;
const check = (id, label) => `<label class="chk"><input type="checkbox" id="${id}" ${S[id] ? 'checked' : ''}><span>${label}</span></label>`;
const fader = (id, label) => `<label class="fader" for="${id}"><output id="${id}V">${pct(S[id])}</output><input type="range" id="${id}" min="0" max="1" step="0.05" value="${S[id]}"><span>${label}</span></label>`;
const QUALITY = { baixo: 'Sem sombras e com menos nitidez', medio: 'Para notebook com vídeo integrado', alto: 'Sombras e luz melhores', ultra: 'Para placa de vídeo dedicada' };
const KEY_GROUPS = [['Movimento', ['pular', 'correr', 'agachar', 'deitar', 'inclinarE', 'inclinarD']], ['Combate', ['recarregar', 'granada', 'coronhada', 'inspecionar', 'radar', 'morteiro', 'drone']], ['Partida', ['placar', 'chat', 'chatEquipe']]];
const cap = k => `<button data-k="${k}" aria-label="${KEY_LABELS[k]}: ${keyName(S.keys[k])}">${keyName(S.keys[k])}</button>`;
const CFG = {
  mira: ['Mira', () => `<div class="hero">${slider('sens', 'Sensibilidade do mouse', 0.1, 4, 0.05)}</div>
    <div class="cfg">${slider('adsSens', 'Sensibilidade mirando', 0.2, 2, 0.05)}${slider('fov', 'Campo de visão', 70, 110, 1)}${slider('tremor', 'Tremor da câmera', 0, 1, 0.05, pct)}</div>
    <div class="checks">${check('dmgNumbers', 'Mostrar números de dano')}${check('invertY', 'Inverter mouse na vertical')}</div>`],
  imagem: ['Imagem', () => `<div class="quality">${Object.entries(PRESETS).map(([k, p], i) => `<button data-p="${k}" class="${k === S.preset ? 'on' : ''}" aria-pressed="${k === S.preset}"><i style="--q:${i + 1}"></i><b>${p.label}</b><span>${QUALITY[k]}</span></button>`).join('')}</div>
    <p class="note">Trocar a qualidade recarrega a página.</p><div class="checks">${check('showFps', 'Mostrar FPS (F3)')}</div>`],
  som: ['Som', () => `<div class="mixer">${fader('volMaster', 'Geral')}${fader('volFx', 'Efeitos')}${fader('volUi', 'Interface')}${fader('volAmb', 'Ambiente')}</div>`],
  teclas: ['Teclas', () => `<div class="keys"><section class="move"><h3>${KEY_GROUPS[0][0]}</h3><div class="wasd">${['frente', 'esquerda', 'tras', 'direita'].map(cap).join('')}</div>${keyRows(KEY_GROUPS[0][1])}</section>
    <section><h3>${KEY_GROUPS[1][0]}</h3>${keyRows(KEY_GROUPS[1][1])}<h3>${KEY_GROUPS[2][0]}</h3>${keyRows(KEY_GROUPS[2][1])}</section></div>
    <p class="note">Escolha uma tecla e aperte a nova. Esc cancela. <button id="resetKeys" class="btn mini">Restaurar padrão</button></p>`],
};
const keyRows = ids => ids.map(k => `<div><span>${KEY_LABELS[k]}</span>${cap(k)}</div>`).join('');
let cfgTab = 'mira';
function ajustes(root) {
  const shows = { volMaster: pct, volFx: pct, volUi: pct, volAmb: pct, tremor: pct };
  root.innerHTML = `<label class="plaque"><span>Seu nome</span><input id="name" maxlength="16" value="${esc(S.name)}" spellcheck="false"></label>
    <div class="slots">${Object.entries(CFG).map(([k, [n]]) => `<button data-c="${k}" class="${k === cfgTab ? 'on' : ''}" aria-pressed="${k === cfgTab}">${n}</button>`).join('')}</div>${CFG[cfgTab][1]()}`;
  each(root, '[data-c]', b => { b.onclick = () => { cfgTab = b.dataset.c; uiSfx('tick'); render(); }; });
  $('name').oninput = e => { S.name = e.target.value.trim().slice(0, 16); saveSettings(); setPlate(S.name || 'Soldado', levelInfo().lvl); };
  each(root, 'input[type=range]', el => { el.oninput = () => {
    S[el.id] = +el.value; $(el.id + 'V').textContent = (shows[el.id] || (v => v.toFixed(+el.step < 1 ? 2 : 0)))(+el.value);
    setVolumes(); emit('settings'); saveSettings();
  }; });
  each(root, 'input[type=checkbox]', el => { el.onchange = () => { S[el.id] = el.checked; saveSettings(); }; });
  each(root, '[data-p]', b => { b.onclick = () => { if (b.dataset.p === S.preset) return; S.preset = b.dataset.p; saveSettings(); location.reload(); }; });
  if (cfgTab === 'teclas') $('resetKeys').onclick = () => { S.keys = { ...DEFAULT_KEYS }; saveSettings(); render(); };
  each(root, '.keys button', b => { b.onclick = () => {
    b.textContent = '…'; b.classList.add('wait');
    const pick = e => {
      e.preventDefault(); e.stopPropagation();
      if (e.repeat) return;   // a própria tecla que abriu a troca, ainda apertada
      removeEventListener('keydown', pick, true);
      if (!b.isConnected) return;
      if (e.code !== 'Escape') {
        const other = Object.keys(S.keys).find(k => S.keys[k] === e.code);   // tecla já usada: as duas ações trocam entre si
        if (other) S.keys[other] = S.keys[b.dataset.k];
        S.keys[b.dataset.k] = e.code;
      }
      saveSettings(); render();
    };
    addEventListener('keydown', pick, true);
  }; });
}

// ---------- Salas da rede: uma linha discreta que abre a lista
let rooms = [], roomsOpen = false;
function renderRooms() {
  const n = rooms.length;
  $('rooms').innerHTML = paused ? '' : `<button aria-expanded="${roomsOpen}">${icon('sala')}${n ? `${n} ${n > 1 ? 'outras salas' : 'outra sala'} na rede` : 'Só esta sala na rede'}</button>` +
    (roomsOpen ? `<div class="list">${n ? rooms.map(s => `<a href="http://${esc(s.host)}:${s.porta | 0}/"><b>${esc(s.nome)}</b><span>${esc(s.modo)}, ${esc(s.mapa)}, ${s.jogadores | 0} ${s.jogadores === 1 ? 'jogador' : 'jogadores'}</span></a>`).join('') : `<p>Para chamar alguém, passe este endereço: <b>${esc(location.host)}</b>. Se você abriu o jogo por "localhost", use o endereço que aparece na janela do servidor.</p>`}</div>` : '');
  const b = $('rooms').querySelector('button');
  if (b) b.onclick = () => { roomsOpen = !roomsOpen; renderRooms(); };
}
async function pollRooms() {
  if (menuOpen() && !G.joined) {
    try {
      const list = await (await fetch('/api/servidores')).json();
      if (JSON.stringify(list) !== JSON.stringify(rooms)) { rooms = list; renderRooms(); }
    } catch { /* servidor fora do ar: o botão JOGAR explica */ }
  }
  setTimeout(pollRooms, 3000);
}
pollRooms();
for (const ev of ['levelup', 'maestria', 'missao']) on(ev, () => { if (menuOpen()) render(); });
document.fonts?.ready.then(() => { if (menuOpen()) render(); });
