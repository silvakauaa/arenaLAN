// Menu: a vitrine 3D ocupa a tela e cada assunto tem a sua folha (arsenal, skins, missões, ajustes). JOGAR está sempre à mão.
import { G, $, esc, hex, emit, on, clamp } from './state.js';
import { S, saveSettings, PRESETS, KEY_LABELS, keyName, DEFAULT_KEYS, EFEITOS, efeitos } from './settings.js';
import { WEAPONS, PRIMARIES, SECONDARIES, GRENADES, PERKS, SKINS, CAMOS, KNIVES, KNIFE, ATTACHMENTS, tuned, COLECOES, NIVEIS_COLECAO, indiceColecao, colecaoDe } from '../shared/weapons.js';
import { PLAYER_COLORS, MAP_LIST, PROTO } from '../shared/map.js';
import { leCodigo, mostraCodigo } from '../shared/sala.js';
import { PROG, saveProg, RUN, levelInfo, unlocked, MAX_LEVEL, UNLOCKS, RARITY, MASTERY, masteryOf, camoUnlocked, temColecao, nivelColecao, progressoColecao, abateComColecao } from './progression.js';
import { today, ALL_BONUS } from './missoes.js';
import { showLoadout, setView, setPlate, setDragTest } from './vitrine.js';
import { gunSvg, icon, knifeId } from './icones.js';
import { setVolumes, uiSfx } from './audio.js';
import { trocaFiltro } from './world.js';
import { FILTROS } from './filtro.js';
import { atendePonte, criaConvite, leConvite, recebeResposta, aceitaConvite, aoMudar, amigosDiretos, ligadoDireto, nomeDireto } from './direto.js';
import { connected, disconnect, ehPonte, entraLobby, passaParaDireto, send, servidor, salaRemota, setServidor, urlServidor } from './net.js';
import { retrato, quandoPronto } from './retratos.js';
import { telaRoleta, ocupada } from './roleta.js';
import { mira, aplicaMira, CORES_MIRA } from './mira.js';
import { CARTOES, TITULOS, SPRAYS } from '../shared/weapons.js';
import { cartaoURL, sprayURL, faixa, tituloDe } from './perfil.js';
import { nivelPasse, progressoPasse, RECOMPENSAS, NIVEIS_PASSE, XP_NIVEL, contratos, PREMIO_CONTRATO, liberadoPasse } from './passe.js';
import { gesto } from './vitrine.js';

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
const facaAtual = () => (unlocked(KNIVES[S.knife | 0]) ? S.knife | 0 : 0);
const pinturaDaFaca = f => { const i = S.camos['faca:' + KNIVES[f].id] | 0; return camoUnlocked(i, 'faca') ? i : 0; };
// Classe como vale agora: troca itens ainda bloqueados pelo padrão
function resolve(c) {
  const p = PRIMARIES.includes(c.p) && unlocked(WEAPONS[c.p]) ? c.p : 0;
  return {
    p, s: SECONDARIES.includes(c.s) && unlocked(WEAPONS[c.s]) ? c.s : SECONDARIES[0],
    g: unlocked(GRENADES[c.g]) ? c.g : 0, k: unlocked(PERKS[c.k]) ? c.k : 0,
    a: ATTACHMENTS.map((l, i) => (l[c.a[i]] && unlocked(l[c.a[i]]) ? c.a[i] : 0)),
    sk: unlocked(SKINS[S.skin | 0]) ? S.skin | 0 : 0, cm: camoOf(WEAPONS[p].id),
    f: facaAtual(), fm: pinturaDaFaca(facaAtual()),
    cd: liberadoPasse(CARTOES[S.cartao | 0]) ? S.cartao | 0 : 0, tt: liberadoPasse(TITULOS[S.titulo | 0]) ? S.titulo | 0 : 0, sp: liberadoPasse(SPRAYS[S.spray | 0]) ? S.spray | 0 : 0,
  };
}
export const currentLoadout = () => resolve(cls());
// abate com pintura de coleção equipada (na arma usada) sobe o nível da coleção
on('kill', m => {
  if (m.k !== G.myId || m.v === G.myId) return;
  const lo = currentLoadout(), W = WEAPONS[m.w], c = CAMOS[W?.melee ? lo.fm : m.w === lo.p ? lo.cm : -1], col = colecaoDe(c);
  if (!col) return;
  const n = abateComColecao(col.id); saveProg();
  if (n) { RUN.goals.push(`${col.name}: nível ${n}`); emit('colecao', { col, nivel: n, desc: NIVEIS_COLECAO[n - 1].desc }); }
});
export function sendLoadout() { if (connected()) send({ t: 'lo', lo: currentLoadout() }); }

let tab = 'jogar', paused = false, slot = 'p', skinTab = 'skin', colSel = COLECOES[0].id, colAlvo = 'arma';
// Partida escolhida no menu: mapa, modo e bots. Só vale a partir de um clique, para a pausa não desfazer a rotação do servidor.
const MODOS = [['tdm', 'Mata-mata', 'dois times, 75 abates'], ['ffa', 'Todos contra todos', 'cada um por si, 25 abates'], ['dom', 'Dominação', 'segure as três bandeiras'], ['kc', 'Confirmação', 'pegue a plaqueta do abatido'], ['gg', 'Corrida Armada', 'uma arma nova a cada abate'], ['inf', 'Infectado', 'quem morre vira zumbi de faca'], ['faca', 'Só Faca', 'todo mundo na faca, 20 abates'], ['treino', 'Treino', 'alvos que andam, sem tiro de volta']];
const BOTS = [['facil', 'Fácil'], ['normal', 'Normal'], ['dificil', 'Difícil']];
let soMeus = !!S.soMeus, classeSel = '';   // filtros da folha de skins
let salaMudou = false;
for (const ev of ['w', 'map']) on(ev, m => { salaMudou = false; S.sala = { map: m.map, mode: m.mode, bots: m.bots || S.sala.bots, dur: m.curta ? 'curta' : 'normal' }; });
const ICONE_MODO = { tdm: 'duelo', ffa: 'todos', dom: 'bandeira', kc: 'plaqueta', gg: 'escada', inf: 'virus', faca: 'lamina', treino: 'alvo' };
const DURACAO = [['curta', 'Curta'], ['normal', 'Normal']];
// quem manda na sala: a linha do dono no lobby, quando não sou eu
const chefe = () => (G.lobbyDono && G.lobbyDono !== G.lobbyEu ? G.lobby.find(r => r[0] === G.lobbyDono) || null : null);
const amigosNoLobby = () => (G.lobbyDono && G.lobbyDono === G.lobbyEu ? G.lobby.length - 1 : 0);
const partida = () => { const s = chefe() && G.lobbySala || S.sala || {}; return { s, mp: MAP_LIST.find(m => m.id === s.map) || MAP_LIST[0], md: MODOS.find(m => m[0] === s.mode) || MODOS[0], bots: BOTS.find(b => b[0] === s.bots) || BOTS[1], dur: DURACAO.find(d => d[0] === s.dur) || DURACAO[1] }; };
// cartão da partida, colado no JOGAR: mostra o que vai ser jogado e abre a escolha em tela cheia
function matchHtml() {
  const { mp, md, bots, dur } = partida(), D = chefe();
  return `<button class="partida ${D ? 'fixa' : ''}" ${D ? 'disabled' : 'aria-haspopup="dialog"'}><i class="mapa" style="background-image:url(/assets/mapas/${mp.id}.jpg)"></i><span class="selo">${icon(ICONE_MODO[md[0]])}</span>
    <span class="txt"><b>${md[1]}</b><span>${esc(mp.name)}</span><small>${D ? `Escolha de ${esc(D[1])}` : `Bots: ${bots[1].toLowerCase()} · Duração: ${dur[1].toLowerCase()}`}</small></span>${D ? '' : `<em>Trocar ${icon('seta')}</em>`}</button>`;
}
let escolhendo = false;
function escolhaHtml() {
  const { s, mp, md, bots, dur } = partida(), seg = (at, l, v) => l.map(([id, n]) => `<button data-${at}="${id}" class="${id === v ? 'on' : ''}" aria-pressed="${id === v}">${n}</button>`).join('');
  return `<div class="fundo" style="background-image:url(/assets/mapas/${mp.id}.jpg)"></div>
    <header><h2>Escolha a partida</h2><button class="fecha" aria-label="Fechar">${icon('fecha')}<kbd>Esc</kbd></button></header>
    <div class="modosG">${MODOS.map(([id, n, d], i) => `<button data-modo="${id}" style="--i:${i}" class="${id === md[0] ? 'on' : ''}" aria-pressed="${id === md[0]}">${icon(ICONE_MODO[id])}<b>${n}</b><span>${d[0].toUpperCase() + d.slice(1)}</span></button>`).join('')}</div>
    <div class="mapasG">${MAP_LIST.map((m, i) => `<button data-mapa="${m.id}" style="--i:${i}" class="${m.id === mp.id ? 'on' : ''}" aria-pressed="${m.id === mp.id}"><i style="background-image:url(/assets/mapas/${m.id}.jpg)"></i><b>${esc(m.name)}</b></button>`).join('')}</div>
    <footer><div class="bots"><span>Bots</span>${seg('bots', BOTS, bots[0])}</div><div class="bots"><span>Duração</span>${seg('dur', DURACAO, dur[0])}</div><button class="vai">Confirmar</button></footer>`;
}
function abreEscolha(v) { if (v && chefe()) return; escolhendo = v; uiSfx(v ? 'abre' : 'tick'); $('escolha').classList.toggle('entra', v); render(); (v ? $('escolha').querySelector('.modosG .on') : $('match').querySelector('button'))?.focus({ preventScroll: true }); }
function ligaSala() {
  $('match').querySelector('button').onclick = () => abreEscolha(true);
  if (!escolhendo) return;
  const E = $('escolha'); for (const b of E.querySelectorAll('.fecha, .vai')) b.onclick = () => abreEscolha(false);
  for (const [k, at] of [['map', 'mapa'], ['mode', 'modo'], ['bots', 'bots'], ['dur', 'dur']]) for (const b of E.querySelectorAll(`[data-${at}]`))
    b.onclick = () => { S.sala = { ...S.sala, [k]: b.dataset[at] }; salaMudou = true; saveSettings(); if (!G.joined) send({ t: 'sala', ...S.sala }); uiSfx('escolhe'); E.classList.remove('entra'); render(); };
}
// Esc fecha primeiro o que estiver aberto por cima do menu
addEventListener('keydown', e => {
  if (e.code === 'Tab' && escolhendo && menuOpen()) {   // o foco não sai da janela aberta
    const l = [...$('escolha').querySelectorAll('button')], a = l.indexOf(document.activeElement), f = e.shiftKey ? a <= 0 && l[l.length - 1] : (a < 0 || a === l.length - 1) && l[0]; if (f) { e.preventDefault(); f.focus(); } return;
  }
  if (e.code !== 'Escape' || !menuOpen() || !(escolhendo || salaAberta && tab === 'jogar')) return;
  e.preventDefault(); e.stopImmediatePropagation(); if (escolhendo) abreEscolha(false); else abreSala(false);
}, true);
// rosto do personagem: a foto fica pronta um pouco depois, então o <img> é preenchido quando ela chega
const fotoSk = (sk, cls = '') => { const u = retrato(sk)?.url; return `<img class="${cls}" alt="" data-sk="${sk | 0}"${u ? ` src="${u}"` : ' hidden'}>`; };
quandoPronto(() => setTimeout(() => { if (menuOpen()) for (const im of document.querySelectorAll('#menu img[data-sk][hidden]')) { const u = retrato(+im.dataset.sk)?.url; if (u) { im.src = u; im.hidden = false; } } }, 250));
let trial = {};   // item bloqueado que está só sendo provado na vitrine: { p, s, a, sk, cm, f, fm }
export function showMenu(pause) {
  paused = !!pause; trial = {}; escolhendo = false; salaAberta = false;
  $('menu').classList.remove('hide'); $('menu').classList.toggle('pausa', paused);
  $('leave').classList.toggle('hide', !paused);
  open(paused ? tab : 'jogar');
}
export function hideMenu() { $('menu').classList.add('hide'); trial = {}; }
export const menuOpen = () => !$('menu').classList.contains('hide');
setDragTest(menuOpen);
$('play').onclick = () => {
  const D = chefe();
  if (D && !G.joined && !D[10]) { const eu = G.lobby.find(r => r[0] === G.lobbyEu); send({ t: 'pronto', v: eu?.[3] ? 0 : 1 }); uiSfx('confirma'); return; }   // quem começa é o dono
  saveSettings(); uiSfx('abre'); if (G.joined && salaMudou && !D) send({ t: 'sala', ...S.sala }); salaMudou = false; emit('play'); };
