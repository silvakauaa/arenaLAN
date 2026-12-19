// Missões diárias: três por dia (fácil, média e difícil), sorteadas pela data. Iguais para todos que jogam no mesmo dia.
import { G, on, emit } from './state.js';
import { PROG, RUN, saveProg, addXp, iWon } from './progression.js';
import { WEAPONS, KNIFE, SECONDARIES } from '../shared/weapons.js';

const isKnife = m => m.w === KNIFE || m.w === 102;
const withGun = (...ids) => m => ids.includes(WEAPONS[m.w]?.id);
// on: kill (meu abate), end (fim de partida) ou xp (medalha/evento pelo nome). test filtra; n = quantidade
const POOL = [
  [ // fáceis
    { id: 'abates', name: 'Elimine 15 inimigos', n: 15, on: 'kill' },
    { id: 'partidas', name: 'Termine 3 partidas', n: 3, on: 'end' },
    { id: 'assist', name: 'Dê 5 assistências', n: 5, on: 'xp', test: m => m.r === 'Assistência' },
    { id: 'pistola', name: 'Elimine 5 com pistola ou revólver', n: 5, on: 'kill', test: m => SECONDARIES.includes(m.w) },
    { id: 'perto', name: 'Elimine 3 no corpo a corpo', n: 3, on: 'kill', test: isKnife },
  ],
  [ // médias
    { id: 'cabeca', name: 'Elimine 10 com tiro na cabeça', n: 10, on: 'kill', test: m => !!m.hd },
    { id: 'smg', name: 'Elimine 15 com submetralhadora', n: 15, on: 'kill', test: withGun('smg', 'compacta') },
    { id: 'fuzil', name: 'Elimine 20 com fuzil', n: 20, on: 'kill', test: withGun('fuzil', 'rajada', 'dmr', 'sniper') },
    { id: 'duplo', name: 'Faça 3 abates duplos', n: 3, on: 'xp', test: m => m.r === 'Abate duplo' },
    { id: 'vinganca', name: 'Vingue-se 4 vezes', n: 4, on: 'xp', test: m => m.r === 'Vingança' },
    { id: 'explosivo', name: 'Elimine 4 com explosivos', n: 4, on: 'kill', test: m => m.w === 100 || m.w === 101 },
  ],
  [ // difíceis
    { id: 'vitorias', name: 'Vença 2 partidas', n: 2, on: 'end', test: m => iWon(m) },
    { id: 'seq5', name: 'Elimine 5 sem morrer, 2 vezes', n: 2, on: 'xp', test: m => m.r === 'Sequência de 5' },
    { id: 'triplo', name: 'Faça um abate triplo', n: 1, on: 'xp', test: m => m.r === 'Abate triplo' },
    { id: 'abates40', name: 'Elimine 40 inimigos', n: 40, on: 'kill' },
    { id: 'primeiro', name: 'Tire o primeiro sangue 2 vezes', n: 2, on: 'xp', test: m => m.r === 'Primeiro sangue' },
  ],
];
const REWARD = [400, 700, 1100];
export const ALL_BONUS = 800;   // completar as três

export function dayKey(d = new Date()) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
function seeded(s) {   // gerador pequeno a partir do texto da data
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
}
export function missionsFor(day) {
  const r = seeded(day);
  return POOL.map((list, i) => ({ ...list[Math.floor(r() * list.length)], xp: REWARD[i] }));
}
// Missões de hoje com o andamento. Ao virar o dia, sorteia outras.
export function today() {
  const day = dayKey(), list = missionsFor(day);
  const d = PROG.daily;
  if (d?.day !== day || !Array.isArray(d.got) || d.got.length !== list.length) PROG.daily = { day, got: list.map(() => 0) };
  return list.map((m, i) => ({ ...m, got: Math.min(m.n, PROG.daily.got[i] | 0), done: (PROG.daily.got[i] | 0) >= m.n }));
}
function advance(type, ev) {
  for (const [i, m] of today().entries()) {
    if (m.done || m.on !== type || (m.test && !m.test(ev))) continue;
    PROG.daily.got[i]++;
    if (PROG.daily.got[i] < m.n) continue;
    RUN.goals.push(`Missão: ${m.name}`);
    emit('missao', { name: m.name, xp: m.xp });
    addXp(m.xp);
    if (today().every(x => x.done)) { emit('missao', { name: 'Três missões do dia', xp: ALL_BONUS }); addXp(ALL_BONUS); }
  }
  saveProg();
}
on('kill', m => { if (m.k === G.myId && m.v !== G.myId) advance('kill', m); });
on('xp', m => advance('xp', m));
on('end', m => advance('end', m));
