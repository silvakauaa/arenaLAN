// Progressão do jogador (XP, nível, moedas, skins compradas e estatísticas), salva só no navegador.
import { G, on, emit } from './state.js';
import { WEAPONS, SKINS, CAMOS } from '../shared/weapons.js';

const KEY = 'arena-prog-v1';
export const MAX_LEVEL = 40;
export const PROG = (() => {
  let p = {};
  try { p = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { p = {}; }
  return { xp: 0, kills: 0, deaths: 0, headshots: 0, matches: 0, wins: 0, medals: {}, owned: [], coins: 300, shots: 0, hits: 0, secs: 0, guns: {}, ...p };
})();
const save = () => localStorage.setItem(KEY, JSON.stringify(PROG));
export const xpForLevel = n => 600 + (n - 1) * 220;   // XP para ir do nível n ao n+1
export function levelInfo(xp = PROG.xp) {
  let lvl = 1, rest = xp;
  while (lvl < MAX_LEVEL && rest >= xpForLevel(lvl)) { rest -= xpForLevel(lvl); lvl++; }
  return { lvl, cur: rest, need: lvl >= MAX_LEVEL ? 1 : xpForLevel(lvl) };
}
export const level = () => levelInfo().lvl;
export const unlocked = item => (item?.unlock ?? 1) <= level();
// skins: liberadas pelo nível ou compradas. A posse das skins de arma é por arma ("fuzil:tigre"); uniforme usa "uni:telha".
export const ownsCamo = (weaponId, c) => !!c && ((c.unlock ?? 99) <= level() || PROG.owned.includes(`${weaponId}:${c.id}`));
export const ownsSkin = s => !!s && ((s.unlock ?? 99) <= level() || PROG.owned.includes(`uni:${s.id}`));

export const owns = key => {   // "fuzil:tigre" ou "uni:telha"
  const [k, id] = key.split(':');
  return k === 'uni' ? ownsSkin(SKINS.find(s => s.id === id)) : ownsCamo(k, CAMOS.find(c => c.id === id));
};
export function buy(key, price) {
  if (owns(key) || PROG.coins < price) return false;
  PROG.coins -= price; PROG.owned.push(key); save();
  return true;
}
export const accuracy = () => (PROG.shots ? Math.min(1, PROG.hits / PROG.shots) : null);

// ---------- Ganhos. MATCH guarda o que foi ganho na partida atual (mostrado no fim).
export const COINS = { kill: 10, head: 5, win: 100, match: 30, minute: 5 };
export const MATCH = { xp: 0, coins: 0, kills: 0, heads: 0, from: 1 };
const earn = n => { PROG.coins += n; MATCH.coins += n; };
on('mapready', () => Object.assign(MATCH, { xp: 0, coins: 0, kills: 0, heads: 0, from: level() }));
on('shot', () => { PROG.shots++; });
on('hm', m => { if (!m.x) PROG.hits++; });   // explosão não conta para a precisão
setInterval(() => {   // um minuto de partida rende XP e moedas
  if (!G.joined || G.matchState !== 'play' || document.hidden) return;
  if (++PROG.secs % 60) return;
  earn(COINS.minute); emit('xp', { a: 20, r: 'Tempo de jogo' });
}, 1000);

on('xp', m => {
  const before = level();
  PROG.xp += m.a; MATCH.xp += m.a;
  if (m.md) PROG.medals[m.r] = (PROG.medals[m.r] || 0) + 1;
  if (m.r === 'Tiro na cabeça') { PROG.headshots++; MATCH.heads++; earn(COINS.head); }
  save();
  const after = level();
  if (after > before) emit('levelup', after);
});
on('kill', m => {
  if (m.k === G.myId && m.v !== G.myId) {
    PROG.kills++; MATCH.kills++; earn(COINS.kill);
    const id = WEAPONS[m.w]?.id;
    if (id) PROG.guns[id] = (PROG.guns[id] || 0) + 1;
  }
  if (m.v === G.myId) PROG.deaths++;
  save();
});
on('end', m => {
  PROG.matches++;
  const won = m.team ? m.team === G.team : m.wid === G.myId;
  if (won) PROG.wins++;
  earn(COINS.match + (won ? COINS.win : 0));
  save();
});