$('leave').onclick = () => { saveSettings(); emit('leave'); };
for (const b of document.querySelectorAll('#tabs button')) b.onclick = () => { if (ocupada()) return; uiSfx('tick'); trial = {}; open(b.dataset.tab); };
function open(id) { tab = id; render(); $('sheet').scrollTop = 0; }
function changed() { saveSettings(); sendLoadout(); uiSfx('tick'); render(); }

// O que a vitrine mostra: a classe atual, com o que estiver sendo provado por cima
function stage() {
  const lo = { ...currentLoadout() };
  for (const k of ['p', 'a', 'sk', 'cm', 'f', 'fm']) if (trial[k] !== undefined) lo[k] = trial[k];
  if (trial.p !== undefined && trial.cm === undefined) lo.cm = camoOf(WEAPONS[trial.p].id);
  if (trial.f !== undefined && trial.fm === undefined) lo.fm = pinturaDaFaca(trial.f);
  const naFaca = tab === 'skins' && (skinTab === 'knife' || (skinTab === 'colecao' && colAlvo === 'faca'));
  const w = naFaca ? KNIFE : tab === 'arsenal' && slot === 's' ? trial.s ?? lo.s : lo.p;
  showLoadout(lo, w);
  setPlate(S.name || 'Soldado', levelInfo().lvl);
  return { lo, w };
}
const need = item => `<span class="need">${icon('cadeado')}${item.royale ? 'Roleta' : `Nv ${item.unlock}`}</span>`;
const pips = (lvl, n = MASTERY.length) => `<span class="pips" title="Maestria ${lvl} de ${n}">${Array.from({ length: n }, (_, i) => `<i class="${i < lvl ? 'on' : ''}"></i>`).join('')}</span>`;
const bar = k => `<div class="bar"><i style="transform:scaleX(${clamp(k, 0, 1).toFixed(3)})"></i></div>`;

