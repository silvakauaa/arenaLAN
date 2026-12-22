// Progressão do jogador: XP, nível, estatísticas, maestria por arma e skins liberadas. Salva só no navegador.
import { G, on, emit } from './state.js';
import { WEAPONS, GRENADES, PERKS, SKINS, CAMOS, ATTACHMENTS, KNIVES, COLECOES, NIVEIS_COLECAO, indiceColecao } from '../shared/weapons.js';

const KEY = 'arena-prog-v1';
export const MAX_LEVEL = 40;
// "w" guarda abates por arma (id -> quantidade); "daily" é das missões. Progresso salvo por versões antigas só ganha os campos novos.
export const PROG = (() => {
  let p = {};
  try { p = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { p = {}; }
  const base = { xp: 0, kills: 0, deaths: 0, headshots: 0, matches: 0, wins: 0 };
  for (const k of Object.keys(base)) if (!Number.isFinite(p[k])) delete p[k];
  return { ...base, daily: null, ...p, medals: { ...p.medals }, w: { ...p.w }, col: { ...p.col }, own: { ...p.own }, fichas: Number.isFinite(p.fichas) ? p.fichas : 5 };   // 5 fichas de boas-vindas
})();
export const saveProg = () => { try { localStorage.setItem(KEY, JSON.stringify(PROG)); } catch { /* navegador sem espaço: segue jogando */ } };
// XP para ir do nível n ao n+1. Os dois primeiros são curtos: a karambit sai já na primeira partida.
export const xpForLevel = n => [0, 300, 550][n] ?? 600 + (n - 1) * 220;
export function levelInfo(xp = PROG.xp) {
  let lvl = 1, rest = xp;
  while (lvl < MAX_LEVEL && rest >= xpForLevel(lvl)) { rest -= xpForLevel(lvl); lvl++; }
  return { lvl, cur: rest, need: lvl >= MAX_LEVEL ? 1 : xpForLevel(lvl) };
}
export const level = () => levelInfo().lvl;
// own: ganhos na roleta ('skin:id' ou 'camo:id'), independem do nível
const chaveDe = item => (SKINS.includes(item) ? 'skin:' : CAMOS.includes(item) ? 'camo:' : '?') + item?.id;
export const tem = item => !!PROG.own[chaveDe(item)];
export const ganha = item => { PROG.own[chaveDe(item)] = 1; };
export const unlocked = item => tem(item) || (!item?.royale && (item?.unlock ?? 1) <= level());

export const RARITY = { comum: 'Comum', rara: 'Rara', epica: 'Épica', lendaria: 'Lendária' };
// Tudo que se libera por nível, com o tipo para mostrar ao jogador.
export const UNLOCKS = [
  ...WEAPONS.map(item => ({ kind: 'Arma', item })),
  ...ATTACHMENTS.flat().map(item => ({ kind: 'Acessório', item })),
  ...GRENADES.map(item => ({ kind: 'Granada', item })),
  ...PERKS.map(item => ({ kind: 'Vantagem', item })),
  ...KNIVES.map(item => ({ kind: 'Faca', item })),
  ...SKINS.map(item => ({ kind: 'Uniforme', item })),
  ...CAMOS.map(item => ({ kind: 'Pintura', item })),
].filter(u => u.item.unlock > 1 && !u.item.royale && !u.item.sub).sort((a, b) => a.item.unlock - b.item.unlock);

// ---------- Maestria: abates com a arma sobem o nível dela. Cada nível dá XP e, do 2º em diante, libera uma pintura só naquela arma.
export const MASTERY = [
  { kills: 10, xp: 150, camo: null },
  { kills: 30, xp: 300, camo: 'colmeia' },
  { kills: 75, xp: 500, camo: 'fliperama' },
  { kills: 150, xp: 800, camo: 'placa' },
  { kills: 300, xp: 1500, camo: 'trovoada' },
];
export function masteryOf(id) {
  const kills = PROG.w[id] || 0;
  const lvl = MASTERY.filter(m => kills >= m.kills).length, next = MASTERY[lvl] || null, from = lvl ? MASTERY[lvl - 1].kills : 0;
  return { kills, lvl, next, k: next ? (kills - from) / (next.kills - from) : 1 };
}
// Coleção: ter a coleção (nível do jogador ou Roleta) dá o nível 1; abates com ela equipada sobem até o 4, que libera as variantes
export const temColecao = id => unlocked(CAMOS[indiceColecao(id)]);
export function nivelColecao(id) { const k = PROG.col[id] || 0; return NIVEIS_COLECAO.filter(n => k >= n.abates).length; }
export function progressoColecao(id) {
  const k = PROG.col[id] || 0, n = nivelColecao(id), prox = NIVEIS_COLECAO[n];
  return { abates: k, nivel: n, prox, k: prox ? (k - NIVEIS_COLECAO[n - 1].abates) / (prox.abates - NIVEIS_COLECAO[n - 1].abates) : 1 };
}
export function abateComColecao(id) {
  if (!COLECOES.some(c => c.id === id) || !temColecao(id)) return null;
  const antes = nivelColecao(id); PROG.col[id] = (PROG.col[id] || 0) + 1; const agora = nivelColecao(id);
  return agora > antes ? agora : null;
}
export function camoUnlocked(i, weaponId) {
  const c = CAMOS[i];
  if (!c) return false;
  if (c.col) return temColecao(c.col) && c.nivel <= nivelColecao(c.col) && (c.vari === 0 || nivelColecao(c.col) >= NIVEIS_COLECAO.length);
  return unlocked(c) || MASTERY.slice(0, masteryOf(weaponId).lvl).some(m => m.camo === c.id);
}

// ---------- Ganhos
export const RUN = { xp: 0, kills: 0, goals: [], items: [] };   // resumo desta partida, para a tela de fim
export function addXp(n) {
  const before = level();
  PROG.xp += n; RUN.xp += n;
  const after = level();
  if (after > before) {
    const items = UNLOCKS.filter(u => u.item.unlock > before && u.item.unlock <= after);
    PROG.fichas += 2 * (after - before);
    RUN.goals.push(`Nível ${after}`, ...items.map(u => u.item.name));
    RUN.items.push(...items);
    emit('levelup', { lvl: after, items });
  }
  saveProg();
}
on('xp', m => {
  if (m.md) PROG.medals[m.r] = (PROG.medals[m.r] || 0) + 1;
  if (m.r === 'Tiro na cabeça') PROG.headshots++;
  addXp(m.a);
});
on('kill', m => {
  if (m.k === G.myId && m.v !== G.myId) {
    PROG.kills++; RUN.kills++;
    if (PROG.kills % 8 === 0) PROG.fichas++;
    const W = WEAPONS[m.w];
    if (W) {
      const before = masteryOf(W.id).lvl;
      PROG.w[W.id] = (PROG.w[W.id] || 0) + 1;
      const now = masteryOf(W.id).lvl;
      if (now > before) {
        const r = MASTERY[now - 1], camo = CAMOS.find(c => c.id === r.camo) || null;
        RUN.goals.push(`Maestria ${now}: ${W.name}`);
        if (camo && !unlocked(camo)) RUN.items.push({ kind: 'Pintura', item: camo, gun: W.id });
        emit('maestria', { W, lvl: now, camo, xp: r.xp });
        addXp(r.xp);
      }
    }
  }
  if (m.v === G.myId) PROG.deaths++;
  saveProg();
});
export const iWon = m => (m.team ? m.team === G.team : !!m.wid && m.wid === G.myId);
on('end', m => {
  PROG.matches++; PROG.fichas += 2;
  if (iWon(m)) { PROG.wins++; PROG.fichas += 2; }
  saveProg();
});
on('mapready', () => { RUN.xp = 0; RUN.kills = 0; RUN.goals = []; RUN.items = []; });
