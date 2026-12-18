// Progressão do jogador (XP, nível, desbloqueios e estatísticas), salva só no navegador.
import { G, on, emit } from './state.js';

const KEY = 'arena-prog-v1';
export const MAX_LEVEL = 40;
export const PROG = (() => {
  let p = {};
  try { p = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { p = {}; }
  return { xp: 0, kills: 0, deaths: 0, headshots: 0, matches: 0, wins: 0, medals: {}, owned: [], ...p };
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

on('xp', m => {
  const before = level();
  PROG.xp += m.a;
  if (m.md) PROG.medals[m.r] = (PROG.medals[m.r] || 0) + 1;
  if (m.r === 'Tiro na cabeça') PROG.headshots++;
  save();
  const after = level();
  if (after > before) emit('levelup', after);
});
on('kill', m => {
  if (m.k === G.myId && m.v !== G.myId) PROG.kills++;
  if (m.v === G.myId) PROG.deaths++;
  save();
});
on('end', m => {
  PROG.matches++;
  const won = m.team ? m.team === G.team : m.mvp?.id === G.myId;
  if (won) PROG.wins++;
  save();
});