const roleta = root => telaRoleta(root, { equipar: p => { equipar({ kind: p.kind, item: p.item }); trial = {}; render(); gesto('vence', 2.2); }, mudou: () => { trial = {}; render(); } });
const SCREENS = { arsenal, skins, missoes, ajustes, roleta, passe, perfil };
function render() {
  $('menu').dataset.tab = tab;
  botaoJogar();
  $('match').innerHTML = tab === 'jogar' ? matchHtml() : ''; $('escolha').classList.toggle('hide', !escolhendo); $('escolha').innerHTML = escolhendo ? escolhaHtml() : ''; $('menu').classList.toggle('escolhendo', escolhendo);
  const alvoV = tab === 'skins' && (skinTab === 'colecao' ? colAlvo : skinTab);
  setView(alvoV === 'knife' || alvoV === 'faca' ? 'faca' : alvoV === 'camo' || alvoV === 'arma' || (tab === 'arsenal' && slot === 'a') ? 'arma' : tab);
  const focus = focusKey();
  const missions = today(), left = missions.filter(m => !m.done).length;
  for (const b of document.querySelectorAll('#tabs button')) {
    const on = b.dataset.tab === tab;
    b.classList.toggle('on', on); b.setAttribute('aria-current', on ? 'page' : 'false');
    if (b.dataset.tab === 'roleta') b.innerHTML = `Roleta <em class="f" title="fichas">${PROG.fichas}</em>`;
    if (b.dataset.tab === 'missoes') b.innerHTML = `Missões${left ? ` <em>${left}</em>` : ''}`;
    if (b.dataset.tab === 'passe') b.innerHTML = `Passe <em class="p">${nivelPasse()}</em>`;
  }
  const L = levelInfo();
  const next = UNLOCKS.find(u => u.item.unlock > L.lvl);
  const at = stage(), lo = currentLoadout(), sk = SKINS[lo.sk];
  $('side').innerHTML = `<button class="cracha" aria-label="Abrir o perfil"><i class="fundoC" style="background-image:url(${cartaoURL(lo.cd)})"></i><span class="rosto">${fotoSk(lo.sk)}</span>
    <span class="quem"><b>${esc(S.name || 'Soldado')}</b><small>${esc(tituloDe(lo.tt))}</small>${bar(L.cur / L.need)}<small class="xp">${L.lvl >= MAX_LEVEL ? 'Nível máximo' : `${L.need - L.cur} XP para o nível ${L.lvl + 1}`}</small></span><strong>${L.lvl}</strong></button>` +
    `${next && tab === 'jogar' ? `<p class="prox">${icon('cadeado')} Nível ${next.item.unlock}: <b>${next.kind === 'Arma' ? esc(short(next.item)) : `${next.kind.toLowerCase()} ${esc(next.item.name)}`}</b></p>` : ''}`;
  $('side').querySelector('.cracha').onclick = () => { if (ocupada()) return; uiSfx('tick'); trial = {}; open('perfil'); };
  const nome = sk.name.length;
  $('heroi').innerHTML = tab === 'jogar' ? `<div class="tit"><span class="rar r-${sk.rar}">${RARITY[sk.rar] || ''}</span><h1 class="${nome > 13 ? 'longo' : ''}">${esc(sk.name)}</h1><button class="troca">Trocar visual ${icon('seta')}</button></div>
    <section class="contratos"><h2>Missões de hoje<button class="todas">Ver todas</button></h2><ul>${missions.map(m => `<li class="${m.done ? 'done' : ''}"><i class="anelP" style="--k:${clamp(m.got / m.n, 0, 1)}">${m.done ? icon('certo') : `<b>${m.got}</b>`}</i><span>${esc(m.name)}<small>${m.done ? 'Concluída' : `${m.got} de ${m.n}`}</small></span></li>`).join('')}</ul></section>` : '';
  if (tab === 'jogar') { $('heroi').querySelector('.troca').onclick = () => { uiSfx('tick'); skinTab = 'skin'; open('skins'); }; $('heroi').querySelector('.todas').onclick = () => { uiSfx('tick'); open('missoes'); }; }
  if (tab === 'jogar') ligaSala();
  $('kit').innerHTML = tab === 'jogar' ? S.classes.map((c, i) => `<button data-i="${i}" class="${i === S.classIdx ? 'on' : ''}" aria-pressed="${i === S.classIdx}">${gunSvg(WEAPONS[c.p].id, unlocked(WEAPONS[c.p]) ? '' : 'off')}<span>${esc(c.name)}</span>${unlocked(WEAPONS[c.p]) ? '' : need(WEAPONS[c.p])}</button>`).join('') : '';
  for (const b of $('kit').children) b.onclick = () => { S.classIdx = +b.dataset.i; changed(); };
  const sheet = $('sheet'), fn = SCREENS[tab], keep = sheet.scrollTop;
  sheet.classList.toggle('hide', !fn);
  if (fn) { fn(sheet, at); sheet.scrollTop = keep; } else sheet.innerHTML = '';
  renderRooms();
  if (focus) document.querySelector(focus)?.focus({ preventScroll: true });   // a folha é refeita a cada troca: devolve o foco a quem usa o teclado
}
// JOGAR muda de papel: o dono começa para todos; o convidado avisa que está pronto ou entra na partida em andamento
function botaoJogar() {
  const D = chefe(), eu = G.lobby.find(r => r[0] === G.lobbyEu), n = amigosNoLobby(), nome = D ? esc(D[1]) : '';
  const [t, sub] = paused ? ['VOLTAR', ''] : D ? D[10] ? ['ENTRAR', `${nome} já está jogando`] : eu?.[3] ? ['PRONTO!', `Esperando ${nome} começar`] : ['PRONTO', `Clique para avisar ${nome}`] : ['JOGAR', n ? `${n === 1 ? 'Seu amigo entra' : `Seus ${n} amigos entram`} junto` : ''];
  $('play').innerHTML = `<span>${t}${sub ? `<small>${sub}</small>` : ''}</span>`; $('play').classList.toggle('longo', t.length > 5); $('play').classList.toggle('pronto', !!D && !paused && !D[10] && !!eu?.[3]);
  const junto = G.lobby.filter(r => r[10]).length - 1; $('leave').textContent = G.joined && G.lobbyDono === G.lobbyEu && junto > 0 ? 'Encerrar para todos' : G.lobby.length > 1 ? 'Voltar para o lobby' : 'Sair da partida';
}
function focusKey() {
  const el = document.activeElement, box = el?.closest?.('#tabs, #kit, #sheet, #side, #escolha, #match, #heroi');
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
// cartão de personagem: a estampa ao fundo e o rosto por cima (o retrato chega depois, quando fica pronto)
function cartao(cv, i) {
  const g = cv.getContext('2d'), w = cv.width, h = cv.height, r = retrato(i);
  paintSwatch(cv, SKINS[i]); g.fillStyle = 'rgba(247,240,220,.42)'; g.fillRect(0, 0, w, h);
  const c = g.createLinearGradient(0, h * 0.45, 0, h); c.addColorStop(0, 'rgba(35,38,43,0)'); c.addColorStop(1, 'rgba(35,38,43,.5)'); g.fillStyle = c; g.fillRect(0, 0, w, h);
  if (r) g.drawImage(r.canvas, (w - h) / 2, 0, h, h);
}
quandoPronto(sk => { if (tab !== 'skins' || skinTab !== 'skin') return; const cv = $('sheet').querySelector(`.decals.gente [data-i="${sk}"] canvas`); if (cv) cartao(cv, sk); });
function paintSwatch(cv, def) {
  const g = cv.getContext('2d'), w = cv.width, h = cv.height;
  const cols = def.cols?.length ? def.cols : [def.main ?? def.color ?? 0x8d979c];
  g.fillStyle = hex(cols[0]); g.fillRect(0, 0, w, h);
  if (def.kit) {   // linha com modelo próprio: chapa facetada com o filete e a luz dela
    const [esc2, fil, , , luz] = def.pal.map(p => hex(p[0])), P = l => { g.beginPath(); l.forEach(([x, y]) => g.lineTo(x * w, y * h)); g.closePath(); g.fill(); }, im = estampa?.(def)?.image;
    if (im) { const s = Math.max(h, 150); for (let x = 0; x < w; x += s) g.drawImage(im, x, 0, s, s); }
    g.fillStyle = esc2; P([[0, 0.62], [0.3, 0.62], [0.42, 1], [0, 1]]); P([[0.62, 0], [1, 0], [1, 0.5], [0.74, 0.5]]); g.strokeStyle = fil; g.lineWidth = Math.max(3, h * 0.06); g.beginPath(); for (const l of [[[0, 0.62], [0.3, 0.62], [0.42, 1]], [[0.62, 0], [0.74, 0.5], [1, 0.5]]]) l.forEach(([x, y], i) => (i ? g.lineTo(x * w, y * h) : g.moveTo(x * w, y * h))); g.stroke();
    g.strokeStyle = luz; g.shadowColor = luz; g.shadowBlur = 10; g.lineWidth = Math.max(2, h * 0.035); g.beginPath(); g.moveTo(w * 0.05, h * 0.82); g.lineTo(w * 0.24, h * 0.82); g.moveTo(w * 0.8, h * 0.26); g.lineTo(w * 0.95, h * 0.26); g.stroke(); g.shadowBlur = 0; return;
  }
  const img = estampa && cols.length > 1 ? estampa(def)?.image : null;
  if (img) { const s = Math.min(w * 0.9, 260); for (let y = h - s; y < h; y += s) for (let x = 0; x < w; x += s) g.drawImage(img, x, y, s, s); }
  else cols.slice(1).forEach((c, i) => { g.fillStyle = hex(c); g.beginPath(); g.moveTo(w * (0.45 + i * 0.28), 0); g.lineTo(w, 0); g.lineTo(w, h); g.lineTo(w * (0.2 + i * 0.28), h); g.fill(); });
}
const EFEITO = { brasas: 'Solta brasas.', faiscas: 'Solta faíscas.', petalas: 'Deixa cair pétalas.', vagalumes: 'Vaga-lumes acompanham.', pixels: 'Solta pixels.', estrelas: 'Estrelas em volta.' };
// Folha de decalques: agrupa por classe (raridade), da lendária à comum, com filtro de "só as minhas". No máximo quatro por fileira, fileiras sempre cheias
const familia = x => (x.kit ? 3 : x.casa ? 2 : x.anime ? 1 : 0);
function decals(list, sel, can) {
  const gente = list === SKINS, todas = list.map((x, i) => [x, i]).filter(([x]) => !x.col), minhas = todas.filter(([, i]) => can(i)), base = soMeus ? minhas : todas, classes = Object.keys(RARITY).reverse();
  const barra = `<div class="filtro" role="group" aria-label="Filtrar">${[[0, 'Todas', todas.length], [1, 'Adquiridas', minhas.length]].map(([v, n, q]) => `<button data-meus="${v}" class="${+soMeus === v ? 'on' : ''}" aria-pressed="${+soMeus === v}">${n} <b>${q}</b></button>`).join('')}<i></i>${['', ...classes].map(r => `<button data-classe="${r}" class="${r ? 'r-' + r : ''} ${classeSel === r ? 'on' : ''}" aria-pressed="${classeSel === r}">${r ? RARITY[r] : 'Todas as classes'}</button>`).join('')}</div>`;
  const grupos = classes.filter(r => !classeSel || r === classeSel).map(r => {
    const g = base.filter(([x]) => x.rar === r).sort((a, b) => can(b[1]) - can(a[1]) || familia(b[0]) - familia(a[0]) || a[0].unlock - b[0].unlock); if (!g.length) return '';
    const T = todas.filter(([x]) => x.rar === r), rows = Math.ceil(g.length / 4);
    return `<h3 class="classe r-${r}">${RARITY[r]} <small>${T.filter(([, i]) => can(i)).length} de ${T.length}</small></h3>` + g.map(([x, i], j) => {
      const row = Math.floor(j * rows / g.length), n = g.filter((_, q) => Math.floor(q * rows / g.length) === row).length;
      return `<button data-i="${i}" style="--n:${12 / n}" class="r-${r} ${i === sel ? 'on' : ''} ${can(i) ? '' : 'lock'}" aria-pressed="${i === sel}"><canvas width="${gente ? 250 : Math.round(640 / n)}" height="${gente ? 192 : r === 'comum' ? 60 : 84}"></canvas><b>${esc(x.name)}${x.fx ? icon('brilho', 'fx') : ''}</b>${can(i) ? x.kit ? '<span class="modelo">Modelo 3D</span>' : '' : need(x)}</button>`;
    }).join('');
  }).join('');
  return `${barra}<div class="decals${gente ? ' gente' : ''}">${grupos || `<p class="note" style="grid-column:1/-1">Você ainda não tem nenhuma ${classeSel ? RARITY[classeSel].toLowerCase() : 'skin'} aqui. Suba de nível ou tente a Roleta.</p>`}</div>`;
}
function skins(root, at) {
  if (skinTab === 'colecao') return colecoes(root, at);
  const { lo } = at;
  const K = skinTab === 'knife', G1 = skinTab === 'camo', gun = WEAPONS[lo.p], faca = KNIVES[lo.f];
  const list = skinTab === 'skin' ? SKINS : CAMOS, sel = K ? lo.fm : G1 ? lo.cm : lo.sk, it = list[sel], owner = K ? 'faca' : gun.id;
  const can = i => (skinTab === 'skin' ? unlocked(list[i]) : camoUnlocked(i, owner)), temFaca = !K || unlocked(faca);
  const byM = skinTab === 'skin' ? 0 : MASTERY.findIndex(m => m.camo === it.id) + 1, onde = K ? 'faca' : `${esc(short(gun))}`;
  const preso = (item, extra = '') => `<span class="lockTag">${icon('cadeado')}${K ? `${esc(item.name)} libera` : 'Libera'} ${item.royale ? 'na Roleta Royale' : `no nível ${item.unlock}`}</span> ${extra}Você está só provando.`;
  const uso = K ? 'Na sua mão. Muda a aparência, não o dano.' : G1 ? `Em uso na ${onde}. Cada arma guarda a sua pintura.` : 'Em uso.';
  root.innerHTML = `
    ${abasSkins()}
    ${K ? `<div class="rack facas">${KNIVES.map((x, i) => `<button data-f="${i}" class="${i === lo.f ? 'on' : ''} ${unlocked(x) ? '' : 'lock'}" aria-pressed="${i === lo.f}">${gunSvg(knifeId(i))}<span>${esc(x.name)}</span>${unlocked(x) ? '' : need(x)}</button>`).join('')}</div>` : ''}
    <div class="gunInfo"><h2>${K ? `${esc(faca.name)} <small>${esc(colecaoDe(it)?.name || it.name)}</small>` : esc(colecaoDe(it)?.name || it.name)}</h2><p><span class="rar r-${it.rar}">${RARITY[it.rar]}</span> ${it.fx ? `${EFEITO[it.fx]} ` : ''}${!temFaca ? preso(faca) : can(sel) ? uso : preso(it, byM ? `Ou com maestria ${byM} da ${onde}. ` : '')}</p></div>
    ${decals(list, sel, can)}
    ${skinTab === 'skin' ? `<h3>Sua cor quando não há times</h3><div class="colors">${PLAYER_COLORS.map((c, i) => `<button data-c="${i}" class="${i === S.color ? 'on' : ''}" style="--c:${hex(c)}" aria-label="Cor ${i + 1}" aria-pressed="${i === S.color}"></button>`).join('')}</div>` : ''}`;
  each(root, '[data-f]', b => { b.onclick = () => {
    const i = +b.dataset.f;
    trial = {};
    if (unlocked(KNIVES[i])) { S.knife = i; changed(); } else { trial.f = i; uiSfx('tick'); render(); }
  }; });
  each(root, '[data-meus]', b => { b.onclick = () => { soMeus = b.dataset.meus === '1'; S.soMeus = soMeus; saveSettings(); uiSfx('tick'); render(); }; });
  each(root, '[data-classe]', b => { b.onclick = () => { classeSel = b.dataset.classe; uiSfx('tick'); render(); }; });
  each(root, '.decals button', b => {
    const i = +b.dataset.i;
    if (list === SKINS) cartao(b.querySelector('canvas'), i); else paintSwatch(b.querySelector('canvas'), list[i]);
    b.onclick = () => {
      const f = trial.f;
      trial = {};
      if (!can(i) || !temFaca) { trial[K ? 'fm' : G1 ? 'cm' : 'sk'] = i; if (f !== undefined) trial.f = f; uiSfx('tick'); render(); return; }
      if (K) S.camos['faca:' + faca.id] = i; else if (G1) S.camos[gun.id] = i; else S.skin = i;
      changed();
    };
  });
  ligaAbasSkins(root);
  each(root, '.colors button', b => { b.onclick = () => { S.color = +b.dataset.c; changed(); }; });
}
const abasSkins = () => `<div class="slots">${[['skin', 'Uniforme'], ['camo', 'Pintura da arma'], ['knife', 'Faca'], ['colecao', 'Coleções']].map(([k, n]) => `<button data-k="${k}" class="${k === skinTab ? 'on' : ''}" aria-pressed="${k === skinTab}">${n}</button>`).join('')}</div>`;
const ligaAbasSkins = root => each(root, '.slots button[data-k]', b => { b.onclick = () => { skinTab = b.dataset.k; trial = {}; uiSfx('tick'); render(); }; });
// ---------- Coleções: vitrine de linha premium. Escolhe a coleção, o nível (cada um acende uma camada) e a variante de cor.
function colecoes(root, { lo }) {
  const col = COLECOES.find(c => c.id === colSel) || COLECOES[0], F = colAlvo === 'faca', gun = WEAPONS[lo.p], faca = KNIVES[lo.f];
  const real = currentLoadout(), atual = CAMOS[F ? real.fm : real.cm], mostrando = CAMOS[F ? trial.fm ?? lo.fm : trial.cm ?? lo.cm];
  const vendo = mostrando?.col === col.id ? mostrando : CAMOS[indiceColecao(col.id)];
  const tem = temColecao(col.id), P = progressoColecao(col.id), nv = tem ? P.nivel : 0, completa = nv >= NIVEIS_COLECAO.length;
  const dono = F ? 'faca' : gun.id, pode = i => camoUnlocked(i, dono);
  const equipado = (vi, n) => atual?.col === col.id && atual.vari === vi && atual.nivel === n;
  root.innerHTML = `${abasSkins()}
    <div class="linhas">${COLECOES.map(c => { const t = temColecao(c.id), n = t ? nivelColecao(c.id) : 0; return `<button data-col="${c.id}" class="r-${c.rar} ${c.id === col.id ? 'on' : ''} ${t ? '' : 'lock'}" aria-pressed="${c.id === col.id}"><canvas width="220" height="96"></canvas><b>${esc(c.name)}</b><span class="nv">${t ? `${Array.from({ length: 4 }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}` : need(c)}</span></button>`; }).join('')}</div>
    <div class="colHead">
      <h2>${esc(col.name)}</h2><span class="rar r-${col.rar}">${RARITY[col.rar]}</span>
      <p>${esc(col.tema)}</p>
      <div class="alvo" role="group" aria-label="Aplicar em">${[['arma', esc(short(gun))], ['faca', esc(faca.name)]].map(([k, n]) => `<button data-alvo="${k}" class="${k === colAlvo ? 'on' : ''}" aria-pressed="${k === colAlvo}">${n}</button>`).join('')}</div>
    </div>
    <ol class="niveis">${NIVEIS_COLECAO.map((n, i) => {
      const L = i + 1, idx = indiceColecao(col.id, vendo.vari, L), ok = pode(idx), eq = equipado(vendo.vari, L), olha = vendo.nivel === L;
      return `<li><button data-nivel="${L}" class="${ok ? 'ok' : 'lock'} ${eq ? 'eq' : ''} ${olha ? 'on' : ''}" aria-pressed="${olha}"><b>${L}</b><strong>${n.nome}</strong><span>${n.desc}</span><em>${eq ? 'Equipado' : ok ? 'Liberado' : !tem ? 'Coleção bloqueada' : `${n.abates} abates`}</em></button></li>`;
    }).join('')}</ol>
    ${tem && !completa ? `<div class="prog"><span>Faltam ${P.prox.abates - P.abates} abates com esta coleção equipada para o nível ${nv + 1}</span>${bar(P.k)}</div>` : ''}
    <h3>Variantes ${completa ? '' : `<small>${icon('cadeado')} liberam no nível 4</small>`}</h3>
    <div class="vars">${col.vars.map((v, vi) => { const idx = indiceColecao(col.id, vi, vendo.nivel), ok = pode(idx); return `<button data-var="${vi}" class="${vi === vendo.vari ? 'on' : ''} ${ok ? '' : 'lock'}" aria-pressed="${vi === vendo.vari}" style="--a:${hex(v.cols[0])};--b:${hex(v.cols[1])};--c:${hex(v.cols[2])}"><i></i>${esc(v.nome)}</button>`; }).join('')}</div>
    ${!tem ? `<p class="lockTag">${icon('cadeado')}${col.royale ? 'Sai na Roleta Royale.' : `Libera no nível ${col.unlock}.`} Você está só provando.</p>` : !pode(indiceColecao(col.id, vendo.vari, vendo.nivel)) ? `<p class="lockTag">${icon('cadeado')}Você está só provando este nível.</p>` : ''}`;
  each(root, '.linhas button', b => {
    const c = COLECOES.find(x => x.id === b.dataset.col); paintSwatch(b.querySelector('canvas'), CAMOS[indiceColecao(c.id, 0, Math.max(1, temColecao(c.id) ? nivelColecao(c.id) : 1))]);
    b.onclick = () => { colSel = c.id; trial = {}; const n = temColecao(c.id) ? nivelColecao(c.id) : 1; prova(indiceColecao(c.id, 0, n)); };
  });
  const prova = idx => {   // liberado: equipa; bloqueado: só prova na vitrine
    trial = {};
    if (pode(idx)) { if (F) S.camos['faca:' + faca.id] = idx; else S.camos[gun.id] = idx; changed(); return; }
    trial[F ? 'fm' : 'cm'] = idx; uiSfx('tick'); render();
  };
  each(root, '[data-alvo]', b => { b.onclick = () => { colAlvo = b.dataset.alvo; trial = {}; uiSfx('tick'); render(); }; });
  each(root, '[data-nivel]', b => { b.onclick = () => prova(indiceColecao(col.id, vendo.vari, +b.dataset.nivel)); });
  each(root, '[data-var]', b => { b.onclick = () => prova(indiceColecao(col.id, +b.dataset.var, vendo.nivel)); });
  ligaAbasSkins(root);
}
// Equipa na hora o que acabou de ser liberado (tela de fim). Devolve falso se o item não é de vestir.
export function equipar({ kind, item, gun }) {
  if (kind === 'Uniforme') S.skin = SKINS.indexOf(item);
  else if (kind === 'Faca') S.knife = KNIVES.indexOf(item);
  else if (kind === 'Pintura') { if (gun === 'faca') S.camos['faca:' + KNIVES[facaAtual()].id] = CAMOS.indexOf(item); else S.camos[gun || WEAPONS[currentLoadout().p].id] = CAMOS.indexOf(item); }
  else if (kind === 'Arma') { const i = WEAPONS.indexOf(item); cls()[PRIMARIES.includes(i) ? 'p' : 's'] = i; }
  else return false;
  saveSettings(); sendLoadout();
  return true;
}
// Troca de classe sem abrir o menu (teclas 1 a 5 enquanto espera renascer)
export function usarClasse(i) { if (S.classes[i]) { S.classIdx = i; saveSettings(); sendLoadout(); uiSfx('tick'); } }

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

// ---------- Passe da Temporada e contratos da semana
const premio = r => r.tipo === 'Cartão' ? `<span class="pr cartao r-${r.rar}"><img src="${cartaoURL(r.i)}" alt=""><small>${esc(r.nome)}</small></span>`
  : r.tipo === 'Spray' ? `<span class="pr spray"><img src="${sprayURL(r.i)}" alt=""><small>${esc(r.nome)}</small></span>`
  : r.tipo === 'Título' ? `<span class="pr titulo"><em>${esc(r.nome)}</em><small>Título</small></span>`
  : r.tipo === 'Coleção' ? `<span class="pr colecao"><i></i><small>Coleção ${esc(r.nome)}</small></span>`
  : `<span class="pr fichas"><i class="f">${r.fichas}</i><small>fichas</small></span>`;
function passe(root) {
  const { n, k } = progressoPasse(), cs = contratos();
  root.innerHTML = `<div class="passeTopo"><b class="nv">${n}<small>/${NIVEIS_PASSE}</small></b><div><h2>Passe da Temporada</h2>
      <p>${n >= NIVEIS_PASSE ? 'Passe completo. Você é lenda.' : `Faltam ${XP_NIVEL - PROG.passe.xp % XP_NIVEL} XP para o nível ${n + 1}. Todo XP de partida conta.`}</p>${bar(k)}</div></div>
    <ol class="trilha">${RECOMPENSAS.slice(1).map((rs, i) => `<li class="${i + 1 <= n ? 'ok' : ''}${i + 1 === n + 1 ? ' prox' : ''}${(i + 1) % 10 === 0 ? ' marco' : ''}"><b>${i + 1}</b>${rs.map(premio).join('')}${i + 1 <= n ? icon('certo') : ''}</li>`).join('')}</ol>
    <h2>Contratos da semana</h2>
    <ul class="daily big">${cs.map(c => `<li class="${c.done ? 'done' : ''}"><span>${esc(c.name)}</span><b>${c.done ? icon('certo') : `${c.got}<small>/${c.n}</small>`}</b>${bar(c.got / c.n)}<em>+${PREMIO_CONTRATO.xp} XP</em></li>`).join('')}</ul>
    <p class="note">Cada contrato dá ${PREMIO_CONTRATO.xp} XP e ${PREMIO_CONTRATO.fichas} fichas. Trocam toda segunda-feira.</p>`;
  const t = root.querySelector('.trilha'), p = t.querySelector('.prox') || t.lastElementChild;
  t.scrollLeft = Math.max(0, p.offsetLeft - t.clientWidth / 2 + p.offsetWidth / 2);
  t.addEventListener('wheel', e => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { t.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
}

// ---------- Perfil: cartão, título, spray, gesto e os números
const GESTOS = [['acena', 'Acenar'], ['continencia', 'Continência'], ['aponta', 'Apontar'], ['danca', 'Dançar'], ['vence', 'Comemorar']];
let perfTab = 'cartao';
const tranca = item => (liberadoPasse(item) ? '' : `<span class="need">${icon('cadeado')}Passe ${item.passe}</span>`);
function perfil(root) {
  const lo = currentLoadout(), nv = levelInfo().lvl, abas = [['cartao', 'Cartão'], ['titulo', 'Título'], ['spray', 'Spray'], ['gesto', 'Gesto'], ['numeros', 'Números']];
  const corpo = {
    cartao: () => `<div class="gradeCartoes">${CARTOES.map((c, i) => `<button data-cd="${i}" class="${i === lo.cd ? 'on' : ''} ${liberadoPasse(c) ? '' : 'off'} r-${c.rar}" aria-pressed="${i === lo.cd}"><img src="${cartaoURL(i)}" alt=""><span>${esc(c.name)}</span>${tranca(c)}</button>`).join('')}</div>`,
    titulo: () => `<div class="gradeTitulos">${TITULOS.map((t, i) => `<button data-tt="${i}" class="${i === lo.tt ? 'on' : ''} ${liberadoPasse(t) ? '' : 'off'}" aria-pressed="${i === lo.tt}">${esc(t.name)}${tranca(t)}</button>`).join('')}</div>`,
    spray: () => `<div class="gradeSprays">${SPRAYS.map((s, i) => `<button data-sp="${i}" class="${i === lo.sp ? 'on' : ''} ${liberadoPasse(s) ? '' : 'off'}" aria-pressed="${i === lo.sp}"><img src="${sprayURL(i)}" alt=""><span>${esc(s.name)}</span>${tranca(s)}</button>`).join('')}</div>
      <p class="note">Em jogo, aperte <kbd>${keyName(S.keys.spray || 'KeyX')}</kbd> olhando para uma parede ou para o chão. Um spray a cada 4 segundos.</p>`,
    gesto: () => `<div class="gradeTitulos">${GESTOS.map(([id, n]) => `<button data-gesto="${id}" class="${(S.gesto || 'vence') === id ? 'on' : ''}" aria-pressed="${(S.gesto || 'vence') === id}">${n}</button>`).join('')}</div>
      <p class="note">O gesto escolhido toca aqui na vitrine e no pódio quando você fica entre os três melhores.</p>`,
    numeros: () => {
      const armas = WEAPONS.filter(W => PROG.w[W.id]).sort((a, b) => PROG.w[b.id] - PROG.w[a.id]).slice(0, 8), kd = PROG.deaths ? (PROG.kills / PROG.deaths).toFixed(2) : PROG.kills;
      return `<dl class="nums"><div><dd>${kd}</dd><dt>abates por morte</dt></div><div><dd>${PROG.melhorSeq | 0}</dd><dt>melhor sequência</dt></div><div><dd>${PROG.kills ? Math.round(PROG.headshots / PROG.kills * 100) : 0}%</dd><dt>na cabeça</dt></div><div><dd>${PROG.wins}<small>/${PROG.matches}</small></dd><dt>vitórias</dt></div></dl>
        ${armas.length ? `<h3>Por arma</h3><table class="porArma"><tr><th>Arma</th><th>Abates</th><th>Na cabeça</th></tr>${armas.map(W => `<tr><td>${gunSvg(W.id)}${esc(short(W))}</td><td>${PROG.w[W.id]}</td><td>${Math.round((PROG.wh?.[W.id] || 0) / PROG.w[W.id] * 100)}%</td></tr>`).join('')}</table>` : ''}
        <h3>Últimas partidas</h3>${PROG.hist?.length ? `<ol class="hist">${PROG.hist.map(h => `<li class="${h.v ? 'v' : 'd'}"><b>${h.v ? 'Vitória' : 'Derrota'}</b><span>${esc(h.modo)}, ${esc(h.mapa)}</span><em>${h.k}/${h.d}</em><small>+${h.xp} XP</small></li>`).join('')}</ol>` : '<p class="note">Jogue uma partida para começar o histórico.</p>'}`;
    },
  };
  root.innerHTML = `<div class="perfilTopo">${faixa(S.name || 'Soldado', lo.cd, lo.tt, `<em>Nível ${nv}</em>`)}</div>
    <div class="slots">${abas.map(([k, n]) => `<button data-pf="${k}" class="${k === perfTab ? 'on' : ''}" aria-pressed="${k === perfTab}">${n}</button>`).join('')}</div>${corpo[perfTab]()}`;
  each(root, '[data-pf]', b => { b.onclick = () => { perfTab = b.dataset.pf; uiSfx('tick'); render(); }; });
  const escolhe = (sel, chave, lista) => each(root, sel, b => { b.onclick = () => { const i = +b.dataset[Object.keys(b.dataset)[0]]; if (!liberadoPasse(lista[i])) { uiSfx('nega'); return; } S[chave] = i; saveSettings(); sendLoadout(); uiSfx('escolhe'); render(); }; });
  escolhe('[data-cd]', 'cartao', CARTOES); escolhe('[data-tt]', 'titulo', TITULOS); escolhe('[data-sp]', 'spray', SPRAYS);
  each(root, '[data-gesto]', b => { b.onclick = () => { S.gesto = b.dataset.gesto; saveSettings(); gesto(S.gesto); uiSfx('escolhe'); render(); }; });
}

// ---------- Ajustes
const slider = (id, label, min, max, step, show = v => v.toFixed(step < 1 ? 2 : 0)) => `<label class="sl" for="${id}"><span>${label}</span><output id="${id}V">${show(+S[id])}</output><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${S[id]}"></label>`;
const pct = v => `${Math.round(v * 100)}%`;
const check = (id, label) => `<label class="chk"><input type="checkbox" id="${id}" ${S[id] ? 'checked' : ''}><span>${label}</span></label>`;
const fader = (id, label) => `<label class="fader" for="${id}"><output id="${id}V">${pct(S[id])}</output><input type="range" id="${id}" min="0" max="1" step="0.05" value="${S[id]}"><span>${label}</span></label>`;
const QUALITY = { baixo: 'Sem sombras e com menos nitidez', medio: 'Para notebook com vídeo integrado', alto: 'Sombras e luz melhores', ultra: 'Para placa de vídeo dedicada' };
const KEY_GROUPS = [['Movimento', ['pular', 'correr', 'agachar', 'deitar', 'inclinarE', 'inclinarD']], ['Combate', ['recarregar', 'granada', 'coronhada', 'inspecionar', 'radar', 'morteiro', 'drone']], ['Partida', ['placar', 'chat', 'chatEquipe', 'spray', 'atalhos']]];
const cap = k => `<button data-k="${k}" aria-label="${KEY_LABELS[k]}: ${keyName(S.keys[k])}">${keyName(S.keys[k])}</button>`;
const CFG = {
  reticula: ['Mira', () => { const m = mira(), sl = (k, n, a, b) => `<label class="sl"><span>${n}</span><output id="mr-${k}V">${m[k]}</output><input type="range" data-mira="${k}" min="${a}" max="${b}" step="1" value="${m[k]}"></label>`,
    ck = (k, n) => `<label class="chk"><input type="checkbox" data-mira="${k}" ${m[k] ? 'checked' : ''}><span>${n}</span></label>`;
    return `<div class="miraEd"><div class="miraPrev"><div class="fundo f1"><div class="cruz"><i class="t"></i><i class="b"></i><i class="l"></i><i class="r"></i><i class="c"></i></div></div><div class="fundo f2"><div class="cruz"><i class="t"></i><i class="b"></i><i class="l"></i><i class="r"></i><i class="c"></i></div></div></div>
    <div><div class="cores">${CORES_MIRA.map(c => `<button data-cor="${c}" class="${c === m.cor ? 'on' : ''}" style="--k:${c}" aria-label="Cor ${c}" aria-pressed="${c === m.cor}"></button>`).join('')}<label class="livre" title="Outra cor"><input type="color" data-mira="cor" value="${m.cor}"></label></div>
    <div class="cfg">${sl('tam', 'Tamanho das linhas', 2, 20)}${sl('esp', 'Espessura', 1, 6)}${sl('gap', 'Abertura do centro', 0, 20)}</div>
    <div class="checks">${ck('ponto', 'Ponto no centro')}${ck('linhas', 'Linhas')}${ck('contorno', 'Contorno escuro')}</div>
    <p class="note"><button id="miraPadrao" class="btn mini">Voltar ao padrão</button></p></div></div>`; }],
  mira: ['Mouse', () => `<div class="hero">${slider('sens', 'Sensibilidade do mouse', 0.1, 4, 0.05)}</div>
    <div class="cfg">${slider('adsSens', 'Sensibilidade mirando', 0.2, 2, 0.05)}${slider('fov', 'Campo de visão', 70, 110, 1)}${slider('tremor', 'Tremor da câmera', 0, 1, 0.05, pct)}</div>
    <div class="checks">${check('dmgNumbers', 'Mostrar números de dano')}${check('invertY', 'Inverter mouse na vertical')}</div>`],
  imagem: ['Imagem', () => `<div class="quality">${Object.entries(PRESETS).map(([k, p], i) => `<button data-p="${k}" class="${k === S.preset ? 'on' : ''}" aria-pressed="${k === S.preset}"><i style="--q:${i + 1}"></i><b>${p.label}</b><span>${QUALITY[k]}</span></button>`).join('')}</div>
    <p class="note">Trocar a qualidade recarrega a página.</p>
    <h3 class="filtroT">Filtro de imagem</h3><div class="filtros">${Object.entries(FILTROS).map(([k, x]) => `<button data-filtro="${k}" class="${k === (S.filtro || 'nenhum') ? 'on' : ''}" aria-pressed="${k === (S.filtro || 'nenhum')}"><i class="f-${k}"></i><b>${x.nome}</b></button>`).join('')}</div>
    <h3 class="filtroT">Efeitos</h3><div class="checks fx">${Object.entries(EFEITOS).map(([k, [n, d]]) => `<label class="chk" title="${d}"><input type="checkbox" data-fx="${k}" ${efeitos()[k] ? 'checked' : ''}><span>${n}</span></label>`).join('')}</div>
    <div class="checks">${check('resAuto', 'Resolução automática para manter o jogo rápido')}${check('showFps', 'Mostrar FPS (F3)')}${check('atalhos', 'Mostrar atalhos durante a partida')}</div>`],
  som: ['Som', () => `<div class="mixer">${fader('volMaster', 'Geral')}${fader('volFx', 'Efeitos')}${fader('volUi', 'Interface')}${fader('volAmb', 'Ambiente')}</div>
    <div class="checks">${check('narrador', 'Narrador (Primeiro sangue! Abate duplo!)')}${check('camLenta', 'Câmera lenta no abate final')}</div>`],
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
  $('name').onchange = () => trocaNome(S.name);
  each(root, 'input[type=range]', el => { el.oninput = () => {
    S[el.id] = +el.value; $(el.id + 'V').textContent = (shows[el.id] || (v => v.toFixed(+el.step < 1 ? 2 : 0)))(+el.value);
    setVolumes(); emit('settings'); saveSettings();
  }; });
  each(root, 'input[type=checkbox]:not([data-fx]):not([data-mira])', el => { el.onchange = () => { S[el.id] = el.checked; saveSettings(); }; });
  each(root, '[data-filtro]', b => { b.onclick = () => { S.filtro = b.dataset.filtro; saveSettings(); trocaFiltro(S.filtro); uiSfx('escolhe'); render(); }; });
  each(root, '[data-fx]', el => { el.onchange = () => { S.fx = { ...S.fx, [el.dataset.fx]: el.checked }; saveSettings(); uiSfx('tick'); }; });
  each(root, '[data-p]', b => { b.onclick = () => { if (b.dataset.p === S.preset) return; S.preset = b.dataset.p; S.fx = null; saveSettings(); location.reload(); }; });
  if (cfgTab === 'reticula') {
    const atualiza = () => { for (const c of root.querySelectorAll('.miraPrev .cruz')) { aplicaMira(c); c.style.setProperty('--gap', mira().gap + 'px'); } emit('settings'); saveSettings(); };
    const poe = (k, v) => { S.mira = { ...mira(), [k]: v }; atualiza(); };
    each(root, 'input[data-mira]', el => { el.oninput = () => { const k = el.dataset.mira; poe(k, el.type === 'checkbox' ? el.checked : el.type === 'color' ? el.value : +el.value); const o = $(`mr-${k}V`); if (o) o.textContent = el.value; }; });
    each(root, '[data-cor]', b => { b.onclick = () => { poe('cor', b.dataset.cor); uiSfx('tick'); render(); }; });
    $('miraPadrao').onclick = () => { S.mira = null; atualiza(); render(); };
    atualiza();
  }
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

// ---------- Convite: código da sala para os amigos + entrar na sala de outro PC pelo código
// Pela internet: só quem abriu o jogo neste PC liga o túnel (server.js, apiInternet); os amigos só abrem o link
const dono = /^(localhost|127\.0\.0\.1)$/.test(location.hostname), visita = ehPonte(location.hostname);
let netz = { estado: 'desligado', url: '', erro: '', pct: 0 }, vigia = 0;
async function internet(v) {
  clearTimeout(vigia);
  try { netz = await (await fetch('/api/internet' + (v === undefined ? '' : `?v=${v}`), v === undefined ? { cache: 'no-store' } : { method: 'POST', headers: { 'x-arena': '1' } })).json(); } catch { netz = { estado: 'erro', url: '', erro: 'O jogo não respondeu.' }; }
  if (netz.estado === 'ligado') atendePonte(() => S.name || 'Soldado', () => netz.estado === 'ligado');
  if (menuOpen()) renderRooms();
  vigia = setTimeout(internet, netz.estado === 'baixando' || netz.estado === 'abrindo' ? 1000 : 15000);
}
// convite direto (direto.js): dir.passo = '' | 'gerando' | 'convite' | 'resposta' | 'ligando'
const dir = { passo: '', codigo: '' };
async function chamaDireto() { dir.passo = 'gerando'; erroSala = ''; renderRooms(); try { dir.codigo = await criaConvite(S.name || 'Soldado'); dir.passo = 'convite'; } catch { dir.passo = ''; erroSala = 'Este navegador não abriu a conexão direta.'; } renderRooms(); }
async function usaDireto(c) {
  erroSala = '';
  if (c.tipo === 'R') { dir.passo = 'ligando'; renderRooms(); erroSala = await recebeResposta(c); dir.passo = erroSala ? 'convite' : ''; }
  else { dir.passo = 'gerando'; renderRooms(); try { dir.codigo = await aceitaConvite(c, S.name || 'Soldado'); dir.passo = 'resposta'; } catch (e) { dir.passo = ''; erroSala = /versão/.test(e.message) ? e.message : 'Convite inválido. Copie o código inteiro.'; } }
  uiSfx(erroSala ? 'nega' : 'confirma'); renderRooms();
}
aoMudar(() => { if (ligadoDireto()) { dir.passo = ''; minha = null; uiSfx('confirma'); } if (menuOpen()) renderRooms(); });
function netHtml() {
  const amigos = amigosDiretos(), conv = { convite: ['Mande este convite para o amigo', 'Ele cola no jogo dele e devolve uma resposta. Cole a resposta no campo acima. Um convite por amigo.'], resposta: ['Mande esta resposta de volta', 'Quando o amigo colar no jogo dele, vocês se conectam. Não feche esta janela.'] }[dir.passo];
  const lista = amigos.length ? `<div class="net on"><p><i></i>Ligado direto com ${esc(amigos.join(', '))}</p><small>Deixe esta janela aberta: é ela que segura a conexão.</small></div>` : '';
  const passo = conv ? `<div class="net on"><p><i></i>${conv[0]}</p><textarea readonly rows="2" aria-label="Código para mandar">${esc(dir.codigo)}</textarea><div><button class="copiaDir">Copiar código</button><button class="fechaDir">Cancelar</button></div><small>${conv[1]}</small></div>` : dir.passo ? `<div class="net"><p>${dir.passo === 'ligando' ? 'Ligando os dois PCs...' : 'Preparando a conexão...'}</p></div>` : '';
  if (salaRemota()) return passo;
  if (!dono) return lista + passo + (visita && !paused ? `<div class="net"><button class="copiaLink">Copiar o link da sala</button></div>` : '');
  const e = netz.estado, tun = e === 'ligado' ? `<div class="net on"><p><i></i>Sala aberta na internet</p><b>${esc(netz.url.replace('https://', '').split('.')[0])}</b><div><button class="copiaLink">Copiar link</button><button class="desliga">Fechar</button></div><small>Mande o link: o amigo abre no Chrome ou Edge e joga, sem instalar nada.${netz.via === 'pinggy' ? ' Na primeira vez aparece uma tela de aviso do Pinggy; ele clica em "Enter site". O link dura 60 minutos.' : ''} Deixe esta página aberta.</small></div>`
    : e === 'baixando' || e === 'abrindo' ? `<div class="net"><p>${e === 'baixando' ? `Criando o link: ${netz.pct | 0}%` : 'Criando o link...'}</p><div class="bar"><i style="transform:scaleX(${e === 'baixando' ? (netz.pct | 0) / 100 : 1})"></i></div></div>` : '';
  const botoes = dir.passo || paused && tun ? '' : `<div class="net">${tun ? '' : `<button class="liga" title="Usa os serviços grátis Pinggy e Cloudflare. Na primeira vez baixa o cloudflared, da Cloudflare (uns 55 MB)">${icon('sala')} Jogar pela internet</button>`}<button class="direto">${amigos.length ? 'Chamar outro com código' : 'Convite por código, se o link falhar'}</button>${e === 'erro' ? `<p class="erro" role="alert">${esc(netz.erro)}</p>` : ''}</div>`;
  return lista + passo + tun + botoes;
}
// nome: troca no lobby ou nos ajustes e vale na hora para a sala toda, até no meio da partida
let editaNome = false;
function trocaNome(n) {
  const limpo = String(n).replace(/[^\p{L}\p{N} _\-.!?,:()]/gu, '').trim().slice(0, 16); if (limpo) S.name = limpo; else if (!S.name) S.name = 'Soldado';   // mesma limpeza do servidor
  editaNome = false; saveSettings(); send({ t: 'nome', m: S.name }); if (menuOpen()) render();
}
let rooms = [], roomsOpen = false, minha = null, erroSala = '', entrando = false, salaAberta = false;
function abreSala(v) { salaAberta = v; if (!v) { erroSala = ''; roomsOpen = false; } uiSfx(v ? 'abre' : 'tick'); document.activeElement?.blur?.(); renderRooms(); $('rooms').querySelector(v ? '.entra input, .copia' : '.abre')?.focus({ preventScroll: true }); }
const mostra = c => mostraCodigo(c || '');
function renderRooms() {
  { const a = document.activeElement; if (editaNome && a?.closest?.('#rooms .meuNome')) return; if (a?.closest?.('#rooms .entra') && a.value && !entrando && !dir.passo && !erroSala) return; }   // não apaga o que a pessoa está digitando
  const n = rooms.length, cod = minha?.codigos?.[0]?.codigo, remota = salaRemota();
  const l = G.lobby.length || 1, cheio = netz.estado === 'baixando' || netz.estado === 'abrindo';
  $('rooms').innerHTML = `<section class="esq"><h2>Esquadrão <small>${l > 1 ? `${l} no lobby` : ligadoDireto() || amigosDiretos().length ? 'Ligado com amigos' : 'Só você por enquanto'}</small></h2>
      ${lobbyHtml()}
      ${remota ? `<button class="abre volta">Voltar para a minha sala</button>` : `<button class="abre ${salaAberta ? 'on' : ''}" aria-expanded="${salaAberta}">${icon('mais')} ${cheio ? 'Abrindo a sala na internet...' : dir.passo ? 'Continuar o convite' : paused ? 'Código da sala' : 'Convidar ou entrar em uma sala'}</button>`}
    </section>
    <div class="convite ${salaAberta || remota && erroSala ? '' : 'hide'}"><button class="fechaSala" aria-label="Fechar">${icon('fecha')}</button>
      <p class="rot">${remota ? 'Você vai jogar na' : 'Código da sua sala'}</p>
      ${remota ? `<b class="nomeSala">${esc(minha?.nome || (ligadoDireto() ? `Sala de ${nomeDireto()}` : servidor()))}</b>` : ''}
      <div class="cod"><b class="${cod && cod.length > 5 ? 'longo' : ''}">${cod ? esc(mostra(cod)) : visita || remota ? 'Pela internet' : '----'}</b>${cod ? `<button class="copia" title="Copiar o código">Copiar</button>` : ''}</div>
      ${paused || remota ? '' : `<form class="entra"><input name="c" maxlength="7000" placeholder="Código, link ou convite do amigo" autocomplete="off" spellcheck="false" aria-label="Código da sala do amigo"><button ${entrando ? 'disabled' : ''}>${entrando ? '...' : 'Entrar'}</button></form>`}
      ${netHtml()}
      ${erroSala ? `<p class="erro" role="alert">${esc(erroSala)}</p>` : ''}
    ${paused ? '' : `
    <button class="outras" aria-expanded="${roomsOpen}">${icon('sala')}${n ? `${n} ${n > 1 ? 'outras salas' : 'outra sala'} na rede` : 'Nenhuma outra sala achada na rede'}</button>`}</div>` +
    (roomsOpen && salaAberta && !paused ? `<div class="list">${n ? rooms.map((r, i) => `<a href="#" data-i="${i}"><b>${esc(r.nome)}</b><span>${esc(r.modo)}, ${esc(r.mapa)}, ${r.jogadores | 0} ${r.jogadores === 1 ? 'jogador' : 'jogadores'} · código ${esc(mostra(r.codigo))}</span></a>`).join('') : `<p>Passe o código acima para quem está na mesma rede (mesmo Wi-Fi ou cabo, sem rede de convidados).</p><details class="ajuda"><summary>Amigo não consegue entrar?</summary><ol><li>No PC que abriu a sala, quando o Windows perguntar sobre o Firewall, marque <b>Redes privadas</b> e clique em Permitir.</li><li>Se já clicou em cancelar: Painel de Controle, Firewall do Windows, Permitir um aplicativo, marque <b>ArenaLAN</b>.</li><li>Deixe a rede do Windows como <b>Privada</b> (Configurações, Rede, Propriedades).</li><li>Teste no navegador do amigo o endereço que aparece na janela preta do servidor.</li></ol></details>`}</div>` : '');
  const R = $('rooms');
  R.querySelector('.outras')?.addEventListener('click', () => { roomsOpen = !roomsOpen; renderRooms(); });
  const copia = b => navigator.clipboard?.writeText(mostra(cod)).then(() => { b.textContent = 'Código copiado'; uiSfx('confirma'); }, () => {});
  R.querySelector('.copia')?.addEventListener('click', e => copia(e.currentTarget));
  const copiaLink = b => navigator.clipboard?.writeText(netz.url || location.origin).then(() => { b.textContent = 'Link copiado'; uiSfx('confirma'); }, () => {});
  for (const b of R.querySelectorAll('.convida')) b.onclick = () => abreSala(true);
  R.querySelector('.fechaSala').onclick = () => abreSala(false);
  const ab = R.querySelector('.abre:not(.volta)'); if (ab) ab.onclick = () => abreSala(!salaAberta);
  R.querySelector('.direto')?.addEventListener('click', () => { uiSfx('escolhe'); chamaDireto(); });
  R.querySelector('.copiaDir')?.addEventListener('click', e => { const b = e.currentTarget; navigator.clipboard?.writeText(dir.codigo).then(() => { b.textContent = 'Copiado'; uiSfx('confirma'); }, () => R.querySelector('.net textarea')?.select()); });
  R.querySelector('.fechaDir')?.addEventListener('click', () => { dir.passo = ''; renderRooms(); });
  R.querySelector('.liga')?.addEventListener('click', () => { uiSfx('escolhe'); internet(1); });
  R.querySelector('.desliga')?.addEventListener('click', () => internet(0));
  R.querySelector('.copiaLink')?.addEventListener('click', e => copiaLink(e.currentTarget));
  R.querySelector('.volta')?.addEventListener('click', () => trocaSala(''));
  for (const b of R.querySelectorAll('[data-time]')) b.onclick = () => { S.time = +b.dataset.time; saveSettings(); uiSfx('escolhe'); if (connected()) send({ t: 'time', v: S.time }); renderRooms(); };
  R.querySelector('.pronto')?.addEventListener('click', () => { const eu = G.lobby.find(r => r[0] === G.lobbyEu); send({ t: 'pronto', v: eu?.[3] ? 0 : 1 }); uiSfx('confirma'); });
  for (const b of R.querySelectorAll('.lapis')) b.onclick = () => { editaNome = true; uiSfx('tick'); renderRooms(); const i = $('rooms').querySelector('.meuNome input'); i?.focus(); i?.select(); };
  const mn = R.querySelector('.meuNome'); if (mn) { mn.onsubmit = e => { e.preventDefault(); document.activeElement?.blur?.(); trocaNome(mn.n.value); uiSfx('confirma'); }; mn.onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape') { mn.n.blur(); editaNome = false; renderRooms(); } }; }
  R.querySelector('.entra')?.addEventListener('submit', e => { e.preventDefault(); entraPorCodigo(e.target.c.value); });
  for (const a of R.querySelectorAll('.list a[data-i]')) a.onclick = e => { e.preventDefault(); const r = rooms[a.dataset.i]; if (r) entraPorCodigo(r.codigo); };
}
// lobby: quem está na sala, time preferido e "pronto" (todos prontos = partida nova)
const NOMES_T = ['Tanto faz', 'Falcões', 'Lobos'];
const COR_T = ['#a3aac6', '#4aa3ff', '#ff4d5a'];
function vaga(nome, eu, team, pronto, cd = 0, tt = 0, sk = 0, jogando = 0, dono = 0) {
  const est = dono ? 'Dono' : jogando && !G.joined ? 'Jogando' : '';
  return `<li class="${pronto ? 'ok' : ''} ${eu ? 'eu' : ''}" style="--c:${COR_T[team | 0] || COR_T[0]};--cartao:url(${cartaoURL(cd | 0)})" title="${esc(nome)}, ${esc(tituloDe(tt | 0))}">${fotoSk(sk)}${est && G.lobby.length > 1 ? `<i class="est ${dono ? 'dono' : ''}">${est}</i>` : ''}<b>${esc(nome)}</b>${pronto ? `<em aria-label="Pronto">${icon('certo')}</em>` : ''}${eu ? `<button class="lapis" title="Mudar o seu nome" aria-label="Mudar o seu nome">${icon('lapis')}</button>` : ''}</li>`;
}
function lobbyHtml() {
  const l = G.lobby, eu = l.find(r => r[0] === G.lobbyEu), times = G.joined ? G.teams && G.mode !== 'inf' : true;
  const lo = currentLoadout();
  const gente = l.length ? l.map(r => vaga(r[1], r[0] === G.lobbyEu, r[4] || r[2], r[3], r[5], r[6], r[7], r[10], r[11])) : [vaga(S.name || 'Soldado', true, S.time | 0, false, lo.cd, lo.tt, lo.sk)];
  const vazias = Math.max(0, 4 - gente.length);
  return `<div class="lobby">
    <ul class="turma ${gente.length > 4 ? 'cheia' : ''}" aria-label="Esquadrão">${gente.join('')}${Array.from({ length: vazias }, () => `<li class="vazia"><button class="convida" aria-label="Convidar um amigo">${icon('mais')}</button></li>`).join('')}</ul>
    ${editaNome ? `<form class="meuNome"><input name="n" maxlength="16" value="${esc(S.name)}" spellcheck="false" autocomplete="off" aria-label="Seu nome"><button>Salvar</button></form>` : ''}
    ${times ? `<div class="times"><span>Time</span>${NOMES_T.map((n, i) => `<button data-time="${i}" class="${(S.time | 0) === i ? 'on' : ''}" aria-pressed="${(S.time | 0) === i}">${n}</button>`).join('')}</div>` : ''}
    ${G.joined && l.length > 1 && !G.lobbyDono ? `<button class="pronto ${eu?.[3] ? 'on' : ''}" title="Com 2 ou mais pessoas e todas prontas, começa uma partida nova">${eu?.[3] ? 'Pronto! Esperando os outros' : 'Estou pronto'}</button>` : ''}
  </div>`;
}
// aviso curto no alto do menu: quem chegou, quem saiu, o dono encerrou
function aviso(t) {
  if (!t) return; const d = document.createElement('p'); d.textContent = t; $('avisos').append(d);
  while ($('avisos').children.length > 3) $('avisos').firstChild.remove(); setTimeout(() => d.remove(), 5000);
}
on('av', m => { aviso(m.m); uiSfx(/entrou/.test(m.m) ? 'confirma' : 'tick'); });
on('sai', m => aviso(m.m)); on('vem', m => aviso(m.m));
// a conexão com o lobby caiu (ou a sala fechou): some a turma até voltar
function lobbyMudou() { document.title = G.lobby.length > 1 && !G.joined ? `(${G.lobby.length}) Arena LAN` : 'Arena LAN'; if (!menuOpen()) return; renderRooms(); botaoJogar(); if (tab === 'jogar' && !escolhendo) { $('match').innerHTML = matchHtml(); ligaSala(); } else if (escolhendo && chefe()) abreEscolha(false); }
on('disconnect', lobbyMudou);
on('disconnect', () => { if (ligadoDireto()) pollMinha(); });
on('lob', m => { const antes = JSON.stringify([G.lobby, G.lobbyEu, G.lobbyDono, G.lobbySala]); Object.assign(G, { lobby: m.l, lobbyEu: m.eu, lobbyDono: m.dono, lobbySala: m.sala, lobbyJogando: m.jogando }); if (JSON.stringify([m.l, m.eu, m.dono, m.sala]) !== antes) lobbyMudou(); });
// voltou da partida: a escolha mostrada no lobby passa a ser a desta página
on('saiu', () => { if (!chefe() && connected()) send({ t: 'sala', ...S.sala }); });
const comPrazo = (url, ms) => { const c = new AbortController(), t = setTimeout(() => c.abort(), ms); return fetch(url, { signal: c.signal, cache: 'no-store' }).finally(() => clearTimeout(t)); };
async function entraPorCodigo(txt) {
  const c = leConvite(txt); if (c) return usaDireto(c);
  const inteiro = (String(txt).toLowerCase().match(/[a-z0-9-]+(?:\.[a-z0-9-]+)+/) || [''])[0], link = String(txt).toLowerCase().match(/^\s*([a-z0-9]+(?:-[a-z0-9]+){2,})\s*$/), pelaNet = ehPonte(inteiro) ? inteiro : link ? `${link[1]}.trycloudflare.com` : '';
  const alvo = pelaNet ? {} : leCodigo(txt);
  if (!alvo) { erroSala = 'Código inválido. Confira as letras e os números.'; uiSfx('nega'); renderRooms(); return; }
  const host = pelaNet || `${alvo.host}:${alvo.porta}`;
  if (pelaNet && netz.url.includes(pelaNet)) { erroSala = 'Esse é o link da sua própria sala.'; renderRooms(); return; }
  if (minha?.codigos?.some(c => c.codigo === leCodigoBruto(txt))) { erroSala = 'Esse é o código da sua própria sala.'; renderRooms(); return; }
  entrando = true; erroSala = ''; renderRooms();
  try {
    const info = await (await comPrazo(`${urlServidor(host)}/api/sala`, pelaNet ? 9000 : 3000)).json();
    if (info.jogo !== 'ArenaLAN') throw 0;
    if (info.v !== PROTO) { erroSala = 'A sala do amigo está com outra versão do jogo. Usem o mesmo ArenaLAN.exe.'; uiSfx('nega'); return; }
    uiSfx('confirma'); trocaSala(host);
  } catch { erroSala = pelaNet ? 'O link não respondeu. O amigo ainda está com o jogo aberto? O link muda toda vez que ele abre.' : 'Sala não encontrada. Vocês estão na mesma rede? O jogo do amigo está aberto?'; uiSfx('nega'); }
  finally { entrando = false; renderRooms(); }
}
// entrou pela ponte: tenta passar para a conexão direta (ping menor). Troca logo no começo ou na próxima vez que for eliminado
let entrouEm = 0, direta = 0;   // direta: 0 não tentou | 1 pedindo | 2 pronta, esperando a hora
let pediu = 0;
function pedeDireta() {   // até 3 vezes: quem piscou na entrada volta com outro número e perde o convite que estava a caminho
  if (direta > 1 || pediu >= 3 || !connected() || ligadoDireto() || !ehPonte(servidor()) || !window.RTCPeerConnection) return;
  direta = 1; pediu++; send({ t: 'dir', c: '' }); setTimeout(pedeDireta, 30000);
}
for (const ev of ['lb', 'w']) on(ev, () => { entrouEm = performance.now(); setTimeout(pedeDireta, 2500); });
on('dir', async m => { const c = leConvite(m.c); if (direta !== 1 || c?.tipo !== 'C') return; try { send({ t: 'dir', c: await aceitaConvite(c, S.name || 'Soldado') }); } catch { /* segue pela ponte */ } });
const viraDireto = () => { if (direta !== 2) return; direta = 3; if (ligadoDireto()) passaParaDireto(); };
aoMudar(() => { if (ligadoDireto() && !G.joined) { if (direta) direta = 3; passaParaDireto(); }   // no lobby troca na hora
  else if (direta === 1 && ligadoDireto()) { direta = 2; if (performance.now() - entrouEm < 20000) viraDireto(); } else if (direta === 3 && !ligadoDireto()) direta = 4; });
on('kill', m => { if (m.v === G.myId) viraDireto(); }); on('end', viraDireto);
const leCodigoBruto = t => String(t).toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1').replace(/[^0-9A-Z]/g, '');
function trocaSala(host) {
  if (G.joined) { saveSettings(); send({ t: 'sai' }); }
  disconnect(); setServidor(host); erroSala = ''; minha = null; direta = pediu = 0;
  if (G.joined) emit('sai', {}); entraLobby();
  pollMinha(); renderRooms();
}
async function pollMinha() {
  if (ligadoDireto()) { minha = { nome: `Sala de ${nomeDireto()}`, codigos: [] }; if (menuOpen()) renderRooms(); return; }
  try { minha = await (await comPrazo(`${urlServidor()}/api/sala`, salaRemota() ? 6000 : 2500)).json(); }
  catch { if (salaRemota()) erroSala = 'A sala do amigo não responde agora.'; }
  if (menuOpen()) renderRooms();
}
async function pollRooms() {
  if (menuOpen() && !G.joined) {
    try {
      const list = await (await fetch('/api/servidores')).json();
      if (JSON.stringify(list) !== JSON.stringify(rooms)) { rooms = list; renderRooms(); }
    } catch { /* servidor fora do ar: o botão JOGAR explica */ }
    if (!minha || Math.random() < 0.2) pollMinha();
  }
  setTimeout(pollRooms, 3000);
}
entraLobby(() => ({ name: S.name || 'Soldado', color: S.color, lo: currentLoadout(), sala: S.sala, time: S.time | 0 }));
pollRooms(); if (dono) internet();
for (const ev of ['levelup', 'maestria', 'missao']) on(ev, () => { if (menuOpen()) render(); });
document.fonts?.ready.then(() => { if (menuOpen()) render(); });
